import {
  doc,
  setDoc,
  updateDoc,
  onSnapshot,
  arrayUnion,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { batchIceCandidates, createAudioPeer, fetchTurnServer } from './iceServers';
import { STUN_SERVERS } from '@/utils/constants';
import type { PharmacistModel } from '@/utils/pharmacistAvatar';
import { connectCallAvatar } from './callAvatar';

export interface SignalingData {
  consultationId: string;
  offer?: RTCSessionDescriptionInit | null;
  answer?: RTCSessionDescriptionInit | null;
  callerCandidates?: RTCIceCandidateInit[];
  calleeCandidates?: RTCIceCandidateInit[];
  status?: 'calling' | 'connected' | 'ended' | 'failed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export class WebRTCAudioService {
  private peerConnection: RTCPeerConnection | null = null;
  private localStream: MediaStream | null = null;
  private remoteStream: MediaStream | null = null;
  private unsubscribeSignaling: Unsubscribe | null = null;
  private consultationId: string;
  private role: 'caller' | 'callee';
  private processedCandidateCount = 0;
  private answerSent = false;
  private isCleanedUp = false;
  private relayRequest = new AbortController();
  private localCandidates?: ReturnType<typeof batchIceCandidates>;
  private avatar?: ReturnType<typeof connectCallAvatar>;
  private model: PharmacistModel = 'male';

  public onRemoteStream?: (stream: MediaStream) => void;
  public onConnectionStateChange?: (state: RTCPeerConnectionState) => void;
  public onError?: (error: string) => void;
  public onAvatarModel?: (model: PharmacistModel) => void;

  public setAvatarModel(model: PharmacistModel): void {
    this.model = model;
    this.avatar?.send();
  }

  constructor(consultationId: string, role: 'caller' | 'callee') {
    this.consultationId = consultationId;
    this.role = role;
  }

  public async initialize(): Promise<MediaStream> {
    try {
      // 1. Request real microphone audio
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });

      if (this.isCleanedUp) {
        this.localStream.getTracks().forEach((t) => t.stop());
        throw new Error('Call ended before microphone initialization finished');
      }

      // 2. Prefer direct audio and allow a relay on restrictive networks.
      const user = auth.currentUser;
      const relay = import.meta.env.VITE_TURN_ENABLED === 'true' && user
        ? await fetchTurnServer(this.consultationId, () => user.getIdToken(), this.relayRequest)
        : null;
      if (this.isCleanedUp) throw new Error('Call ended before connection initialization finished');
      this.peerConnection = createAudioPeer(STUN_SERVERS.iceServers, relay);
      this.avatar = connectCallAvatar(this.peerConnection, this.role, () => this.model, (model) => this.onAvatarModel?.(model));
      this.remoteStream = new MediaStream();

      // Add local audio tracks to peer connection
      this.localStream.getTracks().forEach((track) => {
        if (this.peerConnection && this.localStream) {
          this.peerConnection.addTrack(track, this.localStream);
        }
      });

      // Listen for incoming remote tracks
      this.peerConnection.ontrack = (event) => {
        if (event.streams && event.streams[0]) {
          event.streams[0].getTracks().forEach((track) => {
            this.remoteStream?.addTrack(track);
          });
        } else if (event.track) {
          this.remoteStream?.addTrack(event.track);
        }
        if (this.onRemoteStream && this.remoteStream) {
          this.onRemoteStream(this.remoteStream);
        }
      };

      // Both peers already have a signaling document before ICE starts.
      const callDocRef = doc(db, 'callSignaling', this.consultationId);
      const field = this.role === 'caller' ? 'callerCandidates' : 'calleeCandidates';
      this.localCandidates = batchIceCandidates((batch) => {
        void updateDoc(callDocRef, {
          [field]: arrayUnion(...batch),
          updatedAt: serverTimestamp(),
        }).catch(() => {
          if (import.meta.env.DEV && !this.isCleanedUp) console.warn('Could not publish audio connection candidates.');
        });
      });
      this.peerConnection.onicecandidate = (event) => {
        if (!this.isCleanedUp) this.localCandidates?.add(event.candidate?.toJSON() ?? null);
      };

      // Monitor connection state
      this.peerConnection.onconnectionstatechange = () => {
        if (this.peerConnection && !this.isCleanedUp) {
          const state = this.peerConnection.connectionState;
          if (this.onConnectionStateChange) {
            this.onConnectionStateChange(state);
          }
          if (state === 'failed') {
            this.onError?.(
              'Unable to establish audio. Check your network connection and try again.'
            );
          }
        }
      };

      return this.localStream;
    } catch (err: unknown) {
      this.onError?.('Audio connection failed');
      throw err;
    }
  }

  private async applyRemoteCandidates(candidates?: RTCIceCandidateInit[]) {
    if (!candidates || candidates.length <= this.processedCandidateCount) return;
    if (this.isCleanedUp || !this.peerConnection) return;
    if (!this.peerConnection.remoteDescription) return;

    const newCandidates = candidates.slice(this.processedCandidateCount);
    this.processedCandidateCount = candidates.length;

    for (const candidate of newCandidates) {
      try {
        if (!this.isCleanedUp && this.peerConnection) {
          await this.peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
        }
      } catch (e) {
        if (import.meta.env.DEV) console.warn('Error adding ICE candidate:', e);
      }
    }
  }

  // Caller initiates call by creating and writing offer
  public async startCall(): Promise<void> {
    if (!this.peerConnection || this.isCleanedUp) {
      throw new Error('PeerConnection not initialized');
    }

    const callDocRef = doc(db, 'callSignaling', this.consultationId);

    // Initialize signaling doc cleanly for a fresh call
    await setDoc(callDocRef, {
      consultationId: this.consultationId,
      status: 'calling',
      offer: null,
      answer: null,
      callerCandidates: [],
      calleeCandidates: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const offer = await this.peerConnection.createOffer();
    if (this.isCleanedUp || !this.peerConnection) return;

    await this.peerConnection.setLocalDescription(offer);

    await updateDoc(callDocRef, {
      offer: { type: offer.type, sdp: offer.sdp },
      updatedAt: serverTimestamp(),
    });

    // Listen for Callee's Answer & ICE Candidates
    this.unsubscribeSignaling = onSnapshot(callDocRef, async (snapshot) => {
      if (this.isCleanedUp || !this.peerConnection) {
        return;
      }

      const data = snapshot.data() as SignalingData | undefined;
      if (!data) return;

      if (!this.peerConnection.currentRemoteDescription && data.answer) {
        try {
          const answerDesc = new RTCSessionDescription(data.answer);
          await this.peerConnection.setRemoteDescription(answerDesc);
        } catch (e) {
          if (import.meta.env.DEV) console.warn('Error setting remote answer:', e);
        }
      }

      await this.applyRemoteCandidates(data.calleeCandidates);
    });
  }

  // Callee waits for caller's SDP offer via real-time snapshot and answers cleanly
  public async answerCall(): Promise<void> {
    if (!this.peerConnection || this.isCleanedUp) {
      throw new Error('PeerConnection not initialized');
    }

    const callDocRef = doc(db, 'callSignaling', this.consultationId);

    this.unsubscribeSignaling = onSnapshot(callDocRef, async (snapshot) => {
      if (this.isCleanedUp || !this.peerConnection) {
        return;
      }

      const data = snapshot.data() as SignalingData | undefined;
      if (!data || !data.offer) {
        // Caller hasn't finished writing the offer yet; wait for next snapshot update
        return;
      }

      if (!this.answerSent) {
        this.answerSent = true;
        try {
          if (!this.peerConnection.currentRemoteDescription) {
            await this.peerConnection.setRemoteDescription(new RTCSessionDescription(data.offer));
          }
          const answer = await this.peerConnection.createAnswer();
          if (this.isCleanedUp || !this.peerConnection) return;

          await this.peerConnection.setLocalDescription(answer);

          await updateDoc(callDocRef, {
            answer: { type: answer.type, sdp: answer.sdp },
            status: 'connected',
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          this.answerSent = false;
          if (import.meta.env.DEV) console.error('Error answering WebRTC offer:', err);
          this.onError?.('Failed to establish audio connection');
        }
      }

      await this.applyRemoteCandidates(data.callerCandidates);
    });
  }

  public toggleMute(isMuted: boolean): void {
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach((track) => {
        track.enabled = !isMuted;
      });
    }
  }

  public cleanup(): void {
    this.isCleanedUp = true;
    this.relayRequest.abort();
    this.localCandidates?.cancel();
    this.avatar?.close();
    this.avatar = undefined;

    if (this.unsubscribeSignaling) {
      this.unsubscribeSignaling();
      this.unsubscribeSignaling = null;
    }

    if (this.localStream) {
      this.localStream.getTracks().forEach((track) => track.stop());
      this.localStream = null;
    }

    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
    }
  }
}

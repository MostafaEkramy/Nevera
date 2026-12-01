import {
  collection,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  onSnapshot,
  arrayUnion,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';
import { STUN_SERVERS } from '@/utils/constants';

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

  public onRemoteStream?: (stream: MediaStream) => void;
  public onConnectionStateChange?: (state: RTCPeerConnectionState) => void;
  public onError?: (error: string) => void;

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

      // 2. Initialize RTCPeerConnection with free Google STUN
      this.peerConnection = new RTCPeerConnection(STUN_SERVERS);
      this.remoteStream = new MediaStream();

      // Add local audio tracks to peer connection
      this.localStream.getTracks().forEach((track) => {
        if (this.peerConnection && this.localStream) {
          this.peerConnection.addTrack(track, this.localStream);
        }
      });

      // Listen for incoming remote tracks
      this.peerConnection.ontrack = (event) => {
        event.streams[0].getTracks().forEach((track) => {
          this.remoteStream?.addTrack(track);
        });
        if (this.onRemoteStream && this.remoteStream) {
          this.onRemoteStream(this.remoteStream);
        }
      };

      // Listen for ICE candidate generation
      this.peerConnection.onicecandidate = async (event) => {
        if (event.candidate) {
          const callDocRef = doc(db, 'callSignaling', this.consultationId);
          const candidateData = event.candidate.toJSON();
          const field = this.role === 'caller' ? 'callerCandidates' : 'calleeCandidates';
          try {
            await updateDoc(callDocRef, {
              [field]: arrayUnion(candidateData),
              updatedAt: serverTimestamp(),
            });
          } catch (e) {
            console.warn('Error pushing ICE candidate to Firestore:', e);
          }
        }
      };

      // Monitor connection state
      this.peerConnection.onconnectionstatechange = () => {
        if (this.peerConnection) {
          const state = this.peerConnection.connectionState;
          if (this.onConnectionStateChange) {
            this.onConnectionStateChange(state);
          }
          if (state === 'failed') {
            this.onError?.(
              'Direct peer-to-peer connection could not be established over current network. In commercial deployment, a TURN relay server is required.'
            );
          }
        }
      };

      return this.localStream;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not access microphone';
      this.onError?.(msg);
      throw err;
    }
  }

  // Caller initiates call by creating and writing offer
  public async startCall(): Promise<void> {
    if (!this.peerConnection) throw new Error('PeerConnection not initialized');

    const callDocRef = doc(db, 'callSignaling', this.consultationId);

    // Initialize signaling doc
    await setDoc(callDocRef, {
      consultationId: this.consultationId,
      status: 'calling',
      callerCandidates: [],
      calleeCandidates: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const offer = await this.peerConnection.createOffer();
    await this.peerConnection.setLocalDescription(offer);

    await updateDoc(callDocRef, {
      offer: { type: offer.type, sdp: offer.sdp },
      updatedAt: serverTimestamp(),
    });

    // Listen for Callee's Answer & ICE Candidates
    this.unsubscribeSignaling = onSnapshot(callDocRef, async (snapshot) => {
      const data = snapshot.data() as SignalingData | undefined;
      if (!data) return;

      if (!this.peerConnection?.currentRemoteDescription && data.answer) {
        const answerDesc = new RTCSessionDescription(data.answer);
        await this.peerConnection?.setRemoteDescription(answerDesc);
      }

      if (data.calleeCandidates && data.calleeCandidates.length > 0) {
        for (const candidate of data.calleeCandidates) {
          try {
            await this.peerConnection?.addIceCandidate(new RTCIceCandidate(candidate));
          } catch (e) {
            console.warn('Error adding ICE candidate:', e);
          }
        }
      }
    });
  }

  // Callee answers call
  public async answerCall(): Promise<void> {
    if (!this.peerConnection) throw new Error('PeerConnection not initialized');

    const callDocRef = doc(db, 'callSignaling', this.consultationId);
    const snap = await getDoc(callDocRef);

    if (!snap.exists()) {
      throw new Error('Call signaling document not found');
    }

    const data = snap.data() as SignalingData;
    if (data.offer) {
      await this.peerConnection.setRemoteDescription(new RTCSessionDescription(data.offer));
    }

    const answer = await this.peerConnection.createAnswer();
    await this.peerConnection.setLocalDescription(answer);

    await updateDoc(callDocRef, {
      answer: { type: answer.type, sdp: answer.sdp },
      status: 'connected',
      updatedAt: serverTimestamp(),
    });

    // Listen for Caller ICE candidates
    this.unsubscribeSignaling = onSnapshot(callDocRef, async (snapshot) => {
      const sData = snapshot.data() as SignalingData | undefined;
      if (!sData) return;

      if (sData.callerCandidates && sData.callerCandidates.length > 0) {
        for (const candidate of sData.callerCandidates) {
          try {
            await this.peerConnection?.addIceCandidate(new RTCIceCandidate(candidate));
          } catch (e) {
            console.warn('Error adding ICE candidate to callee:', e);
          }
        }
      }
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

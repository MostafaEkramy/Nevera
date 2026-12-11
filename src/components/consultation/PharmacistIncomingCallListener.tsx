import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Timestamp } from 'firebase/firestore';
import { useAuth } from '@/contexts/AuthContext';
import {
  subscribeToPharmacistIncoming,
  subscribeToPharmacistProfile,
  subscribeToWaitingQueue,
  tryClaimWaitingConsultation,
  acceptConsultation,
  rejectConsultation,
  restorePharmacistAvailabilityIfIdle,
} from '@/services/consultations';
import type { Consultation, PharmacistProfile } from '@/types';
import IncomingCallNotification from './IncomingCallNotification';
import toast from 'react-hot-toast';

/**
 * Global listener rendered for logged-in approved pharmacists across all routes.
 * Ensures incoming ringing consultations always appear regardless of current page,
 * and automatically claims waiting customers whenever the pharmacist is 'available'.
 */
export const PharmacistIncomingCallListener: React.FC = () => {
  const navigate = useNavigate();
  const { user, userProfile, pharmacistProfile } = useAuth();

  const [liveProfile, setLiveProfile] = useState<PharmacistProfile | null>(pharmacistProfile);
  const [incomingCall, setIncomingCall] = useState<Consultation | null>(null);
  const claimingRef = useRef(false);

  const isPharmacist = userProfile?.role === 'pharmacist' && !userProfile.disabled;
  const isApproved = (liveProfile?.status || pharmacistProfile?.status) === 'approved';
  const availability = liveProfile?.availability || 'offline';

  // Keep pharmacist profile synced in real time
  useEffect(() => {
    if (!user || !isPharmacist) {
      setLiveProfile(null);
      return;
    }

    const unsubscribe = subscribeToPharmacistProfile(user.uid, (prof) => {
      setLiveProfile(prof);
    });
    return () => unsubscribe();
  }, [user, isPharmacist]);

  // Listen for ringing calls assigned to this pharmacist from anywhere in the app
  useEffect(() => {
    if (!user || !isPharmacist || !isApproved) {
      setIncomingCall(null);
      return;
    }

    const unsubscribe = subscribeToPharmacistIncoming(user.uid, (call) => {
      setIncomingCall(call);
    });
    return () => unsubscribe();
  }, [user, isPharmacist, isApproved]);

  // A customer can cancel a ringing request while the pharmacist stays on the
  // page. Release the busy flag only after checking for another active call.
  useEffect(() => {
    if (!user || !isPharmacist || !isApproved || incomingCall || availability !== 'busy') return;
    void restorePharmacistAvailabilityIfIdle(user.uid).catch((error) => {
      console.warn('Could not reconcile pharmacist availability:', error);
    });
  }, [user, isPharmacist, isApproved, incomingCall, availability]);

  // Listen to waiting queue when pharmacist is 'available' and has no active incoming ring
  useEffect(() => {
    if (!user || !isPharmacist || !isApproved || availability !== 'available' || incomingCall) {
      return;
    }

    const pharmacistName = userProfile?.displayName || user.displayName || 'Licensed Pharmacist';

    const attemptClaim = async (waiting: Consultation[]) => {
      if (claimingRef.current || waiting.length === 0) return;
      claimingRef.current = true;
      try {
        await tryClaimWaitingConsultation(user.uid, pharmacistName);
      } finally {
        claimingRef.current = false;
      }
    };

    const unsubscribe = subscribeToWaitingQueue((waitingList) => {
      if (waitingList.length > 0) {
        attemptClaim(waitingList);
      }
    });

    return () => unsubscribe();
  }, [user, userProfile?.displayName, isPharmacist, isApproved, availability, incomingCall]);

  // Play gentle subtle ringtone pulse when an incoming call is ringing
  const incomingCallId = incomingCall?.id;
  useEffect(() => {
    if (!incomingCall || incomingCall.status !== 'ringing' || !user) return;
    const rawUpdatedAt = (incomingCall as Consultation & { updatedAt?: unknown }).updatedAt;
    const updatedAtMs = rawUpdatedAt instanceof Timestamp
      ? rawUpdatedAt.toMillis()
      : Date.parse(incomingCall.startedAt);
    const remainingMs = Number.isFinite(updatedAtMs)
      ? Math.max(0, 45_000 - (Date.now() - updatedAtMs))
      : 45_000;
    const timeout = window.setTimeout(() => {
      void rejectConsultation(incomingCall.id, user.uid).then(() => {
        setIncomingCall(null);
      }).catch((error) => {
        console.warn('Could not return the missed call to the queue:', error);
      });
    }, remainingMs);
    return () => window.clearTimeout(timeout);
  }, [incomingCall, user]);

  useEffect(() => {
    if (!incomingCallId) return;

    let audioCtx: AudioContext | null = null;
    const playChime = () => {
      try {
        const AudioContextClass =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioContextClass) return;
        if (!audioCtx) audioCtx = new AudioContextClass();
        if (audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => {});
        }
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
        gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.35);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.35);
      } catch {
        // Ignore browser autoplay restrictions
      }
    };

    playChime();
    const interval = setInterval(playChime, 3000);
    return () => {
      clearInterval(interval);
      if (audioCtx && audioCtx.state !== 'closed') {
        audioCtx.close().catch(() => {});
      }
    };
  }, [incomingCallId]);

  const handleAcceptCall = useCallback(
    async (consultationId: string) => {
      if (!user) return;
      try {
        const pharmacistName =
          userProfile?.displayName || user.displayName || 'Licensed Pharmacist';
        await acceptConsultation(consultationId, user.uid, pharmacistName);
        setIncomingCall(null);
        navigate('/pharmacist/consultation', { state: { consultationId } });
      } catch (e) {
        console.error('Accept call error:', e);
        toast.error('Failed to accept consultation call');
      }
    },
    [user, userProfile?.displayName, navigate]
  );

  const handleRejectCall = useCallback(
    async (consultationId: string) => {
      if (!user) return;
      try {
        await rejectConsultation(consultationId, user.uid);
        setIncomingCall(null);
        toast('Call passed to next available pharmacist');
      } catch (e) {
        console.error('Reject call error:', e);
      }
    },
    [user]
  );

  if (!isPharmacist || !isApproved || !incomingCall) {
    return null;
  }

  return (
    <IncomingCallNotification
      consultation={incomingCall}
      onAccept={handleAcceptCall}
      onReject={handleRejectCall}
    />
  );
};

export default PharmacistIncomingCallListener;

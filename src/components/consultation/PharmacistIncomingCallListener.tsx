import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Timestamp } from 'firebase/firestore';
import toast from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';
import {
  acceptConsultation,
  releaseLegacyRing,
  restorePharmacistAvailabilityIfIdle,
  subscribeToActiveConsultations,
  subscribeToWaitingQueue,
} from '@/services/consultations';
import type { Consultation, PharmacistAvailability } from '@/types';
import IncomingCallNotification from './IncomingCallNotification';

// Keep one receiver mounted outside route changes and discard its state on logout.
export default function PharmacistIncomingCallListener() {
  const { user, userProfile, pharmacistProfile } = useAuth();
  if (!user || userProfile?.role !== 'pharmacist' || userProfile.disabled ||
      pharmacistProfile?.status !== 'approved' || pharmacistProfile.userId !== user.uid) return null;
  return <Receiver key={user.uid} uid={user.uid}
    name={userProfile.displayName || user.displayName || 'Licensed Pharmacist'}
    availability={pharmacistProfile.availability} />;
}

function Receiver({ uid, name, availability }: {
  uid: string; name: string; availability?: PharmacistAvailability;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [assigned, setAssigned] = useState<Consultation[]>();
  const [waiting, setWaiting] = useState<Consultation[]>([]);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [accepting, setAccepting] = useState(false);
  const pending = useRef(false);
  const mounted = useRef(false);
  const idle = assigned?.length === 0;
  const available = idle && availability === 'available';

  useEffect(() => {
    mounted.current = true;
    const stop = subscribeToActiveConsultations(uid, setAssigned);
    return () => { mounted.current = false; stop(); };
  }, [uid]);

  useEffect(() => {
    if (!idle || available) return;
    // Covers remote hang-up, reconnects and opening the site while listed offline.
    let retry: number | undefined;
    let stopped = false;
    const sync = () => {
      void restorePharmacistAvailabilityIfIdle(uid).catch(() => {
        if (!stopped) retry = window.setTimeout(sync, 10000);
      });
    };
    sync();
    return () => { stopped = true; window.clearTimeout(retry); };
  }, [uid, idle, available, availability]);

  useEffect(() => {
    if (!available) {
      setWaiting([]);
      return;
    }
    return subscribeToWaitingQueue(rows => {
      setWaiting(rows.filter(call => call.customerId !== uid && !call.rejectedBy?.includes(uid)));
      setDismissed(previous => previous.filter(id => rows.some(call => call.id === id)));
    });
  }, [uid, available]);

  const legacy = assigned?.find(s => s.status === 'ringing');
  useEffect(() => {
    if (!legacy) return;
    const updated = (legacy as Consultation & { updatedAt?: Timestamp }).updatedAt;
    const deadline = (updated instanceof Timestamp ? updated.toMillis() : Date.parse(legacy.startedAt)) + 45000;
    const timer = window.setTimeout(() => {
      void releaseLegacyRing(legacy.id, uid).catch(() => toast.error(t('common.errorMessage')));
    }, Math.max(0, deadline - Date.now()));
    return () => window.clearTimeout(timer);
  }, [uid, legacy, t]);

  const requests = available ? waiting.filter(s => !dismissed.includes(s.id)) : [];
  const incomingCallId = legacy?.id ?? requests[0]?.id;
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
    // Leave the card visible without playing a ringtone indefinitely.
    const interval = setInterval(playChime, 3000);
    const silence = setTimeout(() => clearInterval(interval), 45000);
    return () => {
      clearInterval(interval);
      clearTimeout(silence);
      if (audioCtx && audioCtx.state !== 'closed') {
        audioCtx.close().catch(() => {});
      }
    };
  }, [incomingCallId]);

  const accept = async () => {
    if (!incomingCallId || pending.current) return;
    pending.current = true;
    setAccepting(true);
    try {
      const won = await acceptConsultation(incomingCallId, uid, name);
      if (!mounted.current) return;
      if (won) {
        navigate('/pharmacist/consultation', { state: { consultationId: incomingCallId } });
      } else {
        toast(t('pharmacist.consultation.unavailable'));
      }
    } catch {
      if (mounted.current) toast.error(t('common.errorMessage'));
    } finally {
      pending.current = false;
      if (mounted.current) setAccepting(false);
    }
  };

  const dismiss = () => {
    if (!incomingCallId || pending.current) return;
    if (legacy) {
      void releaseLegacyRing(legacy.id, uid).catch(() => toast.error(t('common.errorMessage')));
    } else {
      setDismissed(ids => [...ids, incomingCallId]);
    }
  };

  if (!incomingCallId) return null;
  return <IncomingCallNotification key={incomingCallId} count={legacy ? 1 : requests.length}
    accepting={accepting} onAccept={accept} onReject={dismiss} />;
}

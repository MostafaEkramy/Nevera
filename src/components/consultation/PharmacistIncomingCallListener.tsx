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
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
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

  const legacy = assigned?.length === 1 && assigned[0].status === 'ringing' ? assigned[0] : undefined;
  useEffect(() => {
    if (!legacy) return;
    const updated = (legacy as Consultation & { updatedAt?: Timestamp }).updatedAt;
    const deadline = (updated instanceof Timestamp ? updated.toMillis() : Date.parse(legacy.startedAt)) + 45000;
    const timer = window.setTimeout(() => {
      void releaseLegacyRing(legacy.id, uid).catch(() => toast.error(t('common.errorMessage')));
    }, Math.max(0, deadline - Date.now()));
    return () => window.clearTimeout(timer);
  }, [uid, legacy, t]);

  // The transaction can update our availability before the promise resolves.
  // Keep navigation here so closing the queue cannot interrupt the winning click.
  const accept = async (id: string) => {
    if (pending.current) return;
    pending.current = true;
    setAcceptingId(id);
    try {
      const won = await acceptConsultation(id, uid, name);
      if (!mounted.current) return;
      if (won) {
        navigate('/pharmacist/consultation', { state: { consultationId: id } });
      } else {
        toast(t('pharmacist.consultation.unavailable'));
      }
    } catch {
      if (mounted.current) toast.error(t('common.errorMessage'));
    } finally {
      pending.current = false;
      if (mounted.current) setAcceptingId(null);
    }
  };

  // Start with an empty queue after every busy period. Route changes leave
  // this subscription and its current notification mounted.
  if (!available && !legacy) return null;
  return <Requests key={legacy?.id ?? 'waiting'} uid={uid} legacyId={legacy?.id}
    acceptingId={acceptingId} onAccept={accept} />;
}

function Requests({ uid, legacyId, acceptingId, onAccept }: {
  uid: string;
  legacyId?: string;
  acceptingId: string | null;
  onAccept: (id: string) => void;
}) {
  const { t } = useTranslation();
  const [waiting, setWaiting] = useState<string[]>([]);
  const [dismissed, setDismissed] = useState<string[]>([]);

  useEffect(() => {
    if (legacyId) return;
    return subscribeToWaitingQueue(rows => {
      const ids = rows.filter(call => call.customerId !== uid && !call.rejectedBy?.includes(uid))
        .map(call => call.id);
      setWaiting(ids);
      setDismissed(previous => previous.filter(id => ids.includes(id)));
    });
  }, [uid, legacyId]);

  const requests = waiting.filter(id => !dismissed.includes(id));
  const incomingCallId = legacyId ?? requests[0];
  useEffect(() => {
    if (!incomingCallId || acceptingId) return;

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
  }, [incomingCallId, acceptingId]);

  const dismiss = () => {
    if (!incomingCallId || acceptingId) return;
    if (legacyId) {
      void releaseLegacyRing(legacyId, uid).catch(() => toast.error(t('common.errorMessage')));
    } else {
      setDismissed(ids => [...ids, incomingCallId]);
    }
  };

  if (!incomingCallId || (acceptingId && acceptingId !== incomingCallId)) return null;
  return <IncomingCallNotification key={incomingCallId} count={legacyId ? 1 : requests.length}
    accepting={!!acceptingId} onAccept={() => onAccept(incomingCallId)} onReject={dismiss} />;
}

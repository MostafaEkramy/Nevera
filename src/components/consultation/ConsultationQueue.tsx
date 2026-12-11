import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, UserCheck, X, ShieldCheck } from 'lucide-react';
import {
  subscribeToConsultation,
  cancelConsultationRequest,
} from '@/services/consultations';
import type { Consultation } from '@/types';
import Button from '@/components/ui/Button';

export interface ConsultationQueueProps {
  consultationId: string;
  onConnected: (consultation: Consultation) => void;
  onCancelled: () => void;
}

export const ConsultationQueue: React.FC<ConsultationQueueProps> = ({
  consultationId,
  onConnected,
  onCancelled,
}) => {
  const { t } = useTranslation();
  const [consultation, setConsultation] = useState<Consultation | null>(null);
  const [waitTimer, setWaitTimer] = useState(0);
  const connectedRef = useRef(false);
  const onConnectedRef = useRef(onConnected);
  onConnectedRef.current = onConnected;

  useEffect(() => {
    const timer = setInterval(() => setWaitTimer((prev) => prev + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!consultationId) return;
    connectedRef.current = false;

    const unsubscribe = subscribeToConsultation(consultationId, (data) => {
      setConsultation(data);
      if ((data.status === 'inCall' || data.status === 'accepted') && !connectedRef.current) {
        connectedRef.current = true;
        onConnectedRef.current(data);
      }
    });

    return () => unsubscribe();
  }, [consultationId]);

  const handleCancel = async () => {
    try {
      await cancelConsultationRequest(consultationId);
    } catch (e) {
      console.warn('Error cancelling:', e);
    }
    onCancelled();
  };

  const isRinging = consultation?.status === 'ringing';
  const isNoPharmacists = waitTimer > 45 && consultation?.status === 'waiting';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/75 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-md rounded-3xl bg-[var(--bg-surface)] border border-burgundy-primary/30 p-6 sm:p-8 shadow-2xl flex flex-col items-center text-center animate-scale-in">
        {/* Cancel button */}
        <button
          onClick={handleCancel}
          className="absolute top-4 end-4 p-2 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Central Visual */}
        <div className="relative my-6 flex items-center justify-center">
          <div className="w-24 h-24 rounded-full bg-burgundy-primary/10 flex items-center justify-center text-burgundy-primary dark:text-cream">
            {isRinging ? (
              <UserCheck className="w-12 h-12 text-emerald-500 animate-bounce" />
            ) : (
              <Loader2 className="w-12 h-12 animate-spin text-burgundy-primary" />
            )}
          </div>
          {/* Animated pulse rings */}
          <div className="absolute inset-0 rounded-full border-2 border-burgundy-primary/40 animate-ping pointer-events-none" />
        </div>

        {/* Status text */}
        <h3 className="font-serif text-xl font-bold text-[var(--text-primary)] mb-2">
          {isRinging
            ? t('consultation.queue.found')
            : isNoPharmacists
            ? t('consultation.queue.noPharmacists')
            : t('consultation.queue.searching')}
        </h3>

        <p className="text-xs text-[var(--text-muted)] mb-5 max-w-xs leading-relaxed">
          {isRinging
            ? `${t('consultation.queue.connecting')} (${consultation?.pharmacistName}) — بانتظار قبول الصيدلي للمكالمة...`
            : isNoPharmacists
            ? 'Your request remains safely in the queue. A pharmacist will be notified when one is available.'
            : t('consultation.queue.estimatedWait') + `: ~${Math.max(1, Math.ceil((60 - Math.min(waitTimer, 59)) / 10))} min`}
        </p>

        {/* Elapsed queue time; no repeated database polling is needed. */}
        {!isRinging && (
          <div className="w-full p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-center justify-between text-[11px] text-amber-800 dark:text-amber-200 mb-4">
            <span className="flex items-center gap-1.5 font-medium">
              <span>{t('consultation.queue.searching')}</span>
            </span>
            <span className="font-mono">{waitTimer}s</span>
          </div>
        )}

        {/* Safety & Protocol Banner */}
        <div className="w-full p-3.5 rounded-xl bg-burgundy-primary/5 border border-burgundy-primary/10 flex items-center gap-3 text-start mb-6 text-xs text-[var(--text-secondary)]">
          <ShieldCheck className="w-5 h-5 text-burgundy-rose shrink-0" />
          <span>
            You are connecting with a verified, licensed clinical pharmacist. Your consultation is completely private.
          </span>
        </div>

        <Button variant="outline" onClick={handleCancel} fullWidth>
          {t('consultation.queue.cancel')}
        </Button>
      </div>
    </div>
  );
};

export default ConsultationQueue;

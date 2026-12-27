import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, UserCheck, X, ShieldCheck } from 'lucide-react';
import {
  subscribeToConsultationStatus,
  cancelConsultationRequest,
} from '@/services/consultations';
import type { Consultation } from '@/types';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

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
  useEffect(() => { onConnectedRef.current = onConnected; }, [onConnected]);

  useEffect(() => {
    const timer = setInterval(() => setWaitTimer((prev) => prev + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!consultationId) return;
    connectedRef.current = false;

    const unsubscribe = subscribeToConsultationStatus(consultationId, (data) => {
      setConsultation(data);
      if ((data.status === 'inCall' || data.status === 'accepted') && !connectedRef.current) {
        connectedRef.current = true;
        onConnectedRef.current(data);
      }
    });

    return () => unsubscribe();
  }, [consultationId]);

  const [cancelling, setCancelling] = useState(false);
  const handleCancel = async () => {
    if (cancelling || connectedRef.current) return;
    setCancelling(true);
    try {
      if (await cancelConsultationRequest(consultationId)) onCancelled();
    } catch {
      if (!connectedRef.current) toast.error(t('common.errorMessage'));
    } finally {
      setCancelling(false);
    }
  };

  const isRinging = consultation?.status === 'ringing';
  const isNoPharmacists = waitTimer > 45 && consultation?.status === 'waiting';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/75 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-md rounded-3xl bg-[var(--bg-surface)] border border-burgundy-primary/30 p-6 sm:p-8 shadow-2xl flex flex-col items-center text-center animate-scale-in">
        {/* Cancel button */}
        <button
          onClick={handleCancel}
          disabled={cancelling}
          aria-label={t('consultation.queue.cancel')}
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
          {isRinging ? t('consultation.queue.connecting') : t('consultation.queue.broadcast')}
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
            {t('consultation.queue.privacy')}
          </span>
        </div>

        <Button variant="outline" loading={cancelling} onClick={handleCancel} fullWidth>
          {t('consultation.queue.cancel')}
        </Button>
      </div>
    </div>
  );
};

export default ConsultationQueue;

import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Phone, PhoneOff, User, Sparkles } from 'lucide-react';
import type { Consultation } from '@/types';
import Button from '@/components/ui/Button';

export interface IncomingCallNotificationProps {
  consultation: Consultation;
  onAccept: (consultationId: string) => Promise<void>;
  onReject: (consultationId: string) => Promise<void>;
}

export const IncomingCallNotification: React.FC<IncomingCallNotificationProps> = ({
  consultation,
  onAccept,
  onReject,
}) => {
  const { t } = useTranslation();
  const [timeLeft, setTimeLeft] = useState(30);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          onReject(consultation.id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [consultation.id, onReject]);

  return (
    <div className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:bottom-6 sm:end-6 z-50 sm:max-w-sm sm:w-full rounded-3xl bg-[var(--bg-surface)] border-2 border-burgundy-primary p-5 sm:p-6 shadow-2xl animate-slide-up text-start">
      <div className="flex items-center justify-between mb-4">
        <span className="px-2.5 py-0.5 rounded-full bg-burgundy-primary/10 text-burgundy-primary dark:text-cream text-[11px] font-bold uppercase tracking-wider animate-pulse flex items-center gap-1.5">
          <Sparkles className="w-3 h-3" />
          {t('pharmacist.consultation.incoming')}
        </span>
        <span className="text-xs font-semibold text-rose-500">{timeLeft}s</span>
      </div>

      <div className="flex items-center gap-3.5 mb-6">
        <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-burgundy-deep to-burgundy-primary text-cream flex items-center justify-center font-bold text-lg shadow-md shrink-0">
          <User className="w-6 h-6" />
        </div>
        <div>
          <h4 className="font-serif text-base font-bold text-[var(--text-primary)]">
            {consultation.customerName || 'Client Consultation'}
          </h4>
          <p className="text-xs text-[var(--text-muted)]">
            Requesting live skincare consultation
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Button
          variant="danger"
          onClick={() => onReject(consultation.id)}
          icon={PhoneOff}
          fullWidth
        >
          {t('pharmacist.consultation.reject')}
        </Button>
        <Button
          variant="primary"
          onClick={() => onAccept(consultation.id)}
          icon={Phone}
          fullWidth
          className="bg-emerald-600 hover:bg-emerald-700"
        >
          {t('pharmacist.consultation.accept')}
        </Button>
      </div>
    </div>
  );
};

export default IncomingCallNotification;

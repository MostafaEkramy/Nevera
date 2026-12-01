import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import { getConsultationHistory } from '@/services/consultations';
import type { Consultation } from '@/types';
import ConsultationHistoryComponent from '@/components/consultation/ConsultationHistory';

export const PharmacistConsultationHistory: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [history, setHistory] = useState<Consultation[]>([]);

  useEffect(() => {
    if (!user) return;
    getConsultationHistory(user.uid, 'pharmacist').then(setHistory);
  }, [user]);

  return (
    <div className="flex flex-col gap-8 text-start max-w-4xl">
      <div className="pb-6 border-b border-[var(--border-subtle)]">
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
          {t('pharmacist.history.title')}
        </h1>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          Complete log of past consultations, patient notes, and clinical evaluations
        </p>
      </div>

      <ConsultationHistoryComponent consultations={history} role="pharmacist" />
    </div>
  );
};

export default PharmacistConsultationHistory;

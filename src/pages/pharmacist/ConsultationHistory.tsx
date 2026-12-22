import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import { subscribeToPharmacistHistory } from '@/services/consultations';
import type { Consultation } from '@/types';
import ConsultationHistory from '@/components/consultation/ConsultationHistory';
import Button from '@/components/ui/Button';

function Records({ pharmacistId }: { pharmacistId: string }) {
  const { t } = useTranslation();
  const [rows, setRows] = useState<Consultation[] | null>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => subscribeToPharmacistHistory(pharmacistId, setRows, () => setRows(null)), [pharmacistId, attempt]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 text-start">
      <header>
        <h1 className="font-serif text-2xl font-bold sm:text-3xl">
          {t('pharmacist.sidebar.history')}
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          {t('pharmacist.reports.details')}
        </p>
      </header>
      {rows ? (
        <ConsultationHistory consultations={rows} />
      ) : (
        <div role="status" className="flex flex-wrap items-center gap-3 text-sm">
          {t(rows === null ? 'pharmacist.reports.loadError' : 'common.loading')}
          {rows === null && <Button onClick={() => { setRows(undefined); setAttempt(n => n + 1); }}>{t('common.retry')}</Button>}
        </div>
      )}
    </div>
  );
}

export default function PharmacistConsultationHistory() {
  const { user } = useAuth();
  return user && <Records key={user.uid} pharmacistId={user.uid} />;
}

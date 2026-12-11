import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MessageSquare, Video, Clock, CheckCircle2 } from 'lucide-react';
import { getConsultationHistory } from '@/services/consultations';
import type { Consultation } from '@/types';
import { formatDate, formatDuration } from '@/utils/helpers';
import { useLanguage } from '@/contexts/LanguageContext';
import StatusBadge from '@/components/ui/StatusBadge';
import StatsCard from '@/components/admin/StatsCard';

export const ConsultationsManagement: React.FC = () => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getConsultationHistory('', 'admin')
      .then(setConsultations)
      .finally(() => setLoading(false));
  }, []);

  const totalCalls = consultations.length;
  const completedCalls = consultations.filter((c) => c.status === 'ended').length;
  const activeCalls = consultations.filter((c) => c.status === 'inCall' || c.status === 'ringing').length;

  return (
    <div className="flex flex-col gap-8 text-start">
      <div className="pb-6 border-b border-[var(--border-subtle)]">
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
          {t('admin.consultations.title')}
        </h1>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          Monitor clinical video/audio sessions, matchmaking metrics, and session duration
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <StatsCard
          label={t('admin.consultations.total')}
          value={totalCalls}
          icon={Video}
          color="burgundy"
        />
        <StatsCard
          label={t('admin.consultations.active')}
          value={activeCalls}
          icon={Clock}
          color="amber"
        />
        <StatsCard
          label={t('admin.consultations.completed')}
          value={completedCalls}
          icon={CheckCircle2}
          color="emerald"
        />
      </div>

      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm overflow-x-auto">
        <table className="w-full text-xs text-start">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-bold uppercase tracking-wider">
              <th className="py-3 px-3">Session ID</th>
              <th className="py-3 px-3">Client</th>
              <th className="py-3 px-3">Assigned Pharmacist</th>
              <th className="py-3 px-3">Date</th>
              <th className="py-3 px-3">Duration</th>
              <th className="py-3 px-3 text-end">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {consultations.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-[var(--text-muted)]">
                  No consultation sessions recorded yet.
                </td>
              </tr>
            ) : (
              consultations.map((c) => (
                <React.Fragment key={c.id}>
                  <tr className="hover:bg-stone-50 dark:hover:bg-stone-900/40">
                    <td className="py-3.5 px-3 font-mono font-bold text-burgundy-primary dark:text-cream">{c.id.slice(0, 8).toUpperCase()}</td>
                    <td className="py-3.5 px-3 font-semibold text-[var(--text-primary)]">{c.customerIntake?.name || c.customerName || 'Client'}</td>
                    <td className="py-3.5 px-3 text-[var(--text-secondary)]">{c.pharmacistName || 'Pending / Smart Queue'}</td>
                    <td className="py-3.5 px-3 text-[var(--text-muted)]">{formatDate(c.startedAt, language)}</td>
                    <td className="py-3.5 px-3 font-mono">{c.duration ? formatDuration(c.duration) : '--:--'}</td>
                    <td className="py-3.5 px-3 text-end"><StatusBadge status={c.status} size="sm" /></td>
                  </tr>
                  <tr className="bg-stone-50/70 dark:bg-stone-900/20">
                    <td colSpan={6} className="px-4 pb-4 pt-2">
                      <div className="grid grid-cols-1 gap-4 text-xs md:grid-cols-3">
                        <div><p className="font-bold text-[var(--text-primary)]">Patient · {c.customerIntake ? `${c.customerIntake.age} years old` : 'No intake details'}</p><p className="mt-1 whitespace-pre-wrap text-[var(--text-muted)]">{c.customerIntake?.problem || '—'}</p></div>
                        <div><p className="font-bold text-[var(--text-primary)]">Pharmacist assessment</p><p className="mt-1 whitespace-pre-wrap text-[var(--text-muted)]">{c.pharmacistReport?.problem || 'Report not submitted yet'}</p></div>
                        <div><p className="font-bold text-[var(--text-primary)]">Treatment</p><p className="mt-1 whitespace-pre-wrap text-[var(--text-muted)]">{c.pharmacistReport?.treatment || '—'}</p></div>
                      </div>
                    </td>
                  </tr>
                </React.Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ConsultationsManagement;

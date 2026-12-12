import { Link } from 'react-router-dom';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Calendar, Clock, User, FileText } from 'lucide-react';
import type { Consultation } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatDate, formatDuration } from '@/utils/helpers';
import StatusBadge from '@/components/ui/StatusBadge';
import EmptyState from '@/components/ui/EmptyState';

export interface ConsultationHistoryProps {
  consultations: Consultation[];
  role?: 'customer' | 'pharmacist' | 'admin';
}

export const ConsultationHistory: React.FC<ConsultationHistoryProps> = ({
  consultations,
  role = 'customer',
}) => {
  const { t } = useTranslation();
  const { language } = useLanguage();

  if (consultations.length === 0) {
    return (
      <EmptyState
        icon={Calendar}
        title={t('consultation.history.noHistory')}
        description="Your past consultation sessions with our licensed pharmacists will appear here."
      />
    );
  }

  return (
    <div className="flex flex-col gap-4 text-start">
      {consultations.map((c) => {
        const partnerName =
          role === 'customer' ? c.pharmacistName || 'Licensed Pharmacist' : c.customerIntake?.name || c.customerName || 'Client';

        return (
          <div
            key={c.id}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-sm hover:border-burgundy-primary/30 transition-all flex flex-col gap-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-burgundy-primary/10 text-burgundy-primary flex items-center justify-center font-bold text-sm">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-serif text-base font-semibold text-[var(--text-primary)]">
                    {partnerName}
                  </h4>
                  <div className="flex items-center gap-3 text-xs text-[var(--text-muted)] mt-0.5">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {formatDate(c.startedAt, language)}
                    </span>
                    {c.duration > 0 && (
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {formatDuration(c.duration)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <StatusBadge status={c.status} />
            </div>

            {role === 'pharmacist' && c.status === 'ended' && (
              <Link to="/pharmacist/consultation" state={{ consultationId: c.id }} className="w-fit text-sm font-semibold text-burgundy-primary underline underline-offset-4">{t('clinical.open')}</Link>
            )}

            {c.notes && (
              <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-xs text-[var(--text-secondary)] flex items-start gap-2.5">
                <FileText className="w-4 h-4 text-burgundy-muted shrink-0 mt-0.5" />
                <p className="leading-relaxed">{c.notes}</p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default ConsultationHistory;

import React from 'react';
import { useTranslation } from 'react-i18next';
import { User, AlertCircle, Sparkles } from 'lucide-react';
import type { CustomerProfile } from '@/types';

export interface CustomerInfoProps {
  customerName: string;
  profile?: CustomerProfile | null;
}

export const CustomerInfo: React.FC<CustomerInfoProps> = ({ customerName, profile }) => {
  const { t } = useTranslation();

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex flex-col gap-4 text-start shadow-sm">
      <div className="flex items-center gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div className="w-9 h-9 rounded-full bg-burgundy-primary/10 text-burgundy-primary flex items-center justify-center font-bold">
          <User className="w-5 h-5" />
        </div>
        <div>
          <h4 className="font-serif text-sm font-semibold text-[var(--text-primary)]">
            {customerName}
          </h4>
          <span className="text-[11px] text-[var(--text-muted)]">
            {t('pharmacist.consultation.customerInfo')}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-3 text-xs">
        <div>
          <span className="text-[var(--text-muted)] block mb-1">
            {t('pharmacist.consultation.skinType')}
          </span>
          <span className="font-semibold uppercase tracking-wider text-burgundy-primary dark:text-cream px-2.5 py-1 rounded-lg bg-burgundy-primary/10 inline-block">
            {profile?.skinType || 'Normal'}
          </span>
        </div>

        {profile?.skinConcerns && profile.skinConcerns.length > 0 && (
          <div>
            <span className="text-[var(--text-muted)] block mb-1">
              {t('pharmacist.consultation.skinConcerns')}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {profile.skinConcerns.map((c, i) => (
                <span
                  key={i}
                  className="px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 text-[11px]"
                >
                  {c}
                </span>
              ))}
            </div>
          </div>
        )}

        {profile?.allergies && profile.allergies.length > 0 && (
          <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold block">{t('pharmacist.consultation.allergies')}:</span>
              <span>{profile.allergies.join(', ')}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CustomerInfo;

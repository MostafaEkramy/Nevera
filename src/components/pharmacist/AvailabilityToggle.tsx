import React from 'react';
import { useTranslation } from 'react-i18next';
import { Activity, Moon, Clock } from 'lucide-react';
import type { PharmacistAvailability } from '@/types';
import { cn } from '@/utils/helpers';

export interface AvailabilityToggleProps {
  currentStatus: PharmacistAvailability;
  onChange: (status: PharmacistAvailability) => Promise<void>;
  loading?: boolean;
}

export const AvailabilityToggle: React.FC<AvailabilityToggleProps> = ({
  currentStatus,
  onChange,
  loading = false,
}) => {
  const { t } = useTranslation();

  const statuses: { key: PharmacistAvailability; label: string; icon: typeof Activity; color: string }[] = [
    {
      key: 'available',
      label: t('pharmacist.availability.available'),
      icon: Activity,
      color: 'bg-emerald-500 text-white',
    },
    {
      key: 'busy',
      label: t('pharmacist.availability.busy'),
      icon: Clock,
      color: 'bg-amber-500 text-white',
    },
    {
      key: 'offline',
      label: t('pharmacist.availability.offline'),
      icon: Moon,
      color: 'bg-stone-500 text-white',
    },
  ];

  return (
    <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 sm:gap-2 p-1.5 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] w-full sm:w-auto">
      {statuses.map((st) => {
        const isSelected = currentStatus === st.key;
        const Icon = st.icon;

        return (
          <button
            key={st.key}
            disabled={loading}
            onClick={() => onChange(st.key)}
            className={cn(
              'flex-1 sm:flex-initial flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2 rounded-xl text-xs font-semibold transition-all duration-200 whitespace-nowrap',
              isSelected
                ? cn(st.color, 'shadow-sm')
                : 'text-[var(--text-secondary)] hover:bg-stone-100 dark:hover:bg-stone-800'
            )}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{st.label}</span>
          </button>
        );
      })}
    </div>
  );
};

export default AvailabilityToggle;

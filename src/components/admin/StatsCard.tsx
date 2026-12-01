import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/utils/helpers';

export interface StatsCardProps {
  label: string;
  value: number | string;
  icon: LucideIcon;
  sublabel?: string;
  trend?: string;
  color?: 'burgundy' | 'emerald' | 'amber' | 'blue';
  className?: string;
}

export const StatsCard: React.FC<StatsCardProps> = ({
  label,
  value,
  icon: Icon,
  sublabel,
  color = 'burgundy',
  className,
}) => {
  const colorMap = {
    burgundy: 'bg-burgundy-primary/10 text-burgundy-primary dark:text-cream',
    emerald: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400',
    amber: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400',
    blue: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-400',
  };

  return (
    <div
      className={cn(
        'rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm flex items-center justify-between text-start',
        className
      )}
    >
      <div className="flex flex-col gap-1">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          {label}
        </span>
        <span className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
          {value}
        </span>
        {sublabel && (
          <span className="text-[11px] text-[var(--text-muted)] mt-0.5">{sublabel}</span>
        )}
      </div>

      <div className={cn('w-12 h-12 rounded-2xl flex items-center justify-center shrink-0', colorMap[color])}>
        <Icon className="w-6 h-6" />
      </div>
    </div>
  );
};

export default StatsCard;

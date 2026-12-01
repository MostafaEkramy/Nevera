import React from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Clock, PackageCheck, Truck, CheckCircle2, XCircle } from 'lucide-react';
import type { OrderStatus } from '@/types';
import { cn } from '@/utils/helpers';

export interface OrderTimelineProps {
  currentStatus: OrderStatus;
  className?: string;
}

export const OrderTimeline: React.FC<OrderTimelineProps> = ({ currentStatus, className }) => {
  const { t } = useTranslation();

  const isCancelled = currentStatus === 'cancelled';

  const steps: { key: OrderStatus; label: string; icon: typeof Clock }[] = [
    { key: 'pending', label: t('orderStatuses.pending'), icon: Clock },
    { key: 'confirmed', label: t('orderStatuses.confirmed'), icon: Check },
    { key: 'processing', label: t('orderStatuses.processing'), icon: PackageCheck },
    { key: 'shipped', label: t('orderStatuses.shipped'), icon: Truck },
    { key: 'delivered', label: t('orderStatuses.delivered'), icon: CheckCircle2 },
  ];

  const currentIdx = steps.findIndex((s) => s.key === currentStatus);

  if (isCancelled) {
    return (
      <div className={cn('p-6 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex items-center gap-3 text-rose-700 dark:text-rose-300', className)}>
        <XCircle className="w-6 h-6 shrink-0" />
        <div>
          <h4 className="font-semibold text-sm">{t('orderStatuses.cancelled')}</h4>
          <p className="text-xs opacity-90">This order has been cancelled and will not be dispatched.</p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('w-full py-6', className)}>
      <div className="relative flex items-center justify-between">
        {/* Connecting Progress Line */}
        <div className="absolute top-1/2 -translate-y-1/2 inset-x-6 h-1 bg-stone-200 dark:bg-stone-800 -z-0" />
        <div
          className="absolute top-1/2 -translate-y-1/2 start-6 h-1 bg-burgundy-primary transition-all duration-500 -z-0"
          style={{
            width: `${Math.max(0, (currentIdx / (steps.length - 1)) * 100 - 6)}%`,
          }}
        />

        {steps.map((step, idx) => {
          const Icon = step.icon;
          const isPassed = idx <= currentIdx;
          const isCurrent = idx === currentIdx;

          return (
            <div key={step.key} className="relative z-10 flex flex-col items-center gap-2">
              <div
                className={cn(
                  'w-9 h-9 rounded-full flex items-center justify-center transition-all duration-300',
                  isPassed
                    ? 'bg-burgundy-primary text-white shadow-md'
                    : 'bg-stone-100 dark:bg-stone-800 border-2 border-stone-300 dark:border-stone-700 text-stone-400',
                  isCurrent && 'ring-4 ring-burgundy-rose/40 scale-110'
                )}
              >
                <Icon className="w-4 h-4" />
              </div>
              <span
                className={cn(
                  'text-xs whitespace-nowrap text-center font-medium',
                  isPassed ? 'text-burgundy-primary dark:text-cream font-semibold' : 'text-[var(--text-muted)]'
                )}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default OrderTimeline;

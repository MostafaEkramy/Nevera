import React from 'react';
import { Minus, Plus } from 'lucide-react';
import { cn } from '@/utils/helpers';

export interface QuantitySelectorProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  size?: 'sm' | 'md';
  className?: string;
}

export const QuantitySelector: React.FC<QuantitySelectorProps> = ({
  value,
  onChange,
  min = 1,
  max = 99,
  size = 'md',
  className,
}) => {
  const handleDecrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (value > min) {
      onChange(value - 1);
    }
  };

  const handleIncrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (value < max) {
      onChange(value + 1);
    }
  };

  const sizeClasses = {
    sm: 'h-8 text-xs',
    md: 'h-10 text-sm',
  };

  const btnClasses = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
  };

  return (
    <div
      className={cn(
        'inline-flex items-center rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-0.5',
        sizeClasses[size],
        className
      )}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={handleDecrement}
        disabled={value <= min}
        className={cn(
          'flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-burgundy-primary/10 hover:text-burgundy-primary disabled:opacity-30 disabled:pointer-events-none transition-colors',
          btnClasses[size]
        )}
      >
        <Minus className="w-3.5 h-3.5" />
      </button>

      <span className="w-9 text-center font-semibold text-[var(--text-primary)]">
        {value}
      </span>

      <button
        type="button"
        onClick={handleIncrement}
        disabled={value >= max}
        className={cn(
          'flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-burgundy-primary/10 hover:text-burgundy-primary disabled:opacity-30 disabled:pointer-events-none transition-colors',
          btnClasses[size]
        )}
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

export default QuantitySelector;

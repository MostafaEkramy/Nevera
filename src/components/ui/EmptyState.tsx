import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/utils/helpers';
import Button, { type ButtonProps } from './Button';

export interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick?: () => void;
    variant?: ButtonProps['variant'];
    icon?: LucideIcon;
  };
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  action,
  className,
}) => {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center p-8 text-center max-w-md mx-auto my-8',
        className
      )}
    >
      {Icon && (
        <div className="w-16 h-16 rounded-2xl bg-burgundy-primary/10 dark:bg-burgundy-rose/10 flex items-center justify-center text-burgundy-primary dark:text-burgundy-rose mb-4">
          <Icon className="w-8 h-8" />
        </div>
      )}
      <h3 className="text-lg font-semibold font-serif text-[var(--text-primary)] mb-1">
        {title}
      </h3>
      {description && (
        <p className="text-sm text-[var(--text-muted)] mb-6 max-w-sm">
          {description}
        </p>
      )}
      {action && (
        <Button
          variant={action.variant || 'primary'}
          onClick={action.onClick}
          icon={action.icon}
        >
          {action.label}
        </Button>
      )}
    </div>
  );
};

export default EmptyState;

import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/utils/helpers';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement | HTMLTextAreaElement> {
  label?: string;
  labelClassName?: string;
  error?: string;
  icon?: LucideIcon;
  iconPosition?: 'start' | 'end';
  multiline?: boolean;
  rows?: number;
}

export const Input = React.forwardRef<HTMLInputElement & HTMLTextAreaElement, InputProps>(
  (
    {
      label,
      labelClassName,
      error,
      icon: Icon,
      iconPosition = 'start',
      multiline = false,
      rows = 3,
      className,
      id,
      ...props
    },
    ref
  ) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    const baseInputStyles =
      'w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-burgundy-primary/40 focus:border-burgundy-primary transition-all duration-200 text-sm disabled:opacity-50 disabled:bg-stone-100 dark:disabled:bg-stone-900';

    return (
      <div className="w-full flex flex-col gap-1.5 text-start">
        {label && (
          <label
            htmlFor={inputId}
            className={cn(
              'text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]',
              labelClassName
            )}
          >
            {label}
            {props.required && <span className="text-rose-500 ms-1">*</span>}
          </label>
        )}
        <div className="relative flex items-center">
          {Icon && iconPosition === 'start' && (
            <div className="absolute inset-y-0 start-0 ps-3.5 flex items-center pointer-events-none text-[var(--text-muted)]">
              <Icon className="w-4 h-4" />
            </div>
          )}
          {multiline ? (
            <textarea
              id={inputId}
              ref={ref}
              rows={rows}
              className={cn(
                baseInputStyles,
                'p-3 min-h-[80px]',
                error && 'border-rose-500 focus:ring-rose-400 focus:border-rose-500',
                className
              )}
              {...(props as React.TextareaHTMLAttributes<HTMLTextAreaElement>)}
            />
          ) : (
            <input
              id={inputId}
              ref={ref}
              className={cn(
                baseInputStyles,
                'h-11 px-3.5',
                Icon && iconPosition === 'start' && 'ps-10',
                Icon && iconPosition === 'end' && 'pe-10',
                error && 'border-rose-500 focus:ring-rose-400 focus:border-rose-500',
                className
              )}
              {...props}
            />
          )}
          {Icon && iconPosition === 'end' && (
            <div className="absolute inset-y-0 end-0 pe-3.5 flex items-center pointer-events-none text-[var(--text-muted)]">
              <Icon className="w-4 h-4" />
            </div>
          )}
        </div>
        {error && <p className="text-xs text-rose-600 dark:text-rose-400 mt-0.5">{error}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';
export default Input;

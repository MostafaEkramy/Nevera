import { normalizeFieldDigits } from '@/utils/digits';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/utils/helpers';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement | HTMLTextAreaElement> {
  label?: string;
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
    const { t } = useTranslation();
    const [revealed, setRevealed] = React.useState(false);
    const isPhone = props.type === 'tel';
    const onInput: InputProps['onInput'] = event => {
      if (!props.type || ['tel', 'search', 'text'].includes(props.type)) {
        normalizeFieldDigits(event.currentTarget);
      }
      props.onInput?.(event);
    };
    const isPassword = props.type === 'password' && !multiline;
    const generatedId = React.useId();
    const inputId = id || generatedId;
    const errorId = inputId + '-error';
    const describedBy = [props['aria-describedby'], error ? errorId : undefined].filter(Boolean).join(' ') || undefined;

    const baseInputStyles =
      'w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-burgundy-primary/40 focus:border-burgundy-primary transition-all duration-200 text-sm disabled:opacity-50 disabled:bg-stone-100 dark:disabled:bg-stone-900';

    return (
      <div className="w-full flex flex-col gap-1.5 text-start">
        {label && (
          <label
            htmlFor={inputId}
            className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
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
              aria-invalid={error ? true : props['aria-invalid']}
              aria-describedby={describedBy}
              onInput={onInput}
            />
          ) : (
            <input
              id={inputId}
              ref={ref}
              className={cn(
                baseInputStyles,
                'h-11 px-3.5',
                Icon && iconPosition === 'start' && (isPhone ? 'px-10' : 'ps-10'),
                Icon && iconPosition === 'end' && 'pe-10',
                isPassword && 'pe-12',
                error && 'border-rose-500 focus:ring-rose-400 focus:border-rose-500',
                className
              )}
              {...props}
              aria-invalid={error ? true : props['aria-invalid']}
              aria-describedby={describedBy}
              onInput={onInput}
              dir={isPhone ? 'ltr' : props.dir}
              type={isPassword && revealed ? 'text' : props.type}
            />
          )}
          {isPassword && (
            <button type="button" aria-label={t(revealed ? 'storefront.hide' : 'storefront.show')}
              aria-controls={inputId} disabled={props.disabled} onClick={() => setRevealed(value => !value)}
              className="absolute end-0 grid size-11 place-items-center rounded-xl text-burgundy-primary focus-visible:outline-2">
              {revealed ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          )}
          {Icon && !isPassword && iconPosition === 'end' && (
            <div className="absolute inset-y-0 end-0 pe-3.5 flex items-center pointer-events-none text-[var(--text-muted)]">
              <Icon className="w-4 h-4" />
            </div>
          )}
        </div>
        {error && <p id={errorId} role="alert" className="text-xs text-rose-700 dark:text-rose-400 mt-0.5">{error}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';
export default Input;

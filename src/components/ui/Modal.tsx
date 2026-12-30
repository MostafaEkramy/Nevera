import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { cn } from '@/utils/helpers';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  ariaLabel?: string;
  busy?: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  className?: string;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  ariaLabel,
  busy = false,
  children,
  footer,
  size = 'md',
  className,
}) => {
  const { t } = useTranslation();
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!isOpen || !panel.current) return;
    const previous = document.activeElement;
    if (!panel.current.contains(previous)) {
      if (previous instanceof HTMLElement) trigger.current = previous;
      panel.current.focus({ preventScroll: true });
    }
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      if (trigger.current?.isConnected) trigger.current.focus({ preventScroll: true });
      trigger.current = null;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
      if (e.key !== 'Tab' || !panel.current) return;
      const targets = Array.from(panel.current.querySelectorAll<HTMLElement>(
        'button, a[href], input, textarea, select, [tabindex]'
      )).filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length);
      const first = targets[0];
      const last = targets[targets.length - 1];
      if (!first || !panel.current.contains(document.activeElement) ||
          document.activeElement === (e.shiftKey ? first : last)) {
        e.preventDefault();
        ((e.shiftKey ? last : first) ?? panel.current).focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, busy]);

  if (!isOpen) return null;

  const sizeClasses = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
    full: 'max-w-full m-4 h-[95vh]',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-stone-950/60 backdrop-blur-sm transition-opacity animate-fade-in"
        onClick={busy ? undefined : onClose}
      />

      {/* Dialog */}
      <div
        ref={panel}
        tabIndex={-1}
        onFocusCapture={event => {
          // A child (e.g. Cancel) can receive autoFocus before the layout effect runs.
          if (!trigger.current && event.relatedTarget instanceof HTMLElement && !event.currentTarget.contains(event.relatedTarget)) {
            trigger.current = event.relatedTarget;
          }
        }}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel || title}
        aria-busy={busy}
        className={cn(
          'relative min-w-0 w-full rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-color)] shadow-2xl z-10 flex flex-col max-h-[90dvh] animate-scale-in overflow-hidden',
          sizeClasses[size],
          className
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-2 sm:px-6 sm:py-3 border-b border-[var(--border-subtle)]">
          {title ? (
            <h3 className="min-w-0 [overflow-wrap:anywhere] text-lg font-semibold font-serif text-[var(--text-primary)]">
              {title}
            </h3>
          ) : (
            <div />
          )}
          <button
            type="button"
            disabled={busy}
            aria-label={t('common.close')}
            onClick={onClose}
            className="grid size-11 shrink-0 place-items-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-burgundy-primary/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">{children}</div>

        {/* Footer */}
        {footer && (
          <div className="px-4 sm:px-6 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-muted)]/40 flex flex-wrap items-center justify-end gap-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export default Modal;

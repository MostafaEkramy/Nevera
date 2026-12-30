import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/utils/helpers';

export interface LoadingSpinnerProps {
  message?: string;
  size?: 'sm' | 'md' | 'lg';
  fullScreen?: boolean;
  className?: string;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  message,
  size = 'md',
  fullScreen = false,
  className,
}) => {
  const { t } = useTranslation();
  const [showScreen, setShowScreen] = useState(false);
  useEffect(() => {
    if (!fullScreen) return;
    const timer = window.setTimeout(() => setShowScreen(true), 160);
    return () => window.clearTimeout(timer);
  }, [fullScreen]);
  if (fullScreen && !showScreen) return null;

  const sizeMap = {
    sm: 'w-5 h-5',
    md: 'w-8 h-8',
    lg: 'w-12 h-12',
  };

  const content = (
    <div role="status" className={cn('flex flex-col items-center justify-center gap-3 p-6', className)}>
      <Loader2
        aria-hidden="true"
        className={cn(
          'animate-spin text-burgundy-primary dark:text-burgundy-rose',
          sizeMap[size]
        )}
      />
      {message ? (
        <p className="text-sm font-medium text-[var(--text-muted)] animate-pulse">
          {message}
        </p>
      ) : <span className="sr-only">{t('common.loading')}</span>}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-primary)]/80 backdrop-blur-sm">
        {content}
      </div>
    );
  }

  return content;
};

export default LoadingSpinner;

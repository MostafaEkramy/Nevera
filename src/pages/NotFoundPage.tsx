import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export const NotFoundPage: React.FC = () => {
  const { t } = useTranslation();
  return (
    <div className="min-h-[65vh] flex items-center justify-center px-4 py-10 text-center">
      <div className="max-w-md w-full p-6 sm:p-10 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm flex flex-col items-center gap-4">
        <span dir="ltr" className="font-serif text-6xl font-extrabold text-burgundy-primary dark:text-cream">
          404
        </span>

        <h1 className="font-serif text-2xl font-bold text-[var(--text-primary)]">
          {t('shopUI.missing')}
        </h1>

        <p className="text-sm text-[var(--text-muted)] leading-relaxed">
          {t('shopUI.missingInfo')}
        </p>

        <div className="mt-2 flex flex-wrap justify-center gap-3">
          <Link to="/" className="rounded-xl bg-burgundy-primary text-white px-6 py-3 font-semibold">{t('nav.home')}</Link>
          <Link to="/store" className="rounded-xl border border-burgundy-primary text-burgundy-primary px-6 py-3 font-semibold">{t('nav.store')}</Link>
        </div>
      </div>
    </div>
  );
};

export default NotFoundPage;

import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export const NotFoundPage: React.FC = () => {
  const { t } = useTranslation();
  return (
    <div className="min-h-[75vh] flex items-center justify-center p-6 text-center">
      <div className="max-w-md w-full p-8 sm:p-10 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl flex flex-col items-center gap-4">
        <span className="font-serif text-7xl font-extrabold text-burgundy-primary/20 dark:text-cream/20">
          404
        </span>

        <h1 className="font-serif text-2xl font-bold text-[var(--text-primary)] -mt-4">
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

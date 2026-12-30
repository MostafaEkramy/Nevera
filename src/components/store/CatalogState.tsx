import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, LoaderCircle, RefreshCw, ShoppingBag } from 'lucide-react';

export function CatalogLoading() {
  const { t } = useTranslation();
  return (
    <div role="status" className="flex min-h-36 items-center justify-center gap-3 text-sm text-[var(--text-secondary)]">
      <LoaderCircle className="size-5 motion-safe:animate-spin" aria-hidden="true" />
      {t('common.loading')}
    </div>
  );
}

export function CatalogError({ retry, message }: { retry: () => void; message?: string }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-5 py-4 text-center text-sm">
      <p>{message || t('catalog.unavailable')}</p>
      <button type="button" onClick={retry} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-4 font-semibold text-burgundy-primary hover:bg-blush">
        <RefreshCw className="size-4" aria-hidden="true" />
        {t('common.retry')}
      </button>
    </div>
  );
}

export function CatalogComingSoon() {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col items-center gap-5 rounded-3xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-6 text-center shadow-sm sm:p-8 lg:flex-row lg:gap-7 lg:text-start">
      <div className="grid size-16 shrink-0 place-items-center rounded-full bg-[var(--bg-muted)] text-burgundy-primary ring-1 ring-gold-accent/40">
        <ShoppingBag className="size-7" aria-hidden="true" />
      </div>
      <div className="flex-1">
        <h2 className="font-serif text-2xl font-bold leading-tight text-burgundy-deep sm:text-3xl">{t('store.noProducts')}</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)] lg:mx-0">{t('experience.comingSoon')}</p>
      </div>
      <Link to="/contact" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-3 rounded-xl bg-burgundy-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-burgundy-wine">
        {t('experience.contact')}
        <ArrowRight className="rtl-flip size-4" aria-hidden="true" />
      </Link>
    </section>
  );
}

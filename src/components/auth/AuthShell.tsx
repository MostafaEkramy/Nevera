import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Globe } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

export default function AuthShell({ title, subtitle, wide, children }: {
  title: string;
  subtitle: string;
  wide?: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const { isRTL, toggleLanguage } = useLanguage();
  const link = 'inline-flex min-h-11 items-center rounded-lg px-2 hover:underline focus-visible:outline-2';
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b bg-[var(--bg-surface)]">
        <nav aria-label={t('account.navigation')} className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-burgundy-primary sm:px-6">
          <Link className={link + ' gap-2'} to="/">
            <img src="/nevera-icon.webp" width={44} height={44} alt="NEVERA" />
            {t('nav.home')}
          </Link>
          <button type="button" onClick={toggleLanguage} className={link + ' gap-2 border px-3'} lang={isRTL ? 'en' : 'ar'}>
            <Globe aria-hidden="true" className="size-4" />
            {t(isRTL ? 'common.language.en' : 'common.language.ar')}
          </button>
        </nav>
      </header>
      <main className="flex flex-1 items-center justify-center px-3 py-7 sm:px-6 sm:py-10">
        <div className={`flex w-full min-w-0 ${wide ? 'max-w-xl' : 'max-w-md'} flex-col gap-5 rounded-3xl border bg-[var(--bg-surface)] p-5 text-start shadow-lg sm:p-9`}>
          <div className="text-center">
            <h1 className="font-serif text-2xl font-bold sm:text-3xl">{title}</h1>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">{subtitle}</p>
          </div>
          {children}
        </div>
      </main>
      <footer>
        <nav aria-label={t('account.legal')} className="flex flex-wrap justify-center gap-x-3 px-2 pb-4 text-sm font-semibold text-burgundy-primary">
          <Link to="/privacy" className={link}>{t('footer.privacyPolicy')}</Link>
          <Link to="/terms" className={link}>{t('footer.termsOfService')}</Link>
        </nav>
      </footer>
    </div>
  );
}

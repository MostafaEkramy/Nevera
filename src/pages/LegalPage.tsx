import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

const sections = {
  privacy: [
    ['accounts', 'accountText'], ['consultations', 'consultText'], ['media', 'mediaText'],
    ['verification', 'verificationText'], ['services', 'servicesText'], ['retention', 'retentionText'],
    ['choices', 'choicesText'],
  ],
  terms: [['use', 'useText'], ['orders', 'orderText'], ['consultations', 'disclaimer']],
};

export default function LegalPage({ page }: { page: keyof typeof sections }) {
  const { t } = useTranslation();
  const privacy = page === 'privacy';
  const prefix = privacy ? 'account.privacy.' : 'legal.';
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 text-start sm:px-6">
      <header className="mb-7">
        <h1 className="font-serif text-3xl font-bold sm:text-4xl">
          {t(privacy ? 'footer.privacyPolicy' : 'footer.termsOfService')}
        </h1>
        <p className="mt-4 leading-relaxed text-[var(--text-secondary)]">{t('legal.' + page + 'Intro')}</p>
      </header>
      <div className="space-y-6 rounded-3xl border bg-[var(--bg-surface)] p-6 shadow-sm sm:p-9">
        {sections[page].map(([heading, body]) => (
          <section key={heading}>
            <h2 className="mb-2 font-serif text-xl font-bold text-burgundy-primary">{t(prefix + heading)}</h2>
            <p className="text-sm leading-7 text-[var(--text-secondary)]">{t(prefix + body)}</p>
          </section>
        ))}
        <div className="flex flex-wrap gap-x-6 gap-y-3 border-t pt-5 font-semibold text-burgundy-primary underline underline-offset-4">
          <Link className="inline-flex min-h-11 items-center" to="/contact">{t('nav.contact')}</Link>
          <Link className="inline-flex min-h-11 items-center" to={privacy ? '/terms' : '/privacy'}>{t(privacy ? 'footer.termsOfService' : 'footer.privacyPolicy')}</Link>
        </div>
      </div>
    </article>
  );
}

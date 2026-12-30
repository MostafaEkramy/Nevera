import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, PhoneCall } from 'lucide-react';

export const CTASection: React.FC = () => {
  const { t } = useTranslation();

  return (
    <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto mb-10 w-full">
      <div className="relative rounded-[2.25rem] overflow-hidden bg-gradient-to-br from-burgundy-deep via-burgundy-primary to-burgundy-wine text-white p-9 sm:p-16 text-center shadow-2xl border border-white/10">
        {/* Subtle decorative rings */}
        <div className="absolute -top-24 -end-24 w-72 h-72 rounded-full bg-white/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -start-24 w-72 h-72 rounded-full bg-burgundy-rose/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-2xl mx-auto flex flex-col items-center gap-6">
          <h2 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-cream leading-[1.15]">
            {t('home.cta.title')}
          </h2>
          <p className="text-sm sm:text-base text-blush/90 leading-relaxed max-w-xl">
            {t('home.cta.subtitle')}
          </p>
          <div className="pt-2 flex flex-col sm:flex-row sm:flex-wrap items-center gap-4 w-full justify-center">
            <Link to="/store" className="btn-cream inline-flex w-full sm:w-auto min-h-12 items-center justify-center gap-2.5 rounded-2xl font-bold px-8 py-3 shadow-xl">
              {t('home.cta.button')}
              <ArrowRight className="size-4 shrink-0 rtl-flip" aria-hidden="true" />
            </Link>
            <Link to="/consultation" className="inline-flex w-full sm:w-auto min-h-12 items-center justify-center gap-2.5 rounded-2xl border-2 border-white/35 text-cream hover:bg-white/10 font-semibold px-7 py-2.5">
              <PhoneCall className="size-4 shrink-0" aria-hidden="true" />
              {t('home.hero.consultCta')}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};

export default CTASection;

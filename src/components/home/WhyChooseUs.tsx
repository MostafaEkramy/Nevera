import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Stethoscope, ShieldCheck, Sparkles, Truck, Globe2, HeartHandshake, ArrowUpRight } from 'lucide-react';

export const WhyChooseUs: React.FC = () => {
  const { t } = useTranslation();

  return (
    <section className="py-20 sm:py-28 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12 text-start">
        <div className="space-y-3 max-w-2xl">
          <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-burgundy-muted dark:text-burgundy-rose">
            <span className="h-px w-8 bg-burgundy-rose" />
            The NEVERA Standard
          </span>
          <h2 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-bold text-[var(--text-primary)] tracking-tight leading-[1.05]">
            {t('home.features.title')}
          </h2>
        </div>
        <p className="text-sm sm:text-base text-[var(--text-muted)] max-w-sm lg:text-end">
          Where clinical pharmacology meets timeless Egyptian skincare
        </p>
      </div>

      {/* Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-6 gap-4 sm:gap-5 text-start">
        {/* Large feature: Expert consultations */}
        <Link
          to="/consultation"
          className="group md:col-span-4 md:row-span-2 relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-burgundy-deep via-burgundy-primary to-burgundy-wine p-8 sm:p-10 text-cream flex flex-col justify-between min-h-[320px] shadow-xl"
        >
          <div className="absolute -top-20 -end-20 w-72 h-72 rounded-full bg-white/10 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -start-10 w-72 h-72 rounded-full bg-gold-accent/25 blur-3xl pointer-events-none" />

          <div className="relative flex items-start justify-between">
            <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 flex items-center justify-center">
              <Stethoscope className="w-7 h-7" />
            </div>
            <span className="w-11 h-11 rounded-full bg-white/10 border border-white/20 flex items-center justify-center transition-transform duration-300 group-hover:rotate-45">
              <ArrowUpRight className="w-5 h-5 rtl-flip" />
            </span>
          </div>

          <div className="relative space-y-3 max-w-lg">
            <h3 className="font-serif text-3xl sm:text-4xl font-bold leading-tight">
              {t('home.features.expertConsultations.title')}
            </h3>
            <p className="text-sm sm:text-base text-blush/85 leading-relaxed">
              {t('home.features.expertConsultations.desc')}
            </p>
          </div>
        </Link>

        {/* Premium products */}
        <Link
          to="/store"
          className="group md:col-span-2 relative overflow-hidden rounded-[2rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7 flex flex-col gap-4 hover:border-burgundy-primary/40 hover:-translate-y-1 hover:shadow-xl transition-all duration-300"
        >
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 rounded-2xl bg-blush/60 dark:bg-burgundy-primary/25 text-burgundy-primary dark:text-cream flex items-center justify-center">
              <Sparkles className="w-6 h-6" />
            </div>
            <ArrowUpRight className="w-5 h-5 text-[var(--text-muted)] group-hover:text-burgundy-primary transition-colors rtl-flip" />
          </div>
          <h3 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
            {t('home.features.premiumProducts.title')}
          </h3>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
            {t('home.features.premiumProducts.desc')}
          </p>
        </Link>

        {/* Personalized care */}
        <div className="md:col-span-2 relative overflow-hidden rounded-[2rem] bg-blush/50 dark:bg-burgundy-primary/20 border border-burgundy-rose/30 p-7 flex flex-col gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[var(--bg-surface)] text-burgundy-primary dark:text-cream flex items-center justify-center shadow-sm">
            <HeartHandshake className="w-6 h-6" />
          </div>
          <h3 className="font-serif text-xl font-semibold text-[var(--text-primary)]">
            {t('home.features.personalizedCare.title')}
          </h3>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
            {t('home.features.personalizedCare.desc')}
          </p>
        </div>

        {/* Three compact tiles */}
        {[
          { icon: Truck, title: t('home.features.secureShipping.title'), desc: t('home.features.secureShipping.desc') },
          { icon: Globe2, title: t('home.features.bilingualSupport.title'), desc: t('home.features.bilingualSupport.desc') },
          { icon: ShieldCheck, title: t('home.features.trustedPlatform.title'), desc: t('home.features.trustedPlatform.desc') },
        ].map((item, idx) => {
          const Icon = item.icon;
          return (
            <div
              key={idx}
              className="md:col-span-2 rounded-[2rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7 flex items-start gap-4 hover:border-burgundy-primary/40 hover:shadow-lg transition-all duration-300"
            >
              <div className="w-11 h-11 rounded-xl bg-burgundy-primary/10 dark:bg-burgundy-rose/15 text-burgundy-primary dark:text-burgundy-rose flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-serif text-base font-semibold text-[var(--text-primary)]">{item.title}</h3>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">{item.desc}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default WhyChooseUs;

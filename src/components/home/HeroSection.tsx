import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Sparkles, ArrowRight, PhoneCall } from 'lucide-react';

export const HeroSection: React.FC = () => {
  const { t } = useTranslation();

  return (
    <section className="relative min-h-[calc(100vh-5rem)] flex items-center overflow-hidden pt-10 pb-16 sm:py-20 px-4 sm:px-6 lg:px-8">
      {/* Subtle Burgundy & Blush Ambient Gradient Mesh */}
      <div className="absolute inset-0 bg-gradient-to-b from-burgundy-primary/[0.04] via-transparent to-blush/20 dark:from-burgundy-primary/15 dark:via-transparent dark:to-burgundy-deep/30 pointer-events-none" />
      <div className="absolute -top-24 start-1/4 w-72 sm:w-[28rem] h-72 sm:h-[28rem] rounded-full bg-burgundy-primary/15 dark:bg-burgundy-primary/25 blur-3xl pointer-events-none animate-float" />
      <div className="absolute bottom-0 end-1/6 w-72 sm:w-[32rem] h-72 sm:h-[32rem] rounded-full bg-burgundy-wine/10 dark:bg-burgundy-wine/20 blur-3xl pointer-events-none" />

      <div className="relative max-w-6xl mx-auto w-full z-10 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-12 items-center">
        {/* Editorial Copy Column */}
        <div className="order-2 lg:order-1 flex flex-col items-center lg:items-start text-center lg:text-start">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--bg-surface)]/90 dark:bg-burgundy-deep/70 border border-burgundy-primary/25 dark:border-burgundy-rose/30 shadow-sm backdrop-blur-md mb-6">
            <Sparkles className="w-3.5 h-3.5 text-burgundy-primary dark:text-burgundy-rose shrink-0" />
            <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-burgundy-primary dark:text-blush">
              {t('shopUI.hero')}
            </span>
          </div>

          <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.75rem] xl:text-[4.25rem] font-bold tracking-tight text-[var(--text-primary)] leading-[1.12] mb-6">
            <span className="text-gradient-burgundy block">
              {t('home.hero.title')}
            </span>
          </h1>

          <p className="text-base sm:text-lg lg:text-xl text-[var(--text-secondary)] max-w-2xl mb-9 leading-relaxed font-sans">
            {t('home.hero.subtitle')}
          </p>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-center justify-center lg:justify-start gap-4 w-full">
            <Link to="/store" className="inline-flex w-full sm:w-auto min-h-12 items-center justify-center gap-2.5 px-8 py-3 rounded-2xl bg-gradient-to-r from-burgundy-deep via-burgundy-primary to-burgundy-wine text-white shadow-lg shadow-burgundy-primary/25 hover:shadow-xl hover:shadow-burgundy-primary/35 font-semibold transition-shadow">
              {t('home.hero.cta')}
              <ArrowRight className="size-4 shrink-0 rtl-flip" aria-hidden="true" />
            </Link>
            <Link to="/consultation" className="inline-flex w-full sm:w-auto min-h-12 items-center justify-center gap-2.5 px-8 py-2.5 rounded-2xl font-semibold text-burgundy-primary bg-[var(--bg-surface)]/70 dark:bg-burgundy-deep/40 dark:text-cream backdrop-blur-md border-2 border-burgundy-primary/30 hover:border-burgundy-primary transition-colors">
              <PhoneCall className="size-4 shrink-0" aria-hidden="true" />
              {t('home.hero.consultCta')}
            </Link>
          </div>

          {/* Modern Trust Strip */}
          <div className="grid grid-cols-3 gap-2 min-[390px]:gap-4 sm:gap-8 mt-12 pt-8 border-t border-[var(--border-subtle)] w-full max-w-xl">
            <div className="flex flex-col items-center lg:items-start gap-1">
              <span className="font-serif font-bold text-base min-[390px]:text-xl sm:text-2xl text-burgundy-primary dark:text-cream">{t('shopUI.voice')}</span>
              <span className="text-[11px] sm:text-xs text-[var(--text-muted)]">{t('shopUI.pharmacists')}</span>
            </div>
            <div className="flex flex-col items-center lg:items-start gap-1 border-s border-[var(--border-subtle)] ps-2 min-[390px]:ps-4 sm:ps-8">
              <span className="font-serif font-bold text-base min-[390px]:text-xl sm:text-2xl text-burgundy-primary dark:text-cream">{t('shopUI.curated')}</span>
              <span className="text-[11px] sm:text-xs text-[var(--text-muted)]">{t('shopUI.formulas')}</span>
            </div>
            <div className="flex flex-col items-center lg:items-start gap-1 border-s border-[var(--border-subtle)] ps-2 min-[390px]:ps-4 sm:ps-8">
              <span className="font-serif font-bold text-base min-[390px]:text-xl sm:text-2xl text-burgundy-primary dark:text-cream">{t('shopUI.bilingual')}</span>
              <span className="text-[11px] sm:text-xs text-[var(--text-muted)]">{t('shopUI.languages')}</span>
            </div>
          </div>
        </div>

        {/* Visual Showcase Column */}
        <div className="order-1 lg:order-2 flex justify-center">
          <div className="relative w-full max-w-[17rem] sm:max-w-[22rem] lg:max-w-[25rem]">
            {/* Soft Burgundy Aura */}
            <div className="absolute -inset-4 rounded-[2.75rem] bg-gradient-to-tr from-burgundy-deep/25 via-burgundy-primary/15 to-blush/35 dark:from-burgundy-primary/30 dark:via-burgundy-wine/20 dark:to-burgundy-rose/15 blur-2xl pointer-events-none" />

            <div className="relative rounded-[2.5rem] p-2 bg-gradient-to-br from-burgundy-deep via-burgundy-primary to-gold-accent/80 shadow-2xl">
              <div className="rounded-[2.05rem] overflow-hidden bg-[#FDEAF4] aspect-square ring-1 ring-white/40">
                <img
                  src="/nevera.webp" width={800} height={800} fetchPriority="high" alt="NEVERA"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;

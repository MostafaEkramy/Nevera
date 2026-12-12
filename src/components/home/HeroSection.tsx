import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Sparkles, ArrowRight, Video, ShieldCheck, CheckCircle2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import logoImg from '@/assets/logo.jpg';

export const HeroSection: React.FC = () => {
  const { t } = useTranslation();

  return (
    <section className="relative min-h-[calc(100vh-5rem)] flex items-center overflow-hidden pt-10 pb-16 sm:py-20 px-4 sm:px-6 lg:px-8">
      {/* Subtle Burgundy & Blush Ambient Gradient Mesh */}
      <div className="absolute inset-0 bg-gradient-to-b from-burgundy-primary/[0.04] via-transparent to-blush/20 dark:from-burgundy-primary/15 dark:via-transparent dark:to-burgundy-deep/30 pointer-events-none" />
      <div className="absolute -top-24 start-1/4 w-72 sm:w-[28rem] h-72 sm:h-[28rem] rounded-full bg-burgundy-primary/15 dark:bg-burgundy-primary/25 blur-3xl pointer-events-none animate-float" />
      <div className="absolute bottom-0 end-1/6 w-72 sm:w-[32rem] h-72 sm:h-[32rem] rounded-full bg-burgundy-wine/10 dark:bg-burgundy-wine/20 blur-3xl pointer-events-none" />

      <div className="relative max-w-7xl mx-auto w-full z-10 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
        {/* Editorial Copy Column */}
        <div className="lg:col-span-7 flex flex-col items-center lg:items-start text-center lg:text-start">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--bg-surface)]/90 dark:bg-burgundy-deep/70 border border-burgundy-primary/25 dark:border-burgundy-rose/30 shadow-sm backdrop-blur-md mb-6">
            <Sparkles className="w-3.5 h-3.5 text-burgundy-primary dark:text-burgundy-rose shrink-0" />
            <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-burgundy-primary dark:text-blush">
              NEVERA • Clinical Haute Beauty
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

          <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
            <Link to="/store" className="w-full sm:w-auto">
              <Button
                size="lg"
                variant="primary"
                icon={ArrowRight}
                iconPosition="end"
                fullWidth
                className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-burgundy-deep via-burgundy-primary to-burgundy-wine shadow-lg shadow-burgundy-primary/25 hover:shadow-xl hover:shadow-burgundy-primary/35 font-semibold"
              >
                {t('home.hero.cta')}
              </Button>
            </Link>

            <Link to="/consultation" className="w-full sm:w-auto">
              <Button
                size="lg"
                variant="outline"
                icon={Video}
                fullWidth
                className="px-8 py-3.5 rounded-2xl font-semibold bg-[var(--bg-surface)]/70 dark:bg-burgundy-deep/40 backdrop-blur-md border-burgundy-primary/30 hover:border-burgundy-primary"
              >
                {t('home.hero.consultCta')}
              </Button>
            </Link>
          </div>

          {/* Modern Trust Strip */}
          <div className="grid grid-cols-3 gap-4 sm:gap-8 mt-12 pt-8 border-t border-[var(--border-subtle)] w-full max-w-xl">
            <div className="flex flex-col items-center lg:items-start gap-1">
              <span className="font-serif font-bold text-xl sm:text-2xl text-burgundy-primary dark:text-cream">100%</span>
              <span className="text-[11px] sm:text-xs text-[var(--text-muted)]">Licensed Pharmacists</span>
            </div>
            <div className="flex flex-col items-center lg:items-start gap-1 border-s border-[var(--border-subtle)] ps-4 sm:ps-8">
              <span className="font-serif font-bold text-xl sm:text-2xl text-burgundy-primary dark:text-cream">Authentic</span>
              <span className="text-[11px] sm:text-xs text-[var(--text-muted)]">Curated Formulations</span>
            </div>
            <div className="flex flex-col items-center lg:items-start gap-1 border-s border-[var(--border-subtle)] ps-4 sm:ps-8">
              <span className="font-serif font-bold text-xl sm:text-2xl text-burgundy-primary dark:text-cream">Bilingual</span>
              <span className="text-[11px] sm:text-xs text-[var(--text-muted)]">English &amp; العربية</span>
            </div>
          </div>
        </div>

        {/* Visual Showcase Column */}
        <div className="lg:col-span-5 flex justify-center lg:justify-end">
          <div className="relative w-full max-w-md">
            {/* Soft Burgundy Aura */}
            <div className="absolute -inset-4 rounded-[2.5rem] bg-gradient-to-tr from-burgundy-deep/25 via-burgundy-primary/15 to-blush/35 dark:from-burgundy-primary/30 dark:via-burgundy-wine/20 dark:to-burgundy-rose/15 blur-2xl pointer-events-none" />

            <div className="relative rounded-[2.25rem] border border-burgundy-primary/20 dark:border-burgundy-rose/25 bg-[var(--bg-surface)]/85 dark:bg-burgundy-deep/70 backdrop-blur-xl p-7 sm:p-9 shadow-2xl flex flex-col items-center text-center gap-6">
              {/* Royal Medallion Frame */}
              <div className="relative group">
                <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-full p-1.5 bg-gradient-to-br from-burgundy-deep via-burgundy-primary to-burgundy-rose shadow-xl transition-transform duration-500 group-hover:scale-105">
                  <div className="w-full h-full rounded-full overflow-hidden bg-cream p-1">
                    <img
                      src={logoImg}
                      alt="NEVERA Logo"
                      className="w-full h-full object-cover rounded-full"
                    />
                  </div>
                </div>
                <span className="absolute -bottom-3 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 px-4 py-1 rounded-full bg-gradient-to-r from-burgundy-deep to-burgundy-primary text-cream text-[10px] font-bold uppercase tracking-[0.2em] shadow-md border border-burgundy-rose/40 whitespace-nowrap">
                  NEVERA Royal Care
                </span>
              </div>

              <div className="pt-2 space-y-2">
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-[var(--text-primary)]">
                  {t('home.consultation.title')}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                  {t('home.consultation.description')}
                </p>
              </div>

              {/* Compact Feature Pills */}
              <div className="w-full grid grid-cols-1 gap-2.5 pt-2 text-start">
                <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[var(--bg-muted)]/70 dark:bg-burgundy-primary/20 border border-[var(--border-subtle)]">
                  <ShieldCheck className="w-4 h-4 text-burgundy-primary dark:text-burgundy-rose shrink-0" />
                  <span className="text-xs font-medium text-[var(--text-primary)]">
                    {t('home.features.expertConsultations.title')}
                  </span>
                </div>
                <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[var(--bg-muted)]/70 dark:bg-burgundy-primary/20 border border-[var(--border-subtle)]">
                  <CheckCircle2 className="w-4 h-4 text-burgundy-primary dark:text-burgundy-rose shrink-0" />
                  <span className="text-xs font-medium text-[var(--text-primary)]">
                    {t('home.features.personalizedCare.title')}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;

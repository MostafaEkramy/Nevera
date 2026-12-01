import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Sparkles, ArrowRight, Video } from 'lucide-react';
import Button from '@/components/ui/Button';
import logoImg from '@/assets/logo.jpg';

export const HeroSection: React.FC = () => {
  const { t } = useTranslation();

  return (
    <section className="relative min-h-[calc(100vh-5rem)] flex items-center justify-center overflow-hidden pt-8 pb-14 sm:py-20 px-4 sm:px-6 lg:px-8">
      {/* Background Luxury Ambient Glows */}
      <div className="absolute top-1/4 start-1/4 w-72 sm:w-96 h-72 sm:h-96 rounded-full bg-burgundy-primary/20 blur-3xl pointer-events-none animate-float" />
      <div className="absolute bottom-1/4 end-1/4 w-72 sm:w-[30rem] h-72 sm:h-[30rem] rounded-full bg-burgundy-wine/15 blur-3xl pointer-events-none" />

      <div className="relative max-w-5xl mx-auto text-center flex flex-col items-center z-10 w-full">
        {/* Brand Emblem / Ancient Egyptian Queen Logo with Burgundy border */}
        <div className="relative mb-6 sm:mb-8 group">
          <div className="w-24 h-24 sm:w-36 sm:h-36 rounded-full overflow-hidden border-4 border-burgundy-primary/40 p-1 bg-cream shadow-2xl transition-transform duration-500 group-hover:scale-105 group-hover:border-burgundy-primary">
            <img
              src={logoImg}
              alt="NEVERA Logo"
              className="w-full h-full object-cover rounded-full"
            />
          </div>
          <div className="absolute -bottom-2 inset-x-0 flex justify-center">
            <span className="px-3 sm:px-3.5 py-0.5 sm:py-1 rounded-full bg-burgundy-primary text-white text-[10px] sm:text-[11px] font-bold uppercase tracking-widest shadow-md flex items-center gap-1.5 border border-burgundy-rose/40 whitespace-nowrap">
              <Sparkles className="w-3 h-3 text-cream shrink-0" />
              <span>Haute Cosmetics</span>
            </span>
          </div>
        </div>

        {/* Strong Headline */}
        <h1 className="font-serif text-3xl sm:text-5xl lg:text-7xl font-bold tracking-tight text-[var(--text-primary)] max-w-4xl leading-[1.15] mb-4 sm:mb-6">
          <span className="text-gradient-burgundy block">
            {t('home.hero.title')}
          </span>
        </h1>

        {/* Descriptive Subtitle */}
        <p className="text-sm sm:text-xl text-[var(--text-secondary)] max-w-2xl mb-8 sm:mb-10 leading-relaxed font-sans px-2">
          {t('home.hero.subtitle')}
        </p>

        {/* Primary & Secondary Call to Actions */}
        <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5 w-full sm:w-auto">
          <Link to="/store" className="w-full sm:w-auto">
            <Button
              size="lg"
              variant="primary"
              icon={ArrowRight}
              iconPosition="end"
              fullWidth
              className="px-8 shadow-lg hover:shadow-xl font-semibold"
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
              className="px-8 font-semibold backdrop-blur-sm"
            >
              {t('home.hero.consultCta')}
            </Button>
          </Link>
        </div>

        {/* Trust Badges Bar */}
        <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-5 sm:gap-12 mt-12 sm:mt-16 pt-8 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)] w-full max-w-xl">
          <div className="flex flex-col items-center gap-1">
            <span className="font-serif font-bold text-lg text-[var(--text-primary)]">100%</span>
            <span>Licensed Pharmacists</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="font-serif font-bold text-lg text-[var(--text-primary)]">Authentic</span>
            <span>Curated Formulations</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="font-serif font-bold text-lg text-[var(--text-primary)]">Bilingual</span>
            <span>English &amp; العربية</span>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;

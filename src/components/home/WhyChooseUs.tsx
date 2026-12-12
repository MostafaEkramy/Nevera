import React from 'react';
import { useTranslation } from 'react-i18next';
import { Award, ShieldCheck, Sparkles, Truck, Globe2, HeartHandshake } from 'lucide-react';

export const WhyChooseUs: React.FC = () => {
  const { t } = useTranslation();

  const features = [
    {
      icon: Award,
      title: t('home.features.expertConsultations.title'),
      desc: t('home.features.expertConsultations.desc'),
    },
    {
      icon: Sparkles,
      title: t('home.features.premiumProducts.title'),
      desc: t('home.features.premiumProducts.desc'),
    },
    {
      icon: HeartHandshake,
      title: t('home.features.personalizedCare.title'),
      desc: t('home.features.personalizedCare.desc'),
    },
    {
      icon: Truck,
      title: t('home.features.secureShipping.title'),
      desc: t('home.features.secureShipping.desc'),
    },
    {
      icon: Globe2,
      title: t('home.features.bilingualSupport.title'),
      desc: t('home.features.bilingualSupport.desc'),
    },
    {
      icon: ShieldCheck,
      title: t('home.features.trustedPlatform.title'),
      desc: t('home.features.trustedPlatform.desc'),
    },
  ];

  return (
    <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      <div className="text-center max-w-3xl mx-auto mb-14 sm:mb-16 space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-burgundy-primary/10 dark:bg-burgundy-rose/15 text-burgundy-primary dark:text-burgundy-rose text-[11px] font-bold uppercase tracking-[0.18em]">
          <Sparkles className="w-3.5 h-3.5" />
          <span>The NEVERA Standard</span>
        </div>
        <h2 className="font-serif text-3xl sm:text-5xl font-bold text-[var(--text-primary)] tracking-tight">
          {t('home.features.title')}
        </h2>
        <p className="text-sm sm:text-base text-[var(--text-secondary)] font-sans">
          Where clinical pharmacology meets timeless Egyptian skincare
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 text-start">
        {features.map((feat, idx) => {
          const Icon = feat.icon;
          return (
            <div
              key={idx}
              className="group relative overflow-hidden p-7 sm:p-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm hover:shadow-xl hover:border-burgundy-primary/40 hover:-translate-y-1 transition-all duration-300 flex flex-col gap-4"
            >
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-burgundy-deep via-burgundy-primary to-burgundy-rose opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-burgundy-primary/15 to-blush/40 dark:from-burgundy-primary/30 dark:to-burgundy-wine/20 text-burgundy-primary dark:text-cream flex items-center justify-center shrink-0 ring-1 ring-burgundy-primary/15">
                <Icon className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
                {feat.title}
              </h3>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                {feat.desc}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default WhyChooseUs;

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
    <section className="py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div className="text-center max-w-3xl mx-auto mb-16">
        <h2 className="font-serif text-3xl sm:text-5xl font-bold text-[var(--text-primary)] mb-4">
          {t('home.features.title')}
        </h2>
        <p className="text-sm sm:text-base text-[var(--text-secondary)] font-sans">
          Where clinical pharmacology meets timeless Egyptian skincare
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 text-start">
        {features.map((feat, idx) => {
          const Icon = feat.icon;
          return (
            <div
              key={idx}
              className="p-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm hover:shadow-xl hover:border-burgundy-primary/40 hover:-translate-y-1 transition-all duration-300 flex flex-col gap-4"
            >
              <div className="w-12 h-12 rounded-2xl bg-burgundy-primary/10 text-burgundy-primary dark:text-cream flex items-center justify-center shrink-0">
                <Icon className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)]">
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

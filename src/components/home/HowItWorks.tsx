import React from 'react';
import { useTranslation } from 'react-i18next';
import { UserPlus, Sparkles, PhoneCall, PackageCheck } from 'lucide-react';

export const HowItWorks: React.FC = () => {
  const { t } = useTranslation();

  const steps = [
    {
      num: '01',
      icon: UserPlus,
      title: t('home.howItWorks.steps.0.title'),
      desc: t('home.howItWorks.steps.0.desc'),
    },
    {
      num: '02',
      icon: Sparkles,
      title: t('home.howItWorks.steps.1.title'),
      desc: t('home.howItWorks.steps.1.desc'),
    },
    {
      num: '03',
      icon: PhoneCall,
      title: t('home.howItWorks.steps.2.title'),
      desc: t('home.howItWorks.steps.2.desc'),
    },
    {
      num: '04',
      icon: PackageCheck,
      title: t('home.howItWorks.steps.3.title'),
      desc: t('home.howItWorks.steps.3.desc'),
    },
  ];

  return (
    <section className="py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div className="text-center max-w-3xl mx-auto mb-20">
        <h2 className="font-serif text-3xl sm:text-5xl font-bold text-[var(--text-primary)] mb-4">
          {t('home.howItWorks.title')}
        </h2>
        <p className="text-sm sm:text-base text-[var(--text-secondary)] font-sans">
          Four effortless steps to healthy, radiant skin guided by licensed professionals
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 relative text-start">
        {steps.map((st, idx) => {
          const Icon = st.icon;
          return (
            <div
              key={idx}
              className="relative p-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col gap-4 shadow-sm hover:border-burgundy-primary/40 transition-all duration-300"
            >
              <div className="flex items-center justify-between">
                <span className="font-serif text-3xl font-extrabold text-burgundy-primary/20 dark:text-cream/20">
                  {st.num}
                </span>
                <div className="w-10 h-10 rounded-xl bg-burgundy-primary/10 text-burgundy-primary dark:text-cream flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <h3 className="font-serif text-base font-semibold text-[var(--text-primary)]">
                {st.title}
              </h3>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                {st.desc}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default HowItWorks;

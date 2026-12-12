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
    <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 bg-[var(--bg-muted)]/35 border-y border-[var(--border-subtle)] w-full">
      <div className="max-w-7xl mx-auto">
        <div className="text-center max-w-3xl mx-auto mb-16 sm:mb-20 space-y-3">
          <h2 className="font-serif text-3xl sm:text-5xl font-bold text-[var(--text-primary)] tracking-tight">
            {t('home.howItWorks.title')}
          </h2>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] font-sans">
            Four effortless steps to healthy, radiant skin guided by licensed professionals
          </p>
        </div>

        <div className="relative">
          {/* Desktop timeline connector */}
          <div className="hidden lg:block absolute top-11 inset-x-12 h-0.5 bg-gradient-to-r from-burgundy-rose/20 via-burgundy-primary/40 to-burgundy-rose/20 pointer-events-none" />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8 relative text-start">
            {steps.map((st, idx) => {
              const Icon = st.icon;
              return (
                <div
                  key={idx}
                  className="group relative p-7 sm:p-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col gap-4 shadow-sm hover:shadow-lg hover:border-burgundy-primary/40 hover:-translate-y-1 transition-all duration-300"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-gradient-to-br from-burgundy-deep via-burgundy-primary to-burgundy-wine text-cream font-serif text-sm font-bold shadow-md">
                      {st.num}
                    </span>
                    <div className="w-10 h-10 rounded-xl bg-burgundy-primary/10 dark:bg-burgundy-rose/15 text-burgundy-primary dark:text-burgundy-rose flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                  </div>
                  <h3 className="font-serif text-base sm:text-lg font-semibold text-[var(--text-primary)] pt-1">
                    {st.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                    {st.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

export default HowItWorks;

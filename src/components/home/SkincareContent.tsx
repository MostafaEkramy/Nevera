import React from 'react';
import { useTranslation } from 'react-i18next';
import { BookOpen, Sparkles, Sun, CheckCircle } from 'lucide-react';

export const SkincareContent: React.FC = () => {
  const { t } = useTranslation();

  const tips = [
    {
      icon: Sparkles,
      title: t('home.skincareContent.tips.0.title'),
      desc: t('home.skincareContent.tips.0.desc'),
    },
    {
      icon: CheckCircle,
      title: t('home.skincareContent.tips.1.title'),
      desc: t('home.skincareContent.tips.1.desc'),
    },
    {
      icon: Sun,
      title: t('home.skincareContent.tips.2.title'),
      desc: t('home.skincareContent.tips.2.desc'),
    },
  ];

  return (
    <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-burgundy-primary dark:text-cream justify-center mb-3">
        <BookOpen className="w-3.5 h-3.5" />
        <span>Clinical Insights</span>
      </div>

      <h2 className="font-serif text-3xl sm:text-4xl font-bold text-center text-[var(--text-primary)] mb-14">
        {t('home.skincareContent.title')}
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-start">
        {tips.map((tip, idx) => {
          const Icon = tip.icon;
          return (
            <div
              key={idx}
              className="p-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-burgundy-primary/40 transition-all flex flex-col gap-4 shadow-sm"
            >
              <div className="w-10 h-10 rounded-xl bg-burgundy-primary/10 text-burgundy-primary dark:text-cream flex items-center justify-center">
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="font-serif text-base font-semibold text-[var(--text-primary)]">
                {tip.title}
              </h3>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                {tip.desc}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default SkincareContent;

import React from 'react';
import { useTranslation } from 'react-i18next';
import { BookOpen, Sparkles, Sun, CheckCircle } from 'lucide-react';

export const SkincareContent: React.FC = () => {
  const { t } = useTranslation();

  const tips = [
    {
      icon: Sparkles,
      tag: '01 • Ritual',
      title: t('home.skincareContent.tips.0.title'),
      desc: t('home.skincareContent.tips.0.desc'),
    },
    {
      icon: CheckCircle,
      tag: '02 • Science',
      title: t('home.skincareContent.tips.1.title'),
      desc: t('home.skincareContent.tips.1.desc'),
    },
    {
      icon: Sun,
      tag: '03 • Protection',
      title: t('home.skincareContent.tips.2.title'),
      desc: t('home.skincareContent.tips.2.desc'),
    },
  ];

  return (
    <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      <div className="text-center max-w-2xl mx-auto mb-14 space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-burgundy-primary/10 dark:bg-burgundy-rose/15 text-xs font-bold uppercase tracking-[0.18em] text-burgundy-primary dark:text-burgundy-rose">
          <BookOpen className="w-3.5 h-3.5" />
          <span>Clinical Insights</span>
        </div>

        <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-[var(--text-primary)] tracking-tight">
          {t('home.skincareContent.title')}
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 text-start">
        {tips.map((tip, idx) => {
          const Icon = tip.icon;
          return (
            <div
              key={idx}
              className="group relative overflow-hidden p-7 sm:p-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-burgundy-primary/40 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col gap-4 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-burgundy-primary/15 to-blush/35 dark:from-burgundy-primary/30 dark:to-burgundy-wine/20 text-burgundy-primary dark:text-cream flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-widest text-burgundy-muted dark:text-burgundy-rose">
                  {tip.tag}
                </span>
              </div>
              <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)]">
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

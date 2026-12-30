import React from 'react';
import { useTranslation } from 'react-i18next';
import { Sparkles, Sun, CheckCircle } from 'lucide-react';

export const SkincareContent: React.FC = () => {
  const { t } = useTranslation();

  const tips = [
    { icon: Sparkles, num: '01', title: t('home.skincareContent.tips.0.title'), desc: t('home.skincareContent.tips.0.desc') },
    { icon: CheckCircle, num: '02', title: t('home.skincareContent.tips.1.title'), desc: t('home.skincareContent.tips.1.desc') },
    { icon: Sun, num: '03', title: t('home.skincareContent.tips.2.title'), desc: t('home.skincareContent.tips.2.desc') },
  ];

  return (
    <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start text-start">
        <div className="lg:col-span-4 lg:sticky lg:top-28 space-y-4">
          <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-burgundy-muted dark:text-burgundy-rose">
            <span className="h-px w-8 bg-burgundy-rose" />
            {t('storefront.clinical')}
          </span>
          <h2 className="font-serif text-4xl sm:text-5xl font-bold text-[var(--text-primary)] tracking-tight leading-[1.05]">
            {t('home.skincareContent.title')}
          </h2>
        </div>

        <div className="lg:col-span-8 flex flex-col divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
          {tips.map((tip) => {
            const Icon = tip.icon;
            return (
              <div
                key={tip.num}
                className="group py-7 sm:py-8 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-8 transition-colors"
              >
                <span className="font-serif text-4xl sm:text-5xl font-bold text-burgundy-rose/50 group-hover:text-burgundy-primary dark:group-hover:text-cream transition-colors w-20 shrink-0">
                  {tip.num}
                </span>
                <div className="flex-1 space-y-1.5">
                  <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[var(--text-primary)]">
                    {tip.title}
                  </h3>
                  <p className="text-sm text-[var(--text-muted)] leading-relaxed max-w-xl">
                    {tip.desc}
                  </p>
                </div>
                <div className="hidden sm:flex w-12 h-12 rounded-full border border-[var(--border-color)] text-burgundy-primary dark:text-burgundy-rose items-center justify-center group-hover:bg-burgundy-primary group-hover:text-cream group-hover:border-burgundy-primary transition-all duration-300 shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default SkincareContent;

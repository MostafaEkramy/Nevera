import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getBrands } from '@/services/products';
import type { Brand } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';

export const PopularBrands: React.FC = () => {
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const [brands, setBrands] = useState<Brand[]>([]);

  useEffect(() => {
    getBrands().then(setBrands);
  }, []);

  return (
    <section className="py-16 border-y border-[var(--border-subtle)] bg-[var(--bg-muted)]/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <p className="text-xs font-bold uppercase tracking-widest text-burgundy-muted dark:text-burgundy-rose mb-8">
          {t('home.brands.title')}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-12">
          {brands.map((brand) => (
            <div
              key={brand.id}
              className="px-6 py-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-sm hover:border-burgundy-primary/40 hover:scale-105 transition-all duration-300 flex items-center gap-3"
            >
              <div className="w-8 h-8 rounded-full overflow-hidden bg-stone-100 dark:bg-stone-800 shrink-0">
                <img
                  src={brand.logo}
                  alt={brand.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <span className="font-serif text-sm font-semibold text-[var(--text-primary)]">
                {isRTL && brand.nameAr ? brand.nameAr : brand.name}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default PopularBrands;

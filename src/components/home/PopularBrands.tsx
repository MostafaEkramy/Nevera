import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { publicBrands } from '@/services/products';
import type { Brand } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';

export const PopularBrands: React.FC = () => {
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const [brands, setBrands] = useState<Brand[]>([]);

  useEffect(() => {
    publicBrands().then(setBrands);
  }, []);

  if (brands.length === 0) return null;

  return (
    <section className="py-12 sm:py-14 border-y border-[var(--border-subtle)] bg-gradient-to-r from-[var(--bg-muted)]/40 via-[var(--bg-surface)] to-[var(--bg-muted)]/40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <div className="inline-flex items-center gap-3 mb-7">
          <span className="h-px w-8 bg-burgundy-rose/60" />
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-burgundy-muted dark:text-burgundy-rose">
            {t('home.brands.title')}
          </p>
          <span className="h-px w-8 bg-burgundy-rose/60" />
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
          {brands.map((brand) => (
            <div
              key={brand.id}
              className="group px-5 py-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-sm hover:shadow-md hover:border-burgundy-primary/40 hover:-translate-y-0.5 transition-all duration-300 flex items-center gap-3"
            >
              <div className="w-9 h-9 rounded-full overflow-hidden bg-[var(--bg-muted)] ring-2 ring-burgundy-primary/15 group-hover:ring-burgundy-primary/40 transition-all shrink-0">
                <img
                  src={brand.logo}
                  alt={brand.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <span className="font-serif text-sm font-semibold text-[var(--text-primary)] tracking-wide">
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

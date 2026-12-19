import React from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronUp, Filter, RotateCcw } from 'lucide-react';
import { normalizePriceInput, stepPrice } from '@/utils/priceInput';
import type { Category, Brand } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';

export interface ProductFiltersProps {
  categories: Category[];
  brands: Brand[];
  selectedCategory: string;
  selectedBrand: string;
  minPrice: string;
  maxPrice: string;
  onCategoryChange: (catId: string) => void;
  onBrandChange: (brandId: string) => void;
  onMinPriceChange: (val: string) => void;
  onMaxPriceChange: (val: string) => void;
  onResetFilters: () => void;
  className?: string;
}

interface PriceInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

function PriceInput({ label, value, onChange }: PriceInputProps) {
  const { t } = useTranslation();
  const id = React.useId();
  const changeBy = (direction: 1 | -1) => onChange(stepPrice(value, direction));

  // A native number input can localize the rendered digits after a spin.
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">{label}</label>
      <div dir="ltr" className="flex items-center rounded-xl border bg-[var(--bg-surface)] text-[var(--text-primary)] focus-within:ring-2 focus-within:ring-burgundy-primary">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          role="spinbutton"
          aria-valuemin={0}
          aria-valuenow={value === '' ? undefined : Number(value)}
          value={value}
          onChange={e => {
            const next = normalizePriceInput(e.currentTarget.value);
            if (next !== null) onChange(next);
          }}
          onKeyDown={e => {
            if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
            e.preventDefault();
            changeBy(e.key === 'ArrowUp' ? 1 : -1);
          }}
          className="min-w-0 flex-1 bg-transparent ps-2.5 text-sm tabular-nums outline-none"
        />
        <div className="flex flex-col text-burgundy-primary">
          {([1, -1] as const).map(direction => {
            const Icon = direction === 1 ? ChevronUp : ChevronDown;
            return (
              <button
                key={direction}
                type="button"
                tabIndex={-1}
                aria-controls={id}
                aria-label={t(direction === 1 ? 'store.raisePrice' : 'store.lowerPrice', { label })}
                onClick={() => changeBy(direction)}
                className="grid h-6 w-7 place-items-center rounded-lg hover:bg-blush"
              >
                <Icon className="size-3.5" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export const ProductFilters: React.FC<ProductFiltersProps> = ({
  categories,
  brands,
  selectedCategory,
  selectedBrand,
  minPrice,
  maxPrice,
  onCategoryChange,
  onBrandChange,
  onMinPriceChange,
  onMaxPriceChange,
  onResetFilters,
  className,
}) => {
  const { t } = useTranslation();
  const { isRTL } = useLanguage();

  return (
    <div
      className={`rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 flex flex-col gap-6 text-start ${
        className || ''
      }`}
    >
      <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-2 text-burgundy-primary dark:text-cream">
          <Filter className="w-4 h-4" />
          <h3 className="font-serif text-base font-semibold">{t('store.filters')}</h3>
        </div>
        <button
          onClick={onResetFilters}
          className="text-xs text-[var(--text-muted)] hover:text-burgundy-primary flex items-center gap-1 transition-colors"
        >
          <RotateCcw className="w-3 h-3" />
          <span>{t('store.clearFilters')}</span>
        </button>
      </div>

      {/* Categories Filter */}
      <div className="flex flex-col gap-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
          {t('store.categories')}
        </h4>
        <div className="flex flex-col gap-1.5 max-h-52 overflow-y-auto pe-1">
          <button
            onClick={() => onCategoryChange('')}
            className={`text-xs py-1.5 px-2.5 rounded-lg text-start transition-colors ${
              !selectedCategory
                ? 'bg-burgundy-primary text-white font-medium'
                : 'text-[var(--text-secondary)] hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            {t('store.allCategories')}
          </button>
          {categories.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => onCategoryChange(cat.id)}
                className={`text-xs py-1.5 px-2.5 rounded-lg text-start transition-colors ${
                  isSelected
                    ? 'bg-burgundy-primary text-white font-medium'
                    : 'text-[var(--text-secondary)] hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                {isRTL && cat.nameAr ? cat.nameAr : cat.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Brands Filter */}
      <div className="flex flex-col gap-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
          {t('store.brands')}
        </h4>
        <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto pe-1">
          <button
            onClick={() => onBrandChange('')}
            className={`text-xs py-1.5 px-2.5 rounded-lg text-start transition-colors ${
              !selectedBrand
                ? 'bg-burgundy-primary text-white font-medium'
                : 'text-[var(--text-secondary)] hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            {t('store.allBrands')}
          </button>
          {brands.map((brand) => {
            const isSelected = selectedBrand === brand.id;
            return (
              <button
                key={brand.id}
                onClick={() => onBrandChange(brand.id)}
                className={`text-xs py-1.5 px-2.5 rounded-lg text-start transition-colors ${
                  isSelected
                    ? 'bg-burgundy-primary text-white font-medium'
                    : 'text-[var(--text-secondary)] hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                {isRTL && brand.nameAr ? brand.nameAr : brand.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Price Range Filter */}
      <div className="flex flex-col gap-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
          {t('store.priceRange')}
        </h4>
        <div className="grid grid-cols-2 gap-2">
          <PriceInput label={t('store.minPrice')} value={minPrice} onChange={onMinPriceChange} />
          <PriceInput label={t('store.maxPrice')} value={maxPrice} onChange={onMaxPriceChange} />
        </div>
      </div>
    </div>
  );
};

export default ProductFilters;

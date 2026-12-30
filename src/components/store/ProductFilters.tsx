import { useTranslation } from 'react-i18next';
import { RotateCcw } from 'lucide-react';
import NumericInput from '@/components/ui/NumericInput';
import type { Category, Brand } from '@/types';
import type { PriceRange } from '@/services/catalog';
import { useLanguage } from '@/contexts/LanguageContext';

interface ProductFiltersProps {
  categories: Category[];
  brands: Brand[];
  selectedCategory: string;
  selectedBrand: string;
  minPrice: string;
  maxPrice: string;
  range?: PriceRange | null;
  onCategoryChange: (catId: string) => void;
  onBrandChange: (brandId: string) => void;
  onMinPriceChange: (val: string) => void;
  onMaxPriceChange: (val: string) => void;
  onResetFilters: () => void;
}

export default function ProductFilters({
  categories, brands, selectedCategory, selectedBrand, minPrice, maxPrice, range,
  onCategoryChange, onBrandChange, onMinPriceChange, onMaxPriceChange, onResetFilters,
}: ProductFiltersProps) {
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const fields = [
    { options: categories, label: t('store.categories'), all: t('store.allCategories'), value: selectedCategory, change: onCategoryChange },
    { options: brands, label: t('store.brands'), all: t('store.allBrands'), value: selectedBrand, change: onBrandChange },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-5 text-start">
      {fields.map(({ options, label, all, value, change }) => options.length > 0 && (
        <label key={label} className="flex min-w-0 flex-col gap-2 text-sm font-semibold text-[var(--text-secondary)]">
          {label}
          <select value={value} onChange={event => change(event.target.value)}
            className="h-11 w-full min-w-0 rounded-xl border bg-[var(--bg-surface)] px-2 text-sm font-normal">
            <option value="">{all}</option>
            {options.map(option => (
              <option key={option.id} value={option.id}>
                {isRTL && option.nameAr ? option.nameAr : option.name}
              </option>
            ))}
          </select>
        </label>
      ))}

      {range && (
        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-semibold text-[var(--text-secondary)]">
            {t('store.priceRange')} ({isRTL ? 'ج.م' : 'EGP'})
          </legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <NumericInput label={t('store.minPrice')} value={minPrice} placeholder={String(range.min)} onChange={onMinPriceChange} />
            <NumericInput label={t('store.maxPrice')} value={maxPrice} placeholder={String(range.max)} onChange={onMaxPriceChange} />
          </div>
        </fieldset>
      )}

      <button type="button" onClick={onResetFilters}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--bg-muted)] px-3 text-sm font-medium text-burgundy-primary hover:bg-blush">
        <RotateCcw className="size-4 rtl-flip" aria-hidden="true" />
        {t('store.clearFilters')}
      </button>
    </div>
  );
}

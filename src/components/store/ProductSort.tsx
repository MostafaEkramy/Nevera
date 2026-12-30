import React from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowUpDown } from 'lucide-react';

export type SortOption = 'featured' | 'priceLowHigh' | 'priceHighLow' | 'newest' | 'nameAZ';

export interface ProductSortProps {
  value: SortOption;
  onChange: (val: SortOption) => void;
  className?: string;
}

export const ProductSort: React.FC<ProductSortProps> = ({ value, onChange, className }) => {
  const { t } = useTranslation();

  return (
    <div className={`relative flex items-center ${className || ''}`}>
      <div className="absolute inset-y-0 start-0 ps-3 flex items-center pointer-events-none text-[var(--text-muted)]">
        <ArrowUpDown className="w-3.5 h-3.5" />
      </div>
      <select
        aria-label={t('store.sortBy')}
        value={value}
        onChange={(e) => onChange(e.target.value as SortOption)}
        className="w-full min-w-0 sm:w-auto h-11 ps-8 pe-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-secondary)] text-sm font-medium appearance-none focus-visible:ring-2 focus-visible:ring-burgundy-primary cursor-pointer"
      >
        <option value="featured">{t('store.featured')}</option>
        <option value="priceLowHigh">{t('store.priceLowHigh')}</option>
        <option value="priceHighLow">{t('store.priceHighLow')}</option>
        <option value="newest">{t('store.newest')}</option>
        <option value="nameAZ">{t('store.nameAZ')}</option>
      </select>
    </div>
  );
};

export default ProductSort;

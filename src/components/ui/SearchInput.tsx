import { westernDigits } from '@/utils/digits';
import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Search, X } from 'lucide-react';
import { cn, debounce } from '@/utils/helpers';

export interface SearchInputProps {
  value?: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  className?: string;
  debounceMs?: number;
}

export const SearchInput: React.FC<SearchInputProps> = ({
  value: initialValue = '',
  onChange,
  label,
  placeholder = 'Search...',
  className,
  debounceMs = 300,
}) => {
  const { t } = useTranslation();
  const id = React.useId();
  const [query, setQuery] = useState(initialValue);

  useEffect(() => {
    setQuery(initialValue);
  }, [initialValue]);

  const debouncedOnChange = React.useMemo(
    () => debounce((val: string) => onChange(val), debounceMs),
    [onChange, debounceMs]
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = westernDigits(e.target.value);
    setQuery(val);
    debouncedOnChange(val);
  };

  const handleClear = () => {
    setQuery('');
    onChange('');
  };

  return (
    <div className={cn('w-full max-w-md', className)}>
      <label htmlFor={id} className={label ? 'mb-1.5 block text-start text-xs font-semibold text-[var(--text-secondary)]' : 'sr-only'}>
        {label ?? placeholder}
      </label>
      <div className="relative flex items-center">
        <div className="absolute inset-y-0 start-0 ps-3.5 flex items-center pointer-events-none text-[var(--text-muted)]">
          <Search className="w-4 h-4" />
        </div>
        <input
          type="text"
          id={id}
          value={query}
          onChange={handleChange}
          placeholder={placeholder}
          className="w-full h-11 ps-10 pe-10 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm focus:outline-none focus:ring-2 focus:ring-burgundy-primary/40 focus:border-burgundy-primary transition-all duration-200"
        />
        {query && (
          <button
            type="button"
            aria-label={t('storefront.clearSearch')}
            onClick={handleClear}
            className="absolute inset-y-0 end-0 pe-3 flex items-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};

export default SearchInput;

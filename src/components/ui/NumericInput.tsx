import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { normalizePriceInput, stepPrice } from '@/utils/priceInput';

interface NumericInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  integer?: boolean;
  required?: boolean;
  hideLabel?: boolean;
  placeholder?: string;
}

// Use one text-backed spinbutton so browsers cannot switch the rendered
// numerals to the system locale after stepping or pasting a value.
export default function NumericInput({
  label, value, onChange, integer = false, required = false, hideLabel = false, placeholder,
}: NumericInputProps) {
  const { t } = useTranslation();
  const id = useId();
  const changeBy = (direction: 1 | -1) => onChange(stepPrice(value || placeholder || '', direction));

  return (
    <div className="min-w-0 text-start">
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]'}>
        {label}
        {required && !hideLabel && <span aria-hidden="true" className="ms-1 text-rose-500">*</span>}
      </label>
      <div dir="ltr" className="flex items-center rounded-xl border bg-[var(--bg-surface)] text-[var(--text-primary)] focus-within:ring-2 focus-within:ring-burgundy-primary">
        <input
          id={id}
          type="text"
          dir="ltr"
          lang="en"
          inputMode={integer ? 'numeric' : 'decimal'}
          required={required}
          pattern={integer ? '[0-9]+' : '[0-9]+([.][0-9]*)?'}
          role="spinbutton"
          aria-valuemin={0}
          aria-valuenow={value === '' ? undefined : Number(value)}
          value={value}
          placeholder={placeholder}
          onChange={event => {
            const next = normalizePriceInput(event.currentTarget.value);
            if (next !== null && !(integer && next.includes('.'))) onChange(next);
          }}
          onKeyDown={event => {
            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
            event.preventDefault();
            changeBy(event.key === 'ArrowUp' ? 1 : -1);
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

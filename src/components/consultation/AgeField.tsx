import { useId } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { isValidAge, MAX_AGE, MIN_AGE, normalizeAge, stepAge } from '@/utils/ageInput';

interface AgeFieldProps {
  value: string;
  onChange: (value: string) => void;
}

export default function AgeField({ value, onChange }: AgeFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const invalid = value !== '' && !isValidAge(value);
  const step = (by: 1 | -1) => onChange(stepAge(value, by));
  const buttonClass = 'grid size-11 shrink-0 place-items-center rounded-[10px] bg-cream text-burgundy-primary hover:bg-blush focus-visible:outline-2 focus-visible:outline-burgundy-primary disabled:opacity-40';

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">{t('shopUI.age')}</label>
      <div dir="ltr" className={`flex h-12 items-center rounded-xl border bg-white p-px focus-within:ring-2 focus-within:ring-burgundy-primary/15 ${invalid ? 'border-rose-600' : 'border-[var(--border-color)] focus-within:border-burgundy-primary'}`}>
        <button type="button" aria-label={t('shopUI.lowerAge')} aria-controls={id}
          className={buttonClass} disabled={!value || Number(value) <= MIN_AGE} onClick={() => step(-1)}>
          <Minus aria-hidden="true" className="size-4" />
        </button>
        <input
          id={id} required type="text" inputMode="numeric" lang="en" dir="ltr"
          role="spinbutton" aria-valuemin={MIN_AGE} aria-valuemax={MAX_AGE}
          aria-valuenow={value ? Number(value) : undefined}
          aria-invalid={invalid} aria-describedby={invalid ? id + '-error' : undefined}
          placeholder="1–120" value={value}
          ref={input => { input?.setCustomValidity(invalid ? t('shopUI.ageRange') : ''); }}
          onChange={event => {
            const next = normalizeAge(event.currentTarget.value);
            if (next !== null) onChange(next);
          }}
          onKeyDown={event => {
            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
            event.preventDefault();
            step(event.key === 'ArrowUp' ? 1 : -1);
          }}
          className="h-full min-w-0 flex-1 text-center text-base font-semibold tabular-nums outline-none placeholder:font-normal placeholder:text-[var(--text-muted)]"
        />
        <button type="button" aria-label={t('shopUI.raiseAge')} aria-controls={id}
          className={buttonClass} disabled={Number(value) >= MAX_AGE} onClick={() => step(1)}>
          <Plus aria-hidden="true" className="size-4" />
        </button>
      </div>
      {invalid && <span id={id + '-error'} className="text-xs text-rose-700">{t('shopUI.ageRange')}</span>}
    </div>
  );
}

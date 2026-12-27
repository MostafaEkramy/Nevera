export const MIN_AGE = 1;
export const MAX_AGE = 120;

// Accept both Arabic keyboard layouts, including directional marks from pasted text.
export function normalizeAge(raw: string): string | null {
  const value = raw.trim()
    .replace(/[\u061c\u200e\u200f]/g, '')
    .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 0x06f0));
  if (!/^[0-9]{0,3}$/.test(value)) return null;
  return value.replace(/^0+(?=\d)/, '');
}

export function isValidAge(value: string): boolean {
  return /^[0-9]{1,3}$/.test(value) && Number(value) >= MIN_AGE && Number(value) <= MAX_AGE;
}

export function stepAge(value: string, direction: 1 | -1): string {
  return String(Math.min(MAX_AGE, Math.max(MIN_AGE, Number(value) + direction)));
}

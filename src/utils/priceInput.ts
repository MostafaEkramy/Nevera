// Keep the editable decimal text intact until the store applies its numeric filters.
export function normalizePriceInput(raw: string): string | null {
  const value = raw
    .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[\s٬\u061c\u200e\u200f]/g, '')
    .replace(/[٫,]/g, '.')
    .replace(/^\./, '0.');

  return /^\d*(?:\.\d*)?$/.test(value) && Number(value) <= Number.MAX_SAFE_INTEGER ? value : null;
}

export function stepPrice(value: string, direction: 1 | -1): string {
  const [whole, fraction] = value.split('.');
  const next = Number(whole) + direction;
  if (next < 0) return '0';
  if (!Number.isSafeInteger(next)) return value;
  return fraction ? next + '.' + fraction : String(next);
}

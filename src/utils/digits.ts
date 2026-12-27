// Keep the original punctuation, spaces and international phone prefixes.
export function westernDigits(text: string): string {
  return text.replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) % 16));
}

// Editing a digit in the middle must not jump to the end of a telephone number.
export function normalizeFieldDigits(input: HTMLInputElement | HTMLTextAreaElement) {
  const normalized = westernDigits(input.value);
  if (normalized === input.value) return;
  const { selectionStart, selectionEnd } = input;
  input.value = normalized;
  if (selectionStart !== null && selectionEnd !== null) input.setSelectionRange(selectionStart, selectionEnd);
}

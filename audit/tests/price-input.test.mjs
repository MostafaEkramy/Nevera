import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizePriceInput, stepPrice } from '../../src/utils/priceInput.ts';

test('price inputs keep western digits when typing or pasting in either language', () => {
  for (const [raw, expected] of [
    ['906', '906'], ['٩٠٦', '906'], ['۹۰۶', '906'], ['٤5۶', '456'],
    ['١٬٢٣٤٫٥٠', '1234.50'], ['٣,٥', '3.5'], ['.', '0.'], ['12.', '12.'], ['', ''],
  ]) assert.equal(normalizePriceInput(raw), expected);
  for (const invalid of ['-1', '12.3.4', '1e2', 'free', 'Infinity']) {
    assert.equal(normalizePriceInput(invalid), null);
  }
});

test('stepping changes the whole amount without rounding the fractional digits', () => {
  assert.equal(stepPrice('', 1), '1');
  assert.equal(stepPrice('906', 1), '907');
  assert.equal(stepPrice('906', -1), '905');
  assert.equal(stepPrice('499.90', 1), '500.90');
  assert.equal(stepPrice('0.25', -1), '0');
  assert.equal(stepPrice('0', -1), '0');
});

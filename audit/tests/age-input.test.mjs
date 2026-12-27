import assert from 'node:assert/strict';
import test from 'node:test';
import { isValidAge, normalizeAge, stepAge } from '../../src/utils/ageInput.ts';

test('the intake keeps western digits on both Arabic keyboard layouts and paste', () => {
  for (const [raw, expected] of [
    ['', ''], ['٧', '7'], ['۶۰', '60'], ['١2۰', '120'], ['\u200f٢٥\u061c', '25'], ['007', '7'],
  ]) assert.equal(normalizeAge(raw), expected);
  for (const invalid of ['24.5', '٢٫٥', '1e2', '-9', '25 years', '١٢٣٤']) {
    assert.equal(normalizeAge(invalid), null);
  }
});

test('the patient age matches the integer range in Firestore', () => {
  for (const age of ['1', '25', '99', '100', '120']) assert.ok(isValidAge(age));
  for (const invalid of ['', '0', '121', '3.5', '2e1', '-1', 'NaN']) assert.equal(isValidAge(invalid), false);
});

test('age buttons and arrow keys step by a year within the allowed range', () => {
  assert.equal(stepAge('', 1), '1');
  assert.equal(stepAge('1', -1), '1');
  assert.equal(stepAge('120', 1), '120');
  assert.equal(stepAge(normalizeAge('٩'), 1), '10');
  assert.equal(stepAge(normalizeAge('۹۹'), -1), '98');
});

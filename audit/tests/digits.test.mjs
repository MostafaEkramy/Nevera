import test from 'node:test';
import assert from 'node:assert/strict';
import { westernDigits, normalizeFieldDigits } from '../../src/utils/digits.ts';
import { protectedAccount } from '../../src/utils/adminAccounts.ts';

test('both Arabic digit sets become ASCII without altering text or phone formatting', () => {
  assert.equal(westernDigits('٠١٢٣٤٥٦٧٨٩ ۰۱۲۳۴۵۶۷۸۹'), '0123456789 0123456789');
  assert.equal(westernDigits('طلب ۱٢3 (+٢٠) ١٠-۵'), 'طلب 123 (+20) 10-5');
});

test('editing the middle of a phone number keeps the cursor in place', () => {
  let selection;
  const field = { value: '+2٢0', selectionStart: 3, selectionEnd: 3,
    setSelectionRange: (...range) => { selection = range; } };
  normalizeFieldDigits(field);
  assert.equal(field.value, '+220');
  assert.deepEqual(selection, [3, 3]);
});

test('user management locks the current user, primary address and administrator profiles', () => {
  const user = { uid: 'abc', role: 'customer', email: 'customer@example.test' };
  assert.equal(protectedAccount(user, 'xyz'), false);
  assert.equal(protectedAccount(user, 'abc'), true);
  assert.equal(protectedAccount({ ...user, role: 'admin' }, 'xyz'), true);
  assert.equal(protectedAccount({ ...user, email: ' NeVeRa@gmail.com ' }, 'xyz'), true);
});

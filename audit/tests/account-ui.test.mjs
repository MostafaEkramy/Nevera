import { allowAttempt } from '../../src/components/auth/attempts.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { passwordStrength, signInDestination, SIGNUP_MIN_LENGTH } from '../../src/components/auth/password.ts';

test('new-password guidance accepts long passphrases in English and Arabic and flags simple repetition', () => {
  assert.equal(SIGNUP_MIN_LENGTH, 15);
  assert.equal(passwordStrength('12345678901234'), 'weak');
  assert.equal(passwordStrength('a'.repeat(25)), 'weak');
  assert.equal(passwordStrength('هذا مثال لكلمة مرور طويلة للغاية'), 'strong');
  assert.equal(passwordStrength('example long phrase for unit tests'), 'strong');
  assert.equal(passwordStrength('abcdefghi012345'), 'fair');
});

test('post-login destinations are limited to local paths', () => {
  for (const path of ['/checkout', '/cart', '/consultation', '/orders/example-ID_2']) {
    assert.equal(signInDestination(path), path);
  }
  for (const path of ['//example.invalid', '/\\example.invalid', '/%2Fexternal', '/\n/external', 'https://example.invalid/', {}, null]) {
    assert.equal(signInDestination(path), '/');
  }
});

test('sign-in, reset, signup and intake markup preserve privacy and password-manager behavior', () => {
  const page = name => readFileSync(new URL('../../src/pages/' + name + 'Page.tsx', import.meta.url), 'utf8');
  for (const name of ['Login', 'Register', 'ForgotPassword']) {
    assert.match(page(name), /autoComplete="email"/);
    assert.doesNotMatch(page(name), /console\.|wrongPassword|emailInUse|userNotFound/);
  }
  assert.match(page('Login'), /autoComplete="current-password"/);
  assert.equal(page('Register').match(/autoComplete="new-password"/g).length, 2);
  assert.doesNotMatch(page('Register'), /type="file"|wa\.me|location\.assign/);
  assert.match(page('Register'), /verificationMethod: 'contact'/);
  assert.match(page('Consultation'), /if \(!consent[\s\S]+await requestConsultation/);
  assert.match(page('Consultation'), /shareSummary && customerProfile\?\.userId === user.uid/);
});

test('local account form guard limits repeated submissions independently and expires', () => {
  for (const [action, count] of [['register', 3], ['reset', 3], ['login', 8]]) {
    for (let i = 0; i < count; i++) assert.ok(allowAttempt(action, i));
    assert.equal(allowAttempt(action, 59_999), false);
    assert.ok(allowAttempt(action, 60_000));
  }
});

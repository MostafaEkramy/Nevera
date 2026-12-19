import assert from 'node:assert/strict';
import test from 'node:test';
import { matchPath } from 'react-router-dom';
import { routeCopy } from '../../src/i18n/routes.ts';
import ar from '../../src/i18n/locales/ar.ts';
import en from '../../src/i18n/locales/en.ts';

test('storefront translations have the same keys and describe audio consultations', () => {
  for (const group of ['shopUI', 'legal', 'storefront', 'shopDetail', 'catalog']) {
    assert.deepEqual(Object.keys(ar[group]).sort(), Object.keys(en[group]).sort());
    for (const value of Object.values(ar[group])) {
      assert.doesNotMatch(value.replaceAll('NEVERA', '').replaceAll('{{count}}', ''), /[a-z]/i);
    }
  }
  assert.equal(ar.auth.login.title, 'مرحباً بك');
  assert.doesNotMatch(JSON.stringify(en), /\bvideo\b/i);
  assert.match(en.consultation.description, /live audio consultation with an interactive 3D pharmacist avatar/);
  assert.match(ar.legal.disclaimer, /طبيب أمراض جلدية/);
  assert.match(en.legal.disclaimer, /dermatologist/);
});

test('both languages have unique route titles and descriptions', () => {
  for (const lang of ['ar', 'en']) {
    const titles = new Set();
    const descriptions = new Set();
    for (const [path, copy] of Object.entries(routeCopy)) {
      const [title, description] = copy[lang];
      assert.ok(title.trim() && description.trim(), path);
      assert.ok(!titles.has(title), title);
      assert.ok(!descriptions.has(description), description);
      titles.add(title);
      descriptions.add(description);
      if (lang === 'ar') assert.match(title, /\p{Script=Arabic}/u);
    }
  }
});

test('detail and portal paths resolve without falling through to the public 404', () => {
  for (const [url, expected] of [
    ['/store/sku', '/store/:id'], ['/orders/example', '/orders/:id'],
    ['/admin/doctors', '/admin/doctors'], ['/pharmacist/history', '/pharmacist/history'],
    ['/terms', '/terms'], ['/privacy', '/privacy'], ['/wrong-url', '*'],
  ]) {
    assert.equal(Object.keys(routeCopy).find(pattern => matchPath(pattern, url)), expected);
  }
});

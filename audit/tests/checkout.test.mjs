import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import checkout from '../../api/checkout.mjs';
import { checkoutServices } from '../../server/checkoutIdentity.mjs';
import { validateCheckout } from '../../server/checkout.mjs';
import { safeImageSrc } from '../../src/utils/safeImage.ts';

const line = { id: 'sample', quantity: 2, expectedPrice: 12.34 };
const form = {
  requestId: randomUUID(), lines: [line],
  customerInfo: { fullName: 'Test', phone: '01000000000', city: 'Test', address: 'Example' },
};

test('preview and emulator environments cannot use the production checkout identity', t => {
  const env = { ...process.env };
  t.after(() => { process.env = env; });
  process.env.VERCEL_ENV = 'preview';
  process.env.VITE_FIREBASE_PROJECT_ID = 'demo-nevera-verification';
  process.env.FIREBASE_CLIENT_EMAIL = 'checkout@demo-nevera-verification.iam.gserviceaccount.com';
  process.env.GCP_WORKLOAD_IDENTITY_PROVIDER = 'projects/123/locations/global/workloadIdentityPools/demo/providers/local';
  assert.throws(checkoutServices, /identity unavailable/);
  process.env.VERCEL_ENV = 'production';
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
  assert.throws(checkoutServices, /identity unavailable/);
});

test('checkout accepts a price expectation only for comparison and rejects invalid payloads', () => {
  assert.equal(validateCheckout(form).items[0].expectedCents, 1234);
  for (const extra of ['paid', 'total', 'subtotal', 'discount', 'shipping', 'paymentStatus', 'status', 'userId']) {
    assert.throws(() => validateCheckout({ ...form, [extra]: 1 }), { status: 400 });
  }
  for (const change of [{ quantity: 0 }, { quantity: 1.3 }, { quantity: -1 }, { price: 1 }, { expectedPrice: NaN },
    { expectedPrice: 1.111 }, { id: 'a/b' }, { id: '' }]) {
    assert.throws(() => validateCheckout({ ...form, lines: [{ ...line, ...change }] }), { status: 400 });
  }
  for (const change of [{ requestId: 'a' }, { lines: [] }, { lines: [line, line] },
    { customerInfo: { ...form.customerInfo, notes: 'z'.repeat(1001) } }]) {
    assert.throws(() => validateCheckout({ ...form, ...change }), { status: 400 });
  }
});

test('checkout HTTP rejects cross-site and unauthenticated requests before any external calls', async () => {
  const response = { setHeader() {}, status(n) { this.code = n; return this; }, end() {} };
  const json = { 'content-type': 'application/json' };
  for (const [method, headers, status] of [['GET', {}, 405], ['POST', {}, 415],
    ['POST', { ...json, 'sec-fetch-site': 'cross-site' }, 403],
    ['POST', { ...json, 'content-length': '50000' }, 413], ['POST', json, 401]]) {
    await checkout({ method, headers, body: form }, response);
    assert.equal(response.code, status);
  }
});

test('only HTTPS, root-relative and raster data sources pass the image filter', () => {
  for (const src of ['//other.test', '/\\evil.test', 'data:text/html;base64,AAA=', 'data:image/svg+xml;base64,AAAA',
    'http://example.invalid', 'javascript:void(0)', 'https://a:b@invalid', null, {}]) assert.equal(safeImageSrc(src), undefined);
  for (const src of ['/api/product-thumb?id=x', 'https://example.invalid/a.webp', 'data:image/webp;base64,AAAA']) assert.equal(safeImageSrc(src), src);
});

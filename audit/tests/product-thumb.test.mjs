import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import productThumb from '../../api/product-thumb.mjs';

const id = 'a123456789b987654321';
const v = '1780000000000';

async function dataUrl(format, width = 800, height = 400) {
  const bytes = await sharp({ create: { width, height, channels: 3, background: '#772244' } })
    .toFormat(format).toBuffer();
  return `data:image/${format};base64,${bytes.toString('base64')}`;
}

function product(image, active = true) {
  return Response.json({ fields: {
    active: { booleanValue: active },
    images: { arrayValue: { values: [{ stringValue: image }] } },
  } });
}

function mockFirestore(t, fetcher) {
  const previous = process.env.VITE_FIREBASE_PROJECT_ID;
  process.env.VITE_FIREBASE_PROJECT_ID = '  "demo-store" ';
  t.after(() => {
    if (previous === undefined) delete process.env.VITE_FIREBASE_PROJECT_ID;
    else process.env.VITE_FIREBASE_PROJECT_ID = previous;
  });
  return t.mock.method(globalThis, 'fetch', fetcher);
}

async function request(query = { id }, method = 'GET') {
  const res = {
    headers: {},
    setHeader(key, value) { this.headers[key] = value; },
    status(code) { this.code = code; return this; },
    end(body) { this.body = body; },
  };
  await productThumb({ method, query }, res);
  if (res.code !== 200) {
    assert.equal(res.headers['Cache-Control'], 'no-store');
    assert.equal(res.headers['Vercel-CDN-Cache-Control'], undefined);
    assert.equal(res.body, undefined);
  }
  return res;
}

test('fetches only the public product image fields and returns an aspect-preserving WebP', async t => {
  const source = await dataUrl('jpeg');
  const fetcher = mockFirestore(t, () => product(source));
  const { code, headers, body } = await request({ id, v });
  assert.equal(code, 200);
  assert.equal(fetcher.mock.callCount(), 1);
  const [url, options] = fetcher.mock.calls[0].arguments;
  assert.equal(url, `https://firestore.googleapis.com/v1/projects/demo-store/databases/(default)/documents/products/${id}?mask.fieldPaths=images&mask.fieldPaths=active`);
  assert.equal(options.redirect, 'error');
  assert.equal(options.credentials, 'omit');
  assert.equal(options.headers, undefined);
  assert.ok(options.signal instanceof AbortSignal);
  assert.equal(headers['Content-Type'], 'image/webp');
  assert.equal(headers['X-Content-Type-Options'], 'nosniff');
  assert.equal(headers['Cache-Control'], 'public, max-age=3600');
  assert.match(headers['Vercel-CDN-Cache-Control'], /s-maxage=86400/);
  const { width, height, format } = await sharp(body).metadata();
  assert.deepEqual([width, height, format], [360, 180, 'webp']);
});

test('small=1 requests only the saved thumbnail and active flag, never the original gallery', async t => {
  const thumbnail = { stringValue: await dataUrl('webp', 320, 240) };
  const responses = [
    Response.json({ fields: { active: { booleanValue: true }, thumbnail } }),
    Response.json({ fields: { active: { booleanValue: false }, thumbnail } }),
    product(await dataUrl('jpeg')),
  ];
  const fetcher = mockFirestore(t, () => responses.shift());
  const { code, headers, body } = await request({ id, v, small: '1' });
  assert.equal(code, 200);
  assert.match(headers['Vercel-CDN-Cache-Control'], /s-maxage=86400/);
  const { width, height, format } = await sharp(body).metadata();
  assert.deepEqual([width, height, format], [320, 240, 'webp']);
  assert.equal((await request({ id, small: '1' })).code, 404);
  assert.equal((await request({ id, small: '1' })).code, 404);
  assert.equal(fetcher.mock.callCount(), 3);
  for (const call of fetcher.mock.calls) {
    assert.equal(new URL(call.arguments[0]).search, '?mask.fieldPaths=thumbnail&mask.fieldPaths=active');
  }
});

test('PNG and WebP work without enlargement or a version parameter', async t => {
  const sources = [await dataUrl('png', 200, 240), await dataUrl('webp', 200, 240)];
  mockFirestore(t, () => product(sources.shift()));
  for (let i = 0; i < 2; i++) {
    const { code, headers, body } = await request();
    assert.equal(code, 200);
    assert.equal(headers['Cache-Control'], 'public, max-age=300');
    const { width, height, format } = await sharp(body).metadata();
    assert.deepEqual([width, height, format], [200, 240, 'webp']);
  }
});

test('method, parameter and project checks precede any Firestore read', async t => {
  const fetcher = mockFirestore(t, () => new Response('', { status: 500 }));
  const post = await request({ id }, 'POST');
  assert.equal(post.code, 405);
  assert.equal(post.headers.Allow, 'GET');
  for (const query of [{}, { id: '../x' }, { id: id + '0' }, { id: [id, id] },
    { id, small: '0' }, { id, small: ['1'] }, { id, small: 'images' },
    { id, v: 'NaN' }, { id, v: [v] }, { id, url: 'https://example.invalid' }]) {
    assert.equal((await request(query)).code, 400);
  }
  process.env.VITE_FIREBASE_PROJECT_ID = 'invalid/path';
  assert.equal((await request()).code, 503);
  assert.equal(fetcher.mock.callCount(), 0);
});

test('never serves inactive, remote, oversized or malformed product images', async t => {
  const cases = [
    [product(await dataUrl('jpeg'), false), 404],
    [product(undefined), 404],
    [product('https://example.invalid/photo.png'), 415],
    [product('data:image/png;base64,PHN2Zy8+'), 415],
    [product('data:image/jpeg;base64,/9j/'), 422],
    [product('data:image/jpeg;base64,' + 'A'.repeat(1024 * 1024)), 413],
    [product(await dataUrl('png', 4097, 8)), 413],
  ];
  let index = 0;
  const fetcher = mockFirestore(t, () => cases[index++][0]);
  for (const [, status] of cases) assert.equal((await request()).code, status);
  assert.equal(fetcher.mock.callCount(), cases.length);
});

test('upstream failures return uncached empty errors', async t => {
  const responses = [404, 429, 500, 200];
  mockFirestore(t, () => {
    if (!responses.length) throw new DOMException('timeout', 'TimeoutError');
    return new Response('upstream failure', { status: responses.shift() });
  });
  for (const code of [404, 503, 502, 502, 504]) assert.equal((await request()).code, code);
});

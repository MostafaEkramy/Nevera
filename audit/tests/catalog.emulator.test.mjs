// Run alone in an empty demo Firestore emulator, before other suites seed their fixtures.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deleteApp, initializeApp } from 'firebase/app';
import { connectFirestoreEmulator, doc, getFirestore, terminate, writeBatch } from 'firebase/firestore';
import { appModules, localEndpoint } from './firebase-emulator.mjs';

test('bounded public catalog, pagination, full search, detail, caching and invalidation', async t => {
  const endpoint = localEndpoint('FIRESTORE_EMULATOR_HOST');
  const app = initializeApp({ projectId: 'demo-nevera-verification', apiKey: 'test' });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, endpoint.hostname, Number(endpoint.port), { mockUserToken: { sub: 'demo-admin', admin: true } });
  t.after(async () => { await terminate(db); await deleteApp(app); });
  const vite = await appModules(t, app, 'demo-admin');
  const catalog = await vite.ssrLoadModule('/src/services/catalog.ts');
  const products = await vite.ssrLoadModule('/src/services/products.ts');
  assert.equal(await catalog.catalogPriceRange({ products: [], total: 0 }), null);
  assert.equal(await products.readStoreProduct('bad/path'), null);
  const batch = writeBatch(db);
  const id = n => String(n).padStart(20, '0');
  const gallery = 'data:image/jpeg;base64,' + 'a'.repeat(84000);
  for (let n = 0; n <= 28; n++) {
    batch.set(doc(db, 'products', id(n)), {
      active: n !== 0, featured: n % 4 === 0, stock: 4, price: 200 - n, name: 'Product ' + id(n),
      descriptionAr: n === 27 ? 'كريم خاص' : 'عادي', categoryId: n % 2 ? 'odd' : 'even',
      images: [gallery], updatedAt: '2026-01-01T00:00:00Z',
      ...(n === 4 ? { thumbnail: 'data:image/webp;base64,AAAA', imageVersion: '2026-01-01T00:00:00Z' } : {}),
    });
  }
  await batch.commit();
  const calls = [];
  const network = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (!String(url).includes(':runQuery')) return network(url, init);
    assert.equal(new URL(url).origin, endpoint.origin);
    const { structuredQuery: query } = JSON.parse(init.body);
    assert.ok(!query.select.fields.some(f => f.fieldPath === 'images'));
    calls.push(query);
    const response = await network(url, init);
    assert.equal(response.ok, true);
    const body = await response.clone().text();
    assert.ok(!body.includes(gallery), 'gallery omitted by Firestore projection');
    return response;
  });
  const [home, simultaneous] = await Promise.all([catalog.homeProducts(), catalog.homeProducts()]);
  assert.equal(home.length, 6);
  assert.deepEqual(home, simultaneous);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].limit, 6);
  assert.ok(home.every(p => p.featured && p.id !== id(0)));
  assert.match(home[0].images[0], /^data:image\/webp/);
  assert.match(home[1].images[0], /^\/api\/product-thumb\?id=/);
  await catalog.homeProducts();
  assert.equal(calls.length, 1);
  const first = await catalog.storePage({});
  assert.equal(first.total, 28);
  assert.equal(first.products.length, 12);
  assert.equal(first.products.filter(p => p.featured).length, 7);
  const beforeRange = calls.length;
  assert.deepEqual(await catalog.catalogPriceRange(first), { min: 172, max: 199 });
  assert.deepEqual(await catalog.catalogPriceRange(first), { min: 172, max: 199 });
  assert.equal(calls.length, beforeRange + 2);
  for (const query of calls.slice(beforeRange)) {
    assert.equal(query.limit, 1);
    assert.deepEqual(query.select.fields, [{ fieldPath: 'price' }]);
  }
  assert.deepEqual(await catalog.catalogPriceRange({ products: first.products.slice(0, 1), total: 1 }), {
    min: first.products[0].price, max: first.products[0].price,
  });
  assert.equal(calls.length, beforeRange + 2);
  const second = await catalog.storePage({}, first.next);
  const third = await catalog.storePage({}, second.next);
  assert.equal(second.products.length, 12);
  assert.equal(third.products.length, 4);
  assert.equal(third.next, undefined);
  assert.equal(new Set([...first.products, ...second.products, ...third.products].map(p => p.id)).size, 28);
  const related = await catalog.relatedProducts('odd');
  assert.equal(related.length, 5);
  assert.ok(related.every(p => p.categoryId === 'odd'));
  assert.ok(calls.every(q => q.limit > 0 && q.limit <= 12));
  const found = await catalog.storePage({ searchTerm: 'خاص' });
  assert.deepEqual(found.products.map(p => p.id), [id(27)]);
  const count = calls.length;
  const sorted = await catalog.storePage({ sortBy: 'priceLowHigh', maxPrice: 175 });
  assert.equal(sorted.products[0].id, id(28));
  assert.equal(sorted.total, 4);
  assert.equal(calls.length, count);
  assert.ok(!calls.at(-1).select.fields.some(f => f.fieldPath === 'thumbnail'));
  assert.equal((await products.readStoreProduct(id(4))).images[0], gallery);
  assert.equal(await products.readStoreProduct(id(0)), null);
  assert.equal((await catalog.storePage({ maxPrice: 0 })).total, 0);
  await products.updateStock(id(4), 2, 4);
  await assert.rejects(products.updateStock(id(4), 8, 4), /changed/);
  assert.equal((await catalog.homeProducts())[0].stock, 2);
  assert.ok(calls.length > count);
});

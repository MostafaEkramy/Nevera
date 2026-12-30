import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { initializeApp as webApp, deleteApp as deleteWeb } from 'firebase/app';
import { getFirestore as webDb, connectFirestoreEmulator, deleteDoc, updateDoc, getDocFromServer, setDoc, doc, terminate, setLogLevel } from 'firebase/firestore';
import { appModules, localEndpoint } from './firebase-emulator.mjs';
import { placeOrder, validateCheckout } from '../../server/checkout.mjs';

const endpoint = localEndpoint('FIRESTORE_EMULATOR_HOST');
const projectId = 'demo-nevera-verification';
setLogLevel('silent');
const denied = p => assert.rejects(p, { code: 'permission-denied' });

async function checkoutFixture(t) {
  const server = initializeApp({ projectId }, randomUUID());
  const db = getFirestore(server);
  t.after(async () => { await db.terminate(); await deleteApp(server); });
  async function orders(sub, admin) {
    const app = webApp({ projectId, apiKey: 'synthetic' }, randomUUID());
    const client = webDb(app);
    connectFirestoreEmulator(client, endpoint.hostname, Number(endpoint.port), { mockUserToken: { sub, admin } });
    t.after(async () => { await terminate(client); await deleteWeb(app); });
    const modules = await appModules(t, app, sub);
    return modules.ssrLoadModule('/src/services/orders.ts');
  }
  const uid = randomUUID(), operator = randomUUID();
  await db.doc('users/' + uid).set({ uid, role: 'customer', disabled: false });
  const admin = await orders(operator, true);
  async function checkout(...quantities) {
    const products = quantities.map(() => db.doc('products/' + randomUUID()));
    await Promise.all(products.map((product, i) =>
      product.set({ active: true, price: 12, stock: quantities[i], name: 'Test product' })));
    const request = validateCheckout({
      requestId: randomUUID(),
      lines: products.map((product, i) => ({ id: product.id, quantity: quantities[i], expectedPrice: 12 })),
      customerInfo: { fullName: 'Test customer', phone: '00000000000', city: 'Test', address: 'Do not ship' },
    });
    const id = await placeOrder(db, uid, request);
    const stocks = async () => (await db.getAll(...products)).map(p => p.get('stock'));
    assert.deepEqual(await stocks(), quantities.map(() => 0));
    return { id, request, products, stocks };
  }
  return { db, uid, operator, orders, admin, checkout };
}

test('checkout → My Orders → admin delete returns stock once and a retry cannot recreate the order', async t => {
  const { db, uid, operator, orders, admin, checkout } = await checkoutFixture(t);
  const customer = await orders(uid, false);
  const { id, request, stocks } = await checkout(1, 4);
  assert.deepEqual((await customer.getUserOrders(uid)).map(row => row.id), [id]);
  const order = (await admin.getAllOrders()).find(row => row.id === id);
  assert.equal(order?.status, 'pending');
  assert.equal(await admin.deleteOrder(order), 'deleted');
  assert.equal((await db.doc('orders/' + id).get()).exists, false);
  assert.deepEqual(await customer.getUserOrders(uid), []);
  assert.ok(!(await admin.getAllOrders()).some(row => row.id === id));
  const audit = (await db.doc('adminEvents/order-delete-' + id).get()).data();
  assert.equal(audit.actor, operator);
  assert.equal(audit.action, 'order.delete');
  assert.deepEqual(await stocks(), [1, 4]);
  assert.equal(await admin.deleteOrder(order), 'missing');
  // The delete receipt still prevents replay now that stock is available again.
  await assert.rejects(placeOrder(db, uid, request), { status: 409 });
  assert.deepEqual(await stocks(), [1, 4]);
  assert.equal((await db.doc('orders/' + id).get()).exists, false);
});

test('removed products stay absent and hidden ones are replenished when cancelling a shipment', async t => {
  const { admin, checkout } = await checkoutFixture(t);
  const { id, products, stocks } = await checkout(2, 3);
  for (const status of ['confirmed', 'processing', 'shipped']) await admin.updateOrderStatus(id, status);
  await products[0].delete();
  await products[1].update({ active: false });
  assert.equal(await admin.updateOrderStatus(id, 'cancelled', 'shipped'), 'missingProducts');
  assert.deepEqual(await stocks(), [undefined, 3]);
  assert.equal((await products[1].get()).get('active'), false);
  assert.equal(await admin.deleteOrder(await admin.getOrder(id)), 'deleted');
  assert.deepEqual(await stocks(), [undefined, 3]);
});

test('invalid inventory prevents partial changes and duplicate item lines add up correctly', async t => {
  const { db, admin, checkout } = await checkoutFixture(t);
  const { id, products, stocks } = await checkout(2, 4);
  const order = await admin.getOrder(id);
  await products[1].update({ stock: Number.MAX_SAFE_INTEGER });
  await assert.rejects(admin.deleteOrder(order), /invalid-inventory/);
  await assert.rejects(admin.updateOrderStatus(id, 'cancelled'), /invalid-inventory/);
  assert.equal((await admin.getOrder(id)).status, 'pending');
  assert.deepEqual(await stocks(), [0, Number.MAX_SAFE_INTEGER]);
  assert.equal((await db.doc('adminEvents/order-delete-' + id).get()).exists, false);
  await products[1].update({ stock: 0 });
  const line = { ...order.items[1], quantity: 2 };
  await db.doc('orders/' + id).update({ items: [order.items[0], line, line] });
  await admin.updateOrderStatus(id, 'cancelled');
  assert.deepEqual(await stocks(), [2, 4]);
});

test('cancelling adds each reserved quantity to live stock once, even after a later delete', async t => {
  const { admin, checkout } = await checkoutFixture(t);
  const { id, products, stocks } = await checkout(2, 5);
  const stale = await admin.getOrder(id);
  await admin.updateOrderStatus(id, 'confirmed', 'pending');
  assert.equal(await admin.deleteOrder(stale), 'changed');
  assert.deepEqual(await stocks(), [0, 0]);
  await admin.updateOrderStatus(id, 'processing', 'confirmed');
  assert.deepEqual(await stocks(), [0, 0]);
  await products[0].update({ stock: 7, price: 14 });
  await products[1].update({ stock: 3 });
  await admin.updateOrderStatus(id, 'cancelled', 'processing');
  const cancelled = await admin.getOrder(id);
  assert.equal(cancelled.status, 'cancelled');
  assert.deepEqual(await stocks(), [9, 8]);
  assert.equal((await products[0].get()).get('price'), 14);
  await assert.rejects(admin.updateOrderStatus(id, 'cancelled', 'processing'));
  assert.deepEqual(await stocks(), [9, 8]);
  assert.equal(await admin.deleteOrder(cancelled), 'deleted');
  assert.deepEqual(await stocks(), [9, 8]);
});

test('two admins racing cancellation and deletion cannot return the same stock twice', async t => {
  const { admin, orders, checkout } = await checkoutFixture(t);
  const second = await orders(randomUUID(), true);
  const { id, stocks } = await checkout(3);
  const original = await admin.getOrder(id);
  const [cancel, remove] = await Promise.allSettled([
    admin.updateOrderStatus(id, 'cancelled', 'pending'),
    second.deleteOrder(original),
  ]);
  assert.equal(remove.status, 'fulfilled');
  if (remove.value === 'deleted') {
    assert.equal(cancel.status, 'rejected');
    assert.equal(await admin.getOrder(id), null);
  } else {
    assert.equal(remove.value, 'changed');
    assert.equal(cancel.status, 'fulfilled');
    const cancelled = await second.getOrder(id);
    assert.equal(cancelled.status, 'cancelled');
    assert.deepEqual(await stocks(), [3]);
    assert.equal(await second.deleteOrder(cancelled), 'deleted');
  }
  assert.deepEqual(await stocks(), [3]);
});

test('server checkout is atomic, repriced, repeatable and bounded. Web clients cannot modify stock or finance fields', async t => {
  const app = initializeApp({ projectId }, randomUUID());
  const db = getFirestore(app);
  t.after(async () => { await db.terminate(); await deleteApp(app); });
  const uid = randomUUID(), other = randomUUID(), sku = randomUUID();
  const profile = db.doc('users/' + uid), product = db.doc('products/' + sku);
  await profile.set({ role: 'customer', disabled: false, uid });
  await db.doc('users/' + other).set({ role: 'customer', disabled: false, uid: other });
  await product.set({ price: 15.32, stock: 3, active: true, name: 'fixture' });
  const userDb = sub => {
    const app = webApp({ projectId, apiKey: 'synthetic' }, randomUUID());
    const client = webDb(app);
    connectFirestoreEmulator(client, endpoint.hostname, Number(endpoint.port), sub ? { mockUserToken: { sub } } : {});
    t.after(async () => { await terminate(client); await deleteWeb(app); });
    return client;
  };
  const owner = userDb(uid), stranger = userDb(other), guest = userDb();
  const make = (quantity = 1, expectedPrice = 15.32) => validateCheckout({
    requestId: randomUUID(), lines: [{ id: sku, quantity, expectedPrice }],
    customerInfo: { fullName: 'Example', address: 'Test', phone: '01000000000', city: 'Test' },
  });
  await denied(updateDoc(doc(owner, product.path), { stock: 1 }));
  await denied(updateDoc(doc(owner, product.path), { price: 1 }));
  await denied(setDoc(doc(owner, 'orders', randomUUID()), { userId: uid, status: 'pending', total: 1 }));
  await denied(updateDoc(doc(owner, profile.path), { role: 'admin' }));
  await denied(updateDoc(doc(owner, profile.path), { isAdmin: true, isPharmacist: true }));
  await assert.rejects(placeOrder(db, uid, make(1, 1)), { status: 409 });
  const same = make();
  const ids = await Promise.all([placeOrder(db, uid, same), placeOrder(db, uid, same)]);
  assert.equal(ids[0], ids[1]);
  const order = doc(owner, 'orders', ids[0]);
  assert.equal((await getDocFromServer(order)).data().total, 15.32);
  assert.equal((await product.get()).get('stock'), 2);
  await denied(getDocFromServer(doc(guest, order.path)));
  await denied(getDocFromServer(doc(stranger, order.path)));
  for (const data of [{ status: 'shipped' }, { paymentStatus: 'paid' }, { total: 1 }, { discount: 1 }, { userId: other }]) {
    await denied(updateDoc(order, data));
  }
  await denied(deleteDoc(order));
  const race = await Promise.allSettled([placeOrder(db, uid, make(2)), placeOrder(db, other, make(2))]);
  assert.equal(race.filter(x => x.status === 'fulfilled').length, 1);
  assert.equal(race.find(x => x.status === 'rejected').reason.status, 409);
  assert.equal((await product.get()).get('stock'), 0);
  await product.update({ active: false });
  await denied(getDocFromServer(doc(guest, product.path)));
  await product.update({ active: true, stock: 10 });
  await db.doc('checkoutLimits/' + uid).set({ times: Array(5).fill(Date.now()) });
  await assert.rejects(placeOrder(db, uid, make()), { status: 429 });
  await profile.update({ disabled: true });
  await assert.rejects(placeOrder(db, uid, make()), { status: 403 });
  assert.equal((await product.get()).get('stock'), 10);
});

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

test('checkout → My Orders → admin delete removes the record and a retry cannot recreate it', async t => {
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
  const uid = randomUUID(), operator = randomUUID(), sku = randomUUID();
  const customer = await orders(uid, false), admin = await orders(operator, true);
  const product = db.doc('products/' + sku);
  await db.doc('users/' + uid).set({ uid, role: 'customer', disabled: false });
  await product.set({ active: true, price: 12, stock: 1, name: 'Test product' });
  const request = validateCheckout({
    requestId: randomUUID(), lines: [{ id: sku, quantity: 1, expectedPrice: 12 }],
    customerInfo: { fullName: 'Test customer', phone: '00000000000', city: 'Test', address: 'Do not ship' },
  });
  const id = await placeOrder(db, uid, request);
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
  assert.equal((await product.get()).get('stock'), 0);
  // Ensure the replay is refused even with sufficient stock.
  await product.update({ stock: 1 });
  await assert.rejects(placeOrder(db, uid, request), { status: 409 });
  assert.equal((await product.get()).get('stock'), 1);
  assert.equal((await db.doc('orders/' + id).get()).exists, false);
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

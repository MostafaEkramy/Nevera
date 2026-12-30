// firebase emulators:exec --config firebase.emulators.json --only firestore --project demo-nevera-verification "node --test audit/tests/admin-deletion.emulator.test.mjs"
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  connectFirestoreEmulator, deleteDoc, doc, getDocFromServer, getFirestore,
  serverTimestamp, setDoc, setLogLevel, terminate, updateDoc,
} from 'firebase/firestore';
import { appModules, localEndpoint } from './firebase-emulator.mjs';

const endpoint = localEndpoint('FIRESTORE_EMULATOR_HOST');
setLogLevel('silent');

async function client(t, role = 'admin', claims = {}) {
  const uid = randomUUID();
  const app = initializeApp({ projectId: 'demo-nevera-verification', apiKey: 'synthetic' }, uid);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, endpoint.hostname, Number(endpoint.port), role === 'guest' ? {} : {
    mockUserToken: { sub: uid, admin: role === 'admin', ...claims },
  });
  t.after(async () => { await terminate(db); await deleteApp(app); });
  if (role !== 'admin' && role !== 'guest') {
    await setDoc(doc(db, 'users', uid), {
      uid, email: claims.email || 'sample@example.invalid', displayName: 'Example',
      role, disabled: false, phone: '', photoURL: '',
    });
  }
  const vite = await appModules(t, app, uid);
  return { db, uid, service: name => vite.ssrLoadModule('/src/services/' + name + '.ts') };
}

const exists = async ref => (await getDocFromServer(ref)).exists();
const denied = promise => assert.rejects(promise, { code: 'permission-denied' });
const intake = { name: 'Example', age: 30, problem: 'Sample question' };

async function checkAudit(admin, eventId, action, target) {
  const ref = doc(admin.db, 'adminEvents', eventId);
  const entry = (await getDocFromServer(ref)).data();
  assert.deepEqual(Object.keys(entry).sort(), ['action', 'actor', 'at', 'target']);
  assert.equal(entry.action, action);
  assert.equal(entry.actor, admin.uid);
  assert.equal(entry.target, target);
  assert.ok(entry.at.toMillis() > 0);
  return ref;
}

// Seed historical records on the loopback emulator only. An embedded legacy ID
// may differ from the document key, even if new checkouts now validate IDs.
async function seedOrder(userId, productId, status, embeddedId) {
  const id = randomUUID().replaceAll('-', '').slice(0, 20);
  const path = '/v1/projects/demo-nevera-verification/databases/(default)/documents/orders/' + id;
  const now = new Date().toISOString();
  const response = await fetch(new URL(path, endpoint), {
    method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: {
      id: { stringValue: embeddedId ?? id }, userId: { stringValue: userId }, status: { stringValue: status },
      createdAt: { timestampValue: now }, updatedAt: { timestampValue: now },
      subtotal: { integerValue: '20' }, total: { integerValue: '20' },
      customerInfo: { mapValue: { fields: { fullName: { stringValue: 'Example' } } } },
      items: { arrayValue: { values: [{ mapValue: { fields: {
        productId: { stringValue: productId }, quantity: { integerValue: '2' }, price: { integerValue: '10' },
      } } }] } },
    } }),
  });
  assert.equal(response.ok, true);
  return id;
}

test('only admins can delete an order, releasing only its outstanding reservation', async t => {
  const admin = await client(t);
  const owner = await client(t, 'customer');
  const other = await client(t, 'customer');
  const pharmacist = await client(t, 'pharmacist');
  const guest = await client(t, 'guest');
  const api = await admin.service('orders');
  const customer = await owner.service('orders');
  const product = doc(admin.db, 'products', randomUUID());
  await setDoc(product, { active: true, stock: 8 });
  await setDoc(doc(admin.db, 'pharmacistProfiles', pharmacist.uid), {
    userId: pharmacist.uid, status: 'approved', availability: 'offline',
  });
  const keep = await seedOrder(other.uid, product.id, 'pending');
  const kept = doc(admin.db, 'orders', keep);
  const original = (await getDocFromServer(kept)).data();
  const statuses = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
  let expectedStock = 8;
  for (const status of statuses) {
    const id = await seedOrder(owner.uid, product.id, status, status === 'pending' ? keep : undefined);
    const ref = doc(admin.db, 'orders', id);
    const row = (await api.getAllOrders()).find(order => order.id === id);
    assert.equal(row?.status, status);
    assert.equal((await api.getAllOrders(status)).find(order => order.id === id)?.userId, owner.uid);
    assert.equal((await customer.getOrder(id))?.id, id);
    assert.deepEqual((await customer.getUserOrders(owner.uid)).map(order => order.id), [id]);
    if (status === 'pending') {
      const dashboard = await (await admin.service('admin')).getAdminDashboardStats();
      const recent = dashboard.recentOrders.find(item => item.id === id);
      assert.equal(recent?.createdAt, row.createdAt);
      assert.equal(new Date(recent.createdAt).toISOString(), row.createdAt);
      for (const actor of [guest, other, pharmacist]) {
        await denied(getDocFromServer(doc(actor.db, ref.path)));
      }
      for (const actor of [guest, owner, other, pharmacist]) {
        await denied(deleteDoc(doc(actor.db, ref.path)));
      }
      await denied(customer.deleteOrder(row));
      // Both halves must commit atomically, even for an administrator.
      await denied(deleteDoc(ref));
      await denied(setDoc(doc(admin.db, 'adminEvents', 'order-delete-' + id), {
        actor: admin.uid, action: 'order.delete', target: id, at: serverTimestamp(),
      }));
      assert.equal(await exists(ref), true);
    }
    // Legacy rows can lack a checkout fingerprint. Always use the stored
    // quantity even when the screen shows a stale or altered item list.
    assert.equal(await api.deleteOrder({ ...row, items: [] }), 'deleted');
    if (status !== 'delivered' && status !== 'cancelled') expectedStock += 2;
    assert.equal(await exists(ref), false);
    const event = await checkAudit(admin, 'order-delete-' + id, 'order.delete', id);
    if (status === 'pending') {
      for (const actor of [guest, owner, other, pharmacist]) {
        await denied(getDocFromServer(doc(actor.db, event.path)));
      }
      await denied(deleteDoc(event));
      await denied(updateDoc(event, { target: keep }));
    }
    assert.equal((await api.getAllOrders()).some(order => order.id === id), false);
    assert.deepEqual(await customer.getUserOrders(owner.uid), []);
    assert.deepEqual((await getDocFromServer(kept)).data(), original);
    assert.equal((await getDocFromServer(product)).data().stock, expectedStock);
  }
  await deleteDoc(product);
  assert.equal(await api.deleteOrder(await api.getOrder(keep)), 'missingProducts');
  assert.equal(await exists(product), false);
  assert.equal(await exists(kept), false);
});

test('deletion requires fresh confirmation after a status change and only one concurrent delete wins', async t => {
  const first = await client(t);
  const second = await client(t);
  const a = await first.service('orders');
  const b = await second.service('orders');
  const product = doc(first.db, 'products', randomUUID());
  await setDoc(product, { active: true, stock: 0 });
  const id = await seedOrder(randomUUID(), product.id, 'pending');
  const ref = doc(first.db, 'orders', id);
  const stale = await a.getOrder(id);
  await denied(updateDoc(ref, { status: 'confirmed', updatedAt: serverTimestamp() }));
  await b.updateOrderStatus(id, 'confirmed');
  await checkAudit(second, 'order-status-' + id + '-confirmed', 'order.status', id);
  assert.equal(await a.deleteOrder(stale), 'changed');
  assert.equal(await exists(doc(first.db, 'adminEvents', 'order-delete-' + id)), false);
  assert.equal((await getDocFromServer(ref)).data().status, 'confirmed');
  const current = await a.getOrder(id);
  const outcomes = await Promise.all([a.deleteOrder(current), b.deleteOrder(current)]);
  assert.deepEqual([...outcomes].sort(), ['deleted', 'missing']);
  await checkAudit(outcomes[0] === 'deleted' ? first : second, 'order-delete-' + id, 'order.delete', id);
  assert.equal(await exists(ref), false);
  assert.equal(await a.deleteOrder(current), 'missing');
  assert.equal((await getDocFromServer(product)).get('stock'), 2);
});

test('admin management protects the primary address, admin rows and the acting account before any delete', async t => {
  const actor = await client(t);
  const primary = await client(t, 'customer', { email: 'nevera@gmail.com', email_verified: true });
  const ordinary = await client(t, 'customer');
  const store = await actor.service('admin');
  const own = doc(actor.db, 'users', actor.uid);
  await setDoc(own, { uid: actor.uid, email: 'staff@example.invalid', displayName: 'Staff',
    role: 'customer', disabled: false, phone: '', photoURL: '' });

  // Seed a pre-existing admin marker using the local emulator fixture API only.
  const old = randomUUID();
  const response = await fetch(new URL('/v1/projects/demo-nevera-verification/databases/(default)/documents/users/' + old, endpoint), {
    method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: { uid: { stringValue: old }, role: { stringValue: 'admin' },
      displayName: { stringValue: 'Staff' }, email: { stringValue: 'old@example.invalid' }, disabled: { booleanValue: false } } }),
  });
  assert.equal(response.ok, true);
  for (const uid of [primary.uid, old, actor.uid]) {
    const ref = doc(actor.db, 'users', uid);
    const before = (await getDocFromServer(ref)).data();
    await assert.rejects(store.updateUserDisabledStatus(uid, true), /protected/);
    await assert.rejects(store.updateAdminUser(uid, { role: 'customer', displayName: 'Edited', phone: '', disabled: false }), /protected/);
    await assert.rejects(store.deleteAdminUser(uid), /protected/);
    await denied(updateDoc(ref, { disabled: true }));
    await denied(updateDoc(ref, { role: 'pharmacist' }));
    await denied(deleteDoc(ref));
    await denied(deleteDoc(doc(actor.db, 'pharmacistProfiles', uid)));
    assert.deepEqual((await getDocFromServer(ref)).data(), before);
  }
  const customer = doc(actor.db, 'users', ordinary.uid);
  await denied(updateDoc(customer, { role: 'admin' }));
  await denied(updateDoc(customer, { email: 'nevera@gmail.com' }));
  await store.updateUserDisabledStatus(ordinary.uid, true);
  assert.equal((await getDocFromServer(customer)).data().disabled, true);
  await store.updateAdminUser(ordinary.uid, { role: 'customer', displayName: 'Updated', phone: '٠١٢', disabled: false });
  assert.equal((await getDocFromServer(customer)).data().phone, '012');
  await store.deleteAdminUser(ordinary.uid);
  assert.equal(await exists(customer), false);
});

test('session deletion removes both histories, intake, report and signaling but keeps a booking', async t => {
  const admin = await client(t);
  const patient = await client(t, 'customer');
  const pharmacist = await client(t, 'pharmacist');
  const api = await admin.service('consultations');
  const pharmacy = await pharmacist.service('consultations');
  const adminApi = await admin.service('admin');
  const { db } = admin;
  await setDoc(doc(db, 'pharmacistProfiles', pharmacist.uid), {
    userId: pharmacist.uid, status: 'approved', availability: 'offline',
  });
  const customer = await patient.service('consultations');
  const id = await customer.requestConsultation(patient.uid, undefined, intake, true);
  const session = doc(db, 'consultations', id);
  const privateData = doc(db, 'consultationPrivateData', id);
  const signaling = doc(db, 'callSignaling', id);
  await updateDoc(session, { pharmacistId: pharmacist.uid, status: 'inCall' });
  await denied(updateDoc(doc(pharmacist.db, session.path), { notes: 'Example notes' }));
  await denied(updateDoc(session, { notes: 'Example notes' }));
  await denied(updateDoc(privateData, { consentVersion: 2 }));
  const caller = doc(patient.db, signaling.path);
  const callee = doc(pharmacist.db, signaling.path);
  const initial = {
    consultationId: id, status: 'calling', offer: null, answer: null,
    callerCandidates: [], calleeCandidates: [], createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  };
  await denied(setDoc(signaling, initial));
  await setDoc(caller, initial);
  await denied(getDocFromServer(signaling));
  await updateDoc(caller, { offer: { type: 'offer', sdp: 'local' }, updatedAt: serverTimestamp() });
  assert.equal((await getDocFromServer(callee)).data().offer.type, 'offer');
  await updateDoc(callee, { answer: { type: 'answer', sdp: 'local' }, status: 'connected', updatedAt: serverTimestamp() });
  assert.equal((await getDocFromServer(caller)).data().status, 'connected');
  await Promise.all([customer.endConsultation(id, 62), pharmacy.endConsultation(id, 61)]);
  await denied(getDocFromServer(caller));
  await denied(getDocFromServer(callee));
  // Closed signaling is private even from the admin UI. Check actual presence
  // through the same loopback-only fixture channel used to seed legacy orders.
  const signalingStatus = async () => (await fetch(new URL(
    '/v1/projects/demo-nevera-verification/databases/(default)/documents/' + signaling.path, endpoint
  ), { headers: { Authorization: 'Bearer owner' } })).status;
  const stale = (await getDocFromServer(session)).data();
  assert.equal(stale.status, 'ended');
  assert.ok([61, 62].includes(stale.duration));
  await pharmacy.savePharmacistReport(id, { problem: 'Example', treatment: 'Example' });
  assert.equal(await api.deleteConsultation(stale), false);
  const beforeRating = (await getDocFromServer(session)).data();
  assert.equal(await customer.rateConsultation(id, 5), 'submitted');
  assert.equal(await customer.rateConsultation(id, 1), 'alreadyRated');
  assert.equal(await api.deleteConsultation(beforeRating), false);
  await assert.rejects(pharmacy.savePharmacistReport(id, { problem: 'Stale', treatment: 'Stale' }), /already updated/);
  const doctor = { id: randomUUID(), name: 'Doctor', specialty: 'Test', active: true };
  await adminApi.saveDoctor(doctor, doctor.id);
  const bookingId = await pharmacy.bookDoctorReferral(stale, pharmacist.uid, 'Example', doctor, 'Example', '2030-02-03T09:00');
  const booking = doc(db, 'doctorAppointments', bookingId);
  const original = (await getDocFromServer(booking)).data();
  const current = (await getDocFromServer(session)).data();
  assert.equal(current.patientRating, 5);
  assert.deepEqual(current.pharmacistReport, beforeRating.pharmacistReport);

  for (const user of [patient, pharmacist]) {
    await denied((await user.service('consultations')).deleteConsultation(current));
    for (const ref of [session, privateData, signaling]) {
      await denied(deleteDoc(doc(user.db, ref.path)));
      if (ref === signaling) assert.equal(await signalingStatus(), 200);
      else assert.equal(await exists(ref), true);
    }
  }
  let history;
  let adminHistory;
  let openSession;
  t.after(api.subscribeToAdminConsultations(rows => {
    adminHistory = rows.filter(row => row.id === id);
  }, () => assert.fail('Admin history subscription failed')));
  t.after(pharmacy.subscribeToConsultation(id, row => { openSession = row; }, () => { openSession = null; }));
  const stop = pharmacy.subscribeToPharmacistHistory(pharmacist.uid, rows => { history = rows; },
    () => assert.fail('Pharmacist history subscription failed'));
  t.after(stop);
  async function expectCount(count) {
    for (let i = 0; i < 100; i++) {
      if (history?.length === count && adminHistory?.length === count &&
          (count ? openSession?.id === id : openSession === null)) break;
      await wait(30);
    }
    assert.equal(history?.length, count);
    assert.equal(adminHistory?.length, count);
    assert.equal(count ? openSession?.id : openSession, count ? id : null);
  }
  await expectCount(1);
  assert.equal(await api.deleteConsultation(current), true);
  await expectCount(0);
  for (const ref of [session, privateData]) assert.equal(await exists(ref), false);
  assert.equal(await signalingStatus(), 404);
  assert.equal((await api.getConsultationHistory(patient.uid, 'customer')).length, 0);
  assert.equal((await api.getConsultationHistory(pharmacist.uid, 'pharmacist')).length, 0);
  await adminApi.removeDoctor(doctor.id);
  assert.equal(await exists(doc(db, 'doctors', doctor.id)), false);
  for (const user of [admin, patient, pharmacist]) {
    assert.deepEqual((await getDocFromServer(doc(user.db, booking.path))).data(), original);
  }
});

test('live and waiting sessions are protected and legacy records need no signaling or intake', async t => {
  const { db, uid, service } = await client(t);
  const api = await service('consultations');
  const id = await api.requestConsultation(uid, undefined, intake, true);
  const ref = doc(db, 'consultations', id);
  const record = (await getDocFromServer(ref)).data();
  for (const status of ['waiting', 'ringing', 'accepted', 'inCall']) {
    await updateDoc(ref, { status });
    assert.equal(await api.deleteConsultation({ ...record, status }), false);
    assert.equal(await api.deleteConsultation({ ...record, status: 'ended' }), false);
    assert.equal(await exists(ref), true);
  }
  await updateDoc(ref, { status: 'ended' });
  assert.equal(await api.deleteConsultation({ ...record, status: 'ended' }), true);
  for (const status of ['missed', 'cancelled', 'rejected', 'ended']) {
    const legacyId = await api.requestConsultation(uid, undefined, intake, true);
    const legacy = doc(db, 'consultations', legacyId);
    await updateDoc(legacy, { status, customerIntake: intake });
    await deleteDoc(doc(db, 'consultationPrivateData', legacyId));
    assert.equal(await api.deleteConsultation((await getDocFromServer(legacy)).data()), true);
    assert.equal(await exists(legacy), false);
  }
});

test('catalog deletions use the document key and empty brands/categories stay empty', async t => {
  const { db, service } = await client(t);
  const products = await service('products');
  const admin = await service('admin');
  for (const [name, list, remove] of [
    ['products', products.readActiveProducts, products.deleteProduct],
    ['brands', products.getBrands, admin.deleteBrand],
    ['categories', products.getCategories, admin.deleteCategory],
  ]) {
    const id = randomUUID();
    const ref = doc(db, name, id);
    const before = await list();
    await setDoc(ref, { id: 'obsolete', active: true, name: 'Example' });
    assert.ok((await list()).some(row => row.id === id));
    await remove(id);
    assert.equal(await exists(ref), false);
    assert.equal((await list()).length, before.length);
    if (!before.length) assert.deepEqual(await list(), []);
  }
});

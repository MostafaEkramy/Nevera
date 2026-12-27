// firebase emulators:exec --config firebase.emulators.json --only firestore --project demo-nevera-verification "node --test audit/tests/admin-deletion.emulator.test.mjs"
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  connectFirestoreEmulator, deleteDoc, doc, getDocFromServer, getFirestore,
  setDoc, setLogLevel, terminate, updateDoc,
} from 'firebase/firestore';
import { appModules, localEndpoint } from './firebase-emulator.mjs';

const endpoint = localEndpoint('FIRESTORE_EMULATOR_HOST');
setLogLevel('silent');

async function client(t, role = 'admin', claims = {}) {
  const uid = randomUUID();
  const app = initializeApp({ projectId: 'demo-nevera-verification', apiKey: 'synthetic' }, uid);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, endpoint.hostname, Number(endpoint.port), {
    mockUserToken: { sub: uid, admin: role === 'admin', ...claims },
  });
  t.after(async () => { await terminate(db); await deleteApp(app); });
  if (role !== 'admin') {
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
  const id = await customer.requestConsultation(patient.uid, undefined, intake);
  const session = doc(db, 'consultations', id);
  const privateData = doc(db, 'consultationPrivateData', id);
  const signaling = doc(db, 'callSignaling', id);
  await updateDoc(session, { pharmacistId: pharmacist.uid, status: 'inCall', notes: 'Example notes' });
  await Promise.all([customer.endConsultation(id, 62), pharmacy.endConsultation(id, 61)]);
  await setDoc(signaling, { consultationId: id, status: 'ended' });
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
      assert.equal(await exists(ref), true);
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
  for (const ref of [session, privateData, signaling]) assert.equal(await exists(ref), false);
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
  const id = await api.requestConsultation(uid, undefined, intake);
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
    const legacyId = await api.requestConsultation(uid, undefined, intake);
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

// firebase emulators:exec --config firebase.emulators.json --only firestore --project demo-nevera-verification "node --test audit/tests/consultation-queue.emulator.test.mjs"
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  connectFirestoreEmulator, doc, getDocFromServer, getFirestore,
  deleteDoc, setDoc, setLogLevel, terminate, updateDoc, serverTimestamp,
} from 'firebase/firestore';
import { appModules, localEndpoint } from './firebase-emulator.mjs';

const endpoint = localEndpoint('FIRESTORE_EMULATOR_HOST');
setLogLevel('silent');

async function client(t, role = 'admin') {
  const uid = randomUUID();
  const app = initializeApp({ projectId: 'demo-nevera-verification', apiKey: 'synthetic' }, uid);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, endpoint.hostname, Number(endpoint.port), {
    mockUserToken: { sub: uid, admin: role === 'admin' },
  });
  t.after(async () => { await terminate(db); await deleteApp(app); });
  if (role !== 'admin') {
    await setDoc(doc(db, 'users', uid), {
      uid, email: 'sample@example.invalid', displayName: 'Example',
      role, disabled: false, phone: '', photoURL: '',
    });
  }
  const vite = await appModules(t, app, uid);
  return { db, uid, service: name => vite.ssrLoadModule('/src/services/' + name + '.ts') };
}

const denied = promise => assert.rejects(promise, { code: 'permission-denied' });
const intake = { name: 'Example', age: 30, problem: 'Sample question' };


async function setup(t) {
  const admin = await client(t);
  const patient = await client(t, 'customer');
  const customer = await patient.service('consultations');
  async function register() {
    const user = await client(t, 'pharmacist');
    const profile = doc(admin.db, 'pharmacistProfiles', user.uid);
    await setDoc(profile, { userId: user.uid, status: 'approved', availability: 'offline' });
    const service = await user.service('consultations');
    await service.restorePharmacistAvailabilityIfIdle(user.uid);
    const listener = { queue: [], active: [] };
    t.after(service.subscribeToWaitingQueue(rows => { listener.queue = rows; }));
    t.after(service.subscribeToActiveConsultations(user.uid, rows => { listener.active = rows; }));
    return {
      ...user, profile, service, listener,
      accept: id => service.acceptConsultation(id, user.uid, 'Pharmacist'),
      availability: async () => (await getDocFromServer(profile)).data().availability,
    };
  }
  const first = await register(), second = await register();
  return {
    admin, patient, customer, first, second,
    request: () => customer.requestConsultation(patient.uid, undefined, intake, true),
    record: async id => (await getDocFromServer(doc(admin.db, 'consultations', id))).data(),
  };
}

async function eventually(fn, message) {
  for (let i = 0; i < 150; i++) {
    if (fn()) return;
    await wait(40);
  }
  assert.fail(message);
}

test('both pharmacists see the waiting call, only the first to accept can read the intake', async t => {
  const { first, second, request, record, customer } = await setup(t);
  const id = await request();
  const pair = [first, second];
  await eventually(() => pair.every(p => p.listener.queue.some(row => row.id === id)), 'broadcast');
  for (const p of pair) {
    assert.equal(await p.availability(), 'available');
    assert.equal(p.listener.queue.find(s => s.id === id).customerIntake, undefined);
    await denied(p.service.getConsultationIntake(id));
  }
  assert.equal((await record(id)).pharmacistId, '');
  const wins = await Promise.all(pair.map(p => p.accept(id)));
  assert.equal(wins.filter(Boolean).length, 1);
  const winner = pair[wins.indexOf(true)], loser = pair[wins.indexOf(false)];
  await eventually(() => pair.every(p => !p.listener.queue.some(s => s.id === id)), 'withdraw from all');
  await eventually(() => winner.listener.active.some(s => s.id === id), 'winner assignment');
  assert.equal((await record(id)).status, 'inCall');
  assert.equal((await record(id)).pharmacistId, winner.uid);
  assert.equal(await winner.availability(), 'busy');
  assert.equal(await loser.availability(), 'available');
  assert.equal(await loser.accept(id), false);
  assert.deepEqual(await winner.service.getConsultationIntake(id), { intake, reportConsent: true });
  await denied(loser.service.getConsultationIntake(id));
  assert.equal(await customer.cancelConsultationRequest(id), false);
  await winner.service.restorePharmacistAvailabilityIfIdle(winner.uid);
  assert.equal(await winner.availability(), 'busy');
  await customer.endConsultation(id, 105);
  await eventually(() => !winner.listener.active.length, 'released from active sessions');
  await winner.service.restorePharmacistAvailabilityIfIdle(winner.uid);
  assert.equal(await winner.availability(), 'available');
  const next = await request();
  await eventually(() => pair.every(p => p.listener.queue.some(s => s.id === next)), 'can ring again');
  assert.equal(await customer.cancelConsultationRequest(next), true);
  await eventually(() => pair.every(p => !p.listener.queue.some(s => s.id === next)), 'withdraw cancellation');
  assert.equal(await loser.accept(next), false);
});

test('queue and audio track status without intake while the assigned room follows private corrections', async t => {
  const { first, customer, request, admin } = await setup(t);
  const id = await request();
  let queue, audio, room;
  t.after(customer.subscribeToConsultationStatus(id, row => { queue = row; }));
  await eventually(() => queue?.status === 'waiting', 'waiting for assignment');
  assert.equal(await first.accept(id), true);
  t.after(first.service.subscribeToConsultationStatus(id, row => { audio = row; }));
  t.after(first.service.subscribeToConsultation(id, row => { room = row; }));
  await eventually(() => queue?.status === 'inCall' && audio?.status === 'inCall' &&
    room?.customerIntake?.name === intake.name, 'room receives intake after assignment');
  assert.equal(queue.customerIntake, undefined);
  assert.equal(audio.customerIntake, undefined);
  await updateDoc(doc(admin.db, 'consultationPrivateData', id), { 'customerIntake.name': 'Corrected' });
  await eventually(() => room?.customerIntake?.name === 'Corrected', 'private correction');
  await customer.endConsultation(id, 42);
  await eventually(() => [queue, audio, room].every(row => row?.status === 'ended'), 'remote hangup');
  assert.equal(room.customerIntake.name, 'Corrected');
  assert.equal(queue.customerIntake, undefined);
  assert.equal(audio.customerIntake, undefined);
});

test('no automatic reservation, self call, non-atomic assignment or second simultaneous call', async t => {
  const { first, second, request, record, admin, patient } = await setup(t);
  const id = await request();
  const ref = doc(first.db, 'consultations', id);
  const assignment = { pharmacistId: first.uid, pharmacistName: 'Test', updatedAt: serverTimestamp() };
  await denied(updateDoc(ref, { ...assignment, status: 'ringing' }));
  await denied(updateDoc(ref, { ...assignment, status: 'inCall' }));
  await denied(updateDoc(doc(patient.db, 'consultations', id), { ...assignment, status: 'inCall' }));
  const other = await request();
  const wins = await Promise.all([first.accept(id), first.accept(other)]);
  assert.equal(wins.filter(Boolean).length, 1);
  const waiting = wins[0] ? other : id;
  assert.equal((await record(waiting)).status, 'waiting');
  assert.equal(await first.accept(waiting), false);
  const own = await second.service.requestConsultation(second.uid, undefined, intake, true);
  assert.equal(await second.accept(own), false);
  await second.service.cancelConsultationRequest(own);
  await updateDoc(doc(admin.db, 'pharmacistProfiles', second.uid), { status: 'pending' });
  await denied(getDocFromServer(doc(second.db, 'consultations', waiting)));
  assert.equal(await second.accept(waiting), false);
  assert.equal((await record(waiting)).status, 'waiting');
});

test('consultation starts use a five-entry server clock window, with private counters', async t => {
  const patient = await client(t, 'customer');
  const other = await client(t, 'customer');
  const service = await patient.service('consultations');
  await assert.rejects(service.requestConsultation(patient.uid, undefined, intake, false), /consent/);
  const start = () => service.requestConsultation(patient.uid, undefined, intake, true);
  for (let i = 0; i < 5; i++) await start();
  await denied(start());
  await denied(getDocFromServer(doc(other.db, 'consultationLimits', patient.uid)));
  await denied(updateDoc(doc(patient.db, 'consultationLimits', patient.uid), { t4: null }));
});

test('a session without a consent receipt remains readable without permitting new clinical text', async t => {
  const { admin, patient, first, request, customer, record } = await setup(t);
  const id = await request();
  assert.equal(await first.accept(id), true);
  await customer.endConsultation(id, 30);
  const data = doc(admin.db, 'consultationPrivateData', id);
  const receipt = (await getDocFromServer(data)).data();
  await denied(updateDoc(data, { consentVersion: 2 }));
  await deleteDoc(data);
  await denied(setDoc(doc(patient.db, data.path), { ...receipt, createdAt: serverTimestamp() }));
  const session = doc(first.db, 'consultations', id);
  assert.equal((await getDocFromServer(session)).data().status, 'ended');
  await denied(updateDoc(session, { notes: 'Test' }));
  await denied(first.service.savePharmacistReport(id, { problem: 'Example', treatment: 'Example' }));
  assert.equal((await record(id)).pharmacistReport, undefined);
});

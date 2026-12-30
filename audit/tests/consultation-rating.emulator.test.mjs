// firebase emulators:exec --only firestore --project demo-nevera-verification "node --test audit/tests/consultation-rating.emulator.test.mjs"
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  connectFirestoreEmulator, deleteField, doc, getDocFromServer, getFirestore,
  serverTimestamp, setDoc, setLogLevel, terminate, updateDoc, writeBatch,
} from 'firebase/firestore';

const host = process.env.FIRESTORE_EMULATOR_HOST;
assert.match(host ?? '', /^(127\.0\.0\.1|localhost):\d+$/, 'Use a local Firestore emulator');
const [hostname, port] = host.split(':');
const clients = [];
setLogLevel('silent');
function client(uid, claims = {}) {
  const app = initializeApp({ projectId: 'demo-nevera-verification', apiKey: 'local-test' }, randomUUID());
  const db = getFirestore(app);
  connectFirestoreEmulator(db, hostname, Number(port), { mockUserToken: { sub: uid, ...claims } });
  clients.push({ app, db });
  return db;
}
after(async () => {
  for (const { db, app } of clients) {
    await terminate(db);
    await deleteApp(app);
  }
});
const denied = promise => assert.rejects(promise, { code: 'permission-denied' });

test('only one patient rating survives concurrent submissions and a separate pharmacist report', async () => {
  const customerId = randomUUID(), pharmacistId = randomUUID(), id = randomUUID().replaceAll('-', '').slice(0, 20);
  const patient = client(customerId), otherTab = client(customerId), pharmacist = client(pharmacistId);
  const admin = client(randomUUID(), { admin: true });
  for (const [db, uid, role] of [[patient, customerId, 'customer'], [pharmacist, pharmacistId, 'pharmacist']]) {
    await setDoc(doc(db, 'users', uid), {
      uid, displayName: 'Test', email: 'test@example.invalid', role, phone: '', photoURL: '', disabled: false,
    });
  }
  await setDoc(doc(admin, 'pharmacistProfiles', pharmacistId), {
    userId: pharmacistId, status: 'approved', availability: 'offline',
  });
  const ref = db => doc(db, 'consultations', id);
  const pending = {
    id, customerId, customerName: 'Client', queueVersion: 2, pharmacistId: '', pharmacistName: '',
    status: 'waiting', startedAt: new Date().toISOString(), endedAt: '', duration: 0, notes: '',
    recommendations: [], rejectedBy: [], createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  };
  await denied(setDoc(ref(patient), { ...pending, patientRating: 5 }));
  const request = writeBatch(patient);
  request.set(ref(patient), pending);
  request.set(doc(patient, 'consultationLimits', customerId), {
    sessionId: id, at: serverTimestamp(), t1: null, t2: null, t3: null, t4: null,
  });
  request.set(doc(patient, 'consultationPrivateData', id), {
    consultationId: id, customerId, consentVersion: 1, createdAt: serverTimestamp(),
    customerIntake: { name: 'Sample Patient', age: 29, problem: 'Test intake' },
    customerSkinSummary: { skinType: 'normal', skinConcerns: [], allergies: [] },
  });
  await request.commit();
  const rate = (db, patientRating) => updateDoc(ref(db), { patientRating });
  const pharmacistReport = { problem: 'Assessment', treatment: 'Follow up', updatedAt: new Date().toISOString() };
  for (const status of ['waiting', 'cancelled', 'inCall']) {
    await updateDoc(ref(admin), { status, pharmacistId });
    await denied(rate(patient, 4));
    await denied(updateDoc(ref(pharmacist), { pharmacistReport }));
  }
  await updateDoc(ref(patient), { status: 'ended', duration: 53, endedAt: new Date().toISOString() });
  for (const score of [0, 6, 2.5, '4', null]) await denied(rate(patient, score));
  await denied(rate(pharmacist, 5));
  await denied(rate(admin, 5));
  await denied(updateDoc(ref(patient), { patientRating: 4, duration: 90 }));
  await denied(updateDoc(ref(patient), { pharmacistReport }));
  await denied(updateDoc(ref(pharmacist), { pharmacistReport: { ...pharmacistReport, treatment: '' } }));
  const [first, second, report] = await Promise.allSettled([
    rate(patient, 1), rate(otherTab, 5), updateDoc(ref(pharmacist), { pharmacistReport }),
  ]);
  assert.equal(report.status, 'fulfilled');
  assert.equal([first, second].filter(result => result.status === 'fulfilled').length, 1);
  assert.equal([first, second].find(result => result.status === 'rejected').reason.code, 'permission-denied');
  await denied(rate(patient, 3));
  await denied(rate(patient, deleteField()));
  const saved = (await getDocFromServer(ref(admin))).data();
  assert.ok([1, 5].includes(saved.patientRating));
  assert.deepEqual(saved.pharmacistReport, pharmacistReport);
  assert.equal(saved.duration, 53);
});

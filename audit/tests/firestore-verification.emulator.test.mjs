// firebase emulators:exec --only firestore --project demo-nevera-verification "node --test audit/tests/firestore-verification.emulator.test.mjs"
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  connectFirestoreEmulator, doc, getDocFromServer, getFirestore,
  serverTimestamp, setDoc, setLogLevel, terminate, writeBatch,
} from 'firebase/firestore';

const host = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = 'demo-nevera-verification';
if (!/^127\.0\.0\.1:\d+$/.test(host ?? '') && !/^localhost:\d+$/.test(host ?? '')) {
  throw new Error('Set FIRESTORE_EMULATOR_HOST to a running local Firestore emulator.');
}
const [hostname, port] = host.split(':');
const health = await fetch('http://' + host, { signal: AbortSignal.timeout(5000) });
assert.ok(health.ok, 'Local Firestore emulator is not responding');
const clients = [];
const kinds = ['nationalId', 'syndicateCard', 'practiceLicense'];
setLogLevel('silent');

function client(uid, claims = {}) {
  const app = initializeApp({ projectId, apiKey: 'synthetic-emulator-key' }, randomUUID());
  const db = getFirestore(app);
  connectFirestoreEmulator(db, hostname, Number(port),
    uid ? { mockUserToken: { sub: uid, ...claims } } : undefined);
  clients.push({ app, db });
  return db;
}
after(async () => {
  await Promise.all(clients.map(async ({ app, db }) => {
    await terminate(db);
    await deleteApp(app);
  }));
});

const manifest = (db, uid) => doc(db, 'pharmacistVerificationDocuments', uid);
const chunk = (db, uid, kind, index) => doc(manifest(db, uid), 'verificationChunks', kind + '-' + index);
const fullPart = 'A'.repeat(524288);
const smallPart = 'QUJD';
const record = (kind, index, data = smallPart) => ({ kind, index, data });
const denied = promise => assert.rejects(promise, { code: 'permission-denied' });

function saveApplication(db, uid, counts, finalParts, overrides = {}) {
  const times = { createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
  const batch = writeBatch(db);
  for (const part of finalParts) batch.set(chunk(db, uid, part.kind, part.index), part);
  const descriptors = Object.fromEntries(kinds.map((kind, i) => [kind, {
    contentType: 'application/pdf', encoding: 'base64',
    originalBytes: (counts[i] - 1) * 393216 + 3, partCount: counts[i],
  }]));
  batch.set(manifest(db, uid), {
    userId: uid, address: 'Test address', formatVersion: 2, createdAt: serverTimestamp(),
    ...descriptors, ...overrides,
  });
  batch.set(doc(db, 'users', uid), {
    uid, displayName: 'Applicant', email: 'test@example.invalid', role: 'pharmacist',
    phone: '', photoURL: '', disabled: false, ...times,
  });
  batch.set(doc(db, 'pharmacistProfiles', uid), {
    userId: uid, universityName: 'Test', specialization: 'Test', yearsOfExperience: 0,
    status: 'pending', availability: 'offline', bio: '', ...times,
  });
  return batch.commit();
}

test('normal accounts cannot stage or publish private verification files', async () => {
  const uid = randomUUID();
  const user = client(uid);
  await denied(setDoc(chunk(user, uid, 'nationalId', 0), record('nationalId', 0)));
  await denied(saveApplication(user, uid, [1, 1, 1], kinds.map(kind => record(kind, 0))));
});

test('a staged application can be finalized, then read only by its owner and a trusted admin', async () => {
  const uid = randomUUID();
  const applicant = client(uid, { verificationUpload: true });
  const admin = client(randomUUID(), { admin: true });
  const visitor = client();
  const otherUid = randomUUID();
  const other = client(otherUid);
  await setDoc(doc(other, 'users', otherUid), {
    uid: otherUid, displayName: 'Other user', email: 'other@example.invalid',
    role: 'customer', phone: '', photoURL: '', disabled: false,
  });
  const initial = writeBatch(applicant);
  for (let i = 0; i < 8; i++) {
    initial.set(chunk(applicant, uid, 'nationalId', i), record('nationalId', i, fullPart));
  }
  await initial.commit();
  await saveApplication(applicant, uid, [9, 1, 1], [
    record('nationalId', 8), record('syndicateCard', 0), record('practiceLicense', 0),
  ]);
  for (const allowed of [applicant, admin]) {
    assert.equal((await getDocFromServer(manifest(allowed, uid))).data().nationalId.partCount, 9);
    assert.equal((await getDocFromServer(chunk(allowed, uid, 'nationalId', 0))).data().data, fullPart);
  }
  for (const forbidden of [other, visitor]) {
    await denied(getDocFromServer(manifest(forbidden, uid)));
    await denied(getDocFromServer(chunk(forbidden, uid, 'nationalId', 0)));
  }
  await denied(setDoc(chunk(applicant, uid, 'nationalId', 0), record('nationalId', 0)));
});

test('an invalid manifest cannot finalize an account or publish partial metadata', async () => {
  const uid = randomUUID();
  const applicant = client(uid, { verificationUpload: true });
  const parts = kinds.map(kind => record(kind, 0));
  await denied(saveApplication(applicant, uid, [1, 1, 1], parts.slice(0, 2)));
  await denied(saveApplication(applicant, uid, [1, 1, 2], parts));
  await denied(saveApplication(applicant, uid, [1, 1, 1], parts, { address: '  ' }));
  await denied(saveApplication(applicant, uid, [1, 1, 1], parts, {
    nationalId: { contentType: 'image/png', encoding: 'gzip-base64', originalBytes: 3, partCount: 1 },
  }));
  assert.equal((await getDocFromServer(doc(applicant, 'users', uid))).exists(), false);
  await saveApplication(applicant, uid, [1, 1, 1], parts);
  assert.equal((await getDocFromServer(doc(applicant, 'users', uid))).data().role, 'pharmacist');
});

test('an administrator can promote a customer and create their approved pharmacist profile together', async () => {
  const uid = randomUUID();
  const customer = client(uid);
  const admin = client(randomUUID(), { admin: true });
  await setDoc(doc(customer, 'users', uid), {
    uid, displayName: 'Existing customer', email: 'customer@example.invalid',
    role: 'customer', phone: '', photoURL: '', disabled: false,
  });
  const promotion = writeBatch(admin);
  promotion.update(doc(admin, 'users', uid), { role: 'pharmacist', updatedAt: serverTimestamp() });
  promotion.set(doc(admin, 'pharmacistProfiles', uid), {
    userId: uid, universityName: '', specialization: '', yearsOfExperience: 0, bio: '',
    status: 'approved', availability: 'offline', createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  await promotion.commit();
  assert.equal((await getDocFromServer(doc(customer, 'pharmacistProfiles', uid))).data().status, 'approved');
});

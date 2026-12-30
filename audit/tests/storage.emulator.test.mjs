// firebase emulators:exec --project demo-nevera-verification --config firebase.emulators.json --only firestore,storage "node --test audit/tests/storage.emulator.test.mjs"
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  connectFirestoreEmulator, doc, getFirestore, serverTimestamp, terminate, updateDoc, writeBatch,
} from 'firebase/firestore';
import {
  connectStorageEmulator, deleteObject, getBytes, getStorage, list, ref, updateMetadata, uploadBytes,
} from 'firebase/storage';
import { localEndpoint } from './firebase-emulator.mjs';

const storageHost = localEndpoint('FIREBASE_STORAGE_EMULATOR_HOST');
const firestoreHost = localEndpoint('FIRESTORE_EMULATOR_HOST');
const projectId = 'demo-nevera-verification';
const config = { projectId, storageBucket: projectId + '.firebasestorage.app', apiKey: 'synthetic' };
const bytes = new TextEncoder().encode('%PDF-1.4\n% Synthetic test data only\n%%EOF');
const upload = (object, data = bytes, contentType = 'application/pdf') => uploadBytes(object, data, { contentType });
const denied = operation => assert.rejects(operation, { code: /^storage\/(unauthorized|unauthenticated)$/ });
const file = (actor, owner, kind = 'nationalId') => ref(actor.storage, 'pharmacist-verifications/' + owner.uid + '/' + kind);

async function client(t, role, claims = {}) {
  const uid = randomUUID();
  const app = initializeApp(config, uid);
  const options = role === 'guest' ? {} : { mockUserToken: { sub: uid, admin: role === 'admin', ...claims } };
  const storage = getStorage(app);
  connectStorageEmulator(storage, storageHost.hostname, Number(storageHost.port), options);
  storage.maxOperationRetryTime = storage.maxUploadRetryTime = 3000;
  const db = getFirestore(app);
  connectFirestoreEmulator(db, firestoreHost.hostname, Number(firestoreHost.port), options);
  t.after(async () => { await terminate(db); await deleteApp(app); });
  if (role === 'customer' || role === 'pharmacist') {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid), {
      uid, email: 'test@example.invalid', displayName: 'Example', phone: '0000000000', photoURL: '', role, disabled: false,
    });
    if (role === 'pharmacist') {
      batch.set(doc(db, 'pharmacistProfiles', uid), {
        userId: uid, universityName: 'Example', specialization: 'Example', yearsOfExperience: 0,
        verificationMethod: 'contact', status: 'pending', availability: 'offline', bio: '',
        createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }
  return { uid, storage, db };
}

test('verification files are private to the owner and trusted admin, including when a pharmacist is approved', async t => {
  const guest = await client(t, 'guest');
  const a = await client(t, 'customer');
  const b = await client(t, 'customer');
  const pending = await client(t, 'pharmacist', { verificationUpload: true });
  const approved = await client(t, 'pharmacist');
  const admin = await client(t, 'admin');
  await updateDoc(doc(admin.db, 'pharmacistProfiles', approved.uid), { status: 'approved' });
  const target = file(pending, pending);
  await upload(target);
  for (const actor of [pending, admin]) {
    assert.deepEqual(new Uint8Array(await getBytes(file(actor, pending))), bytes);
    await denied(list(ref(actor.storage, 'pharmacist-verifications/' + pending.uid)));
  }
  for (const other of [guest, a, b, approved]) {
    await denied(getBytes(file(other, pending)));
    await denied(upload(file(other, pending, 'practiceLicense')));
    await denied(deleteObject(file(other, pending)));
  }
  await denied(upload(file(admin, pending, 'practiceLicense')));
  await denied(upload(file(a, a)));
  await denied(upload(file(approved, approved)));
  await denied(upload(file(a, b)));
  await denied(upload(file(pending, approved)));
  await denied(updateMetadata(target, { contentType: 'image/png' }));
  await updateDoc(doc(admin.db, 'users', pending.uid), { disabled: true });
  await denied(getBytes(target));
  await denied(upload(file(pending, pending, 'syndicateCard')));
  await denied(deleteObject(target));
  await deleteObject(file(admin, pending));
});

test('legacy Storage rejects unsupported filenames, metadata, nested paths, empty and oversize uploads', async t => {
  const signup = await client(t, 'pharmacist');
  await denied(upload(file(signup, signup)));
  const applicant = await client(t, 'pharmacist', { verificationUpload: true });
  for (const name of ['nationalId.pdf', 'avatar', 'nested/practiceLicense']) {
    await denied(upload(file(applicant, applicant, name)));
  }
  const target = file(applicant, applicant, 'practiceLicense');
  await denied(upload(target, bytes, 'text/html'));
  await denied(upload(target, new Uint8Array(0)));
  await denied(upload(target, new Uint8Array(10 * 1024 * 1024 + 1)));
  await upload(target);
  await deleteObject(target);
});

test('no consultation file path is enabled, even for authenticated users', async t => {
  // Seed a real fixture only on the loopback Storage emulator. A missing object is not evidence of a denied read.
  const project = initializeApp(config, randomUUID());
  const fixtures = getStorage(project);
  connectStorageEmulator(fixtures, storageHost.hostname, Number(storageHost.port), { mockUserToken: 'owner' });
  const path = 'consultations/' + randomUUID() + '/private.pdf';
  const object = ref(fixtures, path);
  await upload(object);
  t.after(async () => { await deleteObject(object); await deleteApp(project); });
  for (const role of ['guest', 'customer', 'pharmacist', 'admin']) {
    const actor = await client(t, role);
    await denied(getBytes(ref(actor.storage, path)));
    await denied(upload(ref(actor.storage, path + '.copy')));
  }
});

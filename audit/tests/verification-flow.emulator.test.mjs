// firebase emulators:exec --config firebase.emulators.json --only auth,firestore --project demo-nevera-verification "node --test audit/tests/verification-flow.emulator.test.mjs"
import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { appModules, localEndpoint } from './firebase-emulator.mjs';
import { initializeApp, deleteApp } from 'firebase/app';
import { initializeApp as initializeAdmin, deleteApp as deleteAdmin } from 'firebase-admin/app';
import { getAuth as adminAuth } from 'firebase-admin/auth';
import { connectAuthEmulator, getAuth, createUserWithEmailAndPassword } from 'firebase/auth';
import { connectFirestoreEmulator, doc, getDocFromServer, getFirestore, terminate } from 'firebase/firestore';

test('pharmacist documents round-trip, then profile deletion clears Firestore and keeps Auth', { timeout: 90000 }, async t => {
  const firestoreHost = localEndpoint('FIRESTORE_EMULATOR_HOST');
  const authHost = localEndpoint('FIREBASE_AUTH_EMULATOR_HOST');
  const config = { projectId: 'demo-nevera-verification', apiKey: 'synthetic-emulator-key' };
  const applicant = initializeApp(config, randomUUID());
  const admin = initializeApp(config, randomUUID());
  const applicantDb = getFirestore(applicant);
  const adminDb = getFirestore(admin);
  connectAuthEmulator(getAuth(applicant), authHost.origin, { disableWarnings: true });
  connectFirestoreEmulator(applicantDb, firestoreHost.hostname, Number(firestoreHost.port));
  connectFirestoreEmulator(adminDb, firestoreHost.hostname, Number(firestoreHost.port), {
    mockUserToken: { sub: 'fixture-admin', admin: true },
  });
  t.after(async () => {
    await Promise.all([terminate(applicantDb), terminate(adminDb)]);
    await Promise.all([deleteApp(applicant), deleteApp(admin)]);
  });
  const registrationModules = await appModules(t, applicant);
  const adminModules = await appModules(t, admin, 'fixture-admin');
  const { registerUser } = await registrationModules.ssrLoadModule('/src/services/auth.ts');
  const { getPharmacistVerificationDocument, deleteAdminUser } = await adminModules.ssrLoadModule('/src/services/admin.ts');

  // Incompressible data forces a staging commit before the final profile/manifest write.
  const pdf = content => new File(['%PDF-1.7\n', content, '\n%%EOF\n'], 'fixture.pdf', { type: 'application/pdf' });
  const files = {
    nationalId: pdf(randomBytes(8 * 393216 + 64)),
    syndicateCard: pdf('synthetic syndicate card\n'.repeat(1000)),
    practiceLicense: pdf('synthetic license'),
  };
  const email = `${randomUUID()}@example.invalid`;
  // Only an explicitly provisioned legacy applicant can use the upload codec.
  const trusted = initializeAdmin({ projectId: config.projectId }, randomUUID());
  t.after(() => deleteAdmin(trusted));
  const password = randomUUID();
  const { user } = await createUserWithEmailAndPassword(getAuth(applicant), email, password);
  await adminAuth(trusted).setCustomUserClaims(user.uid, { verificationUpload: true });
  await user.getIdToken(true);
  const result = await registerUser(email, password, 'Test Applicant', 'pharmacist', {
    address: 'Test address', universityName: 'Test University', specialization: 'Test specialty',
    phone: '01000000000', verificationDocuments: files,
  });
  assert.equal(result.uid, getAuth(applicant).currentUser.uid);
  const profile = await getDocFromServer(doc(adminDb, 'pharmacistProfiles', result.uid));
  assert.equal(profile.get('status'), 'pending');
  const manifest = await getDocFromServer(doc(adminDb, 'pharmacistVerificationDocuments', result.uid));
  assert.equal(manifest.get('formatVersion'), 2);
  assert.ok(manifest.get('nationalId.partCount') > 8);
  assert.equal(manifest.get('syndicateCard.encoding'), 'gzip-base64');
  const digest = async blob => createHash('sha256').update(Buffer.from(await blob.arrayBuffer())).digest('hex');
  for (const [kind, input] of Object.entries(files)) {
    const output = await getPharmacistVerificationDocument(result.uid, kind);
    assert.equal(output.type, 'application/pdf');
    assert.equal(output.size, input.size);
    assert.equal(await digest(output), await digest(input));
  }
  await deleteAdminUser(result.uid);
  await getAuth(applicant).currentUser.reload();
  assert.equal(getAuth(applicant).currentUser.uid, result.uid);
  for (const path of ['users', 'pharmacistProfiles', 'pharmacistVerificationDocuments']) {
    assert.equal((await getDocFromServer(doc(adminDb, path, result.uid))).exists(), false);
  }
  for (const kind of Object.keys(files)) {
    for (let index = 0; index < manifest.get(kind).partCount; index++) {
      const chunk = doc(manifest.ref, 'verificationChunks', kind + '-' + index);
      assert.equal((await getDocFromServer(chunk)).exists(), false);
    }
  }
});

// firebase emulators:exec --only auth,firestore --project demo-nevera-verification "node --test audit/tests/verification-flow.emulator.test.mjs"
import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { initializeApp, deleteApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, doc, getDocFromServer, getFirestore, terminate } from 'firebase/firestore';

function localEndpoint(name) {
  const value = process.env[name] ?? '';
  if (!/^(127\.0\.0\.1|localhost):\d+$/.test(value)) throw new Error(`Set ${name} to a local emulator.`);
  return new URL('http://' + value);
}

// Route only the app's Firebase bootstrap to an emulator-connected SDK instance.
// Everything above that boundary uses the same modules as the registration and admin screens.
async function appModules(t, app) {
  const virtualId = '\0verification-emulator';
  const server = await createServer({
    configFile: false, envDir: false, appType: 'custom',
    resolve: { alias: { '@': fileURLToPath(new URL('../../src', import.meta.url)) } },
    server: { middlewareMode: true, watch: null, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true, include: [] },
    plugins: [{
      name: 'verification-emulator', enforce: 'pre',
      resolveId(id, importer) {
        if (id === './firebase' && importer?.replaceAll('\\', '/').includes('/src/services/')) return virtualId;
      },
      load(id) {
        if (id === virtualId) return `
          import { getApp } from 'firebase/app';
          import { getAuth } from 'firebase/auth';
          import { getFirestore } from 'firebase/firestore';
          export const app = getApp(${JSON.stringify(app.name)});
          export const auth = getAuth(app);
          export const db = getFirestore(app);
        `;
      },
    }],
  });
  t.after(() => server.close());
  return server;
}

test('a pharmacist signs up with three PDFs and an administrator downloads all three intact', { timeout: 90000 }, async t => {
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
    mockUserToken: { sub: randomUUID(), admin: true },
  });
  t.after(async () => {
    await Promise.all([terminate(applicantDb), terminate(adminDb)]);
    await Promise.all([deleteApp(applicant), deleteApp(admin)]);
  });
  const registrationModules = await appModules(t, applicant);
  const adminModules = await appModules(t, admin);
  const { registerUser } = await registrationModules.ssrLoadModule('/src/services/auth.ts');
  const { getPharmacistVerificationDocument } = await adminModules.ssrLoadModule('/src/services/admin.ts');

  // Incompressible data forces a staging commit before the final profile/manifest write.
  const pdf = content => new File(['%PDF-1.7\n', content, '\n%%EOF\n'], 'fixture.pdf', { type: 'application/pdf' });
  const files = {
    nationalId: pdf(randomBytes(8 * 393216 + 64)),
    syndicateCard: pdf('synthetic syndicate card\n'.repeat(1000)),
    practiceLicense: pdf('synthetic license'),
  };
  const email = `${randomUUID()}@example.invalid`;
  const result = await registerUser(email, randomUUID(), 'Test Applicant', 'pharmacist', {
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
});

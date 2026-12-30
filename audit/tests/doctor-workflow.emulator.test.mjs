// firebase emulators:exec --config firebase.emulators.json --only auth,firestore --project demo-nevera-verification "node --test audit/tests/doctor-workflow.emulator.test.mjs"
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { initializeApp, deleteApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import {
  connectFirestoreEmulator, doc, getDocFromServer, getFirestore, setDoc, setLogLevel,
  serverTimestamp, terminate, updateDoc,
} from 'firebase/firestore';
import { appModules, localEndpoint } from './firebase-emulator.mjs';

const host = localEndpoint('FIRESTORE_EMULATOR_HOST');
const authHost = localEndpoint('FIREBASE_AUTH_EMULATOR_HOST');
const denied = promise => assert.rejects(promise, { code: 'permission-denied' });
const email = () => randomUUID() + '@example.invalid';
setLogLevel('silent');

async function client(t, role, address = email(), password = randomUUID()) {
  const app = initializeApp({ projectId: 'demo-nevera-verification', apiKey: 'local-key' }, randomUUID());
  const auth = getAuth(app);
  connectAuthEmulator(auth, authHost.origin, { disableWarnings: true });
  const login = role === 'doctor' ? signInWithEmailAndPassword : createUserWithEmailAndPassword;
  const { user: { uid } } = await login(auth, address, password);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, host.hostname, Number(host.port),
    role === 'admin' ? { mockUserToken: { sub: uid, admin: true } } : {});
  t.after(async () => { await terminate(db); await deleteApp(app); });
  if (role === 'customer' || role === 'pharmacist') {
    await setDoc(doc(db, 'users', uid), {
      uid, email: address, role, disabled: false, displayName: 'Test', phone: '', photoURL: '',
    });
  }
  const vite = await appModules(t, app);
  const service = name => vite.ssrLoadModule('/src/services/' + name + '.ts');
  return { uid, db, auth, service, portal: await service('doctorPortal') };
}

function initialResult(subscribe) {
  return new Promise((resolve, reject) => {
    const stop = subscribe(rows => { stop(); resolve(rows); }, () => { stop(); reject(new Error('Listener failed')); });
  });
}

test('doctor creation, private assignments, referral and external prescriptions, dispensing and revocation', { timeout: 60000 }, async t => {
  const admin = await client(t, 'admin');
  const store = await admin.service('admin');
  const pharmacist = await client(t, 'pharmacist');
  const customer = await client(t, 'customer');
  const info = { name: 'Test Doctor', specialty: 'Example', phone: '', clinicAddress: '', active: true };
  const credentials = [email(), randomUUID()];
  const id = await admin.portal.createDoctorAccount(info, ...credentials);
  assert.equal(admin.auth.currentUser.uid, admin.uid);
  const doctor = await client(t, 'doctor', ...credentials);
  const record = { ...info, id };
  const directory = (await getDocFromServer(doc(admin.db, 'doctors', id))).data();
  assert.equal(directory.hasAccount, true);
  assert.equal('email' in directory || 'password' in directory, false);
  const identity = (await getDocFromServer(doc(doctor.db, 'users', doctor.uid))).data();
  assert.equal(identity.role, 'doctor');
  assert.equal(identity.doctorId, id);
  assert.equal('password' in identity, false);
  const oldId = randomUUID();
  await store.saveDoctor(info, oldId);
  const second = [email(), randomUUID()];
  assert.equal(await admin.portal.createDoctorAccount(info, ...second, oldId), oldId);
  const other = await client(t, 'doctor', ...second);
  await assert.rejects(admin.portal.createDoctorAccount(info, email(), randomUUID(), oldId));
  await denied(customer.portal.createDoctorAccount(info, email(), randomUUID()));
  await denied(updateDoc(doc(customer.db, 'users', customer.uid), { role: 'doctor', doctorId: id }));
  await denied(getDocFromServer(doc(doctor.db, 'doctorAccounts', id)));
  await setDoc(doc(admin.db, 'pharmacistProfiles', pharmacist.uid), { userId: pharmacist.uid, status: 'approved', availability: 'offline' });
  const consultations = await pharmacist.service('consultations');
  const caller = await customer.service('consultations');
  const book = async () => {
    await consultations.restorePharmacistAvailabilityIfIdle(pharmacist.uid);
    const sessionId = await caller.requestConsultation(customer.uid, undefined, { name: 'Fixture', age: 35, problem: 'Test' }, true);
    assert.ok(await consultations.acceptConsultation(sessionId, pharmacist.uid, 'Test pharmacist'));
    await caller.endConsultation(sessionId, 60);
    const session = (await getDocFromServer(doc(pharmacist.db, 'consultations', sessionId))).data();
    return consultations.bookDoctorReferral({ ...session, id: sessionId, customerIntake: { name: 'Fixture' } },
      pharmacist.uid, 'Test pharmacist', record, 'Example reason', new Date(Date.now() + 3600000).toISOString());
  };
  const appointmentId = await book();
  const appointments = await initialResult((ok, fail) => doctor.portal.watchAppointments(id, ok, fail));
  const appointment = appointments.find(a => a.id === appointmentId);
  assert.equal(appointment.reason, 'Example reason');
  await denied(getDocFromServer(doc(other.db, 'doctorAppointments', appointmentId)));
  await denied(getDocFromServer(doc(doctor.db, 'consultations', appointment.consultationId)));
  await denied(updateDoc(doc(doctor.db, 'doctorAppointments', appointmentId), { status: 'confirmed' }));
  const issue = (person, fields = {}) => person.portal.sendPrescription(record, {
    kind: 'referral', appointment: { ...appointment, ...fields },
  }, 'First line\nSecond line', 'Example');
  await denied(issue(doctor, { customerId: other.uid }));
  await denied(issue(other));
  await denied(issue(customer));
  const writes = await Promise.allSettled([issue(doctor), issue(doctor)]);
  assert.equal(writes.filter(x => x.status === 'fulfilled').length, 1);
  const rx = 'ref_' + appointmentId;
  await denied(doctor.portal.markDispensed(rx));
  for (const client of [other, pharmacist, customer]) await denied(getDocFromServer(doc(client.db, 'prescriptions', rx)));
  await assert.rejects(store.updateDoctorAppointmentStatus(appointmentId, 'cancelled'));
  await store.updateDoctorAppointmentStatus(appointmentId, 'confirmed');
  await admin.portal.markDispensed(rx);
  await denied(admin.portal.markDispensed(rx));
  const external = { kind: 'external', draftId: randomUUID(), patientName: 'Guest', phone: '٠١٠٠٠٠٠٠٠٠٠' };
  await doctor.portal.sendPrescription(record, external, 'Example', '');
  await denied(doctor.portal.sendPrescription(record, external, 'Changed', ''));
  const sent = await initialResult((ok, fail) => doctor.portal.watchPrescriptions({ doctorId: id, uid: doctor.uid }, ok, fail));
  assert.equal(sent.length, 2);
  assert.equal(sent.find(x => x.id === rx).status, 'dispensed');
  assert.equal(sent.find(x => x.kind === 'external').phone, '01000000000');
  const pending = sent.find(x => x.kind === 'external');
  const { id: _ignored, ...fields } = pending;
  await denied(setDoc(doc(doctor.db, 'prescriptions', randomUUID()), { ...fields, medicines: '  ', createdAt: serverTimestamp() }));
  await denied(setDoc(doc(doctor.db, 'prescriptions', randomUUID()), { ...fields, customerId: customer.uid, createdAt: serverTimestamp() }));
  const cancelled = await book();
  await store.updateDoctorAppointmentStatus(cancelled, 'cancelled');
  await denied(issue(doctor, { id: cancelled }));
  await updateDoc(doc(admin.db, 'doctors', id), { active: false });
  await denied(getDocFromServer(doc(doctor.db, 'prescriptions', rx)));
  await store.removeDoctor(id);
  assert.equal((await getDocFromServer(doc(admin.db, 'users', doctor.uid))).data().disabled, true);
  assert.equal((await getDocFromServer(doc(admin.db, 'doctorAppointments', appointmentId))).exists(), true);
  await store.deleteAdminUser(other.uid);
  assert.equal((await getDocFromServer(doc(admin.db, 'doctorAccounts', oldId))).exists(), false);
  assert.equal((await getDocFromServer(doc(admin.db, 'doctors', oldId))).exists(), false);
});

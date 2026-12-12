// firebase emulators:exec --only firestore --project demo-nevera-verification "node --test audit/tests/consultation-referral.emulator.test.mjs"
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { deleteApp, initializeApp } from 'firebase/app';
import { connectFirestoreEmulator, doc, getDocFromServer, getFirestore, setDoc, terminate } from 'firebase/firestore';
import { appModules } from './appModules.mjs';

test('intake, post-call report, doctor referral and live patient booking status', { timeout: 60000 }, async t => {
  const endpoint = /^(localhost|127\.0\.0\.1):(\d+)$/.exec(process.env.FIRESTORE_EMULATOR_HOST || '');
  assert.ok(endpoint, 'A local Firestore emulator is required');
  async function client(isAdmin = false) {
    const uid = randomUUID();
    const app = initializeApp({ projectId: 'demo-nevera-verification', apiKey: 'demo' }, uid);
    const db = getFirestore(app);
    connectFirestoreEmulator(db, endpoint[1], Number(endpoint[2]), { mockUserToken: { sub: uid, admin: isAdmin } });
    t.after(async () => { await terminate(db); await deleteApp(app); });
    const modules = await appModules(t, app);
    await setDoc(doc(db, 'users', uid), { uid, role: 'customer', disabled: false, displayName: 'Sample', email: 'test@example.invalid', phone:'', photoURL:'' });
    return { uid, db, modules, service: await modules.ssrLoadModule('/src/services/consultations.ts') };
  }
  const admin = await client(true), patient = await client(), pharmacist = await client(), other = await client();
  const management = await admin.modules.ssrLoadModule('/src/services/admin.ts');
  await management.updateAdminUser(pharmacist.uid, { displayName: 'Test Pharmacist', phone: '', role: 'pharmacist', disabled: false });
  await pharmacist.service.setPharmacistAvailability(pharmacist.uid, 'available');
  const doctor = { id: randomUUID(), name: 'Sample Doctor', specialty: 'Test', active: true, clinicAddress: '', phone: '' };
  await setDoc(doc(admin.db,'doctors',doctor.id), doctor);
  const intake = { name:'Sample Patient', age: 32, problem:'Sample concern' };
  const id = await patient.service.requestConsultation(patient.uid, undefined, intake);
  assert.deepEqual((await getDocFromServer(doc(admin.db,'consultationPrivateData',id))).get('customerIntake'), intake);
  assert.equal(await pharmacist.service.claimConsultation(id, pharmacist.uid, 'Test Pharmacist'), true);
  await pharmacist.service.acceptConsultation(id, pharmacist.uid, 'Test Pharmacist');
  await patient.service.endConsultation(id, 90);
  const report = { problem:'Sample assessment', treatment:'Sample follow-up' };
  await pharmacist.service.savePharmacistReport(id, report);
  const session = { ...(await getDocFromServer(doc(pharmacist.db,'consultations',id))).data(), customerIntake: intake };
  const date = new Date(Date.now() + 86400000).toISOString();
  const book = () => pharmacist.service.bookDoctorReferral(session, pharmacist.uid, 'Test Pharmacist', doctor, 'Sample referral', date);
  const [appointmentId, secondId] = await Promise.all([book(), book()]);
  assert.equal(secondId, appointmentId);
  const summary = await getDocFromServer(doc(admin.db,'consultations',id));
  assert.equal(summary.get('doctorAppointmentId'), appointmentId);
  assert.equal(summary.get('pharmacistReport.treatment'), report.treatment);
  await assert.rejects(getDocFromServer(doc(other.db,'doctorAppointments',appointmentId)), { code:'permission-denied' });
  const initial = Promise.withResolvers(), changed = Promise.withResolvers();
  const stop = patient.service.subscribeToPatientAppointments(patient.uid, rows => {
    const appointment = rows.find(row => row.id === appointmentId);
    if (appointment?.status === 'requested') initial.resolve(appointment);
    if (appointment?.status === 'confirmed') changed.resolve(appointment);
  }, error => { initial.reject(error); changed.reject(error); });
  try {
    assert.equal((await initial.promise).appointmentAt, date);
    await management.updateDoctorAppointmentStatus(appointmentId, 'confirmed');
    assert.equal((await changed.promise).doctorName, doctor.name);
  } finally { stop(); }
  await assert.rejects(management.updateDoctorAppointmentStatus(appointmentId, 'cancelled'));
  const secondSessionId = await patient.service.requestConsultation(patient.uid, undefined, intake);
  await pharmacist.service.setPharmacistAvailability(pharmacist.uid, 'available');
  assert.equal(await pharmacist.service.claimConsultation(secondSessionId, pharmacist.uid, 'Test Pharmacist'), true);
  await pharmacist.service.acceptConsultation(secondSessionId, pharmacist.uid, 'Test Pharmacist');
  await patient.service.endConsultation(secondSessionId, 40);
  const history = await pharmacist.service.getConsultationHistory(pharmacist.uid, 'pharmacist');
  const earlier = history.find(item => item.id === id);
  assert.equal(earlier.doctorAppointmentId, appointmentId);
  assert.equal(earlier.customerIntake.name, intake.name);
  const second = history.find(item => item.id === secondSessionId);
  const cancelledId = await pharmacist.service.bookDoctorReferral(second, pharmacist.uid, 'Test Pharmacist', doctor, 'Follow-up', date);
  await management.updateDoctorAppointmentStatus(cancelledId, 'cancelled');
  assert.equal((await getDocFromServer(doc(patient.db, 'doctorAppointments', cancelledId))).get('status'), 'cancelled');
});

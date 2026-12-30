import { logAdminAction } from './audit';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, initializeAuth, inMemoryPersistence,
} from 'firebase/auth';
import {
  collection, doc, getDocFromServer, getDocsFromServer, limit, onSnapshot, query, runTransaction,
  serverTimestamp, setDoc, updateDoc, where,
} from 'firebase/firestore';
import { app, auth, db } from './firebase';
import type { Doctor, DoctorAppointment, Prescription } from '@/types';

// Firebase Auth signs in the newly created account. Use a short-lived, memory-only
// instance so the primary app keeps the administrator's credentials for Firestore.
export async function createDoctorAccount(
  doctor: Omit<Doctor, 'id' | 'hasAccount'>, email: string, password: string, existingId?: string
) {
  if (!auth.currentUser || !doctor.name.trim() || !doctor.specialty.trim() || password.length < 15) {
    throw new Error('Invalid account details');
  }
  // Admin-only query before creating even a regular Auth identity.
  await getDocsFromServer(query(collection(db, 'doctorAccounts'), limit(1)));
  const profile = existingId ? doc(db, 'doctors', existingId) : doc(collection(db, 'doctors'));
  const mapping = doc(db, 'doctorAccounts', profile.id);
  if (existingId && (await getDocFromServer(mapping)).exists()) throw new Error('Already linked');
  const emulator = auth.emulatorConfig;
  if (app.options.projectId?.startsWith('demo-') && !emulator) throw new Error('Missing local Auth');
  const secondary = initializeApp(app.options, 'doctor-' + crypto.randomUUID());
  try {
    const signup = initializeAuth(secondary, { persistence: inMemoryPersistence });
    if (emulator) {
      connectAuthEmulator(signup, 'http://' + emulator.host + ':' + emulator.port, { disableWarnings: true });
    }
    const { user } = await createUserWithEmailAndPassword(signup, email.trim(), password);
    const identity = doc(db, 'users', user.uid);
    try {
      await runTransaction(db, async tx => {
        const entry = await tx.get(profile);
        if (entry.exists() !== !!existingId || entry.data()?.hasAccount ||
            (await tx.get(mapping)).exists() || (await tx.get(identity)).exists()) {
          throw new Error('Doctor record changed');
        }
        const fields = {
          name: doctor.name.trim(), specialty: doctor.specialty.trim(),
          clinicAddress: doctor.clinicAddress.trim(), phone: doctor.phone.trim(),
          active: entry.data()?.active ?? doctor.active,
        };
        tx.set(profile, { ...fields, hasAccount: true, updatedAt: serverTimestamp() }, { merge: true });
        tx.set(mapping, { uid: user.uid });
        logAdminAction(tx, 'account.role', user.uid);
        tx.set(identity, {
          uid: user.uid, displayName: fields.name, email: user.email, phone: fields.phone,
          photoURL: '', role: 'doctor', disabled: false, doctorId: profile.id,
          createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
        });
      });
    } catch (error) {
      // A network failure may hide a successful commit. Only clean up a new
      // identity when the server can confirm the profile was never committed.
      const saved = await getDocFromServer(identity).catch(() => null);
      if (saved?.data()?.doctorId === profile.id) return profile.id;
      if (saved && !saved.exists()) await deleteUser(user);
      else throw new Error('Verify account in Firebase before retrying');
      throw error;
    }
    return profile.id;
  } finally {
    await deleteApp(secondary);
  }
}

export function watchDoctor(doctorId: string, receive: (doctor: Doctor) => void, fail: () => void) {
  return onSnapshot(doc(db, 'doctors', doctorId), { includeMetadataChanges: true }, snapshot => {
    if (snapshot.metadata.fromCache) return;
    if (!snapshot.data()?.active) return fail();
    receive({ ...snapshot.data(), id: snapshot.id } as Doctor);
  }, fail);
}

export function watchAppointments(doctorId: string | null, receive: (rows: DoctorAppointment[]) => void, fail: () => void) {
  const source = collection(db, 'doctorAppointments');
  const appointments = doctorId === null ? source : query(source, where('doctorId', '==', doctorId));
  return onSnapshot(appointments, { includeMetadataChanges: true }, snap => {
    // Only display server-confirmed clinical records and dispensing status.
    if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
    const rows = snap.docs.map(d => ({ ...d.data(), id: d.id } as DoctorAppointment));
    receive(rows.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))));
  }, fail);
}

export function watchPrescriptions(
  owner: { doctorId: string; uid: string } | null,
  receive: (rows: Prescription[]) => void, fail: () => void
) {
  const source = collection(db, 'prescriptions');
  const inbox = owner ? query(source, where('doctorId', '==', owner.doctorId), where('authorUid', '==', owner.uid)) : source;
  return onSnapshot(inbox, { includeMetadataChanges: true }, snap => {
    // Only display server-confirmed clinical records and dispensing status.
    if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
    const rows = snap.docs.map(d => {
      const data = d.data({ serverTimestamps: 'estimate' });
      return { ...data, id: d.id, createdAt: data.createdAt.toDate().toISOString() } as Prescription;
    });
    receive(rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }, fail);
}

type Patient = { kind: 'referral'; appointment: DoctorAppointment }
  | { kind: 'external'; draftId: string; patientName: string; phone: string };

export async function sendPrescription(doctor: Doctor, patient: Patient, medicines: string, notes: string) {
  const authorUid = auth.currentUser?.uid;
  if (!authorUid || !medicines.trim() || medicines.length > 4000 || notes.length > 2000) {
    throw new Error('Invalid prescription');
  }
  const referral = patient.kind === 'referral' ? patient.appointment : null;
  if (referral && (referral.doctorId !== doctor.id || referral.status === 'cancelled')) {
    throw new Error('Invalid referral');
  }
  const target = patient.kind === 'referral'
    ? { appointmentId: patient.appointment.id, customerId: patient.appointment.customerId,
        patientName: patient.appointment.customerName, phone: '' }
    : { appointmentId: '', customerId: '', patientName: patient.patientName.trim(),
        phone: patient.phone.replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 1632)).replace(/[\s()-]/g, '') };
  if (!target.patientName || (patient.kind === 'external' && !/^\+?[0-9]{8,15}$/.test(target.phone))) {
    throw new Error('Invalid patient');
  }
  const id = patient.kind === 'referral' ? 'ref_' + patient.appointment.id : patient.draftId;
  await setDoc(doc(db, 'prescriptions', id), {
    ...target, kind: patient.kind, doctorId: doctor.id, authorUid, doctorName: doctor.name,
    medicines: medicines.trim(), notes: notes.trim(), status: 'pending', createdAt: serverTimestamp(),
  });
}

export async function markDispensed(id: string) {
  if (!auth.currentUser) throw new Error('Sign in required');
  await updateDoc(doc(db, 'prescriptions', id), {
    status: 'dispensed', dispensedBy: auth.currentUser.uid, dispensedAt: serverTimestamp(),
  });
}

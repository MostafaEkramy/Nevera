import { logAdminAction } from './audit';
import {
  collection,
  doc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  writeBatch,
  runTransaction,
  arrayUnion,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp,
  onSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { onValue, ref as databaseRef } from 'firebase/database';
import { auth, db, realtimeDb } from './firebase';
import { canRateConsultation, isStarRating } from '@/utils/consultationRating';
import type {
  Consultation,
  ConsultationIntake,
  Doctor,
  DoctorAppointment,
  SkincareRoutine,
  PharmacistProfile,
} from '@/types';

/**
 * SMART QUEUE & CONSULTATION SERVICE
 *
 * Security & Scalability Note:
 * For production commercial deployment, atomic allocation should be managed
 * via a trusted backend or Firebase Cloud Functions.
 */

export async function requestConsultation(
  customerId: string,
  customerSkinSummary: { skinType: string; skinConcerns: string[]; allergies: string[] } | undefined,
  customerIntake: ConsultationIntake,
  consent: boolean
): Promise<string> {
  if (consent !== true) throw new Error("Consultation consent required");
  const consultRef = doc(collection(db, 'consultations'));
  const now = new Date().toISOString();

  const newConsultation: Consultation = {
    id: consultRef.id,
    customerId,
    queueVersion: 2,
    // Waiting queue documents are visible to approved pharmacists; keep identity
    // and health details in consultationPrivateData until assignment.
    customerName: 'Client',
    pharmacistId: '',
    pharmacistName: '',
    status: 'waiting',
    startedAt: now,
    endedAt: '',
    duration: 0,
    notes: '',
    recommendations: [],
    rejectedBy: [],
  };

  // One rolling window per account. The database verifies all five timestamps
  // against its own clock, including concurrent requests from separate tabs.
  const gate = doc(db, 'consultationLimits', customerId);
  await runTransaction(db, async batch => {
    const prior = (await batch.get(gate)).data();
    batch.set(gate, {
      sessionId: consultRef.id, at: serverTimestamp(),
      t1: prior?.at ?? null, t2: prior?.t1 ?? null,
      t3: prior?.t2 ?? null, t4: prior?.t3 ?? null,
    });
    batch.set(consultRef, {
      ...newConsultation,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'consultationPrivateData', consultRef.id), {
      consultationId: consultRef.id,
      customerId,
      consentVersion: 1,
      customerIntake,
      ...(customerSkinSummary ? { customerSkinSummary } : {}),
      createdAt: serverTimestamp(),
    });
  });

  return consultRef.id;
}

export async function getConsultationIntake(consultationId: string) {
  const snapshot = await getDocFromServer(doc(db, 'consultationPrivateData', consultationId));
  const data = snapshot.data();
  return { intake: data?.customerIntake as ConsultationIntake | undefined, reportConsent: data?.consentVersion === 1 };
}

export async function savePharmacistReport(
  consultationId: string,
  report: Pick<NonNullable<Consultation['pharmacistReport']>, 'problem' | 'treatment'>,
  previous?: Consultation['pharmacistReport']
): Promise<void> {
  const ref = doc(db, 'consultations', consultationId);
  await runTransaction(db, async tx => {
    const session = (await tx.get(ref)).data() as Consultation | undefined;
    if (!session || session.pharmacistId !== auth.currentUser?.uid || session.status !== 'ended') {
      throw new Error('Consultation unavailable');
    }
    const current = session.pharmacistReport;
    if (current?.updatedAt !== previous?.updatedAt || current?.problem !== previous?.problem ||
      current?.treatment !== previous?.treatment) throw new Error('Report already updated');
    tx.update(ref, {
      pharmacistReport: { ...report, updatedAt: new Date().toISOString() },
      updatedAt: serverTimestamp(),
    });
  });
}

export async function getActiveDoctors(): Promise<Doctor[]> {
  const snap = await getDocs(query(collection(db, 'doctors'), where('active', '==', true)));
  return snap.docs.map((entry) => ({ id: entry.id, ...(entry.data() as Omit<Doctor, 'id'>) }));
}

export async function bookDoctorReferral(
  consultation: Consultation,
  pharmacistId: string,
  pharmacistName: string,
  doctor: Doctor,
  reason: string,
  appointmentAt: string
): Promise<string> {
  const appointmentRef = doc(collection(db, 'doctorAppointments'));
  const appointment: DoctorAppointment = {
    id: appointmentRef.id,
    consultationId: consultation.id,
    customerId: consultation.customerId,
    customerName: consultation.customerIntake?.name || consultation.customerName,
    pharmacistId,
    pharmacistName,
    doctorId: doctor.id,
    doctorName: doctor.name,
    reason: reason.trim(),
    appointmentAt,
    status: 'requested',
    createdAt: new Date().toISOString(),
  };
  const batch = writeBatch(db);
  batch.set(appointmentRef, { ...appointment, updatedAt: serverTimestamp() });
  batch.update(doc(db, 'consultations', consultation.id), {
    doctorAppointmentId: appointmentRef.id,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
  return appointmentRef.id;
}

// No reservation on notification. The first confirmed click claims both the
// request and this pharmacist's availability in the same Firestore commit.
export async function acceptConsultation(
  consultationId: string,
  pharmacistId: string,
  pharmacistName: string
): Promise<boolean> {
  if (auth.currentUser?.uid !== pharmacistId) return false;
  const call = doc(db, 'consultations', consultationId);
  const profile = doc(db, 'pharmacistProfiles', pharmacistId);
  try {
    return await runTransaction(db, async tx => {
      const session = (await tx.get(call)).data() as Consultation | undefined;
      if (!session || session.customerId === pharmacistId) return false;
      // Finish rings assigned by the previous release without creating new ones.
      const legacyRing = session.status === 'ringing' && session.pharmacistId === pharmacistId;
      if (!legacyRing && (session.status !== 'waiting' || session.queueVersion !== 2 || session.pharmacistId !== '')) {
        return false;
      }
      const account = (await tx.get(profile)).data();
      if (account?.status !== 'approved' || (!legacyRing && account.availability !== 'available')) return false;
      tx.update(profile, { availability: 'busy', updatedAt: serverTimestamp() });
      tx.update(call, {
        status: 'inCall',
        pharmacistId,
        pharmacistName,
        startedAt: new Date().toISOString(),
        updatedAt: serverTimestamp(),
      });
      return true;
    });
  } catch (error) {
    // The winner is now the only pharmacist allowed to read the session.
    // Distinguish a lost race from a rejected write to a still-open request.
    if ((error as { code?: string }).code !== 'permission-denied') throw error;
    const latest = await getDocFromServer(call).catch(readError => {
      if (readError.code === 'permission-denied') return null;
      throw readError;
    });
    if (!latest?.exists() || !['waiting', 'ringing'].includes(latest.data().status)) return false;
    if ((await getDocFromServer(profile)).data()?.availability === 'busy') return false;
    throw error;
  }
}

// Only pre-upgrade calls have a private ring to release. Ignoring a shared
// waiting request never removes it from another pharmacist's screen.
export async function releaseLegacyRing(consultationId: string, pharmacistId: string) {
  const ref = doc(db, 'consultations', consultationId);
  await runTransaction(db, async tx => {
    const current = (await tx.get(ref)).data();
    if (current?.status !== 'ringing' || current.pharmacistId !== pharmacistId) return;
    tx.update(ref, {
      status: 'waiting', pharmacistId: '', pharmacistName: '',
      rejectedBy: arrayUnion(pharmacistId), updatedAt: serverTimestamp(),
    });
  });
}

export async function endConsultation(
  consultationId: string,
  durationSeconds: number
): Promise<void> {
  const consultRef = doc(db, 'consultations', consultationId);
  // Both participants may hang up together. Keep the first completed record.
  await runTransaction(db, async tx => {
    const session = (await tx.get(consultRef)).data() as Consultation | undefined;
    if (!session || !['inCall', 'accepted', 'ended'].includes(session.status)) {
      throw new Error('Consultation is not active');
    }
    if (session.status !== 'ended') {
      tx.update(consultRef, {
        status: 'ended',
        endedAt: new Date().toISOString(),
        duration: durationSeconds,
        updatedAt: serverTimestamp(),
      });
    }
  }).catch(async error => {
    // Rules may reject the second hang-up before the SDK retries its transaction.
    // Only accept a confirmed completion of this participant's own call.
    if (error?.code !== 'permission-denied') throw error;
    const saved = (await getDocFromServer(consultRef)).data() as Consultation | undefined;
    const uid = auth.currentUser?.uid;
    if (!uid || saved?.status !== 'ended' ||
        (saved.customerId !== uid && saved.pharmacistId !== uid)) throw error;
  });
}

export async function rateConsultation(consultationId: string, stars: number) {
  const userId = auth.currentUser?.uid;
  if (!userId || !isStarRating(stars)) throw new Error('Invalid rating');
  const ref = doc(db, 'consultations', consultationId);
  return runTransaction(db, async tx => {
    const session = (await tx.get(ref)).data() as Consultation | undefined;
    if (!session || session.customerId !== userId) throw new Error('Consultation unavailable');
    if (isStarRating(session.patientRating)) return 'alreadyRated';
    if (!canRateConsultation(session, userId)) throw new Error('Consultation cannot be rated');
    tx.update(ref, { patientRating: stars });
    return 'submitted';
  });
}

export async function cancelConsultationRequest(consultationId: string): Promise<boolean> {
  const ref = doc(db, 'consultations', consultationId);
  return runTransaction(db, async tx => {
    const current = (await tx.get(ref)).data();
    if (!current || current.customerId !== auth.currentUser?.uid) return false;
    if (current.status === 'cancelled') return true;
    if (!['waiting', 'ringing'].includes(current.status)) return false;
    tx.update(ref, { status: 'cancelled', updatedAt: serverTimestamp() });
    return true;
  });
}

// Queue and audio controls only need the session document. Connecting and
// hanging up must never depend on reading the patient's separate intake.
export function subscribeToConsultationStatus(
  consultationId: string,
  onUpdate: (consultation: Consultation) => void,
  onUnavailable?: () => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'consultations', consultationId),
    (snap) => {
      if (snap.exists()) {
        onUpdate({ ...(snap.data() as Consultation), id: snap.id });
      } else if (!snap.metadata.fromCache) {
        onUnavailable?.();
      }
    },
    (err) => {
      // The SDK retries transient failures. A terminal error ends the listener.
      if (import.meta.env.DEV && err.code !== 'permission-denied') console.error('Consultation subscription error:', err.code);
      onUnavailable?.();
    }
  );
}

// Only the assigned pharmacist's room needs the separate clinical details.
// Keep one listener for the assignment so reports, ratings and call-state changes
// do not re-fetch the intake. Admin corrections and deletions still propagate.
export function subscribeToConsultation(
  consultationId: string,
  onUpdate: (consultation: Consultation) => void,
  onUnavailable?: () => void
): Unsubscribe {
  const viewer = auth.currentUser?.uid;
  let session: Consultation;
  let details: Pick<Consultation, 'customerIntake' | 'customerSkinSummary' | 'reportConsent'> | undefined;
  let stopIntake: Unsubscribe | undefined;

  const clearIntake = () => {
    stopIntake?.();
    stopIntake = undefined;
    details = undefined;
  };
  const stopSession = subscribeToConsultationStatus(consultationId, next => {
    if (session?.customerId !== next.customerId) clearIntake();
    session = next;
    if (!viewer || viewer !== auth.currentUser?.uid || viewer !== next.pharmacistId || next.status === 'waiting') {
      clearIntake();
      onUpdate(next);
      return;
    }
    if (stopIntake) {
      onUpdate({ ...next, ...details });
      return;
    }
    const intake = doc(db, 'consultationPrivateData', consultationId);
    stopIntake = onSnapshot(intake, { includeMetadataChanges: true }, snap => {
      if (viewer !== auth.currentUser?.uid) return;
      // A shared browser can hold an earlier user's cached snapshot. Only
      // merge a server-confirmed intake belonging to the current patient.
      if (snap.metadata.fromCache) {
        if (!details) onUpdate(session);
        return;
      }
      const record = snap.data();
      const data = record?.customerId === session.customerId ? record : undefined;
      details = {
        reportConsent: data?.consentVersion === 1,
        ...(data?.customerIntake ? { customerIntake: data.customerIntake } : {}),
        ...(data?.customerSkinSummary ? { customerSkinSummary: data.customerSkinSummary } : {}),
      };
      onUpdate({ ...session, ...details });
    }, err => {
      clearIntake();
      if (import.meta.env.DEV && err.code !== 'permission-denied') console.warn('Consultation intake unavailable:', err.code);
      if (viewer === auth.currentUser?.uid) onUpdate(session);
    });
  }, () => {
    clearIntake();
    onUnavailable?.();
  });
  return () => {
    stopSession();
    clearIntake();
  };
}

function assignedQuery(pharmacistId: string, activeOnly: boolean) {
  const assigned = query(collection(db, 'consultations'), where('pharmacistId', '==', pharmacistId));
  return activeOnly ? query(assigned, where('status', 'in', ['ringing', 'accepted', 'inCall'])) : assigned;
}

function activeSessions(docs: { id: string; data(): Record<string, unknown> }[]) {
  return docs.map(d => ({ ...d.data(), id: d.id } as Consultation))
    .filter(s => ['ringing', 'accepted', 'inCall'].includes(s.status));
}

export function subscribeToActiveConsultations(
  pharmacistId: string,
  onUpdate: (sessions: Consultation[]) => void
): Unsubscribe {
  let unsubscribe: Unsubscribe;
  const listen = (indexed: boolean) => {
    unsubscribe = onSnapshot(assignedQuery(pharmacistId, indexed), { includeMetadataChanges: true }, snap => {
      if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites) onUpdate(activeSessions(snap.docs));
    }, err => {
      if (indexed && err.code === 'failed-precondition') listen(false);
      else if (import.meta.env.DEV) console.warn('Could not read active consultations:', err.code);
    });
  };
  listen(true);
  return () => unsubscribe();
}

export function subscribeToWaitingQueue(
  onUpdate: (waitingConsultations: Consultation[]) => void
): Unsubscribe {
  const orderedQuery = query(
    collection(db, 'consultations'),
    where('status', '==', 'waiting'),
    where('queueVersion', '==', 2),
    orderBy('createdAt', 'asc'),
    limit(50)
  );
  const fallbackQuery = query(
    collection(db, 'consultations'),
    where('status', '==', 'waiting'),
    where('queueVersion', '==', 2),
    limit(50)
  );

  let activeUnsub: Unsubscribe | null = null;
  let cancelled = false;

  const startListener = (q: typeof orderedQuery, allowFallback: boolean) => {
    activeUnsub = onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snap) => {
        if (snap.metadata.fromCache) return onUpdate([]);
        const list = snap.docs
          .map((d) => ({ ...d.data(), id: d.id } as Consultation))
          .sort((a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime());
        onUpdate(list);
      },
      (err) => {
        if (allowFallback && (err as { code?: string })?.code === 'failed-precondition' && !cancelled) {
          activeUnsub?.();
          startListener(fallbackQuery, false);
          return;
        }
        onUpdate([]);
        if (import.meta.env.DEV) console.warn('Waiting queue subscription error:', err.code);
      }
    );
  };

  startListener(orderedQuery, true);

  return () => {
    cancelled = true;
    activeUnsub?.();
  };
}

// Never release a busy profile on a stale snapshot or after a different tab
// has accepted another request. Called only when the open-session list is empty.
export async function restorePharmacistAvailabilityIfIdle(pharmacistId: string) {
  const ref = doc(db, 'pharmacistProfiles', pharmacistId);
  const before = (await getDocFromServer(ref)).data();
  if (before?.status !== 'approved' || before.availability === 'available') return;
  const snapshot = await getDocsFromServer(assignedQuery(pharmacistId, true)).catch(error => {
    if (error.code !== 'failed-precondition') throw error;
    return getDocsFromServer(assignedQuery(pharmacistId, false));
  });
  if (activeSessions(snapshot.docs).length > 0) return;
  await runTransaction(db, async tx => {
    const current = (await tx.get(ref)).data();
    if (current?.status !== 'approved' || current.availability !== before.availability) return;
    if (before.updatedAt instanceof Timestamp
      ? !before.updatedAt.isEqual(current.updatedAt)
      : current.updatedAt !== before.updatedAt) return;
    tx.update(ref, { availability: 'available', updatedAt: serverTimestamp() });
  });
}

export function subscribeToPharmacistPresence(
  pharmacistId: string,
  onUpdate: (isOnline: boolean) => void
): Unsubscribe {
  if (!realtimeDb) {
    return onSnapshot(
      doc(db, 'pharmacistProfiles', pharmacistId),
      (snap) => {
        if (!snap.exists()) {
          onUpdate(false);
          return;
        }
        const data = snap.data() as PharmacistProfile;
        onUpdate(data.status === 'approved' && data.availability !== 'offline');
      },
      () => onUpdate(false)
    );
  }
  return onValue(
    databaseRef(realtimeDb, `pharmacistPresence/${pharmacistId}`),
    (snapshot) => onUpdate(snapshot.exists()),
    () => onUpdate(false)
  );
}

export type AdminConsultation = Consultation & { intakeUnavailable?: boolean };

export function canDeleteConsultation(status: Consultation['status']): boolean {
  return ['ended', 'cancelled', 'missed', 'rejected'].includes(status);
}

// A referral is a separate appointment and stays valid after its session is removed.
export async function deleteConsultation(session: Consultation): Promise<boolean> {
  const { id } = session;
  if (!id || id.includes('/')) throw new Error('Invalid consultation ID');
  const ref = doc(db, 'consultations', id);
  return runTransaction(db, async transaction => {
    const snapshot = await transaction.get(ref);
    const current = snapshot.data() as Consultation | undefined;
    if (!current || !canDeleteConsultation(current.status) || current.status !== session.status ||
        current.customerId !== session.customerId || current.notes !== session.notes ||
        current.patientRating !== session.patientRating ||
        current.pharmacistReport?.updatedAt !== session.pharmacistReport?.updatedAt ||
        current.pharmacistReport?.problem !== session.pharmacistReport?.problem ||
        current.pharmacistReport?.treatment !== session.pharmacistReport?.treatment) {
      return false;
    }
    transaction.delete(doc(db, 'consultationPrivateData', id));
    transaction.delete(doc(db, 'callSignaling', id));
    transaction.delete(ref);
    logAdminAction(transaction, 'consultation.delete', id);
    return true;
  });
}

// Intake is written once, while the call status and pharmacist report can change.
// Keep the private reads local to this admin page and reuse them across updates.
export function subscribeToAdminConsultations(
  onUpdate: (sessions: AdminConsultation[]) => void,
  onError: () => void
): Unsubscribe {
  const intakes = new Map<string, Promise<ConsultationIntake | undefined>>();
  let revision = 0;
  const sessions = query(collection(db, 'consultations'), orderBy('createdAt', 'desc'));
  const unsubscribe = onSnapshot(sessions, async snapshot => {
    const current = ++revision;
    try {
      for (const change of snapshot.docChanges()) {
        if (change.type === 'removed') intakes.delete(change.doc.id);
      }
      const rows = await Promise.all(snapshot.docs.map(async entry => {
        const session = { ...entry.data(), id: entry.id } as Consultation;
        let intake = intakes.get(entry.id);
        if (!intake) {
          intake = getDocFromServer(doc(db, 'consultationPrivateData', entry.id))
            .then(data => data.data()?.customerIntake as ConsultationIntake | undefined);
          intakes.set(entry.id, intake);
        }
        try {
          return { ...session, customerIntake: await intake ?? session.customerIntake };
        } catch {
          // One unavailable form should not hide reports from the rest of the list.
          intakes.delete(entry.id);
          return { ...session, intakeUnavailable: !session.customerIntake };
        }
      }));
      if (revision === current) onUpdate(rows);
    } catch {
      if (revision === current) onError();
    }
  }, () => {
    revision++;
    onError();
  });
  return () => {
    revision++;
    unsubscribe();
  };
}

// The pharmacist dashboard and history need only session fields. Watch for removals
// without downloading every private intake again on each update.
export function subscribeToPharmacistHistory(
  pharmacistId: string,
  onUpdate: (sessions: Consultation[]) => void,
  onError: () => void
): Unsubscribe {
  const sessions = query(collection(db, 'consultations'), where('pharmacistId', '==', pharmacistId));
  return onSnapshot(sessions, snapshot => {
    const rows = snapshot.docs.map(entry => ({ ...entry.data(), id: entry.id }) as Consultation);
    onUpdate(rows.sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt)));
  }, onError);
}

export async function getConsultationHistory(
  userId: string,
  role: 'customer' | 'pharmacist' | 'admin'
): Promise<Consultation[]> {
  try {
    let q;
    if (role === 'customer') {
      q = query(collection(db, 'consultations'), where('customerId', '==', userId));
    } else if (role === 'pharmacist') {
      q = query(collection(db, 'consultations'), where('pharmacistId', '==', userId));
    } else {
      q = query(collection(db, 'consultations'), orderBy('createdAt', 'desc'));
    }
    const snap = await getDocs(q);
    const consultations = await Promise.all(snap.docs.map(async (d) => {
      const consultation = { id: d.id, ...(d.data() as Omit<Consultation, 'id'>) };
      try {
        const privateSnap = await getDocFromServer(doc(db, 'consultationPrivateData', d.id));
        if (privateSnap.exists()) {
          consultation.customerIntake = privateSnap.data().customerIntake;
          consultation.customerSkinSummary = privateSnap.data().customerSkinSummary;
        }
      } catch (error) {
        if (import.meta.env.DEV) console.warn('Could not read private intake for consultation:', d.id, error);
      }
      return consultation;
    }));
    return consultations.sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
  } catch (err) {
    if (import.meta.env.DEV) console.error('Error fetching consultation history:', err);
    return [];
  }
}

// Keep existing patient plans readable after retiring the pharmacist builder.
export async function getCustomerRoutines(customerId: string): Promise<SkincareRoutine[]> {
  try {
    const q = query(collection(db, 'skincareRoutines'), where('customerId', '==', customerId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SkincareRoutine, 'id'>) }));
  } catch (err) {
    if (import.meta.env.DEV) console.error('Error getting customer routines:', err);
    return [];
  }
}

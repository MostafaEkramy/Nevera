import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  writeBatch,
  updateDoc,
  runTransaction,
  arrayUnion,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  serverTimestamp,
  onSnapshot,
  Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { get as getRealtimeValue, onValue, ref as databaseRef } from 'firebase/database';
import { auth, db, realtimeDb } from './firebase';
import type {
  Consultation,
  ConsultationIntake,
  Doctor,
  DoctorAppointment,
  SkincareRoutine,
  PharmacistAvailability,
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
  customerIntake: ConsultationIntake
): Promise<string> {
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

  const batch = writeBatch(db);
  batch.set(consultRef, {
    ...newConsultation,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'consultationPrivateData', consultRef.id), {
    consultationId: consultRef.id,
    customerId,
    customerIntake,
    ...(customerSkinSummary ? { customerSkinSummary } : {}),
    createdAt: serverTimestamp(),
  });
  await batch.commit();

  return consultRef.id;
}

/**
 * Called by an available approved pharmacist to claim the oldest waiting consultation in the queue.
 * Uses bounded, indexed queries so queue work does not read all historical calls.
 */
export async function tryClaimWaitingConsultation(
  pharmacistId: string,
  pharmacistName: string
): Promise<string | null> {
  try {
    if (realtimeDb) {
      const presence = await getRealtimeValue(databaseRef(realtimeDb, `pharmacistPresence/${pharmacistId}`));
      if (!presence.exists()) return null;
    } else {
      const profileSnap = await getDoc(doc(db, 'pharmacistProfiles', pharmacistId));
      if (!profileSnap.exists()) return null;
      const profileData = profileSnap.data() as PharmacistProfile;
      if (profileData.status !== 'approved' || profileData.availability === 'offline') return null;
    }

    // Read only active assignments, not the pharmacist's entire call history.
    const myConsultsSnap = await getDocs(
      query(
        collection(db, 'consultations'),
        where('pharmacistId', '==', pharmacistId)
      )
    );

    const nowMs = Date.now();
    let hasActiveCall = false;
    for (const d of myConsultsSnap.docs) {
      const c = d.data() as Consultation;
      if (!['ringing', 'accepted', 'inCall'].includes(c.status)) continue;
      if (c.status === 'ringing') {
        const updatedAt = d.data().updatedAt;
        const updatedMs = updatedAt instanceof Timestamp
          ? updatedAt.toMillis()
          : Date.parse(c.startedAt);
        if (Number.isFinite(updatedMs) && nowMs - updatedMs > 45_000) {
          await rejectConsultation(d.id, pharmacistId);
          continue;
        }
      }
      hasActiveCall = true;
    }

    if (hasActiveCall) {
      return null;
    }

    // A busy customer request is claimed transactionally. Page through a
    // bounded number of oldest requests when this pharmacist has rejected some.
    let cursor: (typeof myConsultsSnap.docs)[number] | undefined;
    let useOrderedQuery = true;
    for (let page = 0; page < 10; page += 1) {
      const pageQuery = useOrderedQuery
        ? (cursor
            ? query(
                collection(db, 'consultations'),
                where('status', '==', 'waiting'),
                where('queueVersion', '==', 2),
                orderBy('createdAt', 'asc'),
                startAfter(cursor),
                limit(50)
              )
            : query(
                collection(db, 'consultations'),
                where('status', '==', 'waiting'),
                where('queueVersion', '==', 2),
                orderBy('createdAt', 'asc'),
                limit(50)
              ))
        : query(
            collection(db, 'consultations'),
            where('status', '==', 'waiting'),
            where('queueVersion', '==', 2),
            limit(50)
          );
      let waitingSnap;
      try {
        waitingSnap = await getDocs(pageQuery);
      } catch (queryErr: unknown) {
        if (useOrderedQuery && (queryErr as { code?: string })?.code === 'failed-precondition') {
          useOrderedQuery = false;
          waitingSnap = await getDocs(
            query(
              collection(db, 'consultations'),
              where('status', '==', 'waiting'),
              where('queueVersion', '==', 2),
              limit(50)
            )
          );
        } else {
          throw queryErr;
        }
      }
      if (waitingSnap.empty) return null;

      const candidates = useOrderedQuery
        ? waitingSnap.docs
        : [...waitingSnap.docs].sort(
            (a, b) =>
              new Date((a.data() as Consultation).startedAt || 0).getTime() -
              new Date((b.data() as Consultation).startedAt || 0).getTime()
          );

      for (const candidate of candidates) {
        const data = candidate.data() as Omit<Consultation, 'id'>;
        if ((data.rejectedBy || []).includes(pharmacistId)) continue;
        const claimed = await claimConsultation(candidate.id, pharmacistId, pharmacistName);
        if (claimed) return candidate.id;
      }

      if (!useOrderedQuery || waitingSnap.size < 50) return null;
      cursor = waitingSnap.docs[waitingSnap.docs.length - 1];
    }
    return null;
  } catch (err) {
    console.warn('Error claiming waiting consultation:', err);
    return null;
  }
}

export async function claimConsultation(id: string, pharmacistId: string, pharmacistName: string) {
  const consultRef = doc(db, 'consultations', id);
  const pharmRef = doc(db, 'pharmacistProfiles', pharmacistId);
  return runTransaction(db, async (tx) => {
    const freshConsult = await tx.get(consultRef);
    const freshPharm = await tx.get(pharmRef);
    if (!freshConsult.exists() || !freshPharm.exists()) return false;

    const cData = freshConsult.data() as Consultation;
    const pData = freshPharm.data() as PharmacistProfile;
    if (cData.status === 'ringing' && cData.pharmacistId === pharmacistId) return true;
    if (cData.status !== 'waiting' || pData.status !== 'approved' || pData.availability !== 'available') return false;

    tx.update(pharmRef, { availability: 'busy', updatedAt: serverTimestamp() });
    tx.update(consultRef, {
      pharmacistId,
      pharmacistName,
      status: 'ringing',
      updatedAt: serverTimestamp(),
    });
    return true;
  });
}

export async function savePharmacistReport(
  consultationId: string,
  report: Pick<NonNullable<Consultation['pharmacistReport']>, 'problem' | 'treatment'>
): Promise<void> {
  await updateDoc(doc(db, 'consultations', consultationId), {
    pharmacistReport: { ...report, updatedAt: new Date().toISOString() },
    updatedAt: serverTimestamp(),
  });
}

export function subscribeToPatientAppointments(
  customerId: string,
  onUpdate: (appointments: DoctorAppointment[]) => void,
  onError: () => void
): Unsubscribe {
  const appointments = query(collection(db, 'doctorAppointments'), where('customerId', '==', customerId));
  return onSnapshot(appointments, snapshot => {
    const rows = snapshot.docs.map(d => ({ ...d.data(), id: d.id } as DoctorAppointment));
    onUpdate(rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }, onError);
}

export function subscribeToReferral(id: string, onUpdate: (appointment: DoctorAppointment | null) => void, onError: () => void) {
  return onSnapshot(doc(db, 'doctorAppointments', id), snap => {
    onUpdate(snap.exists() ? { ...snap.data(), id: snap.id } as DoctorAppointment : null);
  }, onError);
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
  if (!reason.trim() || !Number.isFinite(Date.parse(appointmentAt)) || Date.parse(appointmentAt) <= Date.now()) {
    throw new Error('A referral requires a reason and a future appointment time.');
  }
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
  const sessionRef = doc(db, 'consultations', consultation.id);
  const batch = writeBatch(db);
  batch.set(appointmentRef, { ...appointment, updatedAt: serverTimestamp() });
  batch.update(sessionRef, { doctorAppointmentId: appointmentRef.id, updatedAt: serverTimestamp() });
  try {
    await batch.commit();
    return appointmentRef.id;
  } catch (error) {
    // A previous submission may already have committed this same request.
    const existingId = (await getDocFromServer(sessionRef)).get('doctorAppointmentId');
    if (existingId) {
      const existing = await getDocFromServer(doc(db, 'doctorAppointments', existingId));
      if (existing.get('pharmacistId') === pharmacistId && existing.get('doctorId') === doctor.id &&
          existing.get('appointmentAt') === appointmentAt && existing.get('reason') === appointment.reason) {
        return existingId;
      }
    }
    throw error;
  }
}

export async function acceptConsultation(
  consultationId: string,
  pharmacistId?: string,
  pharmacistName?: string
): Promise<void> {
  const consultRef = doc(db, 'consultations', consultationId);
  const updateData: Record<string, unknown> = {
    status: 'inCall',
    startedAt: new Date().toISOString(),
    updatedAt: serverTimestamp(),
  };
  if (pharmacistId) {
    updateData.pharmacistId = pharmacistId;
  }
  if (pharmacistName) {
    updateData.pharmacistName = pharmacistName;
  }

  await updateDoc(consultRef, updateData);
}

export async function rejectConsultation(
  consultationId: string,
  pharmacistId: string
): Promise<void> {
  const consultRef = doc(db, 'consultations', consultationId);

  // Put consultation back in queue and record rejecting pharmacist so it isn't immediately re-routed to them
  await updateDoc(consultRef, {
    status: 'waiting',
    pharmacistId: '',
    pharmacistName: '',
    rejectedBy: arrayUnion(pharmacistId),
    updatedAt: serverTimestamp(),
  });

  // Free up pharmacist
  if (pharmacistId) {
    await updateDoc(doc(db, 'pharmacistProfiles', pharmacistId), {
      availability: 'available',
      updatedAt: serverTimestamp(),
    });
  }

}

export async function endConsultation(
  consultationId: string,
  durationSeconds: number,
  notes?: string
): Promise<void> {
  const consultRef = doc(db, 'consultations', consultationId);
  const consultSnap = await getDoc(consultRef);

  const updatePayload: Record<string, unknown> = {
    status: 'ended',
    endedAt: new Date().toISOString(),
    duration: durationSeconds,
    updatedAt: serverTimestamp(),
  };
  if (notes !== undefined) {
    updatePayload.notes = notes;
  }

  await updateDoc(consultRef, updatePayload);

  // Mark the pharmacist available only after the consultation is ended, and
  // only when this browser belongs to the assigned pharmacist.
  const pharmacistId = consultSnap.exists() ? String(consultSnap.data().pharmacistId || '') : '';
  if (pharmacistId && auth.currentUser?.uid === pharmacistId) {
    await setPharmacistAvailability(pharmacistId, 'available').catch((error) => {
      console.warn('Could not restore pharmacist availability:', error);
    });
  }
}

export async function addConsultationNotes(
  consultationId: string,
  notes: string
): Promise<void> {
  const consultRef = doc(db, 'consultations', consultationId);
  await updateDoc(consultRef, {
    notes,
    updatedAt: serverTimestamp(),
  });
}

export async function cancelConsultationRequest(consultationId: string): Promise<void> {
  const consultRef = doc(db, 'consultations', consultationId);
  await updateDoc(consultRef, {
    status: 'cancelled',
    updatedAt: serverTimestamp(),
  });
}

export function subscribeToConsultation(
  consultationId: string,
  onUpdate: (consultation: Consultation) => void
): Unsubscribe {
  let revision = 0;
  const unsubscribe = onSnapshot(
    doc(db, 'consultations', consultationId),
    (snap) => {
      const received = ++revision;
      if (snap.exists()) {
        const consultation = { id: snap.id, ...(snap.data() as Omit<Consultation, 'id'>) };
        if (consultation.pharmacistId && consultation.status !== 'waiting') {
          getDoc(doc(db, 'consultationPrivateData', snap.id))
            .then((privateSnap) => {
              if (received !== revision) return;
              const privateData = privateSnap.exists() ? privateSnap.data() : undefined;
              onUpdate({
                ...consultation,
                ...(privateData?.customerIntake ? { customerIntake: privateData.customerIntake } : {}),
                ...(privateData?.customerSkinSummary ? { customerSkinSummary: privateData.customerSkinSummary } : {}),
              });
            })
            .catch((err) => {
              if (received !== revision) return;
              console.error('Consultation private data subscription error:', err);
              onUpdate(consultation);
            });
        } else {
          onUpdate(consultation);
        }
      }
    },
    (err) => {
      console.error('Consultation subscription error:', err);
    }
  );
  return () => { revision++; unsubscribe(); };
}

export function subscribeToPharmacistIncoming(
  pharmacistId: string,
  onIncoming: (consultation: Consultation | null) => void
): Unsubscribe {
  // Both equality filters are needed so Firestore Rules can prove the
  // pharmacist is assigned to every result; Rules are not query filters.
  const q = query(
    collection(db, 'consultations'),
    where('pharmacistId', '==', pharmacistId)
  );
  return onSnapshot(
    q,
    (snap) => {
      const latest = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Consultation, 'id'>) }))
        .filter((c) => c.status === 'ringing')
        .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())[0];

      if (!latest) {
        onIncoming(null);
        return;
      }

      getDoc(doc(db, 'consultationPrivateData', latest.id))
        .then((privateSnap) => {
          const privateData = privateSnap.exists() ? privateSnap.data() : undefined;
          onIncoming({
            ...latest,
            ...(privateData?.customerIntake ? { customerIntake: privateData.customerIntake } : {}),
            ...(privateData?.customerSkinSummary ? { customerSkinSummary: privateData.customerSkinSummary } : {}),
          });
        })
        .catch((error) => {
          console.warn('Could not load assigned consultation details:', error);
          onIncoming(latest);
        });
    },
    (err) => {
      console.error('Pharmacist incoming call listener error:', err);
      onIncoming(null);
    }
  );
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
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Consultation, 'id'>) }))
          .sort((a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime());
        onUpdate(list);
      },
      (err) => {
        if (allowFallback && (err as { code?: string })?.code === 'failed-precondition' && !cancelled) {
          activeUnsub?.();
          startListener(fallbackQuery, false);
          return;
        }
        console.error('Waiting queue subscription error:', err);
      }
    );
  };

  startListener(orderedQuery, true);

  return () => {
    cancelled = true;
    activeUnsub?.();
  };
}

/** Reconcile a pharmacist's busy flag after a ringing request is cancelled or expires. */
export async function restorePharmacistAvailabilityIfIdle(pharmacistId: string): Promise<void> {
  const activeQuery = query(
    collection(db, 'consultations'),
    where('pharmacistId', '==', pharmacistId)
  );
  const activeCalls = await getDocs(activeQuery);
  const nowMs = Date.now();
  let hasActiveCall = false;

  for (const call of activeCalls.docs) {
    const data = call.data() as Consultation;
    if (!['ringing', 'accepted', 'inCall'].includes(data.status)) continue;
    if (data.status === 'ringing') {
      const timestamp = call.data().updatedAt;
      const updatedMs = timestamp instanceof Timestamp ? timestamp.toMillis() : Date.parse(data.startedAt);
      if (Number.isFinite(updatedMs) && nowMs - updatedMs > 45_000) {
        await rejectConsultation(call.id, pharmacistId);
        continue;
      }
    }
    hasActiveCall = true;
  }

  if (!hasActiveCall) await setPharmacistAvailability(pharmacistId, 'available');
}

export function subscribeToPharmacistProfile(
  pharmacistId: string,
  onUpdate: (profile: PharmacistProfile | null) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'pharmacistProfiles', pharmacistId),
    (snap) => {
      if (snap.exists()) {
        onUpdate(snap.data() as PharmacistProfile);
      } else {
        onUpdate(null);
      }
    },
    (err) => {
      console.error('Pharmacist profile subscription error:', err);
    }
  );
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

export async function setPharmacistAvailability(
  pharmacistId: string,
  availability: PharmacistAvailability
): Promise<void> {
  const docRef = doc(db, 'pharmacistProfiles', pharmacistId);
  await updateDoc(docRef, {
    availability,
    updatedAt: serverTimestamp(),
  });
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
        const privateSnap = await getDoc(doc(db, 'consultationPrivateData', d.id));
        if (privateSnap.exists()) {
          consultation.customerIntake = privateSnap.data().customerIntake;
          consultation.customerSkinSummary = privateSnap.data().customerSkinSummary;
        }
      } catch (error) {
        console.warn('Could not read private intake for consultation:', d.id, error);
      }
      return consultation;
    }));
    return consultations.sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
  } catch (err) {
    console.error('Error fetching consultation history:', err);
    return [];
  }
}

// Skincare routine management
export async function createSkincareRoutine(
  routineData: Omit<SkincareRoutine, 'id' | 'createdAt'>
): Promise<string> {
  const routineRef = doc(collection(db, 'skincareRoutines'));
  const now = new Date().toISOString();

  await setDoc(routineRef, {
    ...routineData,
    id: routineRef.id,
    createdAt: now,
    updatedAt: serverTimestamp(),
  });

  return routineRef.id;
}

export async function getCustomerRoutines(customerId: string): Promise<SkincareRoutine[]> {
  try {
    const q = query(collection(db, 'skincareRoutines'), where('customerId', '==', customerId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SkincareRoutine, 'id'>) }));
  } catch (err) {
    console.error('Error getting customer routines:', err);
    return [];
  }
}

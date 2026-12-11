import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  writeBatch,
  updateDoc,
  runTransaction,
  arrayUnion,
  query,
  where,
  orderBy,
  serverTimestamp,
  Timestamp,
  onSnapshot,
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
 * Uses single-field Firestore queries + in-memory filtering to guarantee
 * zero composite index failures on Spark/client-only deployments.
 *
 * Security & Scalability Note:
 * For production commercial deployment, atomic allocation should be managed
 * via a trusted backend or Firebase Cloud Functions.
 */

export interface QueueAllocationResult {
  assigned: boolean;
  reason?: 'no_approved' | 'none_available' | 'already_assigned' | 'error';
  approvedCount: number;
  availableCount: number;
  pharmacistName?: string;
}

export async function requestConsultation(
  customerId: string,
  customerName: string,
  customerSkinSummary: { skinType: string; skinConcerns: string[]; allergies: string[] } | undefined,
  customerIntake: ConsultationIntake
): Promise<string> {
  const consultRef = doc(collection(db, 'consultations'));
  const now = new Date().toISOString();

  const newConsultation: Consultation = {
    id: consultRef.id,
    customerId,
    customerName,
    ...(customerSkinSummary ? { customerSkinSummary } : {}),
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
    createdAt: serverTimestamp(),
  });
  await batch.commit();

  // Attempt smart allocation immediately
  await attemptQueueAllocationWithStatus(consultRef.id);

  return consultRef.id;
}

export async function attemptQueueAllocationWithStatus(
  consultationId: string,
  extraExcludedIds: string[] = []
): Promise<QueueAllocationResult> {
  try {
    const consultRef = doc(db, 'consultations', consultationId);
    const consultSnap = await getDoc(consultRef);
    if (!consultSnap.exists()) {
      return { assigned: false, reason: 'error', approvedCount: 0, availableCount: 0 };
    }

    const consultData = consultSnap.data() as Consultation;
    if (consultData.status !== 'waiting') {
      if (consultData.status === 'ringing' && consultData.customerId === auth.currentUser?.uid) {
        const updatedAt = consultSnap.data().updatedAt;
        const lastChangedAt = updatedAt instanceof Timestamp
          ? updatedAt.toMillis()
          : Date.parse(consultData.startedAt);
        if (Number.isFinite(lastChangedAt) && Date.now() - lastChangedAt > 45_000) {
          const missedPharmacistId = consultData.pharmacistId;
          await updateDoc(consultRef, {
            pharmacistId: '',
            pharmacistName: '',
            status: 'waiting',
            rejectedBy: arrayUnion(missedPharmacistId),
            updatedAt: serverTimestamp(),
          });
          return attemptQueueAllocationWithStatus(consultationId, [missedPharmacistId, ...extraExcludedIds]);
        }
      }
      const isActive = consultData.status === 'ringing' || consultData.status === 'inCall';
      return {
        assigned: isActive,
        reason: 'already_assigned',
        approvedCount: isActive ? 1 : 0,
        availableCount: isActive ? 1 : 0,
        pharmacistName: consultData.pharmacistName,
      };
    }

    const excluded = new Set<string>([
      ...(consultData.rejectedBy || []),
      ...extraExcludedIds,
    ]);

    // Single-field query (no composite index required)
    const q = query(
      collection(db, 'pharmacistProfiles'),
      where('status', '==', 'approved')
    );
    const snap = await getDocs(q);
    const approvedCount = snap.size;

    if (approvedCount === 0) {
      return { assigned: false, reason: 'no_approved', approvedCount: 0, availableCount: 0 };
    }

    const availableDocs = snap.docs.filter(
      (d) => (d.data() as PharmacistProfile).availability === 'available'
    );
    const database = realtimeDb;
    const eligibleByPresence = database
      ? await Promise.all(availableDocs.map(async (profile) => {
          try {
            const presence = await getRealtimeValue(databaseRef(database, `pharmacistPresence/${profile.id}`));
            return presence.exists() ? profile : null;
          } catch {
            return null;
          }
        }))
      : [];
    const eligibleDocs = eligibleByPresence.flatMap((profile) =>
      profile && !excluded.has(profile.id) ? [profile] : []
    );

    if (eligibleDocs.length === 0) {
      return {
        assigned: false,
        reason: 'none_available',
        approvedCount,
        availableCount: eligibleDocs.length,
      };
    }

    const selectedDoc = eligibleDocs[0];
    const pharmacistId = selectedDoc.id;

    // Fetch pharmacist display name from users collection
    let pharmacistName = 'Licensed Pharmacist';
    try {
      const userDoc = await getDoc(doc(db, 'users', pharmacistId));
      if (userDoc.exists()) {
        pharmacistName = userDoc.data().displayName || pharmacistName;
      }
    } catch {
      // Fallback to generic title if user doc read is restricted
    }

    const pharmRef = doc(db, 'pharmacistProfiles', pharmacistId);

    // Atomically lock pharmacist and assign consultation via Firestore transaction
    try {
      const allocated = await runTransaction(db, async (tx) => {
        const freshConsult = await tx.get(consultRef);
        const freshPharm = await tx.get(pharmRef);

        if (!freshConsult.exists() || !freshPharm.exists()) return false;
        const cData = freshConsult.data() as Consultation;
        const pData = freshPharm.data() as PharmacistProfile;

        if (cData.status !== 'waiting') return false;
        if (pData.status !== 'approved' || pData.availability !== 'available') return false;

        tx.update(pharmRef, {
          availability: 'busy',
          updatedAt: serverTimestamp(),
        });

        tx.update(consultRef, {
          pharmacistId,
          pharmacistName,
          status: 'ringing',
          updatedAt: serverTimestamp(),
        });

        return true;
      });

      return {
        assigned: allocated,
        reason: allocated ? undefined : 'none_available',
        approvedCount,
        availableCount: eligibleDocs.length,
        pharmacistName: allocated ? pharmacistName : undefined,
      };
    } catch (txErr) {
      // Preserve the waiting request instead of assigning without an atomic availability claim.
      console.warn('Atomic consultation allocation failed; request remains queued:', txErr);
      return { assigned: false, reason: 'error', approvedCount, availableCount: eligibleDocs.length };
    }
  } catch (err) {
    console.error('Queue allocation error:', err);
    return { assigned: false, reason: 'error', approvedCount: 0, availableCount: 0 };
  }
}

export async function attemptQueueAllocation(
  consultationId: string,
  extraExcludedIds: string[] = []
): Promise<boolean> {
  const res = await attemptQueueAllocationWithStatus(consultationId, extraExcludedIds);
  return res.assigned;
}

/**
 * Called by an available approved pharmacist to claim the oldest waiting consultation in the queue.
 * Uses single-field queries only to avoid composite index errors.
 */
export async function tryClaimWaitingConsultation(
  pharmacistId: string,
  pharmacistName: string
): Promise<string | null> {
  try {
    if (!realtimeDb) return null;
    const presence = await getRealtimeValue(databaseRef(realtimeDb, `pharmacistPresence/${pharmacistId}`));
    if (!presence.exists()) return null;

    // Check if pharmacist currently has an active consultation (single-field query)
    const myConsultsSnap = await getDocs(
      query(collection(db, 'consultations'), where('pharmacistId', '==', pharmacistId))
    );

    const nowMs = Date.now();
    const hasActiveCall = myConsultsSnap.docs.some((d) => {
      const c = d.data() as Consultation;
      if (c.status === 'inCall' || c.status === 'accepted') return true;
      if (c.status === 'ringing') {
        const startedMs = new Date(c.startedAt).getTime();
        // Only treat ringing as active if less than 2 minutes old (ignore stale abandoned calls)
        return !isNaN(startedMs) && nowMs - startedMs < 120_000;
      }
      return false;
    });

    if (hasActiveCall) {
      return null;
    }

    const waitingSnap = await getDocs(
      query(collection(db, 'consultations'), where('status', '==', 'waiting'))
    );
    if (waitingSnap.empty) return null;

    // Fair FIFO queue: oldest waiting consultation first, skipping ones this pharmacist rejected
    const candidates = waitingSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Consultation, 'id'>) }))
      .filter((c) => !(c.rejectedBy || []).includes(pharmacistId))
      .sort((a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime());

    if (candidates.length === 0) return null;

    const target = candidates[0];
    const consultRef = doc(db, 'consultations', target.id);
    const pharmRef = doc(db, 'pharmacistProfiles', pharmacistId);

    const claimed = await runTransaction(db, async (tx) => {
      const freshConsult = await tx.get(consultRef);
      const freshPharm = await tx.get(pharmRef);
      if (!freshConsult.exists() || !freshPharm.exists()) return false;

      const cData = freshConsult.data() as Consultation;
      const pData = freshPharm.data() as PharmacistProfile;

      if (cData.status !== 'waiting') return false;
      if (pData.status !== 'approved' || pData.availability !== 'available') return false;

      tx.update(pharmRef, {
        availability: 'busy',
        updatedAt: serverTimestamp(),
      });
      tx.update(consultRef, {
        pharmacistId,
        pharmacistName,
        status: 'ringing',
        updatedAt: serverTimestamp(),
      });
      return true;
    });

    return claimed ? target.id : null;
  } catch (err) {
    console.warn('Error claiming waiting consultation:', err);
    return null;
  }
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

  if (pharmacistId) {
    try {
      await updateDoc(doc(db, 'pharmacistProfiles', pharmacistId), {
        availability: 'busy',
        updatedAt: serverTimestamp(),
      });
    } catch (e) {
      console.warn('Failed to mark pharmacist busy on accept:', e);
    }
  }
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

  // Try re-allocation to a different available pharmacist
  await attemptQueueAllocation(consultationId, [pharmacistId]);
}

export async function endConsultation(
  consultationId: string,
  durationSeconds: number,
  notes?: string
): Promise<void> {
  const consultRef = doc(db, 'consultations', consultationId);
  const consultSnap = await getDoc(consultRef);

  if (consultSnap.exists()) {
    const data = consultSnap.data();
    if (data.pharmacistId) {
      // Restore pharmacist availability to available
      try {
        await updateDoc(doc(db, 'pharmacistProfiles', data.pharmacistId), {
          availability: 'available',
          updatedAt: serverTimestamp(),
        });
      } catch (e) {
        console.warn('Failed to reset pharmacist availability:', e);
      }
    }
  }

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
  const snap = await getDoc(consultRef);
  if (snap.exists()) {
    const data = snap.data();
    if (data.pharmacistId) {
      try {
        await updateDoc(doc(db, 'pharmacistProfiles', data.pharmacistId), {
          availability: 'available',
          updatedAt: serverTimestamp(),
        });
      } catch (e) {
        console.warn('Failed to restore pharmacist availability on cancel:', e);
      }
    }
  }
  await updateDoc(consultRef, {
    status: 'cancelled',
    updatedAt: serverTimestamp(),
  });
}

export function subscribeToConsultation(
  consultationId: string,
  onUpdate: (consultation: Consultation) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'consultations', consultationId),
    (snap) => {
      if (snap.exists()) {
        const consultation = { id: snap.id, ...(snap.data() as Omit<Consultation, 'id'>) };
        if (consultation.pharmacistId && consultation.status !== 'waiting') {
          getDoc(doc(db, 'consultationPrivateData', snap.id))
            .then((privateSnap) => {
              const customerIntake = privateSnap.exists() ? privateSnap.data().customerIntake : undefined;
              onUpdate({ ...consultation, ...(customerIntake ? { customerIntake } : {}) });
            })
            .catch((err) => {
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
}

export function subscribeToPharmacistIncoming(
  pharmacistId: string,
  onIncoming: (consultation: Consultation | null) => void
): Unsubscribe {
  // Single-field query so no composite index is ever required
  const q = query(
    collection(db, 'consultations'),
    where('status', '==', 'ringing')
  );
  return onSnapshot(
    q,
    (snap) => {
      const matching = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Consultation, 'id'>) }))
        .filter((c) => c.pharmacistId === pharmacistId)
        .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());

      onIncoming(matching.length > 0 ? matching[0] : null);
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
  const q = query(
    collection(db, 'consultations'),
    where('status', '==', 'waiting')
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Consultation, 'id'>) }))
        .sort((a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime());
      onUpdate(list);
    },
    (err) => {
      console.error('Waiting queue subscription error:', err);
    }
  );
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
    onUpdate(false);
    return () => {};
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
        if (privateSnap.exists()) consultation.customerIntake = privateSnap.data().customerIntake;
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

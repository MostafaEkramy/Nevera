import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  runTransaction,
  arrayUnion,
  query,
  where,
  orderBy,
  serverTimestamp,
  onSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';
import type {
  Consultation,
  SkincareRoutine,
  PharmacistAvailability,
  PharmacistProfile,
} from '@/types';

/**
 * SMART QUEUE & CONSULTATION SERVICE
 *
 * Prototype Matchmaking Architecture:
 * In this zero-cost Firebase Spark tier implementation without Cloud Functions,
 * queue matchmaking is coordinated using Firestore transactions and document states.
 *
 * Security & Scalability Note:
 * For production commercial deployment, atomic allocation should be managed
 * via a trusted backend or Firebase Cloud Functions to prevent malicious clients
 * from altering assignment timestamps or availability fields.
 */

export async function requestConsultation(
  customerId: string,
  customerName: string
): Promise<string> {
  const consultRef = doc(collection(db, 'consultations'));
  const now = new Date().toISOString();

  const newConsultation: Consultation = {
    id: consultRef.id,
    customerId,
    customerName,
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

  await setDoc(consultRef, {
    ...newConsultation,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Attempt smart allocation immediately
  await attemptQueueAllocation(consultRef.id);

  return consultRef.id;
}

export async function attemptQueueAllocation(
  consultationId: string,
  extraExcludedIds: string[] = []
): Promise<boolean> {
  try {
    const consultRef = doc(db, 'consultations', consultationId);
    const consultSnap = await getDoc(consultRef);
    if (!consultSnap.exists()) return false;

    const consultData = consultSnap.data() as Consultation;
    if (consultData.status !== 'waiting') {
      return consultData.status === 'ringing' || consultData.status === 'inCall';
    }

    const excluded = new Set<string>([
      ...(consultData.rejectedBy || []),
      ...extraExcludedIds,
    ]);

    // 1. Find approved pharmacists who are currently available
    const q = query(
      collection(db, 'pharmacistProfiles'),
      where('status', '==', 'approved'),
      where('availability', '==', 'available')
    );
    const snap = await getDocs(q);

    const eligibleDocs = snap.docs.filter((d) => !excluded.has(d.id));
    if (eligibleDocs.length === 0) {
      return false; // No eligible pharmacist currently available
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

    // 2. Atomically lock pharmacist and assign consultation via Firestore transaction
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
      return allocated;
    } catch (txErr) {
      // Fallback if strict rules disallow customer updating pharmacistProfiles directly:
      // still update own consultation doc so the pharmacist receives the ringing call
      console.warn('Transaction fallback (customer updating consultation only):', txErr);
      await updateDoc(consultRef, {
        pharmacistId,
        pharmacistName,
        status: 'ringing',
        updatedAt: serverTimestamp(),
      });
      return true;
    }
  } catch (err) {
    console.error('Queue allocation error:', err);
    return false;
  }
}

/**
 * Called by an available approved pharmacist to claim the oldest waiting consultation in the queue.
 */
export async function tryClaimWaitingConsultation(
  pharmacistId: string,
  pharmacistName: string
): Promise<string | null> {
  try {
    // Check pharmacist doesn't already have an active/ringing consultation
    const activeQ = query(
      collection(db, 'consultations'),
      where('pharmacistId', '==', pharmacistId),
      where('status', 'in', ['ringing', 'inCall', 'accepted'])
    );
    const activeSnap = await getDocs(activeQ);
    if (!activeSnap.empty) {
      return null;
    }

    const waitingQ = query(
      collection(db, 'consultations'),
      where('status', '==', 'waiting')
    );
    const waitingSnap = await getDocs(waitingQ);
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

export async function acceptConsultation(
  consultationId: string,
  pharmacistId?: string
): Promise<void> {
  const consultRef = doc(db, 'consultations', consultationId);
  await updateDoc(consultRef, {
    status: 'inCall',
    startedAt: new Date().toISOString(),
    updatedAt: serverTimestamp(),
  });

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
  return onSnapshot(doc(db, 'consultations', consultationId), (snap) => {
    if (snap.exists()) {
      onUpdate({ id: snap.id, ...(snap.data() as Omit<Consultation, 'id'>) });
    }
  });
}

export function subscribeToPharmacistIncoming(
  pharmacistId: string,
  onIncoming: (consultation: Consultation | null) => void
): Unsubscribe {
  const q = query(
    collection(db, 'consultations'),
    where('pharmacistId', '==', pharmacistId),
    where('status', '==', 'ringing')
  );
  return onSnapshot(q, (snap) => {
    if (!snap.empty) {
      const docData = snap.docs[0];
      onIncoming({ id: docData.id, ...(docData.data() as Omit<Consultation, 'id'>) });
    } else {
      onIncoming(null);
    }
  });
}

export function subscribeToWaitingQueue(
  onUpdate: (waitingConsultations: Consultation[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'consultations'),
    where('status', '==', 'waiting')
  );
  return onSnapshot(q, (snap) => {
    const list = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Consultation, 'id'>) }))
      .sort((a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime());
    onUpdate(list);
  });
}

export function subscribeToPharmacistProfile(
  pharmacistId: string,
  onUpdate: (profile: PharmacistProfile | null) => void
): Unsubscribe {
  return onSnapshot(doc(db, 'pharmacistProfiles', pharmacistId), (snap) => {
    if (snap.exists()) {
      onUpdate(snap.data() as PharmacistProfile);
    } else {
      onUpdate(null);
    }
  });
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
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Consultation, 'id'>) }))
      .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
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

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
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
  ConsultationStatus,
  SkincareRoutine,
  PharmacistAvailability,
} from '@/types';

/**
 * SMART QUEUE & CONSULTATION SERVICE
 *
 * Prototype Matchmaking Architecture:
 * In this zero-cost Firebase Spark tier implementation without Cloud Functions,
 * queue matchmaking is coordinated using Firestore document states.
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

export async function attemptQueueAllocation(consultationId: string): Promise<boolean> {
  try {
    // 1. Find approved pharmacists who are currently available
    const q = query(
      collection(db, 'pharmacistProfiles'),
      where('status', '==', 'approved'),
      where('availability', '==', 'available')
    );
    const snap = await getDocs(q);

    if (snap.empty) {
      return false; // No pharmacist currently available
    }

    // Select the first available pharmacist (fair FIFO or first available)
    const selectedDoc = snap.docs[0];
    const pharmacistId = selectedDoc.id;

    // Fetch pharmacist display name from users collection
    const userDoc = await getDoc(doc(db, 'users', pharmacistId));
    const pharmacistName = userDoc.exists()
      ? userDoc.data().displayName || 'Licensed Pharmacist'
      : 'Licensed Pharmacist';

    // 2. Set pharmacist to 'busy' so no simultaneous calls are assigned
    await updateDoc(doc(db, 'pharmacistProfiles', pharmacistId), {
      availability: 'busy',
      updatedAt: serverTimestamp(),
    });

    // 3. Update consultation document to 'ringing'
    await updateDoc(doc(db, 'consultations', consultationId), {
      pharmacistId,
      pharmacistName,
      status: 'ringing',
      updatedAt: serverTimestamp(),
    });

    return true;
  } catch (err) {
    console.error('Queue allocation error:', err);
    return false;
  }
}

export async function acceptConsultation(consultationId: string): Promise<void> {
  const consultRef = doc(db, 'consultations', consultationId);
  await updateDoc(consultRef, {
    status: 'inCall',
    startedAt: new Date().toISOString(),
    updatedAt: serverTimestamp(),
  });
}

export async function rejectConsultation(
  consultationId: string,
  pharmacistId: string
): Promise<void> {
  // Free up pharmacist
  if (pharmacistId) {
    await updateDoc(doc(db, 'pharmacistProfiles', pharmacistId), {
      availability: 'available',
      updatedAt: serverTimestamp(),
    });
  }

  // Update consultation status or try another pharmacist
  const consultRef = doc(db, 'consultations', consultationId);
  await updateDoc(consultRef, {
    status: 'waiting',
    pharmacistId: '',
    pharmacistName: '',
    updatedAt: serverTimestamp(),
  });

  // Try re-allocation
  await attemptQueueAllocation(consultationId);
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

  await updateDoc(consultRef, {
    status: 'ended',
    endedAt: new Date().toISOString(),
    duration: durationSeconds,
    notes: notes || '',
    updatedAt: serverTimestamp(),
  });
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
      await updateDoc(doc(db, 'pharmacistProfiles', data.pharmacistId), {
        availability: 'available',
        updatedAt: serverTimestamp(),
      });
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

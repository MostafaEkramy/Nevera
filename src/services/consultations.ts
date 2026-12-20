import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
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
import { canRateConsultation, isStarRating } from '@/utils/consultationRating';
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

    const pharmRef = doc(db, 'pharmacistProfiles', pharmacistId);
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
        const consultRef = doc(db, 'consultations', candidate.id);
        const claimed = await runTransaction(db, async (tx) => {
          const freshConsult = await tx.get(consultRef);
          const freshPharm = await tx.get(pharmRef);
          if (!freshConsult.exists() || !freshPharm.exists()) return false;

          const cData = freshConsult.data() as Consultation;
          const pData = freshPharm.data() as PharmacistProfile;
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

export async function getConsultationIntake(consultationId: string) {
  const snapshot = await getDoc(doc(db, 'consultationPrivateData', consultationId));
  return snapshot.data()?.customerIntake as ConsultationIntake | undefined;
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
  // Both participants may hang up together. Keep the first completed record.
  const pharmacistId = await runTransaction(db, async tx => {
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
        ...(notes === undefined ? {} : { notes }),
      });
    }
    return session.pharmacistId;
  }).catch(async error => {
    // Rules may reject the second hang-up before the SDK retries its transaction.
    // Only accept a confirmed completion of this participant's own call.
    if (error?.code !== 'permission-denied') throw error;
    const saved = (await getDocFromServer(consultRef)).data() as Consultation | undefined;
    const uid = auth.currentUser?.uid;
    if (!uid || saved?.status !== 'ended' ||
        (saved.customerId !== uid && saved.pharmacistId !== uid)) throw error;
    return saved.pharmacistId;
  });

  // Mark the pharmacist available only after the consultation is ended, and
  // only when this browser belongs to the assigned pharmacist.
  if (pharmacistId && auth.currentUser?.uid === pharmacistId) {
    await setPharmacistAvailability(pharmacistId, 'available').catch((error) => {
      console.warn('Could not restore pharmacist availability:', error);
    });
  }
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
  onUpdate: (consultation: Consultation) => void,
  onUnavailable?: () => void
): Unsubscribe {
  let revision = 0;
  const unsubscribe = onSnapshot(
    doc(db, 'consultations', consultationId),
    (snap) => {
      const current = ++revision;
      if (snap.exists()) {
        const consultation = { id: snap.id, ...(snap.data() as Omit<Consultation, 'id'>) };
        if (consultation.pharmacistId && consultation.status !== 'waiting') {
          getDoc(doc(db, 'consultationPrivateData', snap.id))
            .then((privateSnap) => {
              if (current !== revision) return;
              const privateData = privateSnap.exists() ? privateSnap.data() : undefined;
              onUpdate({
                ...consultation,
                ...(privateData?.customerIntake ? { customerIntake: privateData.customerIntake } : {}),
                ...(privateData?.customerSkinSummary ? { customerSkinSummary: privateData.customerSkinSummary } : {}),
              });
            })
            .catch((err) => {
              if (current !== revision) return;
              console.error('Consultation private data subscription error:', err);
              onUpdate(consultation);
            });
        } else {
          onUpdate(consultation);
        }
      } else if (!snap.metadata.fromCache) {
        onUnavailable?.();
      }
    },
    (err) => {
      revision++;
      // Participant read permission also disappears with the session.
      if (err.code === 'permission-denied' && onUnavailable) return onUnavailable();
      console.error('Consultation subscription error:', err);
    }
  );
  return () => {
    revision++;
    unsubscribe();
  };
}

export function subscribeToPharmacistIncoming(
  pharmacistId: string,
  onIncoming: (consultation: Consultation | null) => void,
  onSessions?: (sessions: Consultation[] | null) => void
): Unsubscribe {
  // Reuse the assigned sessions already read here for the live dashboard totals.
  const q = query(
    collection(db, 'consultations'),
    where('pharmacistId', '==', pharmacistId)
  );
  return onSnapshot(
    q,
    (snap) => {
      const sessions = snap.docs.map(d => ({ ...d.data(), id: d.id } as Consultation));
      onSessions?.(sessions);
      const latest = sessions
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
      onSessions?.(null);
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
          intake = getDoc(doc(db, 'consultationPrivateData', entry.id))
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

// Keep existing patient plans readable after retiring the pharmacist builder.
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

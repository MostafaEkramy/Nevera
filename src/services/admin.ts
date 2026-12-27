import { invalidateCatalog } from './catalogCache';
import {
  collection,
  doc,
  getDocs,
  updateDoc,
  deleteDoc,
  setDoc,
  query,
  where,
  getDoc,
  getDocFromServer,
  getCountFromServer,
  onSnapshot,
  limit,
  orderBy,
  runTransaction,
  serverTimestamp,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { app, db } from './firebase';
import { decodeVerificationFile, validateVerificationSignature, VERIFICATION_CONTENT_TYPES, VERIFICATION_MAX_BYTES, VERIFICATION_MAX_PARTS, VERIFICATION_PART_CHARS } from '@/utils/verificationCodec';
import type { User, UserRole, PharmacistProfile, Category, Brand, Order, Doctor, DoctorAppointment, PharmacistVerificationKind, VerificationFileDescriptor } from '@/types';

const PRIMARY_ADMIN_EMAIL = 'nevera@gmail.com';

// Disabling the primary admin locks everyone out of the admin panel, because a
// disabled profile is rejected before roles are checked. Refuse that change.
async function assertNotPrimaryAdminLockout(uid: string, disabled: boolean): Promise<void> {
  if (!disabled) return;
  const snap = await getDoc(doc(db, 'users', uid));
  const email = snap.exists() ? String(snap.data().email || '').toLowerCase().trim() : '';
  if (email === PRIMARY_ADMIN_EMAIL) {
    throw new Error('The primary admin account cannot be disabled.');
  }
}

export interface AdminDashboardStats {
  totalCustomers: number;
  totalPharmacists: number;
  pendingApplications: number;
  totalProducts: number;
  totalOrders: number;
  pendingOrders: number;
  recentOrders: Order[];
}

export async function getAdminDashboardStats(): Promise<AdminDashboardStats> {
  try {
    const [customersCount, approvedPharmacists, pendingApps, totalProducts, totalOrders, pendingOrders, recentOrdersSnap] = await Promise.all([
      getCountFromServer(query(collection(db, 'users'), where('role', '==', 'customer'))),
      getCountFromServer(query(collection(db, 'pharmacistProfiles'), where('status', '==', 'approved'))),
      getCountFromServer(query(collection(db, 'pharmacistProfiles'), where('status', '==', 'pending'))),
      getCountFromServer(collection(db, 'products')),
      getCountFromServer(collection(db, 'orders')),
      getCountFromServer(query(collection(db, 'orders'), where('status', '==', 'pending'))),
      getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(5))),
    ]);

    const recentOrders = recentOrdersSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Order, 'id'>),
    }));

    return {
      totalCustomers: customersCount.data().count,
      totalPharmacists: approvedPharmacists.data().count,
      pendingApplications: pendingApps.data().count,
      totalProducts: totalProducts.data().count,
      totalOrders: totalOrders.data().count,
      pendingOrders: pendingOrders.data().count,
      recentOrders,
    };
  } catch (err) {
    console.error('Error fetching admin dashboard stats:', err);
    return {
      totalCustomers: 0,
      totalPharmacists: 0,
      pendingApplications: 0,
      totalProducts: 0,
      totalOrders: 0,
      pendingOrders: 0,
      recentOrders: [],
    };
  }
}

export async function getAdminUsers(roleFilter?: string): Promise<User[]> {
  try {
    let q = query(collection(db, 'users'));
    if (roleFilter && roleFilter !== 'all') {
      q = query(collection(db, 'users'), where('role', '==', roleFilter));
    }
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...d.data(), uid: d.id }) as User);
  } catch (err) {
    console.error('Error fetching admin users:', err);
    return [];
  }
}

export async function updateUserDisabledStatus(uid: string, disabled: boolean): Promise<void> {
  await assertNotPrimaryAdminLockout(uid, disabled);
  await updateDoc(doc(db, 'users', uid), {
    disabled,
    updatedAt: serverTimestamp(),
  });
}

export async function updateAdminUser(
  uid: string,
  data: {
    displayName: string;
    phone: string;
    role: UserRole;
    disabled: boolean;
  }
): Promise<void> {
  await assertNotPrimaryAdminLockout(uid, data.disabled);
  await runTransaction(db, async transaction => {
    const profile = doc(db, 'pharmacistProfiles', uid);
    const current = data.role === 'pharmacist' ? await transaction.get(profile) : undefined;
    transaction.update(doc(db, 'users', uid), {
      displayName: data.displayName.trim(),
      phone: data.phone.trim(),
      role: data.role,
      disabled: data.disabled,
      updatedAt: serverTimestamp(),
    });
    // Editing a pending application must keep its review status and education.
    if (current && !current.exists()) {
      transaction.set(profile, {
        userId: uid,
        universityName: '',
        specialization: 'Dermatological Skincare',
        yearsOfExperience: 0,
        status: 'approved',
        availability: 'offline',
        bio: '',
        approvedAt: new Date().toISOString(),
        rejectedReason: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  });
}

export async function deleteAdminUser(uid: string): Promise<void> {
  const verificationRef = doc(db, 'pharmacistVerificationDocuments', uid);
  const verification = await getDocFromServer(verificationRef);
  let batch = writeBatch(db);
  if (verification.data()?.formatVersion === 2) {
    // Include staged parts from earlier attempts. A missing part is safe to delete again.
    let count = 0;
    for (const kind of ['nationalId', 'syndicateCard', 'practiceLicense'] as const) {
      for (let index = 0; index < VERIFICATION_MAX_PARTS; index++) {
        if (count === 8) {
          await batch.commit();
          batch = writeBatch(db);
          count = 0;
        }
        batch.delete(doc(verificationRef, 'verificationChunks', `${kind}-${index}`));
        count++;
      }
    }
  }
  // Legacy manifests also contain a private address and verification metadata.
  // Keep the parent and profiles until chunk cleanup succeeds so it can be retried.
  if (verification.exists()) batch.delete(verificationRef);
  batch.delete(doc(db, 'customerProfiles', uid));
  batch.delete(doc(db, 'pharmacistProfiles', uid));
  const identity = doc(db, 'users', uid);
  const doctorId = (await getDocFromServer(identity)).data()?.doctorId;
  if (doctorId) {
    const mapping = doc(db, 'doctorAccounts', doctorId);
    if ((await getDocFromServer(mapping)).data()?.uid === uid) {
      batch.delete(mapping);
      batch.delete(doc(db, 'doctors', doctorId));
    }
  }
  batch.delete(identity);
  await batch.commit();
}

export async function getPharmacistApplications(status?: string): Promise<
  (PharmacistProfile & { displayName?: string; email?: string; phone?: string; address?: string })[]
> {
  try {
    let q = query(collection(db, 'pharmacistProfiles'));
    if (status) {
      q = query(collection(db, 'pharmacistProfiles'), where('status', '==', status));
    }
    const snap = await getDocs(q);

    const list = await Promise.all(
      snap.docs.map(async (d) => {
        const pData = d.data() as PharmacistProfile;
        const uSnap = await getDoc(doc(db, 'users', pData.userId));
        let displayName = 'Pharmacist';
        let email = '';
        let phone = '';
        if (uSnap.exists()) {
          const u = uSnap.data() as User;
          displayName = u.displayName || displayName;
          email = u.email || '';
          phone = u.phone || '';
        }
        const privateSnap = await getDoc(doc(db, 'pharmacistVerificationDocuments', pData.userId));
        const address = privateSnap.exists() ? String(privateSnap.data().address || '') : '';
        return { ...pData, displayName, email, phone, address };
      })
    );

    return list;
  } catch {
    throw new Error('Unable to load pharmacist applications.');
  }
}

export class VerificationDocumentError extends Error {
  readonly reason: 'invalid' | 'legacyUnavailable';

  constructor(reason: 'invalid' | 'legacyUnavailable') {
    super(reason);
    this.reason = reason;
  }
}

function readVerificationDescriptor(value?: DocumentData): VerificationFileDescriptor {
  if (!value || !VERIFICATION_CONTENT_TYPES.includes(value.contentType) ||
      !(value.encoding === 'base64' || (value.encoding === 'gzip-base64' && value.contentType === 'application/pdf')) ||
      !Number.isInteger(value.originalBytes) || value.originalBytes < 1 || value.originalBytes > VERIFICATION_MAX_BYTES ||
      !Number.isInteger(value.partCount) || value.partCount < 1 || value.partCount > VERIFICATION_MAX_PARTS) {
    throw new VerificationDocumentError('invalid');
  }
  return { contentType: value.contentType, encoding: value.encoding, originalBytes: value.originalBytes, partCount: value.partCount };
}

export async function getPharmacistVerificationDocument(
  userId: string,
  kind: PharmacistVerificationKind
): Promise<Blob | null> {
  const parent = await getDocFromServer(doc(db, 'pharmacistVerificationDocuments', userId));
  if (!parent.exists()) return null;
  const manifest = parent.data();
  const entry = manifest[kind];
  if (manifest.formatVersion === 2) {
    const metadata = readVerificationDescriptor(entry);
    const parts: string[] = [];
    const readConcurrency = 4;
    for (let start = 0; start < metadata.partCount; start += readConcurrency) {
      const length = Math.min(readConcurrency, metadata.partCount - start);
      const group = await Promise.all(Array.from({ length }, async (_, offset) => {
        const index = start + offset;
        const part = (await getDocFromServer(doc(parent.ref, 'verificationChunks', `${kind}-${index}`))).data();
        if (part?.kind !== kind || part.index !== index || typeof part.data !== 'string' ||
            part.data.length === 0 || part.data.length > VERIFICATION_PART_CHARS) {
          throw new VerificationDocumentError('invalid');
        }
        return part.data as string;
      }));
      parts.push(...group);
    }
    try {
      return await decodeVerificationFile(metadata, parts);
    } catch {
      throw new VerificationDocumentError('invalid');
    }
  }

  if (manifest.formatVersion !== undefined) throw new VerificationDocumentError('invalid');
  if (!entry) return null;
  if (entry.path !== `pharmacist-verifications/${userId}/${kind}` ||
      !VERIFICATION_CONTENT_TYPES.includes(entry.contentType)) throw new VerificationDocumentError('invalid');
  let bytes: ArrayBuffer;
  try {
    const { getBytes, getStorage, ref } = await import('firebase/storage');
    bytes = await getBytes(ref(getStorage(app), entry.path), VERIFICATION_MAX_BYTES);
  } catch {
    throw new VerificationDocumentError('legacyUnavailable');
  }
  try {
    validateVerificationSignature(new Uint8Array(bytes).subarray(0, 12), entry.contentType);
  } catch {
    throw new VerificationDocumentError('invalid');
  }
  return new Blob([bytes], { type: entry.contentType });
}

export function watchDoctorDirectory(receive: (rows: Doctor[]) => void, fail: () => void) {
  return onSnapshot(collection(db, 'doctors'), list => {
    receive(list.docs.map(entry => ({ ...entry.data(), id: entry.id }) as Doctor));
  }, fail);
}

export async function saveDoctor(data: Omit<Doctor, 'id'>, id?: string): Promise<void> {
  const doctorRef = id ? doc(db, 'doctors', id) : doc(collection(db, 'doctors'));
  await setDoc(doctorRef, { ...data, updatedAt: serverTimestamp() }, { merge: true });
}

export async function removeDoctor(id: string): Promise<void> {
  await runTransaction(db, async tx => {
    const mapping = doc(db, 'doctorAccounts', id);
    const uid = (await tx.get(mapping)).data()?.uid;
    if (uid) {
      const profile = doc(db, 'users', uid);
      if ((await tx.get(profile)).data()?.doctorId === id) {
        tx.update(profile, { disabled: true, updatedAt: serverTimestamp() });
      }
      tx.delete(mapping);
    }
    tx.delete(doc(db, 'doctors', id));
  });
}

export async function updateDoctorAppointmentStatus(
  id: string,
  status: DoctorAppointment['status']
): Promise<void> {
  await runTransaction(db, async tx => {
    const appointment = doc(db, 'doctorAppointments', id);
    if ((await tx.get(appointment)).data()?.status !== 'requested') throw new Error('Booking changed');
    if (status === 'cancelled' && (await tx.get(doc(db, 'prescriptions', 'ref_' + id))).exists()) {
      throw new Error('Prescription already issued');
    }
    tx.update(appointment, { status, updatedAt: serverTimestamp() });
  });
}

export async function approvePharmacist(userId: string): Promise<void> {
  await updateDoc(doc(db, 'pharmacistProfiles', userId), {
    status: 'approved',
    approvedAt: new Date().toISOString(),
    availability: 'offline',
    updatedAt: serverTimestamp(),
  });
}

export async function rejectPharmacist(userId: string, reason: string): Promise<void> {
  await updateDoc(doc(db, 'pharmacistProfiles', userId), {
    status: 'rejected',
    rejectedReason: reason,
    updatedAt: serverTimestamp(),
  });
}

export async function suspendPharmacist(userId: string): Promise<void> {
  await updateDoc(doc(db, 'pharmacistProfiles', userId), {
    status: 'suspended',
    updatedAt: serverTimestamp(),
  });
}

export async function createCategory(category: Omit<Category, 'id'>): Promise<string> {
  const ref = doc(collection(db, 'categories'));
  await setDoc(ref, {
    ...category,
    id: ref.id,
    createdAt: serverTimestamp(),
  });
  invalidateCatalog();
  return ref.id;
}

export async function updateCategory(id: string, data: Partial<Category>): Promise<void> {
  await updateDoc(doc(db, 'categories', id), {
    ...data,
    updatedAt: serverTimestamp(),
  });
  invalidateCatalog();
}

export async function deleteCategory(id: string): Promise<void> {
  await deleteDoc(doc(db, 'categories', id));
  invalidateCatalog();
}

export async function createBrand(brand: Omit<Brand, 'id'>): Promise<string> {
  const ref = doc(collection(db, 'brands'));
  await setDoc(ref, {
    ...brand,
    id: ref.id,
    createdAt: serverTimestamp(),
  });
  invalidateCatalog();
  return ref.id;
}

export async function updateBrand(id: string, data: Partial<Brand>): Promise<void> {
  await updateDoc(doc(db, 'brands', id), {
    ...data,
    updatedAt: serverTimestamp(),
  });
  invalidateCatalog();
}

export async function deleteBrand(id: string): Promise<void> {
  await deleteDoc(doc(db, 'brands', id));
  invalidateCatalog();
}

// Re-export getCategories and getBrands for admin management components
export { getCategories, getBrands } from './products';


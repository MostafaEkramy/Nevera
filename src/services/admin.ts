import { auditedWrite, logAdminAction } from './audit';
import { toOrder } from './orders';
import { invalidateCatalog } from './catalogCache';
import {
  collection,
  doc,
  getDocs,
  updateDoc,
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
import { protectedAccount } from '@/utils/adminAccounts';
import { westernDigits } from '@/utils/digits';
import { app, auth, db } from './firebase';
import { decodeVerificationFile, validateVerificationSignature, VERIFICATION_CONTENT_TYPES, VERIFICATION_MAX_BYTES, VERIFICATION_MAX_PARTS, VERIFICATION_PART_CHARS } from '@/utils/verificationCodec';
import type { User, UserRole, PharmacistProfile, Category, Brand, Order, Doctor, DoctorAppointment, PharmacistVerificationKind, VerificationFileDescriptor } from '@/types';

function assertManageable(uid: string, data: DocumentData | undefined) {
  if (!data || protectedAccount({ ...data, uid }, auth.currentUser?.uid)) {
    throw new Error('Account is protected or no longer exists');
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

    const recentOrders = recentOrdersSnap.docs.map(toOrder);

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
    if (import.meta.env.DEV) console.error('Error fetching admin dashboard stats:', err);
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
    if (import.meta.env.DEV) console.error('Error fetching admin users:', err);
    return [];
  }
}

export async function updateUserDisabledStatus(uid: string, disabled: boolean): Promise<void> {
  const identity = doc(db, 'users', uid);
  await runTransaction(db, async tx => {
    assertManageable(uid, (await tx.get(identity)).data());
    logAdminAction(tx, 'account.status', uid);
    tx.update(identity, { disabled, updatedAt: serverTimestamp() });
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
  if (data.role === 'admin') throw new Error('Admin roles require a trusted identity');
  const identity = doc(db, 'users', uid);
  await runTransaction(db, async transaction => {
    const existing = (await transaction.get(identity)).data();
    assertManageable(uid, existing);
    if ((existing?.role === 'doctor') !== (data.role === 'doctor')) throw new Error('Doctor account mismatch');
    const profile = doc(db, 'pharmacistProfiles', uid);
    const current = data.role === 'pharmacist' ? await transaction.get(profile) : undefined;
    logAdminAction(transaction, existing?.role !== data.role ? 'account.role' : 'account.status', uid);
    transaction.update(identity, {
      displayName: data.displayName.trim(),
      phone: westernDigits(data.phone.trim()),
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
  const identity = doc(db, 'users', uid);
  const account = (await getDocFromServer(identity)).data();
  // Check before deleting even the first attachment. Re-check in the final transaction.
  assertManageable(uid, account);
  const verificationRef = doc(db, 'pharmacistVerificationDocuments', uid);
  const manifest = (await getDocFromServer(verificationRef)).data();
  if (manifest?.formatVersion === 2 || (!manifest && account?.role === 'pharmacist')) {
    // Remove staged parts too. Deleting the parent alone does not remove subcollections.
    const kinds = ['nationalId', 'syndicateCard', 'practiceLicense'] as const;
    const chunks = kinds.flatMap(kind => Array.from({ length: VERIFICATION_MAX_PARTS },
      (_, i) => doc(verificationRef, 'verificationChunks', kind + '-' + i)));
    // Keep commits small for the largest supported verification files.
    for (let start = 0; start < chunks.length; start += 8) {
      const batch = writeBatch(db);
      for (const part of chunks.slice(start, start + 8)) batch.delete(part);
      await batch.commit();
    }
  }
  // Keep the parent until all part deletes succeed, so interruption is retryable.
  await runTransaction(db, async tx => {
    const current = (await tx.get(identity)).data();
    assertManageable(uid, current);
    const doctorId = current?.doctorId;
    if (doctorId) {
      const mapping = doc(db, 'doctorAccounts', doctorId);
      if ((await tx.get(mapping)).data()?.uid === uid) {
        tx.delete(mapping);
        tx.delete(doc(db, 'doctors', doctorId));
      }
    }
    if (manifest) tx.delete(verificationRef);
    tx.delete(doc(db, 'customerProfiles', uid));
    tx.delete(doc(db, 'pharmacistProfiles', uid));
    tx.delete(identity);
    logAdminAction(tx, 'account.delete', uid);
  });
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
      const account = (await tx.get(profile)).data();
      if (account?.doctorId === id) {
        assertManageable(uid, account);
        tx.update(profile, { disabled: true, updatedAt: serverTimestamp() });
      }
      tx.delete(mapping);
    }
    tx.delete(doc(db, 'doctors', id));
    logAdminAction(tx, 'doctor.delete', id);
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
  await auditedWrite('pharmacist.review', userId, batch => batch.update(doc(db, 'pharmacistProfiles', userId), {
    status: 'approved',
    approvedAt: new Date().toISOString(),
    availability: 'offline',
    updatedAt: serverTimestamp(),
  }));
}

export async function rejectPharmacist(userId: string, reason: string): Promise<void> {
  await auditedWrite('pharmacist.review', userId, batch => batch.update(doc(db, 'pharmacistProfiles', userId), {
    status: 'rejected',
    rejectedReason: reason,
    updatedAt: serverTimestamp(),
  }));
}

export async function suspendPharmacist(userId: string): Promise<void> {
  await auditedWrite('pharmacist.review', userId, batch => batch.update(doc(db, 'pharmacistProfiles', userId), {
    status: 'suspended',
    updatedAt: serverTimestamp(),
  }));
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
  await auditedWrite('category.delete', id, batch => batch.delete(doc(db, 'categories', id)));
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
  await auditedWrite('brand.delete', id, batch => batch.delete(doc(db, 'brands', id)));
  invalidateCatalog();
}

// Re-export getCategories and getBrands for admin management components
export { getCategories, getBrands } from './products';


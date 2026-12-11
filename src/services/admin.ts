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
  serverTimestamp,
} from 'firebase/firestore';
import { getBytes, ref as storageRef } from 'firebase/storage';
import { db } from './firebase';
import { storage } from './firebase';
import type { User, UserRole, PharmacistProfile, Category, Brand, Order, Doctor, DoctorAppointment } from '@/types';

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
    const [usersSnap, pharmSnap, prodSnap, ordersSnap] = await Promise.all([
      getDocs(collection(db, 'users')),
      getDocs(collection(db, 'pharmacistProfiles')),
      getDocs(collection(db, 'products')),
      getDocs(collection(db, 'orders')),
    ]);

    const users = usersSnap.docs.map((d) => d.data() as User);
    const customersCount = users.filter((u) => u.role === 'customer').length;

    const pharmacists = pharmSnap.docs.map((d) => d.data() as PharmacistProfile);
    const totalPharmacists = pharmacists.filter((p) => p.status === 'approved').length;
    const pendingApps = pharmacists.filter((p) => p.status === 'pending').length;

    const totalProducts = prodSnap.size;

    const orders = ordersSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Order, 'id'>),
    }));
    const totalOrders = orders.length;
    const pendingOrders = orders.filter((o) => o.status === 'pending').length;

    const recentOrders = orders
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5);

    return {
      totalCustomers: customersCount,
      totalPharmacists,
      pendingApplications: pendingApps,
      totalProducts,
      totalOrders,
      pendingOrders,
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
  await updateDoc(doc(db, 'users', uid), {
    displayName: data.displayName.trim(),
    phone: data.phone.trim(),
    role: data.role,
    disabled: data.disabled,
    updatedAt: serverTimestamp(),
  });

  if (data.role === 'pharmacist') {
    await setDoc(
      doc(db, 'pharmacistProfiles', uid),
      {
        userId: uid,
        licenseNumber: 'ADMIN-GRANTED',
        specialization: 'Dermatological Skincare',
        yearsOfExperience: 1,
        status: 'approved',
        availability: 'offline',
        bio: '',
        approvedAt: new Date().toISOString(),
        rejectedReason: '',
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }
}

export async function deleteAdminUser(uid: string): Promise<void> {
  await Promise.all([
    deleteDoc(doc(db, 'users', uid)),
    deleteDoc(doc(db, 'customerProfiles', uid)).catch(() => {}),
    deleteDoc(doc(db, 'pharmacistProfiles', uid)).catch(() => {}),
  ]);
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
        const uSnap = await getDocs(
          query(collection(db, 'users'), where('uid', '==', pData.userId))
        );
        let displayName = 'Pharmacist';
        let email = '';
        let phone = '';
        if (!uSnap.empty) {
          const u = uSnap.docs[0].data() as User;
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
  } catch (err) {
    console.error('Error fetching pharmacist applications:', err);
    return [];
  }
}

export async function getPharmacistVerificationDocument(
  userId: string,
  kind: 'nationalId' | 'syndicateCard' | 'practiceLicense'
): Promise<{ url: string; contentType: string } | null> {
  const snap = await getDoc(doc(db, 'pharmacistVerificationDocuments', userId));
  if (!snap.exists()) return null;
  const entry = snap.data()[kind] as { path?: string; contentType?: string } | undefined;
  if (!entry?.path) return null;
  const bytes = await getBytes(storageRef(storage, entry.path), 10 * 1024 * 1024);
  const blob = new Blob([bytes], { type: entry.contentType || 'application/octet-stream' });
  return { url: URL.createObjectURL(blob), contentType: blob.type };
}

export async function getDoctorsForAdmin(): Promise<Doctor[]> {
  const snap = await getDocs(collection(db, 'doctors'));
  return snap.docs.map((entry) => ({ id: entry.id, ...(entry.data() as Omit<Doctor, 'id'>) }));
}

export async function saveDoctor(data: Omit<Doctor, 'id'>, id?: string): Promise<void> {
  const doctorRef = id ? doc(db, 'doctors', id) : doc(collection(db, 'doctors'));
  await setDoc(doctorRef, { ...data, updatedAt: serverTimestamp() }, { merge: true });
}

export async function removeDoctor(id: string): Promise<void> {
  await deleteDoc(doc(db, 'doctors', id));
}

export async function getDoctorAppointments(): Promise<DoctorAppointment[]> {
  const snap = await getDocs(collection(db, 'doctorAppointments'));
  return snap.docs
    .map((entry) => ({ id: entry.id, ...(entry.data() as Omit<DoctorAppointment, 'id'>) }))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function updateDoctorAppointmentStatus(
  id: string,
  status: DoctorAppointment['status']
): Promise<void> {
  await updateDoc(doc(db, 'doctorAppointments', id), { status, updatedAt: serverTimestamp() });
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
  return ref.id;
}

export async function updateCategory(id: string, data: Partial<Category>): Promise<void> {
  await updateDoc(doc(db, 'categories', id), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCategory(id: string): Promise<void> {
  await deleteDoc(doc(db, 'categories', id));
}

export async function createBrand(brand: Omit<Brand, 'id'>): Promise<string> {
  const ref = doc(collection(db, 'brands'));
  await setDoc(ref, {
    ...brand,
    id: ref.id,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateBrand(id: string, data: Partial<Brand>): Promise<void> {
  await updateDoc(doc(db, 'brands', id), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteBrand(id: string): Promise<void> {
  await deleteDoc(doc(db, 'brands', id));
}

// Re-export getCategories and getBrands for admin management components
export { getCategories, getBrands } from './products';


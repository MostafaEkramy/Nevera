import {
  collection,
  doc,
  getDocs,
  updateDoc,
  deleteDoc,
  setDoc,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import type { User, UserRole, PharmacistProfile, Category, Brand, Order } from '@/types';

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
  (PharmacistProfile & { displayName?: string; email?: string })[]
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
        if (!uSnap.empty) {
          const u = uSnap.docs[0].data() as User;
          displayName = u.displayName || displayName;
          email = u.email || '';
        }
        return { ...pData, displayName, email };
      })
    );

    return list;
  } catch (err) {
    console.error('Error fetching pharmacist applications:', err);
    return [];
  }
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


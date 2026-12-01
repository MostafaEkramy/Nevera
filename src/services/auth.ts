import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updateProfile as updateFirebaseProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import type { User, UserRole, PharmacistProfile } from '@/types';

export const PRIMARY_ADMIN_EMAIL = 'nevera@gmail.com';

export async function registerUser(
  email: string,
  password: string,
  displayName: string,
  role: UserRole = 'customer',
  extraData?: {
    phone?: string;
    licenseNumber?: string;
    specialization?: string;
    yearsOfExperience?: number;
  }
): Promise<User> {
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  const fbUser = credential.user;

  await updateFirebaseProfile(fbUser, { displayName });

  const isPrimaryAdmin = email.toLowerCase().trim() === PRIMARY_ADMIN_EMAIL;
  const assignedRole: UserRole = isPrimaryAdmin ? 'admin' : role;

  const now = new Date().toISOString();
  const userData: User = {
    uid: fbUser.uid,
    email,
    displayName,
    role: assignedRole,
    phone: extraData?.phone || '',
    photoURL: fbUser.photoURL || '',
    createdAt: now,
    updatedAt: now,
    disabled: false,
  };

  // Create User document in Firestore
  await setDoc(doc(db, 'users', fbUser.uid), {
    ...userData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // If pharmacist, create pending pharmacist profile
  if (role === 'pharmacist') {
    const pharmacistData: PharmacistProfile = {
      userId: fbUser.uid,
      licenseNumber: extraData?.licenseNumber || '',
      specialization: extraData?.specialization || 'Dermatological Skincare',
      yearsOfExperience: Number(extraData?.yearsOfExperience) || 0,
      status: 'pending',
      availability: 'offline',
      bio: '',
      approvedAt: '',
      rejectedReason: '',
    };
    await setDoc(doc(db, 'pharmacistProfiles', fbUser.uid), {
      ...pharmacistData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // If customer, initialize basic skin profile
  if (role === 'customer') {
    await setDoc(doc(db, 'customerProfiles', fbUser.uid), {
      userId: fbUser.uid,
      skinType: 'normal',
      skinConcerns: [],
      allergies: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  return userData;
}

export async function loginUser(email: string, password: string): Promise<FirebaseUser> {
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return credential.user;
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

export async function resetUserPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email);
}

export async function getUserProfile(uid: string): Promise<User | null> {
  try {
    const userDoc = await getDoc(doc(db, 'users', uid));
    if (userDoc.exists()) {
      const u = userDoc.data() as User;
      if (u.email?.toLowerCase().trim() === PRIMARY_ADMIN_EMAIL && u.role !== 'admin') {
        u.role = 'admin';
        updateDoc(doc(db, 'users', uid), { role: 'admin' }).catch(() => {});
      }
      return u;
    }
    return null;
  } catch (error) {
    console.error('Error fetching user profile:', error);
    return null;
  }
}

export async function updateUserProfile(uid: string, data: Partial<User>): Promise<void> {
  const userRef = doc(db, 'users', uid);
  // Never allow updating role from client side directly
  const { role: _role, ...safeData } = data as Record<string, unknown>;
  await updateDoc(userRef, {
    ...safeData,
    updatedAt: serverTimestamp(),
  });
}

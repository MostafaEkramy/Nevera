import {
  createUserWithEmailAndPassword,
  deleteUser,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updateProfile as updateFirebaseProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  writeBatch,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { storage } from './firebase';
import { deleteObject, ref, uploadBytes } from 'firebase/storage';
import type { User, UserRole, PharmacistProfile } from '@/types';

export const PRIMARY_ADMIN_EMAIL = 'nevera@gmail.com';

export async function registerUser(
  email: string,
  password: string,
  displayName: string,
  role: UserRole = 'customer',
  extraData?: {
    phone?: string;
    address?: string;
    universityName?: string;
    specialization?: string;
    yearsOfExperience?: number;
    verificationDocuments?: {
      nationalId: File;
      syndicateCard: File;
      practiceLicense: File;
    };
  }
): Promise<User> {
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  const fbUser = credential.user;

  try {
    await updateFirebaseProfile(fbUser, { displayName });
  } catch (error) {
    await deleteUser(fbUser).catch((cleanupError) => console.warn('Registration rollback could not remove the new account:', cleanupError));
    throw error;
  }

  const isPrimaryAdmin = email.toLowerCase().trim() === PRIMARY_ADMIN_EMAIL;
  const safeRole: UserRole = isPrimaryAdmin
    ? 'admin'
    : role === 'pharmacist'
    ? 'pharmacist'
    : 'customer';

  const now = new Date().toISOString();
  const userData: User = {
    uid: fbUser.uid,
    email,
    displayName,
    role: safeRole,
    phone: extraData?.phone || '',
    photoURL: fbUser.photoURL || '',
    createdAt: now,
    updatedAt: now,
    disabled: false,
  };

  const uploadedPaths: string[] = [];
  try {
    const batch = writeBatch(db);
    if (safeRole === 'pharmacist') {
      const documents = extraData?.verificationDocuments;
      if (!documents?.nationalId || !documents.syndicateCard || !documents.practiceLicense) {
        throw new Error('All pharmacist verification documents are required.');
      }
      const verificationDocuments: Record<string, { path: string; contentType: string }> = {};
      for (const kind of ['nationalId', 'syndicateCard', 'practiceLicense'] as const) {
        const file = documents[kind];
        if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
          throw new Error('Verification files must be supported image/PDF files no larger than 10 MB.');
        }
        const path = `pharmacist-verifications/${fbUser.uid}/${kind}`;
        await uploadBytes(ref(storage, path), file, { contentType: file.type });
        uploadedPaths.push(path);
        verificationDocuments[kind] = { path, contentType: file.type };
      }

      batch.set(doc(db, 'pharmacistVerificationDocuments', fbUser.uid), {
        userId: fbUser.uid,
        address: extraData?.address?.trim() || '',
        ...verificationDocuments,
        createdAt: serverTimestamp(),
      });
      const pharmacistData: PharmacistProfile = {
        userId: fbUser.uid,
        universityName: extraData?.universityName || '',
        specialization: extraData?.specialization || 'Dermatological Skincare',
        yearsOfExperience: Number(extraData?.yearsOfExperience) || 0,
        status: 'pending',
        availability: 'offline',
        bio: '',
        approvedAt: '',
        rejectedReason: '',
      };
      batch.set(doc(db, 'pharmacistProfiles', fbUser.uid), {
        ...pharmacistData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'users', fbUser.uid), {
      ...userData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (safeRole === 'customer') {
      batch.set(doc(db, 'customerProfiles', fbUser.uid), {
        userId: fbUser.uid,
        skinType: 'normal',
        skinConcerns: [],
        allergies: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    await Promise.allSettled(uploadedPaths.map((path) => deleteObject(ref(storage, path))));
    await deleteUser(fbUser).catch((cleanupError) => console.warn('Registration rollback could not remove the new account:', cleanupError));
    throw error;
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
      return userDoc.data() as User;
    }
    return null;
  } catch (error) {
    console.error('Error fetching user profile:', error);
    return null;
  }
}

export async function updateUserProfile(uid: string, data: Partial<User>): Promise<void> {
  const userRef = doc(db, 'users', uid);
  // Never allow updating role or disabled status from client side directly
  const { role: _role, disabled: _disabled, ...safeData } = data as Record<string, unknown>;
  await updateDoc(userRef, {
    ...safeData,
    updatedAt: serverTimestamp(),
  });
}

import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signOut,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile as updateFirebaseProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  writeBatch,
  updateDoc,
  serverTimestamp,
  type DocumentReference,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { addVerificationFiles, prepareVerificationFiles, removeStagedParts, verificationKinds, type VerificationFiles } from './verificationRegistration';
import { VERIFICATION_MAX_PARTS } from '@/utils/verificationCodec';
import type { User, UserRole, PharmacistProfile } from '@/types';

export { PRIMARY_ADMIN_EMAIL } from '@/utils/adminAccounts';

// If the tab closes between Auth signup and a large Firestore submission,
// the same signed-in applicant can finish with their password and files again.
async function registrationIdentity(email: string, password: string, pharmacist: boolean) {
  try {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    return { user: credential.user, resumed: false };
  } catch (error) {
    const existing = auth.currentUser;
    if (!pharmacist || (error as { code?: string }).code !== 'auth/email-already-in-use' ||
      !existing?.email || existing.email.toLowerCase() !== email.trim().toLowerCase()) throw error;
    await reauthenticateWithCredential(existing, EmailAuthProvider.credential(email, password));
    if ((await getDocFromServer(doc(db, 'users', existing.uid))).exists()) throw error;
    return { user: existing, resumed: true };
  }
}

async function submitRegistration(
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
    verificationDocuments?: VerificationFiles;
    verificationMethod?: 'contact';
  }
): Promise<User> {
  // Public registration must never grant administrator privileges. Admin
  // status comes from a trusted custom claim or a verified primary identity.
  const safeRole: UserRole = role === 'pharmacist'
    ? 'pharmacist'
    : 'customer';

  const contactReview = safeRole === 'pharmacist' && extraData?.verificationMethod === 'contact';
  if (contactReview && (extraData?.verificationDocuments || !extraData.phone?.trim() ||
      !extraData.universityName?.trim() || !extraData.specialization?.trim())) {
    throw new Error('Invalid contact application');
  }
  const files = safeRole === 'pharmacist' && !contactReview
    ? await prepareVerificationFiles(extraData?.verificationDocuments) : [];
  const { user: fbUser, resumed } = await registrationIdentity(email, password, safeRole === 'pharmacist');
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

  const staged: DocumentReference[] = [];
  let submitted = false;
  try {
    await updateFirebaseProfile(fbUser, { displayName });
    const batch = writeBatch(db);
    if (safeRole === 'pharmacist') {
      const parent = doc(db, 'pharmacistVerificationDocuments', fbUser.uid);
      if (resumed) {
        // Clear any surplus parts from the interrupted attempt, including
        // when the replacement file has fewer parts than the original.
        const possibleParts = verificationKinds.flatMap(kind =>
          Array.from({ length: VERIFICATION_MAX_PARTS }, (_, index) => doc(parent, 'verificationChunks', kind + '-' + index)));
        await removeStagedParts(possibleParts);
      }
      if (!contactReview) {
        const descriptors = await addVerificationFiles(parent, files, batch, staged);
        batch.set(parent, {
          userId: fbUser.uid,
          formatVersion: 2,
          address: extraData?.address?.trim() || '',
          ...descriptors,
          createdAt: serverTimestamp(),
        });
      }
      const pharmacistData: PharmacistProfile = {
        ...(contactReview ? { verificationMethod: 'contact' as const } : {}),
        userId: fbUser.uid,
        universityName: extraData?.universityName || '',
        specialization: extraData?.specialization || '',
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
    submitted = true;
    await batch.commit();
  } catch (error) {
    // A lost acknowledgement must never remove an identity after its
    // application was saved. Keep the identity if the server is unreachable.
    const profile = submitted
      ? await getDocFromServer(doc(db, 'users', fbUser.uid)).catch(() => undefined)
      : null;
    if (profile?.exists()) return userData;
    if (profile !== undefined) {
      try {
        await removeStagedParts(staged);
        if (!resumed) await deleteUser(fbUser);
      } catch {
        // The signed-in applicant can resume using the same account.
      }
    }
    throw error;
  }

  return userData;
}

export function registerUser(...args: Parameters<typeof submitRegistration>): Promise<User> {
  // Tabs share Firebase Auth state and the same staging document IDs. Queue
  // pharmacist signups so one tab cannot clean up another tab's active upload.
  if (args[3] === 'pharmacist' && typeof navigator !== 'undefined' && navigator.locks) {
    return navigator.locks.request('nevera-pharmacist-registration', () => submitRegistration(...args));
  }
  return submitRegistration(...args);
}

export async function loginUser(email: string, password: string): Promise<FirebaseUser> {
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return credential.user;
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

// Send only after the application batch succeeds. Never roll back an account
// because a mail provider is unavailable.
export async function sendSignupVerification(uid: string, language: string) {
  const current = auth.currentUser;
  if (!current || current.uid !== uid || current.emailVerified) return;
  auth.languageCode = language;
  await sendEmailVerification(current);
}

export async function resetUserPassword(email: string): Promise<void> {
  try {
    await sendPasswordResetEmail(auth, email);
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code !== 'auth/user-not-found' && code !== 'auth/user-disabled') throw error;
  }
}

export async function getUserProfile(uid: string): Promise<User | null> {
  try {
    const userDoc = await getDoc(doc(db, 'users', uid));
    if (userDoc.exists()) {
      return userDoc.data() as User;
    }
    return null;
  } catch {
    return null;
  }
}

export async function updateUserProfile(uid: string, data: Partial<User>): Promise<void> {
  const userRef = doc(db, 'users', uid);
  const safeData: Partial<User> = {};
  if (typeof data.displayName === 'string') safeData.displayName = data.displayName.trim();
  if (typeof data.phone === 'string') safeData.phone = data.phone.trim();
  await updateDoc(userRef, {
    ...safeData,
    updatedAt: serverTimestamp(),
  });
}

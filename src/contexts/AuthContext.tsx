import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { doc, getDocFromServer, onSnapshot } from 'firebase/firestore';
import { auth, db } from '@/services/firebase';
import {
  registerUser as apiRegister,
  loginUser as apiLogin,
  logoutUser as apiLogout,
  resetUserPassword as apiResetPassword,
  updateUserProfile as apiUpdateProfile,
  PRIMARY_ADMIN_EMAIL,
} from '@/services/auth';
import type { User, PharmacistProfile, CustomerProfile } from '@/types';

interface AuthContextType {
  user: FirebaseUser | null;
  userProfile: User | null;
  pharmacistProfile: PharmacistProfile | null;
  customerProfile: CustomerProfile | null;
  loading: boolean;
  login: (email: string, pw: string) => Promise<FirebaseUser>;
  register: typeof apiRegister;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateProfile: (data: Partial<User>) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<User | null>(null);
  const [pharmacistProfile, setPharmacistProfile] = useState<PharmacistProfile | null>(null);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const registeringRef = useRef(false);
  const profileVersion = useRef(0);

  const fetchProfiles = async (uid: string, fbUser: FirebaseUser | null = auth.currentUser) => {
    const version = ++profileVersion.current;
    const current = () => auth.currentUser?.uid === uid && profileVersion.current === version;
    let tokenResult = fbUser ? await fbUser.getIdTokenResult().catch(() => null) : null;
    if (
      fbUser &&
      fbUser.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL &&
      tokenResult?.claims?.admin !== true
    ) {
      tokenResult = await fbUser.getIdTokenResult(true).catch(() => tokenResult);
    }

    const isTrustedAdmin = tokenResult?.claims?.admin === true ||
      (tokenResult?.claims?.email_verified === true &&
        typeof tokenResult.claims.email === 'string' &&
        tokenResult.claims.email.toLowerCase() === PRIMARY_ADMIN_EMAIL);

    try {
      // Roles in Firestore are display data. Only trusted claims or the verified
      // primary account can grant administrator access.
      if (!current()) return;
      const userSnap = await getDocFromServer(doc(db, 'users', uid));
      if (!current()) return;

      if (userSnap.exists()) {
        const uData = { ...userSnap.data(), uid } as User;
        uData.role = isTrustedAdmin ? 'admin' : uData.role === 'admin' ? 'customer' : uData.role;
        setUserProfile(uData);

        // 2. Fetch role-specific documents
        if (!uData.disabled && uData.role === 'customer') {
          const custSnap = await getDocFromServer(doc(db, 'customerProfiles', uid));
          if (current()) setCustomerProfile(custSnap.exists() ? custSnap.data() as CustomerProfile : null);
        }
      } else {
        if (isTrustedAdmin) {
          setUserProfile({
            uid,
            email: auth.currentUser?.email || PRIMARY_ADMIN_EMAIL,
            displayName: auth.currentUser?.displayName || 'NEVERA Admin',
            role: 'admin',
            phone: '',
            photoURL: '',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            disabled: false,
          });
        } else {
          setUserProfile(null);
        }
      }
    } catch {
      // A failed lookup cannot establish whether the account was disabled.
      if (current()) setUserProfile(null);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      profileVersion.current++;
      setLoading(Boolean(fbUser));
      setUser(fbUser);
      setUserProfile(null);
      setPharmacistProfile(null);
      setCustomerProfile(null);
      if (fbUser && !registeringRef.current) await fetchProfiles(fbUser.uid, fbUser);
      if (auth.currentUser?.uid === fbUser?.uid) setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Keep role and disabled state current in already-open sessions. This makes
  // admin-driven account disablement take effect without waiting for a reload.
  useEffect(() => {
    if (!user) return;
    let active = true;
    let revision = 0;
    const unsubscribe = onSnapshot(
      doc(db, 'users', user.uid),
      { includeMetadataChanges: true },
      (snapshot) => {
        if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
        const current = ++revision;
        void user.getIdTokenResult().then((tokenResult) => {
          if (!active || current !== revision || auth.currentUser?.uid !== user.uid) return;
          const isTrustedAdmin = tokenResult.claims.admin === true ||
            (tokenResult.claims.email_verified === true &&
              typeof tokenResult.claims.email === 'string' &&
              tokenResult.claims.email.toLowerCase() === PRIMARY_ADMIN_EMAIL);
          if (!snapshot.exists()) {
            // A deleted profile revokes the site's access without deleting the Auth identity.
            if (!isTrustedAdmin) {
              profileVersion.current++;
              setUserProfile(null);
              setCustomerProfile(null);
              setPharmacistProfile(null);
            }
            return;
          }
          const data = { ...snapshot.data(), uid: snapshot.id } as User;
          data.role = isTrustedAdmin ? 'admin' : data.role === 'admin' ? 'customer' : data.role;
          if (data.disabled) profileVersion.current++;
          if (data.disabled || data.role !== 'customer') setCustomerProfile(null);
          if (data.disabled || data.role !== 'pharmacist') setPharmacistProfile(null);
          setUserProfile(data);
        }).catch(() => {
          if (active && current === revision) setUserProfile(null);
        });
      },
      () => {
        if (active && auth.currentUser?.uid === user.uid) {
          profileVersion.current++;
          setUserProfile(null);
          setPharmacistProfile(null);
          setCustomerProfile(null);
        }
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [user]);

  // Live-sync pharmacist profile so admin approvals & availability update immediately without refresh
  useEffect(() => {
    if (!user || userProfile?.disabled || userProfile?.role !== 'pharmacist') return;

    const unsubscribe = onSnapshot(
      doc(db, 'pharmacistProfiles', user.uid),
      { includeMetadataChanges: true },
      (snap) => {
        if (auth.currentUser?.uid !== user.uid || snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
        setPharmacistProfile(snap.exists() ? snap.data() as PharmacistProfile : null);
      },
      () => {
        if (auth.currentUser?.uid === user.uid) setPharmacistProfile(null);
      }
    );

    return () => unsubscribe();
  }, [user, userProfile?.role, userProfile?.disabled]);

  const refreshProfile = async () => {
    if (user) {
      await fetchProfiles(user.uid);
    }
  };

  const register: typeof apiRegister = async (...args) => {
    registeringRef.current = true;
    try {
      const res = await apiRegister(...args);
      await fetchProfiles(res.uid);
      return res;
    } finally {
      registeringRef.current = false;
    }
  };

  const logout = async () => {
    await apiLogout();
    setUser(null);
    setUserProfile(null);
    setPharmacistProfile(null);
    setCustomerProfile(null);
  };

  const resetPassword = async (email: string) => {
    await apiResetPassword(email);
  };

  const updateProfile = async (data: Partial<User>) => {
    if (!user) throw new Error('Not authenticated');
    await apiUpdateProfile(user.uid, data);
    await refreshProfile();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile: user && userProfile?.uid === user.uid ? userProfile : null,
        pharmacistProfile: user && pharmacistProfile?.userId === user.uid ? pharmacistProfile : null,
        customerProfile: user && customerProfile?.userId === user.uid ? customerProfile : null,
        loading,
        login: apiLogin,
        register,
        logout,
        resetPassword,
        updateProfile,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;

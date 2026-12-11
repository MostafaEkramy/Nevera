import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '@/services/firebase';
import {
  registerUser as apiRegister,
  loginUser as apiLogin,
  logoutUser as apiLogout,
  resetUserPassword as apiResetPassword,
  updateUserProfile as apiUpdateProfile,
} from '@/services/auth';
import type { User, UserRole, PharmacistProfile, CustomerProfile } from '@/types';

interface AuthContextType {
  user: FirebaseUser | null;
  userProfile: User | null;
  pharmacistProfile: PharmacistProfile | null;
  customerProfile: CustomerProfile | null;
  loading: boolean;
  login: (email: string, pw: string) => Promise<FirebaseUser>;
  register: (
    email: string,
    pw: string,
    displayName: string,
    role?: UserRole,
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
  ) => Promise<User>;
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

  const fetchProfiles = async (uid: string) => {
    try {
      // 1. Fetch user document & check optional Custom Claims
      const [userSnap, tokenResult] = await Promise.all([
        getDoc(doc(db, 'users', uid)),
        auth.currentUser?.getIdTokenResult().catch(() => null),
      ]);

      if (userSnap.exists()) {
        const uData = userSnap.data() as User;
        if (
          tokenResult?.claims?.admin === true ||
          uData.email?.toLowerCase().trim() === 'nevera@gmail.com'
        ) {
          uData.role = 'admin';
        }
        setUserProfile(uData);

        // 2. Fetch role-specific documents
        if (uData.role === 'pharmacist') {
          const pharmSnap = await getDoc(doc(db, 'pharmacistProfiles', uid));
          if (pharmSnap.exists()) {
            setPharmacistProfile(pharmSnap.data() as PharmacistProfile);
          }
        } else if (uData.role === 'customer') {
          const custSnap = await getDoc(doc(db, 'customerProfiles', uid));
          if (custSnap.exists()) {
            setCustomerProfile(custSnap.data() as CustomerProfile);
          }
        }
      } else {
        const currentEmail = auth.currentUser?.email?.toLowerCase().trim();
        if (currentEmail === 'nevera@gmail.com') {
          setUserProfile({
            uid,
            email: 'nevera@gmail.com',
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
    } catch (err) {
      console.error('Failed to load user document from Firestore:', err);
      const currentEmail = auth.currentUser?.email?.toLowerCase().trim();
      if (currentEmail === 'nevera@gmail.com') {
        setUserProfile({
          uid,
          email: 'nevera@gmail.com',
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
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (fbUser) {
        await fetchProfiles(fbUser.uid);
      } else {
        setUserProfile(null);
        setPharmacistProfile(null);
        setCustomerProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Live-sync pharmacist profile so admin approvals & availability update immediately without refresh
  useEffect(() => {
    if (!user || userProfile?.role !== 'pharmacist') return;

    const unsubscribe = onSnapshot(doc(db, 'pharmacistProfiles', user.uid), (snap) => {
      if (snap.exists()) {
        setPharmacistProfile(snap.data() as PharmacistProfile);
      }
    });

    return () => unsubscribe();
  }, [user, userProfile?.role]);

  const refreshProfile = async () => {
    if (user) {
      await fetchProfiles(user.uid);
    }
  };

  const login = async (email: string, pw: string) => {
    const res = await apiLogin(email, pw);
    await fetchProfiles(res.uid);
    return res;
  };

  const register = async (
    email: string,
    pw: string,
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
  ) => {
    const res = await apiRegister(email, pw, displayName, role, extraData);
    await fetchProfiles(res.uid);
    setUserProfile(res);
    return res;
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
        userProfile,
        pharmacistProfile,
        customerProfile,
        loading,
        login,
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

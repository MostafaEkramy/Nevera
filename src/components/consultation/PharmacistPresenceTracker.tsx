import React, { useEffect } from 'react';
import { onDisconnect, onValue, push, ref, remove, set, type DatabaseReference } from 'firebase/database';
import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '@/contexts/AuthContext';
import { db, realtimeDb } from '@/services/firebase';

/** Registers each approved pharmacist browser session and lets RTDB clear it on disconnect. */
export const PharmacistPresenceTracker: React.FC = () => {
  const { user, userProfile, pharmacistProfile } = useAuth();
  const uid = user?.uid;

  useEffect(() => {
    if (!uid || userProfile?.disabled || userProfile?.role !== 'pharmacist' ||
        pharmacistProfile?.status !== 'approved' || pharmacistProfile.userId !== uid) return;

    // The global receiver restores availability after checking for active calls.
    // Firestore presence follows availability changes. updatedAt guards concurrent edits.
    if (!realtimeDb) {
      const profile = doc(db, 'pharmacistProfiles', uid);
      const markOffline = () => {
        void runTransaction(db, async tx => {
          const current = (await tx.get(profile)).data();
          if (current?.availability === 'available') {
            tx.update(profile, { availability: 'offline', updatedAt: serverTimestamp() });
          }
        }).catch(() => {});
      };
      window.addEventListener('pagehide', markOffline);

      return () => {
        window.removeEventListener('pagehide', markOffline);
        markOffline();
      };
    }

    const database = realtimeDb;
    let connectionRef: DatabaseReference | null = null;
    const connectedRef = ref(database, '.info/connected');
    const unsubscribe = onValue(connectedRef, async (snapshot) => {
      if (!snapshot.val()) {
        connectionRef = null;
        return;
      }
      if (connectionRef) return;

      const nextRef = push(ref(database, `pharmacistPresence/${uid}`));
      connectionRef = nextRef;
      try {
        await onDisconnect(nextRef).remove();
        await set(nextRef, true);
      } catch (error) {
        if (import.meta.env.DEV) console.error('Unable to register pharmacist presence:', error);
      }
    });

    return () => {
      unsubscribe();
      if (connectionRef) {
        void onDisconnect(connectionRef).cancel();
        void remove(connectionRef);
      }
    };
  }, [uid, userProfile?.disabled, userProfile?.role, pharmacistProfile?.status, pharmacistProfile?.userId]);

  return null;
};

export default PharmacistPresenceTracker;

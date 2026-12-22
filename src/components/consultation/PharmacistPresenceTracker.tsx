import React, { useEffect } from 'react';
import { onDisconnect, onValue, push, ref, remove, set, type DatabaseReference } from 'firebase/database';
import { doc, runTransaction, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useAuth } from '@/contexts/AuthContext';
import { db, realtimeDb } from '@/services/firebase';

/** Registers each approved pharmacist browser session and lets RTDB clear it on disconnect. */
export const PharmacistPresenceTracker: React.FC = () => {
  const { user, userProfile, pharmacistProfile } = useAuth();

  useEffect(() => {
    if (!user || userProfile?.disabled || userProfile?.role !== 'pharmacist' || pharmacistProfile?.status !== 'approved') return;

    // The global receiver owns availability and checks for active calls first.
    if (!realtimeDb) {
      const profile = doc(db, 'pharmacistProfiles', user.uid);
      const markOffline = () => {
        void runTransaction(db, async tx => {
          const current = (await tx.get(profile)).data();
          if (current?.availability === 'available') {
            tx.update(profile, { availability: 'offline', updatedAt: serverTimestamp() });
          }
        }).catch(() => {});
      };
      const heartbeat = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          void updateDoc(doc(db, 'pharmacistProfiles', user.uid), {
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
      }, 60_000);
      window.addEventListener('pagehide', markOffline);

      return () => {
        window.clearInterval(heartbeat);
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

      const nextRef = push(ref(database, `pharmacistPresence/${user.uid}`));
      connectionRef = nextRef;
      try {
        await onDisconnect(nextRef).remove();
        await set(nextRef, true);
      } catch (error) {
        console.error('Unable to register pharmacist presence:', error);
      }
    });

    return () => {
      unsubscribe();
      if (connectionRef) {
        void onDisconnect(connectionRef).cancel();
        void remove(connectionRef);
      }
    };
  }, [user, userProfile?.disabled, userProfile?.role, pharmacistProfile?.status]);

  return null;
};

export default PharmacistPresenceTracker;

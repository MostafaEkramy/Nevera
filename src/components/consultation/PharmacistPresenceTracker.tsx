import React, { useEffect } from 'react';
import { onDisconnect, onValue, push, ref, remove, set, type DatabaseReference } from 'firebase/database';
import { collection, doc, getDoc, getDocs, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { useAuth } from '@/contexts/AuthContext';
import { db, realtimeDb } from '@/services/firebase';

/** Registers each approved pharmacist browser session and lets RTDB clear it on disconnect. */
export const PharmacistPresenceTracker: React.FC = () => {
  const { user, userProfile, pharmacistProfile } = useAuth();

  useEffect(() => {
    if (!user || userProfile?.disabled || userProfile?.role !== 'pharmacist' || pharmacistProfile?.status !== 'approved') return;

    const markAvailableIfIdle = async () => {
      const profileRef = doc(db, 'pharmacistProfiles', user.uid);
      const profileSnap = await getDoc(profileRef);
      const activeCalls = await getDocs(query(
        collection(db, 'consultations'),
        where('pharmacistId', '==', user.uid)
      ));
      const hasAssignedCall = activeCalls.docs.some((entry) =>
        ['ringing', 'accepted', 'inCall'].includes((entry.data() as { status?: string }).status || '')
      );
      if (profileSnap.exists() && profileSnap.data().status === 'approved' && !hasAssignedCall && profileSnap.data().availability !== 'available') {
        await updateDoc(profileRef, { availability: 'available', updatedAt: serverTimestamp() });
      }
    };

    if (!realtimeDb) {
      let active = true;
      const syncOnline = async () => {
        if (!active) return;
        try {
          await markAvailableIfIdle();
        } catch (error) {
          console.error('Unable to register pharmacist presence:', error);
        }
      };
      const markOffline = () => {
        void updateDoc(doc(db, 'pharmacistProfiles', user.uid), {
          availability: 'offline',
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      };

      void syncOnline();
      const heartbeat = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          void updateDoc(doc(db, 'pharmacistProfiles', user.uid), {
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
      }, 60_000);
      window.addEventListener('pagehide', markOffline);

      return () => {
        active = false;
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
        await markAvailableIfIdle();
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

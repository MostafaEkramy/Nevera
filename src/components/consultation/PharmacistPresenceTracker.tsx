import React, { useEffect } from 'react';
import { onDisconnect, onValue, push, ref, remove, set, type DatabaseReference } from 'firebase/database';
import { collection, doc, getDoc, getDocs, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { useAuth } from '@/contexts/AuthContext';
import { db, realtimeDb } from '@/services/firebase';

/** Registers each approved pharmacist browser session and lets RTDB clear it on disconnect. */
export const PharmacistPresenceTracker: React.FC = () => {
  const { user, userProfile, pharmacistProfile } = useAuth();

  useEffect(() => {
    if (!user || userProfile?.disabled || userProfile?.role !== 'pharmacist' || pharmacistProfile?.status !== 'approved' || !realtimeDb) return;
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
        const profileRef = doc(db, 'pharmacistProfiles', user.uid);
        const profileSnap = await getDoc(profileRef);
        const activeCalls = await getDocs(query(
          collection(db, 'consultations'),
          where('pharmacistId', '==', user.uid),
          where('status', 'in', ['ringing', 'accepted', 'inCall'])
        ));
        const hasAssignedCall = !activeCalls.empty;
        if (profileSnap.exists() && profileSnap.data().status === 'approved' && !hasAssignedCall && profileSnap.data().availability !== 'available') {
          await updateDoc(profileRef, { availability: 'available', updatedAt: serverTimestamp() });
        }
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

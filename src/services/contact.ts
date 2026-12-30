import {
  collection,
  doc,
  setDoc,
  getDocs,
  query,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import type { ContactMessage } from '@/types';

export async function submitContactMessage(
  data: Omit<ContactMessage, 'id' | 'createdAt' | 'read'>
): Promise<string> {
  const ref = doc(collection(db, 'contactMessages'));
  const now = new Date().toISOString();

  await setDoc(ref, {
    ...data,
    id: ref.id,
    createdAt: now,
    read: false,
    timestamp: serverTimestamp(),
  });

  return ref.id;
}

export async function getContactMessages(): Promise<ContactMessage[]> {
  try {
    const q = query(collection(db, 'contactMessages'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContactMessage, 'id'>) }));
  } catch (err) {
    if (import.meta.env.DEV) console.error('Error fetching contact messages:', err);
    try {
      const snap = await getDocs(collection(db, 'contactMessages'));
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ContactMessage, 'id'>) }))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch {
      return [];
    }
  }
}

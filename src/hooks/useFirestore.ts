import { useEffect, useState } from 'react';
import {
  doc,
  collection,
  onSnapshot,
  query,
  type QueryConstraint,
  type DocumentData,
} from 'firebase/firestore';
import { db } from '@/services/firebase';

export function useDocument<T = DocumentData>(collectionName: string, docId: string | null | undefined) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!docId) {
      setData(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    const docRef = doc(db, collectionName, docId);
    const unsubscribe = onSnapshot(
      docRef,
      (snapshot) => {
        if (snapshot.exists()) {
          setData({ id: snapshot.id, ...snapshot.data() } as T);
        } else {
          setData(null);
        }
        setLoading(false);
      },
      (err) => {
        if (import.meta.env.DEV) console.error(`Error in useDocument (${collectionName}/${docId}):`, err);
        setError('Request failed');
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [collectionName, docId]);

  return { data, loading, error };
}

export function useCollection<T = DocumentData>(
  collectionName: string,
  ...constraints: QueryConstraint[]
) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const q = query(collection(db, collectionName), ...constraints);
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: T[] = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
        setData(list);
        setLoading(false);
      },
      (err) => {
        if (import.meta.env.DEV) console.error(`Error in useCollection (${collectionName}):`, err);
        setError('Request failed');
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [collectionName, constraints]);

  return { data, loading, error };
}

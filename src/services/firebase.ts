import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  indexedDBLocalPersistence,
  initializeAuth,
} from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getDatabase, type Database } from 'firebase/database';
import { configureAppCheck } from './appCheck';

const cleanEnv = (val?: string): string | undefined =>
  val ? val.trim().replace(/^["']|["']$/g, '') : undefined;

const firebaseConfig = {
  apiKey: cleanEnv(import.meta.env.VITE_FIREBASE_API_KEY),
  authDomain: cleanEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN),
  projectId: cleanEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID),
  storageBucket: cleanEnv(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: cleanEnv(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID),
  appId: cleanEnv(import.meta.env.VITE_FIREBASE_APP_ID),
  measurementId: cleanEnv(import.meta.env.VITE_FIREBASE_MEASUREMENT_ID),
  databaseURL: cleanEnv(import.meta.env.VITE_FIREBASE_DATABASE_URL),
};

if (!firebaseConfig.apiKey) {
  if (import.meta.env.DEV) console.error(
    'Firebase configuration is missing at build time. Set VITE_FIREBASE_* in Vercel Environment Variables and trigger a fresh Redeploy without build cache.'
  );
}

const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
configureAppCheck(app);

// Email/password sign-in only needs session persistence at startup.
const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
});

const db: Firestore = getFirestore(app);
const realtimeDb: Database | null = firebaseConfig.databaseURL
  ? getDatabase(app, firebaseConfig.databaseURL)
  : null;

export { app, auth, db, realtimeDb };
export default app;

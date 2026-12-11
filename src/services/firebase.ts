import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getDatabase, type Database } from 'firebase/database';
import { getStorage, type FirebaseStorage } from 'firebase/storage';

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
  console.error(
    'Firebase configuration is missing at build time. Set VITE_FIREBASE_* in Vercel Environment Variables and trigger a fresh Redeploy without build cache.'
  );
}

const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

const auth: Auth = getAuth(app);

const db: Firestore = getFirestore(app);
const storage: FirebaseStorage = getStorage(app);
const realtimeDb: Database | null = firebaseConfig.databaseURL
  ? getDatabase(app, firebaseConfig.databaseURL)
  : null;

export { app, auth, db, storage, realtimeDb };
export default app;

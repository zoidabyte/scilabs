import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getDatabase, type Database } from 'firebase/database';

const requiredEnvKeys = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_DATABASE_URL',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

const env = import.meta.env as Record<string, string | undefined>;

export const missingFirebaseEnv: string[] = requiredEnvKeys.filter(
  (key) => !env[key] || env[key]?.trim() === ''
);

export const firebaseReady = missingFirebaseEnv.length === 0;

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: env.VITE_FIREBASE_DATABASE_URL,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

const app: FirebaseApp = firebaseReady
  ? getApps().length > 0
    ? getApp()
    : initializeApp(firebaseConfig)
  : getApps().length > 0
    ? getApp()
    : initializeApp({
        apiKey: 'missing-api-key',
        authDomain: 'missing-auth-domain',
        databaseURL: 'https://missing-project-default-rtdb.firebaseio.com',
        projectId: 'missing-project-id',
        appId: 'missing-app-id',
      });

export const auth: Auth = getAuth(app);
export const db: Database = getDatabase(app);
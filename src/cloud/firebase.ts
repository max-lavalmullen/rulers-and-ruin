// ============================================================================
// Firebase App, Auth, Firestore & Google Cloud Storage Lazy Initialization
// Gracefully degrades to offline/local-first mode when VITE_FIREBASE_* is unset
// ============================================================================

import { getApp, getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore';
import { connectStorageEmulator, getStorage, type FirebaseStorage } from 'firebase/storage';

export interface FirebaseEnvConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId: string;
  recaptchaEnterpriseKey: string;
  appCheckDebugToken: string;
  useEmulators: boolean;
}

export interface FirebaseRuntime {
  configured: boolean;
  config: FirebaseEnvConfig;
  app: FirebaseApp | null;
  auth: Auth | null;
  db: Firestore | null;
  storage: FirebaseStorage | null;
}

let cachedRuntime: FirebaseRuntime | null = null;
let emulatorsConnected = false;

function readEnv(key: string): string {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const raw = metaEnv?.[key];
  return typeof raw === 'string' ? raw.trim() : '';
}

function isPlaceholder(val: string): boolean {
  if (!val) return true;
  const lower = val.toLowerCase();
  return (
    lower.startsWith('your_') ||
    lower.startsWith('replace_') ||
    lower === 'changeme' ||
    lower === 'todo'
  );
}

export function getFirebaseConfig(): FirebaseEnvConfig {
  return {
    apiKey: readEnv('VITE_FIREBASE_API_KEY'),
    authDomain: readEnv('VITE_FIREBASE_AUTH_DOMAIN'),
    projectId: readEnv('VITE_FIREBASE_PROJECT_ID'),
    storageBucket: readEnv('VITE_FIREBASE_STORAGE_BUCKET'),
    messagingSenderId: readEnv('VITE_FIREBASE_MESSAGING_SENDER_ID'),
    appId: readEnv('VITE_FIREBASE_APP_ID'),
    measurementId: readEnv('VITE_FIREBASE_MEASUREMENT_ID'),
    recaptchaEnterpriseKey: readEnv('VITE_RECAPTCHA_ENTERPRISE_KEY'),
    appCheckDebugToken: readEnv('VITE_FIREBASE_APP_CHECK_DEBUG_TOKEN'),
    useEmulators: readEnv('VITE_CLOUD_USE_EMULATORS') === 'true',
  };
}

export function isFirebaseConfigured(cfg: FirebaseEnvConfig = getFirebaseConfig()): boolean {
  return (
    !isPlaceholder(cfg.apiKey) &&
    !isPlaceholder(cfg.authDomain) &&
    !isPlaceholder(cfg.projectId) &&
    !isPlaceholder(cfg.appId)
  );
}

function isLocalHostname(): boolean {
  if (typeof window === 'undefined' || !window.location) return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

export function getFirebaseRuntime(): FirebaseRuntime {
  if (cachedRuntime) return cachedRuntime;

  const config = getFirebaseConfig();
  if (!isFirebaseConfigured(config)) {
    cachedRuntime = {
      configured: false,
      config,
      app: null,
      auth: null,
      db: null,
      storage: null,
    };
    return cachedRuntime;
  }

  const options: FirebaseOptions = {
    apiKey: config.apiKey,
    authDomain: config.authDomain,
    projectId: config.projectId,
    appId: config.appId,
    ...(config.storageBucket ? { storageBucket: config.storageBucket } : {}),
    ...(config.messagingSenderId ? { messagingSenderId: config.messagingSenderId } : {}),
    ...(config.measurementId ? { measurementId: config.measurementId } : {}),
  };

  const app = getApps().length > 0 ? getApp() : initializeApp(options);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const storage = !isPlaceholder(config.storageBucket) ? getStorage(app) : null;

  if (config.useEmulators && isLocalHostname() && !emulatorsConnected) {
    emulatorsConnected = true;
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    if (storage) {
      connectStorageEmulator(storage, '127.0.0.1', 9199);
    }
  }

  cachedRuntime = {
    configured: true,
    config,
    app,
    auth,
    db,
    storage,
  };
  return cachedRuntime;
}

export function requireFirebaseAuth(): Auth {
  const rt = getFirebaseRuntime();
  if (!rt.configured || !rt.auth) {
    throw new Error(
      'Google Cloud / Firebase is not configured yet. Add VITE_FIREBASE_* values to .env.local or run ./scripts/provision-gcp.sh. Local browser saves remain available.',
    );
  }
  return rt.auth;
}

export function requireFirestore(): Firestore {
  const rt = getFirebaseRuntime();
  if (!rt.configured || !rt.db) {
    throw new Error(
      'Cloud Firestore is not configured yet. Add VITE_FIREBASE_* values to .env.local or run ./scripts/provision-gcp.sh.',
    );
  }
  return rt.db;
}

export function resetFirebaseRuntimeForTests(): void {
  cachedRuntime = null;
  emulatorsConnected = false;
}

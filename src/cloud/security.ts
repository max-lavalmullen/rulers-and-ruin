// ============================================================================
// Google Cybersecurity Layer: Firebase App Check (reCAPTCHA Enterprise),
// Security Posture Telemetry, Input Validation & Safe Error Translation
// ============================================================================

import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  type AppCheck,
} from 'firebase/app-check';
import type { CloudSecurityStatus, CloudUserProfile } from '../shared/types';
import { getFirebaseRuntime } from './firebase';

export type AppEnv = 'prod' | 'dev';

const DEFAULT_DEV_ALLOWED_EMAILS = ['maxgl2002@gmail.com'];
const DEV_HOSTNAMES = new Set([
  'rulers-and-ruin-dev.web.app',
  'rulers-and-ruin-dev.firebaseapp.com',
]);

function readMetaEnv(key: string): string {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const raw = metaEnv?.[key];
  return typeof raw === 'string' ? raw.trim() : '';
}

/**
 * Returns 'dev' when built with VITE_APP_ENV=dev OR when served from the
 * dedicated private dev Hosting domain (defense-in-depth).
 */
export function getAppEnv(): AppEnv {
  if (readMetaEnv('VITE_APP_ENV').toLowerCase() === 'dev') {
    return 'dev';
  }
  if (typeof window !== 'undefined' && window.location && DEV_HOSTNAMES.has(window.location.hostname)) {
    return 'dev';
  }
  return 'prod';
}

export function getDevAllowedEmails(): string[] {
  const raw = readMetaEnv('VITE_DEV_ALLOWED_EMAILS');
  if (!raw) return DEFAULT_DEV_ALLOWED_EMAILS;
  const parsed = raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : DEFAULT_DEV_ALLOWED_EMAILS;
}

/**
 * Strict owner-only environment gate:
 * - In 'prod': any authenticated CloudUserProfile is allowed.
 * - In 'dev': ONLY verified accounts (or Google OAuth accounts) whose email is
 *   listed in VITE_DEV_ALLOWED_EMAILS (default: maxgl2002@gmail.com) are allowed.
 */
export function isUserAllowedInCurrentEnv(user: CloudUserProfile | null): boolean {
  if (!user) return false;
  if (getAppEnv() === 'prod') return true;

  const email = user.email?.trim().toLowerCase();
  if (!email) return false;

  const isTrustedVerification =
    user.emailVerified === true || user.providers.includes('google.com');
  if (!isTrustedVerification) return false;

  return getDevAllowedEmails().includes(email);
}

export function getDevRestrictionMessage(email?: string | null): string {
  const who = email ? ` (${email})` : '';
  return `Private Dev Environment: Access${who} is restricted to authorized Rulers & Ruin developers. Please sign in with an authorized account or visit https://rulers-and-ruin.web.app.`;
}

let appCheckInstance: AppCheck | null = null;
let appCheckInitAttempted = false;
let appCheckErrorNote: string | null = null;

function isLocalhost(): boolean {
  if (typeof window === 'undefined' || !window.location) return false;
  const h = window.location.hostname;
  return h === 'localhost' || h === '127.0.0.1' || h === '::1';
}

/**
 * Initialize Firebase App, Auth, Firestore, Cloud Storage, and Firebase App Check
 * with Google reCAPTCHA Enterprise when configured. Safe to call multiple times
 * and completely safe when VITE_FIREBASE_* env vars are absent.
 */
export function initCloudServices(): CloudSecurityStatus {
  const rt = getFirebaseRuntime();

  if (
    rt.configured &&
    rt.app &&
    !appCheckInitAttempted &&
    typeof window !== 'undefined' &&
    rt.config.recaptchaEnterpriseKey
  ) {
    appCheckInitAttempted = true;
    try {
      // Dev-only debug token is strictly restricted to localhost
      if (isLocalhost() && rt.config.appCheckDebugToken) {
        const g = self as unknown as Record<string, unknown>;
        g.FIREBASE_APPCHECK_DEBUG_TOKEN =
          rt.config.appCheckDebugToken === 'true' ? true : rt.config.appCheckDebugToken;
      }

      appCheckInstance = initializeAppCheck(rt.app, {
        provider: new ReCaptchaEnterpriseProvider(rt.config.recaptchaEnterpriseKey),
        isTokenAutoRefreshEnabled: true,
      });
      appCheckErrorNote = null;
    } catch (err) {
      appCheckInstance = null;
      appCheckErrorNote =
        err instanceof Error ? `App Check fallback: ${err.message}` : 'App Check initialization skipped.';
    }
  }

  return getCloudSecurityStatus();
}

export function getCloudSecurityStatus(): CloudSecurityStatus {
  const rt = getFirebaseRuntime();
  const appCheckActive = Boolean(appCheckInstance);

  if (!rt.configured) {
    return {
      configured: false,
      projectId: null,
      appCheckActive: false,
      appCheckProvider: 'none',
      authReady: false,
      firestoreReady: false,
      storageReady: false,
      securityLevel: 'offline',
      notes: [
        'Offline local-first mode: add VITE_FIREBASE_* in .env.local to connect Google Cloud.',
        'Hardened CSP, HSTS, Firestore Rules & GCS Storage Rules are ready for deployment.',
      ],
    };
  }

  const notes: string[] = [
    `Connected to Google Cloud project "${rt.config.projectId}".`,
    'Owner-isolated Firestore & Cloud Storage Security Rules enforced.',
  ];

  if (appCheckActive) {
    notes.push('Firebase App Check + Google reCAPTCHA Enterprise active.');
  } else if (appCheckErrorNote) {
    notes.push(appCheckErrorNote);
  } else {
    notes.push('Set VITE_RECAPTCHA_ENTERPRISE_KEY to activate App Check attestation.');
  }

  if (!rt.storage) {
    notes.push('Cloud Storage bucket unset: saves use compressed Firestore fallback.');
  }

  return {
    configured: true,
    projectId: rt.config.projectId,
    appCheckActive,
    appCheckProvider: appCheckActive ? 'recaptcha_enterprise' : 'none',
    authReady: Boolean(rt.auth),
    firestoreReady: Boolean(rt.db),
    storageReady: Boolean(rt.storage),
    securityLevel: appCheckActive ? 'hardened' : 'standard',
    notes,
  };
}

// ----------------------------------------------------------------------------
// Input Validation & Sanitization
// ----------------------------------------------------------------------------
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SAFE_SAVE_ID_REGEX = /^[a-zA-Z0-9_-]{1,96}$/;

export function validateEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  if (!normalized || normalized.length > 320 || !EMAIL_REGEX.test(normalized)) {
    throw new Error('Please enter a valid email address.');
  }
  return normalized;
}

export function validatePassword(password: string): void {
  if (typeof password !== 'string' || password.length < 8) {
    throw new Error('Password must be at least 8 characters long.');
  }
  if (password.length > 128) {
    throw new Error('Password must be 128 characters or fewer.');
  }
}

export function sanitizeDisplayName(name?: string): string | null {
  if (!name) return null;
  const cleaned = name.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 80);
  return cleaned || null;
}

export function sanitizeSaveLabel(label: string | undefined, fallback: string): string {
  const raw = (label ?? '').replace(/[\u0000-\u001F\u007F]/g, '').trim();
  const value = raw || fallback;
  return value.slice(0, 120);
}

export function sanitizeSaveId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96);
  if (!SAFE_SAVE_ID_REGEX.test(cleaned)) {
    throw new Error('Invalid cloud save identifier.');
  }
  return cleaned;
}

// ----------------------------------------------------------------------------
// Safe, User-Friendly Firebase Error Translation (no raw stack/token leaks)
// ----------------------------------------------------------------------------
export function mapFirebaseError(err: unknown): Error {
  if (!err || typeof err !== 'object') {
    return new Error(typeof err === 'string' ? err : 'Unexpected cloud error.');
  }

  const code = 'code' in err && typeof err.code === 'string' ? err.code : '';
  const message = 'message' in err && typeof err.message === 'string' ? err.message : '';

  switch (code) {
    case 'auth/invalid-email':
      return new Error('Please enter a valid email address.');
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return new Error('Incorrect email or password.');
    case 'auth/email-already-in-use':
      return new Error('An account with this email already exists. Try signing in instead.');
    case 'auth/credential-already-in-use':
      return new Error('This sign-in provider or email is already linked to another account.');
    case 'auth/provider-already-linked':
      return new Error('That sign-in method is already linked to your account.');
    case 'auth/account-exists-with-different-credential':
      return new Error(
        'An account already exists with this email via another provider. Sign in with your original method first, then link providers in Account settings.',
      );
    case 'auth/weak-password':
      return new Error('Password is too weak. Use at least 8 characters with letters and numbers.');
    case 'auth/popup-closed-by-user':
      return new Error('Sign-in popup was closed before finishing.');
    case 'auth/popup-blocked':
      return new Error('Your browser blocked the sign-in popup. Please allow popups for this site.');
    case 'auth/cancelled-popup-request':
      return new Error('Another sign-in window is already open.');
    case 'auth/operation-not-allowed':
      return new Error(
        'This sign-in provider is not enabled in Firebase Console yet (Apple Sign-In also requires an Apple Developer Services ID).',
      );
    case 'auth/unauthorized-domain':
      return new Error('This domain is not authorized in Firebase Console -> Authentication -> Settings.');
    case 'auth/requires-recent-login':
      return new Error('For security, please sign out and sign back in before modifying linked logins.');
    case 'auth/too-many-requests':
      return new Error('Too many attempts. Please wait a moment and try again.');
    case 'auth/network-request-failed':
      return new Error('Network error reaching Google Cloud. Check your connection and try again.');
    case 'permission-denied':
    case 'storage/unauthorized':
      return new Error('Access denied by Cloud Security Rules. Please verify you are signed in.');
    case 'storage/quota-exceeded':
      return new Error('Cloud Storage quota exceeded.');
    default:
      return new Error(message || 'Unexpected cloud service error.');
  }
}

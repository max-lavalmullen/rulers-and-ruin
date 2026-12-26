// ============================================================================
// Firebase Authentication & Identity Platform Service
// Supports Email/Password, Attach/Link Email, Google (Gmail), and Apple Sign-In
// Syncs owner-only profile document in Cloud Firestore `users/{uid}`
// ============================================================================

import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  linkWithPopup,
  OAuthProvider,
  onAuthStateChanged,
  sendEmailVerification as fbSendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  unlink,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import type { CloudUserProfile, LinkedProviderId } from '../shared/types';
import { loadUserAchievements } from './achievementsService';
import { getFirebaseRuntime, requireFirebaseAuth } from './firebase';
import {
  mapFirebaseError,
  sanitizeDisplayName,
  validateEmail,
  validatePassword,
} from './security';

const SUPPORTED_PROVIDERS: ReadonlySet<string> = new Set<LinkedProviderId>([
  'password',
  'google.com',
  'apple.com',
]);

function extractLinkedProviders(user: User): LinkedProviderId[] {
  const seen = new Set<LinkedProviderId>();
  for (const info of user.providerData) {
    if (info.providerId && SUPPORTED_PROVIDERS.has(info.providerId)) {
      seen.add(info.providerId as LinkedProviderId);
    }
  }
  return Array.from(seen);
}

function buildGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.addScope('email');
  provider.addScope('profile');
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

function buildAppleProvider(): OAuthProvider {
  const provider = new OAuthProvider('apple.com');
  provider.addScope('email');
  provider.addScope('name');
  return provider;
}

function toCloudUserProfile(
  user: User,
  existingDoc?: Record<string, unknown> | null,
  overrides?: { attachedEmail?: string | null; displayName?: string | null },
): CloudUserProfile {
  const existingAttached =
    typeof existingDoc?.attachedEmail === 'string' ? existingDoc.attachedEmail : null;
  const passwordEmail =
    user.providerData.find((p) => p.providerId === 'password')?.email ?? null;

  const attachedEmail =
    overrides?.attachedEmail !== undefined
      ? overrides.attachedEmail
      : existingAttached ?? passwordEmail ?? user.email ?? null;

  return {
    uid: user.uid,
    email: user.email ?? null,
    attachedEmail,
    displayName: overrides?.displayName ?? user.displayName ?? null,
    photoURL: user.photoURL ?? null,
    emailVerified: Boolean(user.emailVerified),
    providers: extractLinkedProviders(user),
    createdAt: user.metadata.creationTime ?? null,
    lastLoginAt: user.metadata.lastSignInTime ?? null,
  };
}

async function syncUserProfileToFirestore(
  user: User,
  overrides?: { attachedEmail?: string | null; displayName?: string | null },
): Promise<CloudUserProfile> {
  const rt = getFirebaseRuntime();
  let existingDoc: Record<string, unknown> | null = null;

  if (rt.db) {
    try {
      const ref = doc(rt.db, 'users', user.uid);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        existingDoc = snap.data() as Record<string, unknown>;
      }
      const profile = toCloudUserProfile(user, existingDoc, overrides);
      await setDoc(
        ref,
        {
          uid: profile.uid,
          email: profile.email,
          attachedEmail: profile.attachedEmail,
          displayName: profile.displayName,
          photoURL: profile.photoURL,
          emailVerified: profile.emailVerified,
          providers: profile.providers,
          createdAt: profile.createdAt,
          lastLoginAt: profile.lastLoginAt,
          updatedAt: Date.now(),
        },
        { merge: true },
      );
      const unlockedAchievements = await loadUserAchievements(user.uid).catch(() => undefined);
      return unlockedAchievements ? { ...profile, unlockedAchievements } : profile;
    } catch {
      // Do not block auth if Firestore profile sync encounters a transient error
      return toCloudUserProfile(user, existingDoc, overrides);
    }
  }

  return toCloudUserProfile(user, existingDoc, overrides);
}

export function subscribeToAuthChanges(
  cb: (user: CloudUserProfile | null) => void,
): () => void {
  const rt = getFirebaseRuntime();
  if (!rt.configured || !rt.auth) {
    cb(null);
    return () => {};
  }

  return onAuthStateChanged(rt.auth, (fbUser) => {
    if (!fbUser) {
      cb(null);
      return;
    }
    void syncUserProfileToFirestore(fbUser).then(
      (profile) => cb(profile),
      () => cb(toCloudUserProfile(fbUser)),
    );
  });
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName?: string,
): Promise<CloudUserProfile> {
  const auth = requireFirebaseAuth();
  const normalizedEmail = validateEmail(email);
  validatePassword(password);
  const cleanName = sanitizeDisplayName(displayName);

  try {
    const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
    if (cleanName) {
      await updateProfile(cred.user, { displayName: cleanName });
    }
    // Best-effort verification email
    void fbSendEmailVerification(cred.user).catch(() => {});
    return await syncUserProfileToFirestore(cred.user, {
      attachedEmail: normalizedEmail,
      displayName: cleanName ?? cred.user.displayName,
    });
  } catch (err) {
    throw mapFirebaseError(err);
  }
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<CloudUserProfile> {
  const auth = requireFirebaseAuth();
  const normalizedEmail = validateEmail(email);
  if (!password) {
    throw new Error('Please enter your password.');
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, normalizedEmail, password);
    return await syncUserProfileToFirestore(cred.user);
  } catch (err) {
    throw mapFirebaseError(err);
  }
}

export async function signInWithGoogle(): Promise<CloudUserProfile> {
  const auth = requireFirebaseAuth();
  try {
    const cred = await signInWithPopup(auth, buildGoogleProvider());
    return await syncUserProfileToFirestore(cred.user);
  } catch (err) {
    throw mapFirebaseError(err);
  }
}

export async function signInWithApple(): Promise<CloudUserProfile> {
  const auth = requireFirebaseAuth();
  try {
    const cred = await signInWithPopup(auth, buildAppleProvider());
    return await syncUserProfileToFirestore(cred.user);
  } catch (err) {
    throw mapFirebaseError(err);
  }
}

/**
 * Attach or link an email address to the currently signed-in account:
 * - If `password` is supplied and the user does not yet have Email/Password linked,
 *   links an EmailAuthProvider credential via `linkWithCredential` AND records
 *   `attachedEmail` in Firestore `users/{uid}`.
 * - Otherwise saves `attachedEmail` in Firestore `users/{uid}` (ideal for Apple
 *   Hide-My-Email or Google accounts attaching a preferred contact/backup email).
 */
export async function attachEmailToAccount(
  email: string,
  password?: string,
): Promise<CloudUserProfile> {
  const auth = requireFirebaseAuth();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in first to attach an email address.');
  }

  const normalizedEmail = validateEmail(email);
  const trimmedPassword = password?.trim() ?? '';
  const hasPasswordProvider = user.providerData.some((p) => p.providerId === 'password');

  try {
    if (trimmedPassword) {
      validatePassword(trimmedPassword);
      if (!hasPasswordProvider) {
        const credential = EmailAuthProvider.credential(normalizedEmail, trimmedPassword);
        await linkWithCredential(user, credential);
        await user.reload();
        void fbSendEmailVerification(user).catch(() => {});
      }
    }
    return await syncUserProfileToFirestore(auth.currentUser ?? user, {
      attachedEmail: normalizedEmail,
    });
  } catch (err) {
    throw mapFirebaseError(err);
  }
}

export async function linkAuthProvider(
  providerId: 'google.com' | 'apple.com',
): Promise<CloudUserProfile> {
  const auth = requireFirebaseAuth();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in first to link another login method.');
  }

  if (user.providerData.some((p) => p.providerId === providerId)) {
    throw new Error(
      `${providerId === 'google.com' ? 'Google' : 'Apple'} is already linked to this account.`,
    );
  }

  try {
    const provider = providerId === 'google.com' ? buildGoogleProvider() : buildAppleProvider();
    const res = await linkWithPopup(user, provider);
    return await syncUserProfileToFirestore(res.user);
  } catch (err) {
    throw mapFirebaseError(err);
  }
}

export async function unlinkAuthProvider(
  providerId: LinkedProviderId,
): Promise<CloudUserProfile> {
  const auth = requireFirebaseAuth();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in first to manage linked login methods.');
  }

  const linked = extractLinkedProviders(user);
  if (!linked.includes(providerId)) {
    throw new Error('That sign-in method is not currently linked.');
  }
  if (linked.length <= 1) {
    throw new Error(
      'Cannot unlink your only remaining sign-in method. Link another provider or attach an email + password first.',
    );
  }

  try {
    const updatedUser = await unlink(user, providerId);
    await updatedUser.reload();
    return await syncUserProfileToFirestore(auth.currentUser ?? updatedUser);
  } catch (err) {
    throw mapFirebaseError(err);
  }
}

export async function sendPasswordReset(email: string): Promise<void> {
  const auth = requireFirebaseAuth();
  const normalizedEmail = validateEmail(email);
  try {
    await sendPasswordResetEmail(auth, normalizedEmail);
  } catch (err) {
    throw mapFirebaseError(err);
  }
}

export async function sendVerificationEmail(): Promise<void> {
  const auth = requireFirebaseAuth();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in first to verify your email address.');
  }
  try {
    await fbSendEmailVerification(user);
  } catch (err) {
    throw mapFirebaseError(err);
  }
}

export async function signOutCloud(): Promise<void> {
  const rt = getFirebaseRuntime();
  if (!rt.configured || !rt.auth) return;
  try {
    await signOut(rt.auth);
  } catch (err) {
    throw mapFirebaseError(err);
  }
}

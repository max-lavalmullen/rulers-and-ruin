// ============================================================================
// Cloud Achievements Service (Cloud Firestore)
// Persists unlocked achievements under `users/{uid}/achievements/{achievementId}`
// and updates profile summary counters on `users/{uid}`.
// Gracefully degrades to local-only persistence when offline/unconfigured.
// ============================================================================

import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { ACHIEVEMENTS_BY_ID } from '../shared/constants';
import type { UnlockedAchievement } from '../shared/types';
import { getFirebaseRuntime } from './firebase';
import { mapFirebaseError } from './security';

const SAFE_ACHIEVEMENT_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

function sanitizeAchievementEntry(
  rawId: string,
  entry: UnlockedAchievement,
): UnlockedAchievement | null {
  const id = rawId.trim();
  if (!SAFE_ACHIEVEMENT_ID_REGEX.test(id)) return null;

  const unlockedAt =
    typeof entry.unlockedAt === 'string' && entry.unlockedAt.trim().length > 0
      ? entry.unlockedAt.trim().slice(0, 64)
      : new Date().toISOString();

  const result: UnlockedAchievement = { id, unlockedAt };
  if (typeof entry.countryId === 'string' && entry.countryId.trim().length > 0) {
    result.countryId = entry.countryId.trim().slice(0, 64);
  }
  if (typeof entry.year === 'number' && Number.isFinite(entry.year)) {
    result.year = Math.max(1337, Math.min(9999, Math.trunc(entry.year)));
  }
  return result;
}

function computeSummary(map: Record<string, UnlockedAchievement>): {
  achievementCount: number;
  achievementPoints: number;
} {
  let achievementCount = 0;
  let achievementPoints = 0;
  for (const id of Object.keys(map)) {
    achievementCount += 1;
    achievementPoints += ACHIEVEMENTS_BY_ID[id]?.points ?? 10;
  }
  return { achievementCount, achievementPoints };
}

function assertAchievementOwner(uid: string): boolean {
  const rt = getFirebaseRuntime();
  if (!rt.configured || !rt.db || !rt.auth?.currentUser) {
    return false;
  }
  if (rt.auth.currentUser.uid !== uid) {
    throw new Error('Access denied: achievement owner mismatch.');
  }
  return true;
}

export async function loadUserAchievements(
  uid: string,
): Promise<Record<string, UnlockedAchievement>> {
  if (!assertAchievementOwner(uid)) {
    return {};
  }
  const rt = getFirebaseRuntime();
  if (!rt.db) return {};

  try {
    const snap = await getDocs(collection(rt.db, 'users', uid, 'achievements'));
    const out: Record<string, UnlockedAchievement> = {};
    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      const entry = sanitizeAchievementEntry(d.id, {
        id: d.id,
        unlockedAt:
          typeof data.unlockedAt === 'string' ? data.unlockedAt : new Date().toISOString(),
        countryId: typeof data.countryId === 'string' ? data.countryId : undefined,
        year: typeof data.year === 'number' ? data.year : undefined,
      });
      if (entry) {
        out[entry.id] = entry;
      }
    }
    return out;
  } catch (err) {
    throw mapFirebaseError(err);
  }
}

export async function unlockUserAchievement(
  uid: string,
  entry: UnlockedAchievement,
): Promise<UnlockedAchievement> {
  const clean = sanitizeAchievementEntry(entry.id, entry);
  if (!clean) {
    throw new Error('Invalid achievement identifier.');
  }
  if (!assertAchievementOwner(uid)) {
    return clean;
  }
  const rt = getFirebaseRuntime();
  if (!rt.db) return clean;

  try {
    const now = Date.now();
    await setDoc(
      doc(rt.db, 'users', uid, 'achievements', clean.id),
      {
        id: clean.id,
        unlockedAt: clean.unlockedAt,
        countryId: clean.countryId ?? null,
        year: clean.year ?? null,
        updatedAt: now,
      },
      { merge: true },
    );

    const all = await loadUserAchievements(uid);
    all[clean.id] = clean;
    const summary = computeSummary(all);
    await updateDoc(doc(rt.db, 'users', uid), {
      achievementCount: summary.achievementCount,
      achievementPoints: summary.achievementPoints,
      updatedAt: now,
    }).catch(() => {});

    return clean;
  } catch (err) {
    throw mapFirebaseError(err);
  }
}

/**
 * Bidirectional merge of local + Firestore unlocked achievements for `uid`.
 * Uploads any newly earned local achievements to `users/{uid}/achievements/{id}`
 * and refreshes the summary counters on `users/{uid}`.
 */
export async function syncUserAchievements(
  uid: string,
  localUnlocked: Record<string, UnlockedAchievement>,
): Promise<Record<string, UnlockedAchievement>> {
  const sanitizedLocal: Record<string, UnlockedAchievement> = {};
  for (const [id, entry] of Object.entries(localUnlocked ?? {})) {
    const clean = sanitizeAchievementEntry(id, entry);
    if (clean) sanitizedLocal[clean.id] = clean;
  }

  if (!assertAchievementOwner(uid)) {
    return sanitizedLocal;
  }
  const rt = getFirebaseRuntime();
  if (!rt.db) return sanitizedLocal;

  try {
    const remote = await loadUserAchievements(uid);
    const merged: Record<string, UnlockedAchievement> = { ...remote };
    const toWrite: UnlockedAchievement[] = [];

    for (const [id, entry] of Object.entries(sanitizedLocal)) {
      if (!merged[id]) {
        merged[id] = entry;
        toWrite.push(entry);
      }
    }

    const now = Date.now();
    if (toWrite.length > 0) {
      const batch = writeBatch(rt.db);
      for (const entry of toWrite) {
        batch.set(
          doc(rt.db, 'users', uid, 'achievements', entry.id),
          {
            id: entry.id,
            unlockedAt: entry.unlockedAt,
            countryId: entry.countryId ?? null,
            year: entry.year ?? null,
            updatedAt: now,
          },
          { merge: true },
        );
      }
      await batch.commit();
    }

    const summary = computeSummary(merged);
    await updateDoc(doc(rt.db, 'users', uid), {
      achievementCount: summary.achievementCount,
      achievementPoints: summary.achievementPoints,
      updatedAt: now,
    }).catch(() => {});

    return merged;
  } catch (err) {
    throw mapFirebaseError(err);
  }
}

export const syncAchievementsToCloud = syncUserAchievements;

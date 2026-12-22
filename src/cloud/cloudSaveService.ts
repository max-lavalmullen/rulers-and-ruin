// ============================================================================
// Google Cloud Storage + Cloud Firestore Campaign Save Service
// Stores metadata in `users/{uid}/saves/{saveId}` and compressed campaign JSON
// in GCS `saves/{uid}/{saveId}.json.gz`, with automatic Firestore fallback
// (`users/{uid}/saveBlobs/{saveId}`) when Cloud Storage bucket isn't enabled.
// ============================================================================

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import {
  deleteObject,
  getBytes,
  ref as storageRef,
  uploadBytes,
} from 'firebase/storage';
import type { CloudSaveMeta, SaveGamePayload } from '../shared/types';
import { getFirebaseRuntime, requireFirestore } from './firebase';
import { mapFirebaseError, sanitizeSaveId, sanitizeSaveLabel } from './security';

const MAX_SAVE_BYTES = 15 * 1024 * 1024; // 15 MB (matches storage.rules)
const MAX_FIRESTORE_BLOB_CHARS = 880_000; // safely under Firestore 1 MiB doc limit & rules 900k cap

// ----------------------------------------------------------------------------
// Gzip Compression / Decompression Helpers (native browser & Node 20+ streams)
// ----------------------------------------------------------------------------
async function gzipEncode(text: string): Promise<{ bytes: Uint8Array; compressed: boolean }> {
  const raw = new TextEncoder().encode(text);
  if (typeof CompressionStream === 'undefined') {
    return { bytes: raw, compressed: false };
  }
  try {
    const cs = new CompressionStream('gzip');
    const writer = cs.writable.getWriter();
    await writer.write(raw);
    await writer.close();
    const out = await new Response(cs.readable).arrayBuffer();
    return { bytes: new Uint8Array(out), compressed: true };
  } catch {
    return { bytes: raw, compressed: false };
  }
}

async function gzipDecode(bytes: Uint8Array): Promise<string> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser cannot decompress gzipped cloud saves.');
  }
  const ds = new DecompressionStream('gzip');
  const writer = ds.writable.getWriter();
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  await writer.write(copy);
  await writer.close();
  const out = await new Response(ds.readable).arrayBuffer();
  return new TextDecoder().decode(out);
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToUint8(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function assertSaveOwner(uid: string): void {
  const rt = getFirebaseRuntime();
  if (!rt.configured || !rt.auth?.currentUser) {
    throw new Error('Sign in first to access Google Cloud saves.');
  }
  if (rt.auth.currentUser.uid !== uid) {
    throw new Error('Access denied: save owner mismatch.');
  }
}

function docToCloudSaveMeta(id: string, data: Record<string, unknown>): CloudSaveMeta {
  return {
    id,
    label: typeof data.label === 'string' ? data.label : 'Campaign Save',
    countryId: typeof data.countryId === 'string' ? data.countryId : 'france',
    countryName: typeof data.countryName === 'string' ? data.countryName : 'Unknown Realm',
    gameDate: {
      year: typeof data.year === 'number' ? data.year : 1337,
      month: typeof data.month === 'number' ? data.month : 4,
      day: typeof data.day === 'number' ? data.day : 1,
    },
    savedAt: typeof data.savedAt === 'string' ? data.savedAt : new Date().toISOString(),
    sizeBytes: typeof data.sizeBytes === 'number' ? data.sizeBytes : 0,
    storageBackend: data.storageBackend === 'firestore' ? 'firestore' : 'gcs',
    storagePath: typeof data.storagePath === 'string' ? data.storagePath : undefined,
    version: typeof data.version === 'number' ? data.version : 1,
  };
}

export async function listCloudSaves(uid: string): Promise<CloudSaveMeta[]> {
  const rt = getFirebaseRuntime();
  if (!rt.configured || !rt.db || !rt.auth?.currentUser) {
    return [];
  }
  assertSaveOwner(uid);

  try {
    const q = query(
      collection(rt.db, 'users', uid, 'saves'),
      orderBy('updatedAt', 'desc'),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => docToCloudSaveMeta(d.id, d.data() as Record<string, unknown>));
  } catch (err) {
    throw mapFirebaseError(err);
  }
}

export async function saveCampaignToCloud(
  uid: string,
  payload: SaveGamePayload,
  label?: string,
): Promise<CloudSaveMeta> {
  const db = requireFirestore();
  assertSaveOwner(uid);

  if (!payload || !payload.state) {
    throw new Error('Cannot upload an empty campaign save.');
  }

  const countryId = payload.state.playerCountryId || 'france';
  const country = payload.state.countries[countryId];
  const countryName = country?.name ?? countryId;
  const { year, month, day } = payload.state.date;
  const savedAt = payload.savedAt || new Date().toISOString();
  const defaultLabel = `${countryName} — ${year}/${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}`;
  const cleanLabel = sanitizeSaveLabel(label, defaultLabel);

  const jsonString = JSON.stringify(payload);
  const rawBytesLength = new TextEncoder().encode(jsonString).byteLength;
  if (rawBytesLength > MAX_SAVE_BYTES) {
    throw new Error('Campaign save exceeds the 15 MB cloud limit.');
  }

  const saveId = sanitizeSaveId(`rr_${countryId}_${year}_${Date.now()}`);
  const { bytes: encodedBytes, compressed } = await gzipEncode(jsonString);
  const rt = getFirebaseRuntime();

  let storageBackend: 'gcs' | 'firestore' = 'gcs';
  let storagePath: string | null = null;
  let storedBytes = encodedBytes.byteLength;

  if (rt.storage) {
    const ext = compressed ? 'json.gz' : 'json';
    const candidatePath = `saves/${uid}/${saveId}.${ext}`;
    try {
      const objRef = storageRef(rt.storage, candidatePath);
      await uploadBytes(objRef, encodedBytes, {
        contentType: compressed ? 'application/gzip' : 'application/json',
        customMetadata: {
          countryId,
          year: String(year),
          schemaVersion: String(payload.version || 1),
        },
      });
      storageBackend = 'gcs';
      storagePath = candidatePath;
    } catch {
      // Automatically fall back to compressed Firestore blob if Storage bucket isn't enabled yet
      storageBackend = 'firestore';
      storagePath = null;
    }
  } else {
    storageBackend = 'firestore';
    storagePath = null;
  }

  if (storageBackend === 'firestore') {
    const encoding = compressed ? 'gzip-base64' : 'json';
    const blobPayload = compressed ? uint8ToBase64(encodedBytes) : jsonString;
    if (blobPayload.length > MAX_FIRESTORE_BLOB_CHARS) {
      throw new Error(
        'Cloud Storage bucket is not enabled and this save is too large for the Firestore fallback. Enable Firebase Storage to store saves up to 15 MB.',
      );
    }
    try {
      await setDoc(doc(db, 'users', uid, 'saveBlobs', saveId), {
        saveId,
        encoding,
        payload: blobPayload,
        bytes: rawBytesLength,
        updatedAt: Date.now(),
      });
      storedBytes = encodedBytes.byteLength;
    } catch (err) {
      throw mapFirebaseError(err);
    }
  }

  const now = Date.now();
  const metaDoc = {
    id: saveId,
    label: cleanLabel,
    countryId: countryId.slice(0, 32),
    countryName: countryName.slice(0, 120),
    year: Math.trunc(year),
    month: Math.trunc(month),
    day: Math.trunc(day),
    savedAt,
    sizeBytes: storedBytes,
    storageBackend,
    storagePath,
    version: Math.max(1, Math.trunc(payload.version || 1)),
    updatedAt: now,
  };

  try {
    await setDoc(doc(db, 'users', uid, 'saves', saveId), metaDoc);
  } catch (err) {
    throw mapFirebaseError(err);
  }

  return docToCloudSaveMeta(saveId, metaDoc);
}

export async function loadCampaignFromCloud(
  uid: string,
  saveId: string,
): Promise<SaveGamePayload> {
  const db = requireFirestore();
  assertSaveOwner(uid);
  const safeId = sanitizeSaveId(saveId);

  try {
    const metaSnap = await getDoc(doc(db, 'users', uid, 'saves', safeId));
    if (!metaSnap.exists()) {
      throw new Error('Cloud save not found.');
    }
    const meta = docToCloudSaveMeta(safeId, metaSnap.data() as Record<string, unknown>);

    let jsonText: string;
    if (meta.storageBackend === 'gcs' && meta.storagePath) {
      const rt = getFirebaseRuntime();
      if (!rt.storage) {
        throw new Error('Google Cloud Storage is not configured for this build.');
      }
      const rawBuf = await getBytes(storageRef(rt.storage, meta.storagePath));
      const bytes = new Uint8Array(rawBuf);
      if (meta.storagePath.endsWith('.gz')) {
        jsonText = await gzipDecode(bytes);
      } else {
        jsonText = new TextDecoder().decode(bytes);
      }
    } else {
      const blobSnap = await getDoc(doc(db, 'users', uid, 'saveBlobs', safeId));
      if (!blobSnap.exists()) {
        throw new Error('Cloud save data blob was not found.');
      }
      const blobData = blobSnap.data() as Record<string, unknown>;
      const encoding = blobData.encoding;
      const rawPayload = blobData.payload;
      if (typeof rawPayload !== 'string') {
        throw new Error('Corrupted cloud save blob.');
      }
      if (encoding === 'gzip-base64') {
        jsonText = await gzipDecode(base64ToUint8(rawPayload));
      } else {
        jsonText = rawPayload;
      }
    }

    const parsed = JSON.parse(jsonText) as SaveGamePayload;
    if (!parsed || !parsed.state || !parsed.state.countries) {
      throw new Error('Downloaded cloud save is invalid or corrupted.');
    }
    return parsed;
  } catch (err) {
    throw mapFirebaseError(err);
  }
}

export async function deleteCloudSave(uid: string, saveId: string): Promise<void> {
  const db = requireFirestore();
  assertSaveOwner(uid);
  const safeId = sanitizeSaveId(saveId);
  const rt = getFirebaseRuntime();

  try {
    const metaRef = doc(db, 'users', uid, 'saves', safeId);
    const metaSnap = await getDoc(metaRef);

    if (metaSnap.exists()) {
      const meta = docToCloudSaveMeta(safeId, metaSnap.data() as Record<string, unknown>);
      if (meta.storageBackend === 'gcs' && meta.storagePath && rt.storage) {
        try {
          await deleteObject(storageRef(rt.storage, meta.storagePath));
        } catch (storageErr) {
          const code =
            storageErr && typeof storageErr === 'object' && 'code' in storageErr
              ? String(storageErr.code)
              : '';
          if (code !== 'storage/object-not-found') {
            throw storageErr;
          }
        }
      } else {
        await deleteDoc(doc(db, 'users', uid, 'saveBlobs', safeId));
      }
    } else {
      // Best-effort cleanup of fallback blob if metadata was already removed
      await deleteDoc(doc(db, 'users', uid, 'saveBlobs', safeId)).catch(() => {});
    }

    await deleteDoc(metaRef);
  } catch (err) {
    throw mapFirebaseError(err);
  }
}

// ============================================================================
// Firestore Real-Time Multiplayer Rooms, Command Queue, Snapshots & Chat
// Collections:
//   - `rooms/{code}` (room metadata, status, players map, tick heartbeat)
//   - `rooms/{code}/commands/{cmdId}` (append-only client SimCommand queue)
//   - `rooms/{code}/chat/{msgId}` (append-only real-time room chat)
// Gracefully handles offline/unconfigured mode without throwing on reads/subs.
// ============================================================================

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { START_BOOKMARKS_BY_ID } from '../shared/constants';
import type {
  CloudUserProfile,
  MultiplayerChatMsg,
  MultiplayerPlayer,
  MultiplayerQueuedCmd,
  MultiplayerRoom,
  MultiplayerRoomStatus,
  SimSpeed,
  StartDateId,
} from '../shared/types';
import { getFirebaseRuntime, requireFirestore } from './firebase';
import { mapFirebaseError, sanitizeDisplayName } from './security';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SAFE_ROOM_CODE_REGEX = /^[A-Z0-9]{4,12}$/;
const MAX_ROOM_PLAYERS = 12;

function sanitizeRoomCode(raw: string): string {
  const code = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!SAFE_ROOM_CODE_REGEX.test(code)) {
    throw new Error('Room code must be 4–12 letters or digits.');
  }
  return code;
}

function generateRoomCode(): string {
  let code = '';
  const buf = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(buf);
  } else {
    for (let i = 0; i < buf.length; i++) {
      buf[i] = Math.floor(Math.random() * 256);
    }
  }
  for (let i = 0; i < 6; i++) {
    code += ROOM_CODE_ALPHABET[buf[i] % ROOM_CODE_ALPHABET.length];
  }
  return code;
}

function sanitizeRoomName(name: string): string {
  const cleaned = name.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 64);
  return cleaned || 'Royal Campaign Room';
}

function sanitizeChatText(text: string): string {
  const cleaned = text.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 300);
  if (!cleaned) {
    throw new Error('Message cannot be empty.');
  }
  return cleaned;
}

function assertSignedInUid(expectedUid?: string): string {
  const rt = getFirebaseRuntime();
  if (!rt.configured || !rt.auth?.currentUser) {
    throw new Error('Sign in with your Royal Account first to use Multiplayer.');
  }
  if (expectedUid && rt.auth.currentUser.uid !== expectedUid) {
    throw new Error('Access denied: authenticated user mismatch.');
  }
  return rt.auth.currentUser.uid;
}

function parseBookmarkId(val: unknown): StartDateId {
  if (typeof val === 'string' && val in START_BOOKMARKS_BY_ID) {
    return val as StartDateId;
  }
  return '1337';
}

function parseRoomStatus(val: unknown): MultiplayerRoomStatus {
  if (val === 'playing' || val === 'ended') return val;
  return 'lobby';
}

function parseSpeed(val: unknown): SimSpeed {
  if (val === 1 || val === 2 || val === 3 || val === 4 || val === 5) return val;
  return 2;
}

function docToRoom(code: string, data: Record<string, unknown>): MultiplayerRoom {
  const rawPlayers = (data.players && typeof data.players === 'object'
    ? data.players
    : {}) as Record<string, Record<string, unknown>>;

  const players: Record<string, MultiplayerPlayer> = {};
  for (const [uid, p] of Object.entries(rawPlayers)) {
    if (!p || typeof p !== 'object') continue;
    players[uid] = {
      uid: typeof p.uid === 'string' ? p.uid : uid,
      displayName: typeof p.displayName === 'string' ? p.displayName : 'Sovereign',
      countryId: typeof p.countryId === 'string' ? p.countryId : null,
      ready: Boolean(p.ready),
      isHost: Boolean(p.isHost),
      lastSeenAt: typeof p.lastSeenAt === 'string' ? p.lastSeenAt : new Date().toISOString(),
    };
  }

  return {
    code: typeof data.code === 'string' ? data.code : code,
    name: typeof data.name === 'string' ? data.name : 'Royal Campaign Room',
    hostUid: typeof data.hostUid === 'string' ? data.hostUid : '',
    hostName: typeof data.hostName === 'string' ? data.hostName : 'Host',
    bookmarkId: parseBookmarkId(data.bookmarkId),
    status: parseRoomStatus(data.status),
    isPublic: Boolean(data.isPublic),
    speed: parseSpeed(data.speed),
    paused: data.paused !== false,
    players,
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
    latestTick: typeof data.latestTick === 'number' ? data.latestTick : 0,
  };
}

export async function createMultiplayerRoom(
  host: CloudUserProfile,
  opts: { name: string; bookmarkId: StartDateId; isPublic: boolean },
): Promise<MultiplayerRoom> {
  const db = requireFirestore();
  assertSignedInUid(host.uid);

  const bookmarkId = parseBookmarkId(opts.bookmarkId);
  const hostName =
    sanitizeDisplayName(host.displayName ?? host.email?.split('@')[0] ?? 'Sovereign') ??
    'Sovereign';
  const defaultCountry = START_BOOKMARKS_BY_ID[bookmarkId]?.featuredCountryIds[0] ?? 'france';
  const nowIso = new Date().toISOString();

  // Generate an unused 6-char room code (up to 5 attempts)
  let code = generateRoomCode();
  for (let attempt = 0; attempt < 5; attempt++) {
    const snap = await getDoc(doc(db, 'rooms', code));
    if (!snap.exists()) break;
    code = generateRoomCode();
  }

  const room: MultiplayerRoom = {
    code,
    name: sanitizeRoomName(opts.name),
    hostUid: host.uid,
    hostName,
    bookmarkId,
    status: 'lobby',
    isPublic: Boolean(opts.isPublic),
    speed: 2,
    paused: true,
    players: {
      [host.uid]: {
        uid: host.uid,
        displayName: hostName,
        countryId: defaultCountry,
        ready: true,
        isHost: true,
        lastSeenAt: nowIso,
      },
    },
    createdAt: nowIso,
    updatedAt: nowIso,
    latestTick: 0,
  };

  try {
    await setDoc(doc(db, 'rooms', code), room);
    return room;
  } catch (err) {
    throw mapFirebaseError(err);
  }
}

export async function joinMultiplayerRoom(
  code: string,
  user: CloudUserProfile,
): Promise<MultiplayerRoom> {
  const db = requireFirestore();
  assertSignedInUid(user.uid);
  const safeCode = sanitizeRoomCode(code);
  const displayName =
    sanitizeDisplayName(user.displayName ?? user.email?.split('@')[0] ?? 'Sovereign') ??
    'Sovereign';

  try {
    const roomRef = doc(db, 'rooms', safeCode);
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) {
        throw new Error(`Room "${safeCode}" was not found.`);
      }
      const existing = docToRoom(safeCode, snap.data() as Record<string, unknown>);
      if (existing.status === 'ended') {
        throw new Error('This multiplayer room has already ended.');
      }

      const alreadyJoined = Boolean(existing.players[user.uid]);
      if (!alreadyJoined && existing.status !== 'lobby') {
        throw new Error('This match is already in progress.');
      }
      if (!alreadyJoined && Object.keys(existing.players).length >= MAX_ROOM_PLAYERS) {
        throw new Error(`Room "${safeCode}" is full (max ${MAX_ROOM_PLAYERS} players).`);
      }

      const nowIso = new Date().toISOString();
      const takenCountries = new Set(
        Object.values(existing.players)
          .map((p) => p.countryId)
          .filter((c): c is string => Boolean(c)),
      );
      const featured = START_BOOKMARKS_BY_ID[existing.bookmarkId]?.featuredCountryIds ?? [];
      const autoCountry = featured.find((c) => !takenCountries.has(c)) ?? null;

      const nextPlayer: MultiplayerPlayer = alreadyJoined
        ? {
            ...existing.players[user.uid],
            displayName,
            lastSeenAt: nowIso,
          }
        : {
            uid: user.uid,
            displayName,
            countryId: autoCountry,
            ready: false,
            isHost: existing.hostUid === user.uid,
            lastSeenAt: nowIso,
          };

      const updatedPlayers = {
        ...existing.players,
        [user.uid]: nextPlayer,
      };

      tx.update(roomRef, {
        players: updatedPlayers,
        updatedAt: nowIso,
      });

      return {
        ...existing,
        players: updatedPlayers,
        updatedAt: nowIso,
      };
    });
  } catch (err) {
    throw mapFirebaseError(err);
  }
}

export async function leaveMultiplayerRoom(code: string, uid: string): Promise<void> {
  const rt = getFirebaseRuntime();
  if (!rt.configured || !rt.db || !rt.auth?.currentUser) return;
  const safeCode = sanitizeRoomCode(code);

  try {
    const roomRef = doc(rt.db, 'rooms', safeCode);
    await runTransaction(rt.db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const room = docToRoom(safeCode, snap.data() as Record<string, unknown>);
      if (!room.players[uid]) return;

      const remaining: Record<string, MultiplayerPlayer> = { ...room.players };
      delete remaining[uid];
      const remainingUids = Object.keys(remaining);
      const nowIso = new Date().toISOString();

      if (remainingUids.length === 0) {
        if (room.hostUid === uid) {
          tx.delete(roomRef);
        } else {
          tx.update(roomRef, {
            players: remaining,
            status: 'ended',
            updatedAt: nowIso,
          });
        }
        return;
      }

      let nextHostUid = room.hostUid;
      let nextHostName = room.hostName;
      if (room.hostUid === uid) {
        const promotedUid = remainingUids[0];
        nextHostUid = promotedUid;
        nextHostName = remaining[promotedUid].displayName;
        remaining[promotedUid] = { ...remaining[promotedUid], isHost: true };
      }

      tx.update(roomRef, {
        hostUid: nextHostUid,
        hostName: nextHostName,
        players: remaining,
        updatedAt: nowIso,
      });
    });
  } catch (err) {
    // Fallback delete if transaction raced with host closing the room
    const codeStr =
      err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
    if (codeStr === 'not-found') return;
    if (codeStr === 'permission-denied') {
      await deleteDoc(doc(rt.db, 'rooms', safeCode)).catch(() => {});
      return;
    }
    throw mapFirebaseError(err);
  }
}

export async function listPublicMultiplayerRooms(): Promise<MultiplayerRoom[]> {
  const rt = getFirebaseRuntime();
  if (!rt.configured || !rt.db || !rt.auth?.currentUser) {
    return [];
  }

  try {
    const q = query(
      collection(rt.db, 'rooms'),
      where('isPublic', '==', true),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => docToRoom(d.id, d.data() as Record<string, unknown>))
      .filter((r) => r.status === 'lobby' && Object.keys(r.players).length > 0)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (err) {
    throw mapFirebaseError(err);
  }
}

export function subscribeToMultiplayerRoom(
  code: string,
  cb: (room: MultiplayerRoom | null) => void,
): () => void {
  const rt = getFirebaseRuntime();
  if (!rt.configured || !rt.db || !rt.auth?.currentUser) {
    cb(null);
    return () => {};
  }

  const safeCode = sanitizeRoomCode(code);
  return onSnapshot(
    doc(rt.db, 'rooms', safeCode),
    (snap) => {
      if (!snap.exists()) {
        cb(null);
        return;
      }
      cb(docToRoom(safeCode, snap.data() as Record<string, unknown>));
    },
    () => {
      cb(null);
    },
  );
}

export async function updateMultiplayerPlayer(
  code: string,
  uid: string,
  patch: { countryId?: string | null; ready?: boolean },
): Promise<void> {
  const db = requireFirestore();
  assertSignedInUid(uid);
  const safeCode = sanitizeRoomCode(code);

  try {
    const roomRef = doc(db, 'rooms', safeCode);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) {
        throw new Error('Multiplayer room no longer exists.');
      }
      const room = docToRoom(safeCode, snap.data() as Record<string, unknown>);
      const existing = room.players[uid];
      if (!existing) {
        throw new Error('You are not a member of this multiplayer room.');
      }

      if (room.status !== 'lobby') throw new Error('Country selections are locked once play begins.');
      if (patch.countryId) {
        const conflict = Object.values(room.players).find(
          (p) => p.uid !== uid && p.countryId === patch.countryId,
        );
        if (conflict) {
          throw new Error(`${conflict.displayName} has already claimed that realm.`);
        }
      }

      const nowIso = new Date().toISOString();
      const updatedPlayer: MultiplayerPlayer = {
        ...existing,
        countryId:
          patch.countryId !== undefined
            ? patch.countryId
              ? patch.countryId.slice(0, 64)
              : null
            : existing.countryId,
        ready: patch.ready !== undefined ? Boolean(patch.ready) : existing.ready,
        lastSeenAt: nowIso,
      };

      tx.update(roomRef, {
        players: {
          ...room.players,
          [uid]: updatedPlayer,
        },
        updatedAt: nowIso,
      });
    });
  } catch (err) {
    throw mapFirebaseError(err);
  }
}

export async function startMultiplayerRoom(code: string, hostUid: string): Promise<void> {
  const db = requireFirestore();
  assertSignedInUid(hostUid);
  const safeCode = sanitizeRoomCode(code);

  try {
    const roomRef = doc(db, 'rooms', safeCode);
    const snap = await getDoc(roomRef);
    if (!snap.exists()) {
      throw new Error('Multiplayer room no longer exists.');
    }
    const room = docToRoom(safeCode, snap.data() as Record<string, unknown>);
    if (room.hostUid !== hostUid) {
      throw new Error('Only the room host can start the campaign.');
    }
    await updateDoc(roomRef, {
      status: 'playing',
      paused: false,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    throw mapFirebaseError(err);
  }
}

export async function sendMultiplayerChat(
  code: string,
  msg: Omit<MultiplayerChatMsg, 'id' | 'createdAt'>,
): Promise<void> {
  const db = requireFirestore();
  assertSignedInUid(msg.uid);
  const safeCode = sanitizeRoomCode(code);
  const text = sanitizeChatText(msg.text);
  const senderName = sanitizeDisplayName(msg.senderName) ?? 'Sovereign';
  const nowIso = new Date().toISOString();

  try {
    await addDoc(collection(db, 'rooms', safeCode, 'chat'), {
      uid: msg.uid,
      senderName,
      countryId: msg.countryId ? msg.countryId.slice(0, 64) : null,
      text,
      createdAt: nowIso,
      createdAtMs: Date.now(),
    });
  } catch (err) {
    throw mapFirebaseError(err);
  }
}

export function subscribeToMultiplayerChat(
  code: string,
  cb: (msgs: MultiplayerChatMsg[]) => void,
): () => void {
  const rt = getFirebaseRuntime();
  if (!rt.configured || !rt.db || !rt.auth?.currentUser) {
    cb([]);
    return () => {};
  }

  const safeCode = sanitizeRoomCode(code);
  const q = query(
    collection(rt.db, 'rooms', safeCode, 'chat'),
    orderBy('createdAtMs', 'desc'),
    limit(60),
  );

  return onSnapshot(
    q,
    (snap) => {
      const msgs: MultiplayerChatMsg[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            uid: typeof data.uid === 'string' ? data.uid : '',
            senderName: typeof data.senderName === 'string' ? data.senderName : 'Sovereign',
            countryId: typeof data.countryId === 'string' ? data.countryId : null,
            text: typeof data.text === 'string' ? data.text : '',
            createdAt:
              typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
          };
        })
        .reverse();
      cb(msgs);
    },
    () => {
      cb([]);
    },
  );
}

export async function enqueueMultiplayerCommand(
  code: string,
  cmd: Omit<MultiplayerQueuedCmd, 'id' | 'createdAt'>,
): Promise<void> {
  const db = requireFirestore();
  assertSignedInUid(cmd.uid);
  const safeCode = sanitizeRoomCode(code);
  const nowIso = new Date().toISOString();

  try {
    await addDoc(collection(db, 'rooms', safeCode, 'commands'), {
      uid: cmd.uid,
      countryId: cmd.countryId.slice(0, 64),
      command: cmd.command,
      createdAt: nowIso,
      createdAtMs: Date.now(),
    });
  } catch (err) {
    throw mapFirebaseError(err);
  }
}

export function subscribeToMultiplayerCommands(
  code: string,
  cb: (cmds: MultiplayerQueuedCmd[]) => void,
): () => void {
  const rt = getFirebaseRuntime();
  if (!rt.configured || !rt.db || !rt.auth?.currentUser) {
    cb([]);
    return () => {};
  }

  const safeCode = sanitizeRoomCode(code);
  const q = query(
    collection(rt.db, 'rooms', safeCode, 'commands'),
    orderBy('createdAtMs', 'desc'),
    limit(100),
  );

  return onSnapshot(
    q,
    (snap) => {
      const cmds: MultiplayerQueuedCmd[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            uid: typeof data.uid === 'string' ? data.uid : '',
            countryId: typeof data.countryId === 'string' ? data.countryId : 'france',
            command: data.command,
            createdAt:
              typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
          };
        })
        .reverse();
      cb(cmds);
    },
    () => {
      cb([]);
    },
  );
}

export async function publishMultiplayerSnapshot(
  code: string,
  tick: number,
  paused: boolean,
  speed: SimSpeed,
  summary?: string,
): Promise<void> {
  const rt = getFirebaseRuntime();
  if (!rt.configured || !rt.db || !rt.auth?.currentUser) return;
  const safeCode = sanitizeRoomCode(code);

  try {
    await updateDoc(doc(rt.db, 'rooms', safeCode), {
      latestTick: Math.max(0, Math.trunc(tick)),
      paused: Boolean(paused),
      speed: parseSpeed(speed),
      ...(summary ? { lastSummary: summary.slice(0, 240) } : {}),
      updatedAt: new Date().toISOString(),
    });
  } catch {
    // Non-fatal heartbeat error (e.g. room ended or brief network drop)
  }
}

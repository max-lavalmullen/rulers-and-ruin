import { expect, it, vi } from 'vitest';
import { initializeApp, deleteApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  doc,
  getDocFromServer,
  getFirestore,
  terminate,
} from 'firebase/firestore';
import * as runtime from '../src/cloud/firebase';
import * as mp from '../src/cloud/multiplayerService';
import type { CloudUserProfile, MultiplayerQueuedCmd } from '../src/shared/types';
import type { SimCommand } from '../src/shared/protocol';
import { SimulationEngine } from '../src/sim/core/engine';

// npm run test:multiplayer. Never initialize a configured cloud project here.
it.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)(
  'plays a guest order in a signed-in host session',
  async () => {
    function client(name: string) {
      const app = initializeApp({ projectId: 'demo-rulers', apiKey: 'demo-key' }, name);
      const auth = getAuth(app);
      connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      const db = getFirestore(app);
      connectFirestoreEmulator(db, '127.0.0.1', 8080);
      return { app, auth, db, storage: null, configured: true, config: runtime.getFirebaseConfig() };
    }
    const host = client('host'),
      guest = client('guest');
    async function register(rt: typeof host): Promise<CloudUserProfile> {
      const { user } = await createUserWithEmailAndPassword(
        rt.auth,
        crypto.randomUUID() + '@example.test',
        crypto.randomUUID(),
      );
      return {
        uid: user.uid,
        displayName: rt.app.name,
        email: user.email,
        attachedEmail: null,
        photoURL: null,
        emailVerified: false,
        providers: ['password'],
        createdAt: null,
        lastLoginAt: null,
      };
    }
    // Switch the service's active client. Both SDK connections and all rules are real.
    let active = host;
    vi.spyOn(runtime, 'getFirebaseRuntime').mockImplementation(() => active);
    vi.spyOn(runtime, 'requireFirestore').mockImplementation(() => active.db);
    let unsubscribe = () => {};
    try {
      const h = await register(host);
      const { code } = await mp.createMultiplayerRoom(h, {
        name: 'Development',
        bookmarkId: '2026',
        isPublic: false,
      });
      await mp.updateMultiplayerPlayer(code, h.uid, { countryId: 'usa', ready: true });
      active = guest;
      const g = await register(guest);
      await mp.joinMultiplayerRoom(code, g);
      await expect(mp.updateMultiplayerPlayer(code, g.uid, { countryId: 'usa' })).rejects.toThrow();
      await mp.updateMultiplayerPlayer(code, g.uid, { countryId: 'niger', ready: true });
      await expect(mp.startMultiplayerRoom(code, g.uid)).rejects.toThrow();
      active = host;
      await mp.startMultiplayerRoom(code, h.uid);
      const received = new Promise<MultiplayerQueuedCmd>((resolve) => {
        unsubscribe = mp.subscribeToMultiplayerCommands(code, (cmds) => {
          if (cmds[0]) resolve(cmds[0]);
        });
      });
      active = guest;
      await expect(mp.updateMultiplayerPlayer(code, g.uid, { countryId: 'france' })).rejects.toThrow();
      await mp.enqueueMultiplayerCommand(code, {
        uid: g.uid,
        countryId: 'niger',
        command: { type: 'SET_PRIORITY', priority: 'works' },
      });
      const order = await received;
      expect(order.uid).toBe(g.uid);
      const e = new SimulationEngine(2026, 'usa', '2026');
      e.dispatch({
        type: 'APPLY_MULTIPLAYER_COMMANDS',
        commands: [{ countryId: order.countryId, command: order.command as SimCommand }],
      });
      expect(e.state.countries.niger.priority).toBe('works');
      expect(e.state.playerCountryId).toBe('usa');
      expect(e.state.countries.usa.priority).not.toBe('works');
      active = host;
      await mp.publishMultiplayerSnapshot(code, 31, true, 2);
      const room = await getDocFromServer(doc(guest.db, 'rooms', code));
      expect(room.data()).toMatchObject({ status: 'playing', latestTick: 31, paused: true });
      await mp.leaveMultiplayerRoom(code, h.uid);
      expect((await getDocFromServer(doc(guest.db, 'rooms', code))).data()?.hostUid).toBe(g.uid);
      active = guest;
      await mp.leaveMultiplayerRoom(code, g.uid);
      expect((await getDocFromServer(doc(guest.db, 'rooms', code))).exists()).toBe(false);
    } finally {
      unsubscribe();
      vi.restoreAllMocks();
      for (const rt of [host, guest]) {
        await terminate(rt.db);
        await deleteApp(rt.app);
      }
    }
  },
  30000,
);

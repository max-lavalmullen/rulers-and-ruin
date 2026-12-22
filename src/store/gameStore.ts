// ============================================================================
// Zustand Game Store & Web Worker + Google Cloud / Firebase Bridge
// Connects the headless EU5 Worker simulation, 3D MapEngine, React HUD & Cloud
// ============================================================================

import { create } from 'zustand';
import { SAVE_STORAGE_KEY } from '../shared/constants';
import type {
  MainToWorkerMessage,
  RenderFrameState,
  SimCommand,
  SimSnapshot,
  WorkerToMainMessage,
} from '../shared/protocol';
import type {
  CloudSaveMeta,
  CloudSecurityStatus,
  CloudUserProfile,
  LinkedProviderId,
  MapMode,
  SaveGamePayload,
  WorldStaticData,
} from '../shared/types';
import { soundEngine } from '../audio/soundEngine';
import * as cloud from '../cloud';

export type DrawerTab =
  | 'government'
  | 'economy'
  | 'markets'
  | 'military'
  | 'diplomacy'
  | 'advances'
  | 'demographics'
  | 'situations';

export type GamePhase = 'loading' | 'lobby' | 'playing';
export type AuthModalTab = 'signin' | 'account' | 'saves';

const DEFAULT_CLOUD_SECURITY: CloudSecurityStatus = {
  configured: false,
  projectId: null,
  appCheckActive: false,
  appCheckProvider: 'none',
  authReady: false,
  firestoreReady: false,
  storageReady: false,
  securityLevel: 'offline',
  notes: ['Cloud services initializing...'],
};

export interface GameStoreState {
  // Lifecycle & Simulation Data
  phase: GamePhase;
  worldStatic: WorldStaticData | null;
  snapshot: SimSnapshot | null;
  renderFrame: RenderFrameState | null;

  // UI Selection & View State
  mapMode: MapMode;
  selectedLocationId: string | null;
  selectedCountryId: string | null;
  selectedArmyId: string | null;
  selectedNavyId: string | null;
  hoveredLocationId: string | null;
  activeDrawer: DrawerTab | null;
  peaceModalWarId: string | null;

  // Camera focus requests (observed by MapEngine wrapper)
  cameraFocusLocationId: string | null;
  cameraFocusNonce: number;

  // Performance, Audio & Local Save Metadata
  rendererBackend: 'webgpu' | 'webgl2' | 'initializing';
  fps: number;
  soundMuted: boolean;
  hasSavedGame: boolean;
  lastSavedAt: string | null;
  saveStatusMessage: string | null;
  error: string | null;

  // Cloud Auth, Firestore Profiles, GCS Saves & Google Cybersecurity
  cloudUser: CloudUserProfile | null;
  cloudSecurity: CloudSecurityStatus;
  authModalOpen: boolean;
  authModalTab: AuthModalTab;
  cloudSaves: CloudSaveMeta[];
  cloudBusy: boolean;
  cloudError: string | null;
  cloudNotice: string | null;

  // Worker Lifecycle Actions
  initWorker: (seed?: number) => void;
  disposeWorker: () => void;
  sendCommand: (command: SimCommand) => void;

  // High-level UI Actions
  startCampaign: (countryId: string) => void;
  returnToLobby: () => void;
  setMapMode: (mode: MapMode) => void;
  selectLocation: (locationId: string | null) => void;
  selectCountry: (countryId: string | null) => void;
  selectArmy: (armyId: string | null) => void;
  selectNavy: (navyId: string | null) => void;
  setHoveredLocation: (locationId: string | null) => void;
  setActiveDrawer: (tab: DrawerTab | null) => void;
  toggleDrawer: (tab: DrawerTab) => void;
  openPeaceModal: (warId: string | null) => void;
  focusLocation: (locationId: string) => void;
  setRendererStats: (backend: 'webgpu' | 'webgl2', fps: number) => void;
  toggleMute: () => void;
  requestSave: () => void;
  loadSavedGame: () => boolean;
  clearError: () => void;

  // Cloud Auth & Cloud Saves Actions
  openAuthModal: (tab?: AuthModalTab) => void;
  closeAuthModal: () => void;
  clearCloudMessages: () => void;
  initCloudAuth: () => void;
  signUpWithEmail: (email: string, password: string, displayName?: string) => Promise<boolean>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signInWithGoogle: () => Promise<boolean>;
  signInWithApple: () => Promise<boolean>;
  attachEmailToAccount: (email: string, password?: string) => Promise<boolean>;
  linkAuthProvider: (provider: 'google.com' | 'apple.com') => Promise<boolean>;
  unlinkAuthProvider: (provider: LinkedProviderId) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<boolean>;
  sendVerificationEmail: () => Promise<boolean>;
  signOutCloud: () => Promise<void>;
  refreshCloudSaves: () => Promise<void>;
  saveCampaignToCloud: (label?: string) => Promise<boolean>;
  loadCampaignFromCloud: (saveId: string) => Promise<boolean>;
  deleteCloudSave: (saveId: string) => Promise<boolean>;
}

let workerInstance: Worker | null = null;
let cloudAuthUnsubscribe: (() => void) | null = null;
let pendingCloudSaveRequest: {
  label?: string;
  resolve: (ok: boolean) => void;
} | null = null;

function checkSavedGameExists(): boolean {
  try {
    return typeof localStorage !== 'undefined' && Boolean(localStorage.getItem(SAVE_STORAGE_KEY));
  } catch {
    return false;
  }
}

function formatCloudError(err: unknown): string {
  if (err instanceof Error) return err.message;
  return String(err || 'Unexpected cloud error');
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  phase: 'loading',
  worldStatic: null,
  snapshot: null,
  renderFrame: null,

  mapMode: 'political',
  selectedLocationId: null,
  selectedCountryId: 'france',
  selectedArmyId: null,
  selectedNavyId: null,
  hoveredLocationId: null,
  activeDrawer: null,
  peaceModalWarId: null,

  cameraFocusLocationId: null,
  cameraFocusNonce: 0,

  rendererBackend: 'initializing',
  fps: 60,
  soundMuted: false,
  hasSavedGame: checkSavedGameExists(),
  lastSavedAt: null,
  saveStatusMessage: null,
  error: null,

  cloudUser: null,
  cloudSecurity: DEFAULT_CLOUD_SECURITY,
  authModalOpen: false,
  authModalTab: 'signin',
  cloudSaves: [],
  cloudBusy: false,
  cloudError: null,
  cloudNotice: null,

  initWorker: (seed = 1337) => {
    if (workerInstance) return;
    set({ phase: 'loading', error: null });

    try {
      const worker = new Worker(new URL('../sim/worker.ts', import.meta.url), {
        type: 'module',
      });
      workerInstance = worker;

      worker.onmessage = (event: MessageEvent<WorkerToMainMessage>) => {
        const msg = event.data;
        if (!msg) return;

        switch (msg.type) {
          case 'WORLD_READY': {
            const currentPhase = get().phase;
            const nextPhase: GamePhase = currentPhase === 'playing' ? 'playing' : 'lobby';
            const playerCountryId = msg.snapshot.playerCountryId || 'france';
            set({
              phase: nextPhase,
              worldStatic: msg.worldStatic,
              snapshot: msg.snapshot,
              renderFrame: msg.renderFrame,
              selectedCountryId: get().selectedCountryId ?? playerCountryId,
              error: null,
            });
            break;
          }
          case 'TICK_UPDATE': {
            if (msg.soundHint) {
              soundEngine.play(msg.soundHint);
            }
            set({
              snapshot: msg.snapshot,
              renderFrame: msg.renderFrame,
            });
            break;
          }
          case 'SAVE_DATA': {
            // If a cloud save request is awaiting a fresh snapshot payload, upload it to GCS/Firestore
            if (pendingCloudSaveRequest) {
              const pending = pendingCloudSaveRequest;
              pendingCloudSaveRequest = null;
              const user = get().cloudUser;
              if (!user) {
                set({ cloudBusy: false, cloudError: 'Sign in first to save to Google Cloud.' });
                pending.resolve(false);
                break;
              }
              void cloud
                .saveCampaignToCloud(user.uid, msg.payload, pending.label)
                .then(async (savedMeta) => {
                  const saves = await cloud.listCloudSaves(user.uid);
                  soundEngine.play('page');
                  set({
                    cloudSaves: saves,
                    cloudBusy: false,
                    cloudError: null,
                    cloudNotice: `Saved "${savedMeta.label}" to Google Cloud.`,
                    lastSavedAt: savedMeta.savedAt,
                    saveStatusMessage: 'Saved to Google Cloud!',
                  });
                  setTimeout(() => {
                    if (get().saveStatusMessage === 'Saved to Google Cloud!') {
                      set({ saveStatusMessage: null });
                    }
                  }, 3000);
                  pending.resolve(true);
                })
                .catch((err) => {
                  set({
                    cloudBusy: false,
                    cloudError: formatCloudError(err),
                  });
                  pending.resolve(false);
                });
              break;
            }

            // Standard local browser save
            try {
              localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(msg.payload));
              soundEngine.play('page');
              set({
                hasSavedGame: true,
                lastSavedAt: msg.payload.savedAt,
                saveStatusMessage: 'Campaign saved!',
              });
              setTimeout(() => {
                if (get().saveStatusMessage === 'Campaign saved!') {
                  set({ saveStatusMessage: null });
                }
              }, 3000);
            } catch (err) {
              set({
                error: `Failed to save game: ${err instanceof Error ? err.message : String(err)}`,
              });
            }
            break;
          }
          case 'ERROR': {
            if (pendingCloudSaveRequest) {
              const pending = pendingCloudSaveRequest;
              pendingCloudSaveRequest = null;
              set({ cloudBusy: false, cloudError: msg.message });
              pending.resolve(false);
            }
            set({ error: msg.message });
            break;
          }
        }
      };

      worker.onerror = (err) => {
        set({
          error: `Simulation worker error: ${err.message || 'Unknown error'}`,
        });
      };

      const initMsg: MainToWorkerMessage = {
        command: { type: 'INIT_NEW_GAME', seed, playerCountryId: 'france' },
      };
      worker.postMessage(initMsg);
    } catch (err) {
      set({
        error: `Could not start simulation worker: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  },

  disposeWorker: () => {
    if (workerInstance) {
      workerInstance.terminate();
      workerInstance = null;
    }
  },

  sendCommand: (command) => {
    if (!workerInstance) return;
    const payload: MainToWorkerMessage = { command };
    workerInstance.postMessage(payload);
  },

  startCampaign: (countryId) => {
    soundEngine.play('peace');
    const { sendCommand, snapshot } = get();
    sendCommand({ type: 'SELECT_PLAYER_COUNTRY', countryId, startPlaying: true });
    const capitalId = snapshot?.countries[countryId]?.capitalLocationId ?? null;
    set((state) => ({
      phase: 'playing',
      selectedCountryId: countryId,
      selectedLocationId: capitalId,
      selectedArmyId: null,
      selectedNavyId: null,
      activeDrawer: null,
      cameraFocusLocationId: capitalId ?? state.cameraFocusLocationId,
      cameraFocusNonce: capitalId ? state.cameraFocusNonce + 1 : state.cameraFocusNonce,
    }));
  },

  returnToLobby: () => {
    const { sendCommand } = get();
    sendCommand({ type: 'SET_PAUSED', paused: true });
    set({
      phase: 'lobby',
      activeDrawer: null,
      peaceModalWarId: null,
    });
  },

  setMapMode: (mode) => {
    soundEngine.play('click');
    set({ mapMode: mode });
  },

  selectLocation: (locationId) => {
    if (locationId) soundEngine.play('click');
    const snapshot = get().snapshot;
    const loc = locationId ? snapshot?.locations[locationId] : undefined;
    set((state) => ({
      selectedLocationId: locationId,
      selectedCountryId:
        state.phase === 'lobby' && loc?.ownerId
          ? loc.ownerId
          : loc?.ownerId ?? state.selectedCountryId,
    }));
  },

  selectCountry: (countryId) => {
    if (countryId) soundEngine.play('click');
    const snapshot = get().snapshot;
    const capitalId = countryId ? snapshot?.countries[countryId]?.capitalLocationId ?? null : null;
    set((state) => ({
      selectedCountryId: countryId,
      cameraFocusLocationId: capitalId ?? state.cameraFocusLocationId,
      cameraFocusNonce: capitalId ? state.cameraFocusNonce + 1 : state.cameraFocusNonce,
    }));
  },

  selectArmy: (armyId) => {
    if (armyId) soundEngine.play('march');
    const army = armyId ? get().snapshot?.armies[armyId] : undefined;
    set({
      selectedArmyId: armyId,
      selectedNavyId: null,
      selectedLocationId: army?.locationId ?? get().selectedLocationId,
    });
  },

  selectNavy: (navyId) => {
    if (navyId) soundEngine.play('click');
    const navy = navyId ? get().snapshot?.navies[navyId] : undefined;
    set({
      selectedNavyId: navyId,
      selectedArmyId: null,
      selectedLocationId: navy?.locationId ?? get().selectedLocationId,
    });
  },

  setHoveredLocation: (locationId) => {
    if (get().hoveredLocationId !== locationId) {
      set({ hoveredLocationId: locationId });
    }
  },

  setActiveDrawer: (tab) => {
    if (tab) soundEngine.play('page');
    set({ activeDrawer: tab });
  },

  toggleDrawer: (tab) => {
    const current = get().activeDrawer;
    soundEngine.play(current === tab ? 'click' : 'page');
    set({ activeDrawer: current === tab ? null : tab });
  },

  openPeaceModal: (warId) => {
    if (warId) soundEngine.play('page');
    set({ peaceModalWarId: warId });
  },

  focusLocation: (locationId) => {
    set((state) => ({
      cameraFocusLocationId: locationId,
      cameraFocusNonce: state.cameraFocusNonce + 1,
    }));
  },

  setRendererStats: (backend, fps) => {
    set({ rendererBackend: backend, fps });
  },

  toggleMute: () => {
    const muted = soundEngine.toggleMute();
    set({ soundMuted: muted });
  },

  requestSave: () => {
    get().sendCommand({ type: 'REQUEST_SAVE' });
  },

  loadSavedGame: () => {
    try {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return false;
      const payload = JSON.parse(raw) as SaveGamePayload;
      if (!payload || !payload.state) return false;
      get().sendCommand({ type: 'LOAD_SAVE', payload });
      soundEngine.play('peace');
      set({
        phase: 'playing',
        selectedCountryId: payload.state.playerCountryId,
        activeDrawer: null,
        saveStatusMessage: 'Campaign loaded!',
      });
      setTimeout(() => {
        if (get().saveStatusMessage === 'Campaign loaded!') {
          set({ saveStatusMessage: null });
        }
      }, 3000);
      return true;
    } catch (err) {
      set({
        error: `Failed to load saved game: ${err instanceof Error ? err.message : String(err)}`,
      });
      return false;
    }
  },

  clearError: () => set({ error: null }),

  // --------------------------------------------------------------------------
  // Cloud Auth, Linked Accounts & Google Cloud Saves
  // --------------------------------------------------------------------------
  openAuthModal: (tab) => {
    soundEngine.play('page');
    const user = get().cloudUser;
    const resolvedTab: AuthModalTab = tab ?? (user ? 'account' : 'signin');
    set({
      authModalOpen: true,
      authModalTab: resolvedTab,
      cloudError: null,
      cloudNotice: null,
    });
    if (user) {
      void get().refreshCloudSaves();
    }
  },

  closeAuthModal: () => {
    soundEngine.play('click');
    set({ authModalOpen: false, cloudError: null, cloudNotice: null });
  },

  clearCloudMessages: () => {
    set({ cloudError: null, cloudNotice: null });
  },

  initCloudAuth: () => {
    if (cloudAuthUnsubscribe) return;
    try {
      const status = cloud.initCloudServices();
      set({ cloudSecurity: status });

      cloudAuthUnsubscribe = cloud.subscribeToAuthChanges((user) => {
        set({
          cloudUser: user,
          cloudSecurity: cloud.getCloudSecurityStatus(),
        });
        if (user) {
          void get().refreshCloudSaves();
        } else {
          set({ cloudSaves: [] });
        }
      });
    } catch (err) {
      set({
        cloudSecurity: cloud.getCloudSecurityStatus(),
        cloudError: formatCloudError(err),
      });
    }
  },

  signUpWithEmail: async (email, password, displayName) => {
    set({ cloudBusy: true, cloudError: null, cloudNotice: null });
    try {
      const profile = await cloud.signUpWithEmail(email, password, displayName);
      soundEngine.play('advance');
      set({
        cloudUser: profile,
        cloudBusy: false,
        authModalTab: 'account',
        cloudNotice: 'Account created! Verification email sent.',
      });
      await get().refreshCloudSaves();
      return true;
    } catch (err) {
      set({ cloudBusy: false, cloudError: formatCloudError(err) });
      return false;
    }
  },

  signInWithEmail: async (email, password) => {
    set({ cloudBusy: true, cloudError: null, cloudNotice: null });
    try {
      const profile = await cloud.signInWithEmail(email, password);
      soundEngine.play('advance');
      set({
        cloudUser: profile,
        cloudBusy: false,
        authModalTab: 'account',
        cloudNotice: 'Welcome back, Sovereign!',
      });
      await get().refreshCloudSaves();
      return true;
    } catch (err) {
      set({ cloudBusy: false, cloudError: formatCloudError(err) });
      return false;
    }
  },

  signInWithGoogle: async () => {
    set({ cloudBusy: true, cloudError: null, cloudNotice: null });
    try {
      const profile = await cloud.signInWithGoogle();
      soundEngine.play('advance');
      set({
        cloudUser: profile,
        cloudBusy: false,
        authModalTab: 'account',
        cloudNotice: 'Signed in with Google!',
      });
      await get().refreshCloudSaves();
      return true;
    } catch (err) {
      set({ cloudBusy: false, cloudError: formatCloudError(err) });
      return false;
    }
  },

  signInWithApple: async () => {
    set({ cloudBusy: true, cloudError: null, cloudNotice: null });
    try {
      const profile = await cloud.signInWithApple();
      soundEngine.play('advance');
      set({
        cloudUser: profile,
        cloudBusy: false,
        authModalTab: 'account',
        cloudNotice: 'Signed in with Apple!',
      });
      await get().refreshCloudSaves();
      return true;
    } catch (err) {
      set({ cloudBusy: false, cloudError: formatCloudError(err) });
      return false;
    }
  },

  attachEmailToAccount: async (email, password) => {
    set({ cloudBusy: true, cloudError: null, cloudNotice: null });
    try {
      const profile = await cloud.attachEmailToAccount(email, password);
      soundEngine.play('page');
      set({
        cloudUser: profile,
        cloudBusy: false,
        cloudNotice: `Attached email ${email} to your account.`,
      });
      return true;
    } catch (err) {
      set({ cloudBusy: false, cloudError: formatCloudError(err) });
      return false;
    }
  },

  linkAuthProvider: async (provider) => {
    set({ cloudBusy: true, cloudError: null, cloudNotice: null });
    try {
      const profile = await cloud.linkAuthProvider(provider);
      soundEngine.play('page');
      const label = provider === 'google.com' ? 'Google' : 'Apple';
      set({
        cloudUser: profile,
        cloudBusy: false,
        cloudNotice: `Linked ${label} sign-in to your account!`,
      });
      return true;
    } catch (err) {
      set({ cloudBusy: false, cloudError: formatCloudError(err) });
      return false;
    }
  },

  unlinkAuthProvider: async (provider) => {
    set({ cloudBusy: true, cloudError: null, cloudNotice: null });
    try {
      const profile = await cloud.unlinkAuthProvider(provider);
      soundEngine.play('click');
      set({
        cloudUser: profile,
        cloudBusy: false,
        cloudNotice: 'Sign-in method unlinked.',
      });
      return true;
    } catch (err) {
      set({ cloudBusy: false, cloudError: formatCloudError(err) });
      return false;
    }
  },

  sendPasswordReset: async (email) => {
    set({ cloudBusy: true, cloudError: null, cloudNotice: null });
    try {
      await cloud.sendPasswordReset(email);
      soundEngine.play('page');
      set({
        cloudBusy: false,
        cloudNotice: `Password reset email sent to ${email}.`,
      });
      return true;
    } catch (err) {
      set({ cloudBusy: false, cloudError: formatCloudError(err) });
      return false;
    }
  },

  sendVerificationEmail: async () => {
    set({ cloudBusy: true, cloudError: null, cloudNotice: null });
    try {
      await cloud.sendVerificationEmail();
      soundEngine.play('page');
      set({
        cloudBusy: false,
        cloudNotice: 'Verification email sent! Check your inbox.',
      });
      return true;
    } catch (err) {
      set({ cloudBusy: false, cloudError: formatCloudError(err) });
      return false;
    }
  },

  signOutCloud: async () => {
    set({ cloudBusy: true, cloudError: null, cloudNotice: null });
    try {
      await cloud.signOutCloud();
      soundEngine.play('click');
      set({
        cloudUser: null,
        cloudSaves: [],
        cloudBusy: false,
        authModalTab: 'signin',
        cloudNotice: 'Signed out cleanly.',
      });
    } catch (err) {
      set({ cloudBusy: false, cloudError: formatCloudError(err) });
    }
  },

  refreshCloudSaves: async () => {
    const user = get().cloudUser;
    if (!user) {
      set({ cloudSaves: [] });
      return;
    }
    try {
      const saves = await cloud.listCloudSaves(user.uid);
      set({ cloudSaves: saves });
    } catch (err) {
      set({ cloudError: formatCloudError(err) });
    }
  },

  saveCampaignToCloud: (label) => {
    const { cloudUser, snapshot } = get();
    if (!cloudUser) {
      set({ cloudError: 'Sign in first to save campaigns to Google Cloud.' });
      return Promise.resolve(false);
    }
    if (!workerInstance || !snapshot) {
      set({ cloudError: 'Start or load a campaign before saving to the cloud.' });
      return Promise.resolve(false);
    }
    if (pendingCloudSaveRequest) {
      return Promise.resolve(false);
    }

    set({ cloudBusy: true, cloudError: null, cloudNotice: null });
    return new Promise<boolean>((resolve) => {
      pendingCloudSaveRequest = { label, resolve };
      get().sendCommand({ type: 'REQUEST_SAVE' });
    });
  },

  loadCampaignFromCloud: async (saveId) => {
    const user = get().cloudUser;
    if (!user) {
      set({ cloudError: 'Sign in first to load a cloud campaign.' });
      return false;
    }
    set({ cloudBusy: true, cloudError: null, cloudNotice: null });
    try {
      const payload = await cloud.loadCampaignFromCloud(user.uid, saveId);
      if (!payload || !payload.state) {
        throw new Error('Cloud save payload was empty or malformed.');
      }
      get().sendCommand({ type: 'LOAD_SAVE', payload });
      soundEngine.play('peace');
      const capitalId =
        payload.state.countries[payload.state.playerCountryId]?.capitalLocationId ?? null;
      set((state) => ({
        phase: 'playing',
        selectedCountryId: payload.state.playerCountryId,
        selectedLocationId: capitalId,
        activeDrawer: null,
        authModalOpen: false,
        cloudBusy: false,
        cloudNotice: null,
        saveStatusMessage: 'Loaded from Google Cloud!',
        cameraFocusLocationId: capitalId ?? state.cameraFocusLocationId,
        cameraFocusNonce: capitalId ? state.cameraFocusNonce + 1 : state.cameraFocusNonce,
      }));
      setTimeout(() => {
        if (get().saveStatusMessage === 'Loaded from Google Cloud!') {
          set({ saveStatusMessage: null });
        }
      }, 3000);
      return true;
    } catch (err) {
      set({ cloudBusy: false, cloudError: formatCloudError(err) });
      return false;
    }
  },

  deleteCloudSave: async (saveId) => {
    const user = get().cloudUser;
    if (!user) return false;
    set({ cloudBusy: true, cloudError: null, cloudNotice: null });
    try {
      await cloud.deleteCloudSave(user.uid, saveId);
      const saves = await cloud.listCloudSaves(user.uid);
      soundEngine.play('click');
      set({
        cloudSaves: saves,
        cloudBusy: false,
        cloudNotice: 'Cloud save removed.',
      });
      return true;
    } catch (err) {
      set({ cloudBusy: false, cloudError: formatCloudError(err) });
      return false;
    }
  },
}));

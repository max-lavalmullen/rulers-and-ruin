// ============================================================================
// Zustand Game Store & Web Worker + Google Cloud / Firebase + Multiplayer Bridge
// Connects the headless Simulation Worker, 3D MapEngine, React HUD, Achievements
// and Firestore Cloud / Multiplayer services
// ============================================================================

import { create } from 'zustand';
import {
  ACHIEVEMENTS_BY_ID,
  ACHIEVEMENTS_STORAGE_KEY,
  SAVE_STORAGE_KEY,
  START_BOOKMARKS_BY_ID,
} from '../shared/constants';
import type {
  MainToWorkerMessage,
  RenderFrameState,
  SimCommand,
  SimSnapshot,
  WorkerToMainMessage,
} from '../shared/protocol';
import type {
  AchievementDef,
  ArmyOrder,
  CloudSaveMeta,
  CloudSecurityStatus,
  CloudUserProfile,
  GovernmentType,
  LinkedProviderId,
  MapMode,
  MilitaryDoctrine,
  MilitaryStrikeType,
  MultiplayerChatMsg,
  MultiplayerQueuedCmd,
  MultiplayerRoom,
  OrdnanceType,
  SaveGamePayload,
  SimSpeed,
  StartDateId,
  UnlockedAchievement,
  ViewLayer,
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
  | 'situations'
  | 'space';

export type GamePhase = 'loading' | 'lobby' | 'playing';
export type AuthModalTab = 'signin' | 'account' | 'saves';

export interface PendingInvasionOrder {
  armyId: string;
  targetLocationId: string;
  targetCountryId: string;
}

// Optional Phase B expansion API implemented by @cloud-ops in src/cloud/index.ts
export interface CloudExpansionAPI {
  syncUserAchievements?: (
    uid: string,
    unlocked: Record<string, UnlockedAchievement>
  ) => Promise<Record<string, UnlockedAchievement>>;
  createMultiplayerRoom?: (
    host: CloudUserProfile,
    opts: { name: string; bookmarkId: StartDateId; isPublic: boolean }
  ) => Promise<MultiplayerRoom>;
  joinMultiplayerRoom?: (code: string, user: CloudUserProfile) => Promise<MultiplayerRoom>;
  leaveMultiplayerRoom?: (code: string, uid: string) => Promise<void>;
  listPublicMultiplayerRooms?: () => Promise<MultiplayerRoom[]>;
  subscribeToMultiplayerRoom?: (
    code: string,
    cb: (room: MultiplayerRoom | null) => void
  ) => () => void;
  updateMultiplayerPlayer?: (
    code: string,
    uid: string,
    patch: { countryId?: string | null; ready?: boolean }
  ) => Promise<void>;
  startMultiplayerRoom?: (code: string, hostUid: string) => Promise<void>;
  sendMultiplayerChat?: (
    code: string,
    msg: Omit<MultiplayerChatMsg, 'id' | 'createdAt'>
  ) => Promise<void>;
  subscribeToMultiplayerChat?: (
    code: string,
    cb: (msgs: MultiplayerChatMsg[]) => void
  ) => () => void;
  enqueueMultiplayerCommand?: (
    code: string,
    cmd: Omit<MultiplayerQueuedCmd, 'id' | 'createdAt'>
  ) => Promise<void>;
  subscribeToMultiplayerCommands?: (
    code: string,
    cb: (cmds: MultiplayerQueuedCmd[]) => void
  ) => () => void;
  publishMultiplayerSnapshot?: (
    code: string,
    tick: number,
    paused: boolean,
    speed: SimSpeed,
    summary?: string
  ) => Promise<void>;
}

const cloudExt = cloud as typeof cloud & CloudExpansionAPI;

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
  activeBookmark: StartDateId;
  worldStatic: WorldStaticData | null;
  snapshot: SimSnapshot | null;
  renderFrame: RenderFrameState | null;

  // UI Selection, Earth/Space Layer & View State
  viewLayer: ViewLayer;
  mapMode: MapMode;
  selectedLocationId: string | null;
  selectedCountryId: string | null;
  selectedArmyId: string | null;
  selectedNavyId: string | null;
  selectedSpaceBodyId: string | null;
  selectedSpaceFleetId: string | null;
  hoveredLocationId: string | null;
  activeDrawer: DrawerTab | null;
  peaceModalWarId: string | null;
  declareWarTargetId: string | null;
  nukeTargetLocationId: string | null;
  strikeTargetLocationId: string | null;
  strikeDefaultType: MilitaryStrikeType;
  pendingInvasionOrder: PendingInvasionOrder | null;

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

  // Achievements
  achievementsModalOpen: boolean;
  unlockedAchievements: Record<string, UnlockedAchievement>;
  achievementToastQueue: AchievementDef[];

  // Multiplayer (Firestore Rooms)
  multiplayerModalOpen: boolean;
  mpRoom: MultiplayerRoom | null;
  mpChat: MultiplayerChatMsg[];
  mpOpenRooms: MultiplayerRoom[];
  mpBusy: boolean;
  mpError: string | null;

  // Worker Lifecycle Actions
  initWorker: (seed?: number, bookmarkId?: StartDateId) => void;
  disposeWorker: () => void;
  sendCommand: (command: SimCommand) => void;

  // High-level UI & Bookmark Actions
  setActiveBookmark: (bookmarkId: StartDateId) => void;
  startCampaign: (countryId: string) => void;
  returnToLobby: () => void;
  setViewLayer: (layer: ViewLayer) => void;
  setMapMode: (mode: MapMode) => void;
  selectLocation: (locationId: string | null) => void;
  selectCountry: (countryId: string | null) => void;
  selectArmy: (armyId: string | null) => void;
  selectNavy: (navyId: string | null) => void;
  selectSpaceBody: (bodyId: string | null) => void;
  selectSpaceFleet: (fleetId: string | null) => void;
  setHoveredLocation: (locationId: string | null) => void;
  setActiveDrawer: (tab: DrawerTab | null) => void;
  toggleDrawer: (tab: DrawerTab) => void;
  openPeaceModal: (warId: string | null) => void;
  openDeclareWarModal: (targetCountryId: string | null) => void;
  closeDeclareWarModal: () => void;
  openNukeModal: (locationId: string | null) => void;
  closeNukeModal: () => void;
  openStrikeModal: (locationId: string | null, defaultType?: MilitaryStrikeType) => void;
  closeStrikeModal: () => void;
  launchMilitaryStrike: (
    strikeType: MilitaryStrikeType,
    targetLocationId: string,
    intensity?: number
  ) => void;
  setArmyOrder: (armyId: string, order: ArmyOrder) => void;
  setMilitaryDoctrine: (doctrine: MilitaryDoctrine) => void;
  produceOrdnance: (ordnanceType: OrdnanceType) => void;
  launchNuke: (targetLocationId: string, warheadCount?: number) => void;
  buildNuclearWarhead: () => void;
  transitionGovernment: (targetGovernment: GovernmentType) => void;
  callElection: () => void;
  setPendingInvasionOrder: (order: PendingInvasionOrder | null) => void;
  requestArmyMove: (armyId: string, targetLocationId: string) => void;
  confirmPendingInvasionAndMarch: () => void;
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

  // Achievements Actions
  openAchievementsModal: () => void;
  closeAchievementsModal: () => void;
  unlockAchievement: (id: string, meta?: { countryId?: string; year?: number }) => void;
  dismissAchievementToast: (id?: string) => void;

  // Multiplayer Actions
  openMultiplayerModal: () => void;
  closeMultiplayerModal: () => void;
  clearMultiplayerError: () => void;
  refreshMultiplayerRooms: () => Promise<void>;
  createMultiplayerRoom: (opts: {
    name: string;
    bookmarkId: StartDateId;
    isPublic: boolean;
  }) => Promise<MultiplayerRoom | null>;
  joinMultiplayerRoom: (code: string) => Promise<MultiplayerRoom | null>;
  leaveMultiplayerRoom: () => Promise<void>;
  setMultiplayerCountry: (countryId: string | null) => Promise<void>;
  setMultiplayerReady: (ready: boolean) => Promise<void>;
  startMultiplayerMatch: () => Promise<void>;
  sendMultiplayerChat: (text: string) => Promise<void>;
}

let workerInstance: Worker | null = null;
let cloudAuthUnsubscribe: (() => void) | null = null;
let mpRoomUnsubscribe: (() => void) | null = null;
let mpChatUnsubscribe: (() => void) | null = null;
let mpCmdsUnsubscribe: (() => void) | null = null;
const processedMpCmdIds = new Set<string>();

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

function loadLocalAchievements(): Record<string, UnlockedAchievement> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(ACHIEVEMENTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, UnlockedAchievement>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function persistLocalAchievements(map: Record<string, UnlockedAchievement>): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(map));
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function cleanupMpSubscriptions(): void {
  mpRoomUnsubscribe?.();
  mpRoomUnsubscribe = null;
  mpChatUnsubscribe?.();
  mpChatUnsubscribe = null;
  mpCmdsUnsubscribe?.();
  mpCmdsUnsubscribe = null;
  processedMpCmdIds.clear();
}

function formatCloudError(err: unknown): string {
  if (err instanceof Error) return err.message;
  return String(err || 'Unexpected cloud error');
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  phase: 'loading',
  activeBookmark: '1337',
  worldStatic: null,
  snapshot: null,
  renderFrame: null,

  viewLayer: 'earth',
  mapMode: 'political',
  selectedLocationId: null,
  selectedCountryId: 'france',
  selectedArmyId: null,
  selectedNavyId: null,
  selectedSpaceBodyId: null,
  selectedSpaceFleetId: null,
  hoveredLocationId: null,
  activeDrawer: null,
  peaceModalWarId: null,
  declareWarTargetId: null,
  nukeTargetLocationId: null,
  strikeTargetLocationId: null,
  strikeDefaultType: 'airstrike',
  pendingInvasionOrder: null,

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

  achievementsModalOpen: false,
  unlockedAchievements: loadLocalAchievements(),
  achievementToastQueue: [],

  multiplayerModalOpen: false,
  mpRoom: null,
  mpChat: [],
  mpOpenRooms: [],
  mpBusy: false,
  mpError: null,

  initWorker: (seed = 1337, bookmarkId = '1337') => {
    if (workerInstance) return;
    set({ phase: 'loading', activeBookmark: bookmarkId, error: null });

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
            const bm = msg.snapshot.bookmarkId ?? get().activeBookmark;
            set({
              phase: nextPhase,
              activeBookmark: bm,
              worldStatic: msg.worldStatic,
              snapshot: msg.snapshot,
              renderFrame: msg.renderFrame,
              selectedCountryId:
                msg.snapshot.countries[get().selectedCountryId ?? '']
                  ? get().selectedCountryId
                  : playerCountryId,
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

            // Trigger achievement toasts for newly earned simulation milestones
            const earned = msg.snapshot.recentAchievementIds;
            if (earned && earned.length > 0) {
              const store = get();
              for (const achId of earned) {
                if (!store.unlockedAchievements[achId]) {
                  store.unlockAchievement(achId, {
                    countryId: msg.snapshot.playerCountryId,
                    year: msg.snapshot.date.year,
                  });
                }
              }
            }

            // If hosting an active Multiplayer match, periodically publish tick heartbeat
            const { mpRoom, cloudUser } = get();
            if (
              mpRoom &&
              mpRoom.status === 'playing' &&
              cloudUser &&
              mpRoom.hostUid === cloudUser.uid &&
              msg.snapshot.dayCount % 15 === 0 &&
              cloudExt.publishMultiplayerSnapshot
            ) {
              void cloudExt.publishMultiplayerSnapshot(
                mpRoom.code,
                msg.snapshot.dayCount,
                msg.snapshot.paused,
                msg.snapshot.speed
              );
            }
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
                  get().unlockAchievement('cloud_chronicler', {
                    countryId: msg.payload.state.playerCountryId,
                    year: msg.payload.state.date.year,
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
        command: { type: 'INIT_NEW_GAME', seed, playerCountryId: 'france', bookmarkId },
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
    // In a live Multiplayer room, non-host gameplay commands route through Firestore command queue
    const { mpRoom, cloudUser, snapshot } = get();
    if (
      mpRoom &&
      mpRoom.status === 'playing' &&
      cloudUser &&
      mpRoom.hostUid !== cloudUser.uid &&
      cloudExt.enqueueMultiplayerCommand &&
      command.type !== 'INIT_NEW_GAME' &&
      command.type !== 'START_NEW_GAME' &&
      command.type !== 'REQUEST_SAVE' &&
      command.type !== 'LOAD_SAVE'
    ) {
      const myCountryId =
        mpRoom.players[cloudUser.uid]?.countryId ?? snapshot?.playerCountryId ?? 'france';
      void cloudExt.enqueueMultiplayerCommand(mpRoom.code, {
        uid: cloudUser.uid,
        countryId: myCountryId,
        command,
      });
    }

    if (!workerInstance) return;
    const payload: MainToWorkerMessage = { command };
    workerInstance.postMessage(payload);
  },

  setActiveBookmark: (bookmarkId) => {
    soundEngine.play('page');
    const bm = START_BOOKMARKS_BY_ID[bookmarkId];
    const defaultCountry = bm?.featuredCountryIds[0] ?? 'france';
    set({
      activeBookmark: bookmarkId,
      selectedCountryId: defaultCountry,
      selectedLocationId: null,
      selectedArmyId: null,
      selectedNavyId: null,
      selectedSpaceBodyId: null,
      selectedSpaceFleetId: null,
      viewLayer: 'earth',
    });
    get().sendCommand({
      type: 'START_NEW_GAME',
      bookmarkId,
      seed: bm?.year ?? 1337,
      playerCountryId: defaultCountry,
    });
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
      declareWarTargetId: null,
      nukeTargetLocationId: null,
      strikeTargetLocationId: null,
      pendingInvasionOrder: null,
      cameraFocusLocationId: capitalId ?? state.cameraFocusLocationId,
      cameraFocusNonce: capitalId ? state.cameraFocusNonce + 1 : state.cameraFocusNonce,
    }));
  },

  returnToLobby: () => {
    const { sendCommand } = get();
    sendCommand({ type: 'SET_PAUSED', paused: true });
    set({
      phase: 'lobby',
      viewLayer: 'earth',
      activeDrawer: null,
      peaceModalWarId: null,
      declareWarTargetId: null,
      nukeTargetLocationId: null,
      strikeTargetLocationId: null,
      pendingInvasionOrder: null,
    });
  },

  setViewLayer: (layer) => {
    if (layer === 'space' && !get().snapshot?.spaceUnlocked) return set({ activeDrawer: 'space' });
    soundEngine.play('page');
    set((state) => ({
      viewLayer: layer,
      mapMode:
        layer === 'space'
          ? 'space'
          : state.mapMode === 'space'
            ? 'political'
            : state.mapMode,
    }));
  },

  setMapMode: (mode) => {
    if (mode === 'space' && !get().snapshot?.spaceUnlocked) return set({ activeDrawer: 'space' });
    soundEngine.play('click');
    set({
      mapMode: mode,
      viewLayer: mode === 'space' ? 'space' : 'earth',
    });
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

  selectSpaceBody: (bodyId) => {
    if (bodyId) soundEngine.play('click');
    set({ selectedSpaceBodyId: bodyId });
  },

  selectSpaceFleet: (fleetId) => {
    if (fleetId) soundEngine.play('march');
    const fleet = fleetId ? get().snapshot?.spaceFleets?.[fleetId] : undefined;
    set({
      selectedSpaceFleetId: fleetId,
      selectedSpaceBodyId: fleet?.bodyId ?? get().selectedSpaceBodyId,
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

  openDeclareWarModal: (targetCountryId) => {
    if (targetCountryId) soundEngine.play('war');
    set({ declareWarTargetId: targetCountryId });
  },

  closeDeclareWarModal: () => {
    soundEngine.play('click');
    set({ declareWarTargetId: null, pendingInvasionOrder: null });
  },

  openNukeModal: (locationId) => {
    get().openStrikeModal(locationId, 'nuclear_strike');
  },

  closeNukeModal: () => {
    get().closeStrikeModal();
  },

  openStrikeModal: (locationId, defaultType = 'airstrike') => {
    if (locationId) soundEngine.play('war');
    set({
      strikeTargetLocationId: locationId,
      strikeDefaultType: defaultType,
      nukeTargetLocationId: defaultType === 'nuclear_strike' ? locationId : null,
    });
  },

  closeStrikeModal: () => {
    soundEngine.play('click');
    set({ strikeTargetLocationId: null, nukeTargetLocationId: null });
  },

  launchMilitaryStrike: (strikeType, targetLocationId, intensity = 1) => {
    soundEngine.play('battle');
    get().sendCommand({
      type: 'LAUNCH_MILITARY_STRIKE',
      strikeType,
      targetLocationId,
      intensity,
    });
    set({ strikeTargetLocationId: null, nukeTargetLocationId: null });
  },

  setArmyOrder: (armyId, order) => {
    soundEngine.play('march');
    get().sendCommand({ type: 'SET_ARMY_ORDER', armyId, order });
  },

  setMilitaryDoctrine: (doctrine) => {
    soundEngine.play('advance');
    get().sendCommand({ type: 'SET_MILITARY_DOCTRINE', doctrine });
  },

  produceOrdnance: (ordnanceType) => {
    soundEngine.play('build');
    get().sendCommand({ type: 'PRODUCE_ORDNANCE', ordnanceType });
  },

  launchNuke: (targetLocationId, warheadCount = 1) => {
    soundEngine.play('battle');
    get().sendCommand({ type: 'LAUNCH_NUKE', targetLocationId, warheadCount });
    set({ strikeTargetLocationId: null, nukeTargetLocationId: null });
  },

  buildNuclearWarhead: () => {
    soundEngine.play('build');
    get().sendCommand({ type: 'BUILD_NUCLEAR_WARHEAD' });
  },

  transitionGovernment: (targetGovernment) => {
    soundEngine.play('advance');
    get().sendCommand({ type: 'TRANSITION_GOVERNMENT', targetGovernment });
  },

  callElection: () => {
    soundEngine.play('page');
    get().sendCommand({ type: 'CALL_ELECTION' });
  },

  setPendingInvasionOrder: (order) => {
    set({ pendingInvasionOrder: order });
  },

  requestArmyMove: (armyId, targetLocationId) => {
    const { snapshot, sendCommand } = get();
    if (!snapshot) {
      soundEngine.play('march');
      sendCommand({ type: 'MOVE_ARMY', armyId, targetLocationId });
      return;
    }

    const playerCountryId = snapshot.playerCountryId;
    const player = snapshot.countries[playerCountryId];
    const targetLoc = snapshot.locations[targetLocationId];
    const ownerId = targetLoc?.ownerId ?? null;

    if (ownerId && ownerId !== playerCountryId && !targetLoc?.isSea) {
      const atWar = Object.values(snapshot.wars).some(
        (w) =>
          (w.attackers.includes(playerCountryId) && w.defenders.includes(ownerId)) ||
          (w.defenders.includes(playerCountryId) && w.attackers.includes(ownerId))
      );
      const hasAccess =
        Boolean(player?.militaryAccess?.includes(ownerId)) ||
        Boolean(player?.subjects?.includes(ownerId)) ||
        Boolean(player?.allies?.includes(ownerId)) ||
        player?.overlordId === ownerId;

      if (!atWar && !hasAccess) {
        soundEngine.play('war');
        set({
          pendingInvasionOrder: {
            armyId,
            targetLocationId,
            targetCountryId: ownerId,
          },
          declareWarTargetId: ownerId,
        });
        return;
      }
    }

    soundEngine.play('march');
    sendCommand({ type: 'MOVE_ARMY', armyId, targetLocationId });
  },

  confirmPendingInvasionAndMarch: () => {
    const order = get().pendingInvasionOrder;
    if (!order) return;
    soundEngine.play('march');
    get().sendCommand({
      type: 'MOVE_ARMY',
      armyId: order.armyId,
      targetLocationId: order.targetLocationId,
    });
    set({ pendingInvasionOrder: null, declareWarTargetId: null });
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
        activeBookmark: payload.state.bookmarkId ?? '1337',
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
          // Merge local + cloud achievements on sign-in
          if (cloudExt.syncUserAchievements) {
            const local = get().unlockedAchievements;
            const merged = { ...(user.unlockedAchievements ?? {}), ...local };
            void cloudExt
              .syncUserAchievements(user.uid, merged)
              .then((synced) => {
                persistLocalAchievements(synced);
                set({ unlockedAchievements: synced });
              })
              .catch(() => {
                // Keep local achievements if sync fails offline
              });
          } else if (user.unlockedAchievements) {
            const merged = { ...user.unlockedAchievements, ...get().unlockedAchievements };
            persistLocalAchievements(merged);
            set({ unlockedAchievements: merged });
          }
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
      await get().leaveMultiplayerRoom();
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
        activeBookmark: payload.state.bookmarkId ?? '1337',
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

  // --------------------------------------------------------------------------
  // Achievements Actions
  // --------------------------------------------------------------------------
  openAchievementsModal: () => {
    soundEngine.play('page');
    set({ achievementsModalOpen: true });
  },

  closeAchievementsModal: () => {
    soundEngine.play('click');
    set({ achievementsModalOpen: false });
  },

  unlockAchievement: (id, meta) => {
    const def = ACHIEVEMENTS_BY_ID[id];
    if (!def) return;
    const current = get().unlockedAchievements;
    if (current[id]) return;

    const entry: UnlockedAchievement = {
      id,
      unlockedAt: new Date().toISOString(),
      countryId: meta?.countryId,
      year: meta?.year,
    };
    const nextMap = { ...current, [id]: entry };
    persistLocalAchievements(nextMap);
    soundEngine.play('advance');

    set((state) => ({
      unlockedAchievements: nextMap,
      achievementToastQueue: [...state.achievementToastQueue, def],
    }));

    const user = get().cloudUser;
    if (user && cloudExt.syncUserAchievements) {
      void cloudExt.syncUserAchievements(user.uid, nextMap).catch(() => {});
    }

    // Auto-dismiss toast after 5 seconds
    setTimeout(() => {
      get().dismissAchievementToast(id);
    }, 5000);
  },

  dismissAchievementToast: (id) => {
    set((state) => ({
      achievementToastQueue: id
        ? state.achievementToastQueue.filter((a) => a.id !== id)
        : state.achievementToastQueue.slice(1),
    }));
  },

  // --------------------------------------------------------------------------
  // Multiplayer (Firestore Rooms) Actions
  // --------------------------------------------------------------------------
  openMultiplayerModal: () => {
    soundEngine.play('page');
    set({ multiplayerModalOpen: true, mpError: null });
    void get().refreshMultiplayerRooms();
  },

  closeMultiplayerModal: () => {
    soundEngine.play('click');
    set({ multiplayerModalOpen: false, mpError: null });
  },

  clearMultiplayerError: () => set({ mpError: null }),

  refreshMultiplayerRooms: async () => {
    if (!cloudExt.listPublicMultiplayerRooms) {
      set({ mpOpenRooms: [] });
      return;
    }
    set({ mpBusy: true, mpError: null });
    try {
      const rooms = await cloudExt.listPublicMultiplayerRooms();
      set({ mpOpenRooms: rooms, mpBusy: false });
    } catch (err) {
      set({ mpBusy: false, mpError: formatCloudError(err) });
    }
  },

  createMultiplayerRoom: async (opts) => {
    const user = get().cloudUser;
    if (!user) {
      set({ mpError: 'Sign in with your Royal Account first to host a Multiplayer Room.' });
      return null;
    }
    if (!cloudExt.createMultiplayerRoom) {
      set({ mpError: 'Multiplayer cloud service is not initialized yet.' });
      return null;
    }
    set({ mpBusy: true, mpError: null });
    try {
      cleanupMpSubscriptions();
      const room = await cloudExt.createMultiplayerRoom(user, opts);
      set({ mpRoom: room, mpChat: [], mpBusy: false });
      get().unlockAchievement('multiplayer_host');

      // Attach live room, chat, and host command-batch subscriptions
      if (cloudExt.subscribeToMultiplayerRoom) {
        mpRoomUnsubscribe = cloudExt.subscribeToMultiplayerRoom(room.code, (updated) => {
          set({ mpRoom: updated });
        });
      }
      if (cloudExt.subscribeToMultiplayerChat) {
        mpChatUnsubscribe = cloudExt.subscribeToMultiplayerChat(room.code, (msgs) => {
          set({ mpChat: msgs });
        });
      }
      if (cloudExt.subscribeToMultiplayerCommands) {
        mpCmdsUnsubscribe = cloudExt.subscribeToMultiplayerCommands(room.code, (cmds) => {
          const current = get().mpRoom;
          if (current?.code !== room.code || current.hostUid !== user.uid || current.status !== 'playing') return;
          const fresh = cmds.filter((c) =>
            !processedMpCmdIds.has(c.id) && current.players[c.uid]?.countryId === c.countryId &&
            c.uid !== user.uid && c.countryId !== current.players[user.uid]?.countryId);
          if (fresh.length === 0) return;
          for (const c of fresh) processedMpCmdIds.add(c.id);
          if (workerInstance) {
            workerInstance.postMessage({
              command: {
                type: 'APPLY_MULTIPLAYER_COMMANDS',
                commands: fresh.map((c) => ({
                  countryId: c.countryId,
                  command: c.command as SimCommand,
                })),
              },
            } satisfies MainToWorkerMessage);
          }
        });
      }

      return room;
    } catch (err) {
      set({ mpBusy: false, mpError: formatCloudError(err) });
      return null;
    }
  },

  joinMultiplayerRoom: async (code) => {
    const user = get().cloudUser;
    if (!user) {
      set({ mpError: 'Sign in with your Royal Account first to join a Multiplayer Room.' });
      return null;
    }
    if (!cloudExt.joinMultiplayerRoom) {
      set({ mpError: 'Multiplayer cloud service is not initialized yet.' });
      return null;
    }
    set({ mpBusy: true, mpError: null });
    try {
      cleanupMpSubscriptions();
      const normalized = code.trim().toUpperCase();
      const room = await cloudExt.joinMultiplayerRoom(normalized, user);
      set({ mpRoom: room, mpChat: [], mpBusy: false });
      get().unlockAchievement('multiplayer_host');

      if (cloudExt.subscribeToMultiplayerRoom) {
        mpRoomUnsubscribe = cloudExt.subscribeToMultiplayerRoom(room.code, (updated) => {
          const prevStatus = get().mpRoom?.status;
          set({ mpRoom: updated });
          // Auto-launch client into match when host transitions room -> playing
          if (updated && prevStatus === 'lobby' && updated.status === 'playing') {
            const myCountry =
              updated.players[user.uid]?.countryId ??
              START_BOOKMARKS_BY_ID[updated.bookmarkId]?.featuredCountryIds[0] ??
              'france';
            const mpCountryIds = Object.values(updated.players)
              .map((p) => p.countryId)
              .filter((c): c is string => Boolean(c));
            get().sendCommand({
              type: 'START_NEW_GAME',
              bookmarkId: updated.bookmarkId,
              seed: START_BOOKMARKS_BY_ID[updated.bookmarkId]?.year ?? 1337,
              playerCountryId: myCountry,
              multiplayerCountryIds: mpCountryIds,
            });
            set({
              phase: 'playing',
              activeBookmark: updated.bookmarkId,
              selectedCountryId: myCountry,
              multiplayerModalOpen: false,
            });
          }
        });
      }
      if (cloudExt.subscribeToMultiplayerChat) {
        mpChatUnsubscribe = cloudExt.subscribeToMultiplayerChat(room.code, (msgs) => {
          set({ mpChat: msgs });
        });
      }
      return room;
    } catch (err) {
      set({ mpBusy: false, mpError: formatCloudError(err) });
      return null;
    }
  },

  leaveMultiplayerRoom: async () => {
    const { mpRoom, cloudUser } = get();
    cleanupMpSubscriptions();
    set({ mpRoom: null, mpChat: [], mpError: null });
    if (mpRoom && cloudUser && cloudExt.leaveMultiplayerRoom) {
      try {
        await cloudExt.leaveMultiplayerRoom(mpRoom.code, cloudUser.uid);
      } catch {
        // Ignore leave errors if already disconnected
      }
    }
  },

  setMultiplayerCountry: async (countryId) => {
    const { mpRoom, cloudUser } = get();
    if (!mpRoom || !cloudUser || !cloudExt.updateMultiplayerPlayer) return;
    try {
      await cloudExt.updateMultiplayerPlayer(mpRoom.code, cloudUser.uid, { countryId });
    } catch (err) {
      set({ mpError: formatCloudError(err) });
    }
  },

  setMultiplayerReady: async (ready) => {
    const { mpRoom, cloudUser } = get();
    if (!mpRoom || !cloudUser || !cloudExt.updateMultiplayerPlayer) return;
    try {
      await cloudExt.updateMultiplayerPlayer(mpRoom.code, cloudUser.uid, { ready });
    } catch (err) {
      set({ mpError: formatCloudError(err) });
    }
  },

  startMultiplayerMatch: async () => {
    const { mpRoom, cloudUser } = get();
    if (!mpRoom || !cloudUser || mpRoom.hostUid !== cloudUser.uid) return;
    if (!cloudExt.startMultiplayerRoom) return;
    set({ mpBusy: true, mpError: null });
    try {
      await cloudExt.startMultiplayerRoom(mpRoom.code, cloudUser.uid);
      const myCountry =
        mpRoom.players[cloudUser.uid]?.countryId ??
        START_BOOKMARKS_BY_ID[mpRoom.bookmarkId]?.featuredCountryIds[0] ??
        'france';
      const mpCountryIds = Object.values(mpRoom.players)
        .map((p) => p.countryId)
        .filter((c): c is string => Boolean(c));
      if (workerInstance) {
        workerInstance.postMessage({
          command: {
            type: 'START_NEW_GAME',
            bookmarkId: mpRoom.bookmarkId,
            seed: START_BOOKMARKS_BY_ID[mpRoom.bookmarkId]?.year ?? 1337,
            playerCountryId: myCountry,
            multiplayerCountryIds: mpCountryIds,
          },
        } satisfies MainToWorkerMessage);
      }
      soundEngine.play('peace');
      set({
        phase: 'playing',
        activeBookmark: mpRoom.bookmarkId,
        selectedCountryId: myCountry,
        multiplayerModalOpen: false,
        mpBusy: false,
      });
    } catch (err) {
      set({ mpBusy: false, mpError: formatCloudError(err) });
    }
  },

  sendMultiplayerChat: async (text) => {
    const trimmed = text.trim();
    const { mpRoom, cloudUser } = get();
    if (!trimmed || !mpRoom || !cloudUser || !cloudExt.sendMultiplayerChat) return;
    try {
      await cloudExt.sendMultiplayerChat(mpRoom.code, {
        uid: cloudUser.uid,
        senderName: cloudUser.displayName ?? cloudUser.email ?? 'Sovereign',
        countryId: mpRoom.players[cloudUser.uid]?.countryId ?? null,
        text: trimmed.slice(0, 300),
      });
    } catch (err) {
      set({ mpError: formatCloudError(err) });
    }
  },
}));

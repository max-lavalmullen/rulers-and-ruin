// ============================================================================
// Master Rulers & Ruin Storybook GameHUD Overlay
// Mounts over the interactive 3D Earth & Solaris Space canvas in App.tsx
// ============================================================================

import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Compass, X } from 'lucide-react';
import { MAP_MODES } from '../shared/constants';
import type { SimSpeed } from '../shared/types';
import { isUserAllowedInCurrentEnv } from '../cloud';
import { useGameStore } from '../store/gameStore';
import { AuthGateScreen } from './AuthGateScreen';
import { TitleAndLobby } from './TitleAndLobby';
import { TopBar } from './TopBar';
import { LeftNavAndDrawer } from './LeftNavAndDrawer';
import { LocationInspector } from './LocationInspector';
import { Outliner } from './Outliner';
import { MapModeBar } from './MapModeBar';
import { EventModal } from './EventModal';
import { PeaceTreatyModal } from './PeaceTreatyModal';
import { DeclareWarModal } from './DeclareWarModal';
import { AuthAndCloudModal } from './AuthAndCloudModal';
import { AchievementsModal, AchievementToast } from './AchievementsModal';
import { MultiplayerChatWidget, MultiplayerModal } from './MultiplayerModal';
import { VictoryModal } from './VictoryModal';
import { FlagShield } from './CuteIcons';
import { formatPop, titleCase } from './formatters';

export const GameHUD: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const cloudUser = useGameStore((s) => s.cloudUser);
  const snapshot = useGameStore((s) => s.snapshot);
  const viewLayer = useGameStore((s) => s.viewLayer);
  const hoveredLocationId = useGameStore((s) => s.hoveredLocationId);
  const activeDrawer = useGameStore((s) => s.activeDrawer);
  const saveStatusMessage = useGameStore((s) => s.saveStatusMessage);
  const error = useGameStore((s) => s.error);
  const clearError = useGameStore((s) => s.clearError);
  const sendCommand = useGameStore((s) => s.sendCommand);
  const setMapMode = useGameStore((s) => s.setMapMode);
  const setViewLayer = useGameStore((s) => s.setViewLayer);
  const setActiveDrawer = useGameStore((s) => s.setActiveDrawer);
  const selectLocation = useGameStore((s) => s.selectLocation);
  const selectArmy = useGameStore((s) => s.selectArmy);
  const selectNavy = useGameStore((s) => s.selectNavy);
  const openPeaceModal = useGameStore((s) => s.openPeaceModal);
  const closeDeclareWarModal = useGameStore((s) => s.closeDeclareWarModal);
  const closeAuthModal = useGameStore((s) => s.closeAuthModal);
  const closeAchievementsModal = useGameStore((s) => s.closeAchievementsModal);
  const closeMultiplayerModal = useGameStore((s) => s.closeMultiplayerModal);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const st = useGameStore.getState();
        if (st.authModalOpen) {
          closeAuthModal();
          return;
        }
        if (st.achievementsModalOpen) {
          closeAchievementsModal();
          return;
        }
        if (st.multiplayerModalOpen) {
          closeMultiplayerModal();
          return;
        }
        if (st.declareWarTargetId) {
          closeDeclareWarModal();
          return;
        }
        if (phase !== 'playing') return;
        if (st.peaceModalWarId) {
          openPeaceModal(null);
        } else if (st.activeDrawer) {
          setActiveDrawer(null);
        } else if (st.selectedArmyId || st.selectedNavyId) {
          selectArmy(null);
          selectNavy(null);
        } else if (st.selectedLocationId) {
          selectLocation(null);
        }
        return;
      }

      if (phase !== 'playing' || !cloudUser) return;
      const st = useGameStore.getState();
      if (
        st.authModalOpen ||
        st.achievementsModalOpen ||
        st.multiplayerModalOpen ||
        st.declareWarTargetId ||
        st.peaceModalWarId
      ) {
        return;
      }

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        sendCommand({ type: 'TOGGLE_PAUSE' });
        return;
      }

      if (e.key === '+' || e.key === ']') {
        const cur = st.snapshot?.speed ?? 2;
        const next = Math.min(5, cur + 1) as SimSpeed;
        sendCommand({ type: 'SET_SPEED', speed: next });
        return;
      }

      if (e.key === '[') {
        const cur = st.snapshot?.speed ?? 2;
        const next = Math.max(1, cur - 1) as SimSpeed;
        sendCommand({ type: 'SET_SPEED', speed: next });
        return;
      }

      // 18 MapMode hotkeys (1..9, 0, -, =, q, w, e, r, t, y)
      const lowerKey = e.key.toLowerCase();
      const modeMatch = MAP_MODES.find((m) => m.shortcut === lowerKey);
      if (modeMatch) {
        if (modeMatch.id === 'space') {
          setViewLayer('space');
        } else if (st.viewLayer !== 'earth') {
          setViewLayer('earth');
        }
        setMapMode(modeMatch.id);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    phase,
    cloudUser,
    sendCommand,
    setMapMode,
    setViewLayer,
    setActiveDrawer,
    selectLocation,
    selectArmy,
    selectNavy,
    openPeaceModal,
    closeDeclareWarModal,
    closeAuthModal,
    closeAchievementsModal,
    closeMultiplayerModal,
  ]);

  const hoveredLoc =
    hoveredLocationId && snapshot ? snapshot.locations[hoveredLocationId] : null;
  const hoveredOwner =
    hoveredLoc?.ownerId && snapshot ? snapshot.countries[hoveredLoc.ownerId] : null;

  const isAuthenticated = Boolean(cloudUser) && isUserAllowedInCurrentEnv(cloudUser);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none">
      {/* Loading Screen */}
      {phase === 'loading' && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#cbe8f5]/80 backdrop-blur-xs">
          <div className="parchment-panel animate-cozy-pop flex flex-col items-center gap-3 px-8 py-6 text-center">
            <div className="animate-cozy-float flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#4a3525] bg-gradient-to-b from-[#fad06b] to-[#e09e2d] shadow-md">
              <Compass className="h-8 w-8 text-[#4a3525]" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-[#4a3525]">
                Rulers &amp; Ruin
              </h1>
              <p className="mt-1 text-xs font-bold text-[#755841]">
                Sculpting all 6 Continents, 7 Eras &amp; the Solaris Cosmos...
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Login / Sign-Up Gate over the live animated 3D map */}
      {phase !== 'loading' && !isAuthenticated && <AuthGateScreen />}

      {/* 7-Era & 6-Continent Lobby Picker (authenticated) */}
      {phase === 'lobby' && isAuthenticated && <TitleAndLobby />}

      {/* Active Campaign HUD (authenticated) */}
      {phase === 'playing' && isAuthenticated && (
        <>
          <TopBar />
          <LeftNavAndDrawer />
          {!activeDrawer && viewLayer === 'earth' && <LocationInspector />}
          <Outliner />
          <MapModeBar />
          <MultiplayerChatWidget />
          <EventModal />
          <DeclareWarModal />
          <PeaceTreatyModal />
          <VictoryModal />
        </>
      )}

      {/* Shared Modals (Lobby + Playing once signed in) */}
      {isAuthenticated && (
        <>
          <AuthAndCloudModal />
          <AchievementsModal />
          <MultiplayerModal />
          <AchievementToast />
        </>
      )}

      {/* Hovered Location Quick Tooltip Pill (Earth view only) */}
      {hoveredLoc && phase !== 'loading' && isAuthenticated && viewLayer === 'earth' && (
        <div className="pointer-events-none fixed top-[68px] left-1/2 z-10 -translate-x-1/2">
          <div className="parchment-panel flex items-center gap-2 px-3 py-1 text-xs font-bold">
            {hoveredOwner && <FlagShield flag={hoveredOwner.flag} size={20} />}
            <span className="font-display text-[#4a3525]">{hoveredLoc.name}</span>
            {hoveredOwner && (
              <span className="text-[#755841]">({hoveredOwner.name})</span>
            )}
            {!hoveredLoc.isSea && (
              <span className="rounded-md bg-[#f4e4c1] px-1.5 py-0.5 text-[10px] text-[#5e4430]">
                {titleCase(hoveredLoc.terrain)} · {formatPop(hoveredLoc.totalPopulation)} pops
                {hoveredOwner ? ` · Ctrl ${Math.round(hoveredLoc.control)}%` : ' · Frontier'}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Save Status Toast */}
      {saveStatusMessage && (
        <div className="pointer-events-auto fixed bottom-24 left-1/2 z-50 -translate-x-1/2">
          <div className="parchment-panel animate-cozy-pop flex items-center gap-2 border-[#3c8753] bg-[#eaf8ee] px-4 py-2 text-xs font-extrabold text-[#2c6b3d]">
            <CheckCircle2 className="h-4 w-4" />
            {saveStatusMessage}
          </div>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div className="pointer-events-auto fixed bottom-4 left-1/2 z-50 -translate-x-1/2">
          <div className="parchment-panel animate-cozy-pop flex items-center gap-2.5 border-[#cc4b41] bg-[#fdebe8] px-4 py-2 text-xs font-bold text-[#9c3228]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
            <button
              onClick={clearError}
              className="rounded-md border border-[#9c3228] bg-white px-1.5 py-0.5 text-[10px]"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Master EU5 Storybook GameHUD Overlay
// Mounts over the interactive 3D WebGPU/WebGL2 diorama canvas in App.tsx
// ============================================================================

import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Compass, X } from 'lucide-react';
import { MAP_MODES } from '../shared/constants';
import type { SimSpeed } from '../shared/types';
import { useGameStore } from '../store/gameStore';
import { TitleAndLobby } from './TitleAndLobby';
import { TopBar } from './TopBar';
import { LeftNavAndDrawer } from './LeftNavAndDrawer';
import { LocationInspector } from './LocationInspector';
import { Outliner } from './Outliner';
import { MapModeBar } from './MapModeBar';
import { EventModal } from './EventModal';
import { PeaceTreatyModal } from './PeaceTreatyModal';
import { AuthAndCloudModal } from './AuthAndCloudModal';
import { FlagShield } from './CuteIcons';
import { formatPop, titleCase } from './formatters';

export const GameHUD: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const snapshot = useGameStore((s) => s.snapshot);
  const hoveredLocationId = useGameStore((s) => s.hoveredLocationId);
  const activeDrawer = useGameStore((s) => s.activeDrawer);
  const saveStatusMessage = useGameStore((s) => s.saveStatusMessage);
  const error = useGameStore((s) => s.error);
  const clearError = useGameStore((s) => s.clearError);
  const sendCommand = useGameStore((s) => s.sendCommand);
  const setMapMode = useGameStore((s) => s.setMapMode);
  const setActiveDrawer = useGameStore((s) => s.setActiveDrawer);
  const selectLocation = useGameStore((s) => s.selectLocation);
  const selectArmy = useGameStore((s) => s.selectArmy);
  const selectNavy = useGameStore((s) => s.selectNavy);
  const openPeaceModal = useGameStore((s) => s.openPeaceModal);
  const closeAuthModal = useGameStore((s) => s.closeAuthModal);

  // Global keyboard shortcuts (Escape works in lobby + playing; gameplay hotkeys in playing)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const st = useGameStore.getState();
        if (st.authModalOpen) {
          closeAuthModal();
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

      if (phase !== 'playing') return;
      if (useGameStore.getState().authModalOpen) return;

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
        const cur = useGameStore.getState().snapshot?.speed ?? 2;
        const next = Math.min(5, cur + 1) as SimSpeed;
        sendCommand({ type: 'SET_SPEED', speed: next });
        return;
      }

      if (e.key === '[') {
        const cur = useGameStore.getState().snapshot?.speed ?? 2;
        const next = Math.max(1, cur - 1) as SimSpeed;
        sendCommand({ type: 'SET_SPEED', speed: next });
        return;
      }

      // MapMode hotkeys 1..9, 0, -, =
      const modeMatch = MAP_MODES.find((m) => m.shortcut === e.key);
      if (modeMatch) {
        setMapMode(modeMatch.id);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [phase, sendCommand, setMapMode, setActiveDrawer, selectLocation, selectArmy, selectNavy, openPeaceModal, closeAuthModal]);

  const hoveredLoc =
    hoveredLocationId && snapshot ? snapshot.locations[hoveredLocationId] : null;
  const hoveredOwner =
    hoveredLoc?.ownerId && snapshot ? snapshot.countries[hoveredLoc.ownerId] : null;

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
                Sculpting the 1337 Old World Diorama & waking the Chronicles...
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 1337 Lobby Picker */}
      {phase === 'lobby' && <TitleAndLobby />}

      {/* Active Campaign HUD */}
      {phase === 'playing' && (
        <>
          <TopBar />
          <LeftNavAndDrawer />
          {!activeDrawer && <LocationInspector />}
          <Outliner />
          <MapModeBar />
          <EventModal />
          <PeaceTreatyModal />
        </>
      )}

      {/* Auth, Linked Logins & Google Cloud Saves Modal (Lobby + Playing) */}
      <AuthAndCloudModal />

      {/* Hovered Location Quick Tooltip Pill (top-center below TopBar) */}
      {hoveredLoc && phase !== 'loading' && (
        <div className="pointer-events-none fixed top-[68px] left-1/2 z-10 -translate-x-1/2">
          <div className="parchment-panel flex items-center gap-2 px-3 py-1 text-xs font-bold">
            {hoveredOwner && <FlagShield flag={hoveredOwner.flag} size={20} />}
            <span className="font-display text-[#4a3525]">{hoveredLoc.name}</span>
            {hoveredOwner && (
              <span className="text-[#755841]">({hoveredOwner.name})</span>
            )}
            {!hoveredLoc.isSea && (
              <span className="rounded-md bg-[#f4e4c1] px-1.5 py-0.5 text-[10px] text-[#5e4430]">
                {titleCase(hoveredLoc.terrain)} · {formatPop(hoveredLoc.totalPopulation)} pops · Ctrl {Math.round(hoveredLoc.control)}%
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

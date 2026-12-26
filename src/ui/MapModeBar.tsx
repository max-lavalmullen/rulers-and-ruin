// ============================================================================
// Bottom-Right 18 EU5 + Global/Space MapMode Bar + Quick Legend + Camera Reset
// ============================================================================

import React from 'react';
import { LocateFixed } from 'lucide-react';
import { MAP_MODES } from '../shared/constants';
import type { MapMode } from '../shared/types';
import { useGameStore } from '../store/gameStore';
import { MapModeIcon } from './CuteIcons';

const MAPMODE_LEGENDS: Record<MapMode, Array<{ color: string; label: string }>> = {
  political: [
    { color: '#e07a5f', label: 'Sovereign Realms' },
    { color: '#f7cf6d', label: 'Capitals & Borders' },
  ],
  terrain: [
    { color: '#d8db7c', label: 'Farmlands' },
    { color: '#5f9e64', label: 'Forest' },
    { color: '#b5aba0', label: 'Mountains' },
    { color: '#ebd094', label: 'Desert' },
  ],
  markets: [
    { color: '#e3a83b', label: 'Market Zones' },
    { color: '#fff8e7', label: 'Trade Arcs' },
  ],
  control: [
    { color: '#4f9e66', label: 'High (75%+)' },
    { color: '#f4c152', label: 'Medium (40%)' },
    { color: '#d95d52', label: 'Low (<25%)' },
  ],
  population: [
    { color: '#f7e5c8', label: 'Sparse' },
    { color: '#e0895c', label: 'Town' },
    { color: '#b53c64', label: 'Metropolis' },
  ],
  religion: [
    { color: '#e8c456', label: 'Catholic' },
    { color: '#9c6ec4', label: 'Orthodox' },
    { color: '#52a367', label: 'Sunni' },
  ],
  culture: [{ color: '#5b8ec9', label: 'Dominant Local Culture' }],
  diplomacy: [
    { color: '#4f9e66', label: 'Owned' },
    { color: '#4c9cc4', label: 'Allies' },
    { color: '#d95d52', label: 'At War' },
    { color: '#9b6bc2', label: 'Subjects' },
  ],
  goods: [
    { color: '#f4ca5c', label: 'Food' },
    { color: '#96a3b0', label: 'Metals' },
    { color: '#e56b8c', label: 'Luxuries' },
  ],
  food: [
    { color: '#6cb85c', label: 'Surplus' },
    { color: '#f4c152', label: 'Balanced' },
    { color: '#d95d52', label: 'Shortage' },
  ],
  forts: [
    { color: '#7a8a99', label: 'Fortified' },
    { color: '#d9a438', label: 'Citadel' },
  ],
  disease: [
    { color: '#c8e6c9', label: 'Healthy' },
    { color: '#9b6bc2', label: 'Outbreak' },
    { color: '#5a237a', label: 'Black Death' },
  ],
  colonization: [
    { color: '#53b89a', label: 'Colonizable Frontier' },
    { color: '#f7cf6d', label: 'Active Colony' },
  ],
  institutions: [
    { color: '#6b86e0', label: 'Embraced / High Spread' },
    { color: '#f4e4c1', label: 'Unreached' },
  ],
  prosperity: [
    { color: '#4f9e66', label: 'Prospering' },
    { color: '#d95d52', label: 'Devastated' },
  ],
  maritime: [
    { color: '#3b95c4', label: 'Strong Sea Control' },
    { color: '#9bd2ea', label: 'Open Waters' },
  ],
  great_powers: [
    { color: '#d65a72', label: 'Top 8 Great Powers' },
    { color: '#f7cf6d', label: '#1 Hegemon' },
  ],
  space: [
    { color: '#7c5be8', label: 'Solaris Systems' },
    { color: '#f7cf6d', label: 'Dyson Rings & Fleets' },
  ],
};

export const MapModeBar: React.FC = () => {
  const mapMode = useGameStore((s) => s.mapMode);
  const viewLayer = useGameStore((s) => s.viewLayer);
  const setMapMode = useGameStore((s) => s.setMapMode);
  const setViewLayer = useGameStore((s) => s.setViewLayer);
  const snapshot = useGameStore((s) => s.snapshot);
  const focusLocation = useGameStore((s) => s.focusLocation);

  const effectiveMode: MapMode = viewLayer === 'space' ? 'space' : mapMode;
  const activeMeta =
    MAP_MODES.find((m) => m.id === effectiveMode) ?? MAP_MODES[0];
  const legend = MAPMODE_LEGENDS[effectiveMode];

  const handleSelectMode = (mode: MapMode) => {
    if (mode === 'space') {
      setViewLayer('space');
      setMapMode('space');
    } else {
      if (viewLayer !== 'earth') setViewLayer('earth');
      setMapMode(mode);
    }
  };

  const handleResetCamera = () => {
    if (viewLayer !== 'earth') setViewLayer('earth');
    if (!snapshot) return;
    const player = snapshot.countries[snapshot.playerCountryId];
    if (player?.capitalLocationId) {
      focusLocation(player.capitalLocationId);
    }
  };

  return (
    <div className="pointer-events-none fixed right-3 bottom-3 z-20 flex flex-col items-end gap-1.5">
      {/* Quick Contextual Legend Pill */}
      <div className="pointer-events-auto parchment-panel flex items-center gap-2.5 px-3 py-1 text-[11px] font-bold">
        <span className="font-display text-xs text-[#4a3525]">
          {activeMeta.label}:
        </span>
        <span className="hidden text-[#755841] md:inline">
          {activeMeta.description}
        </span>
        <div className="flex items-center gap-2">
          {legend.map((item) => (
            <span key={item.label} className="flex items-center gap-1 text-[#5e4430]">
              <span
                className="h-2.5 w-2.5 rounded-full border border-[#4a3525]"
                style={{ backgroundColor: item.color }}
              />
              {item.label}
            </span>
          ))}
        </div>
        <button
          onClick={handleResetCamera}
          className="storybook-btn px-2 py-0.5 text-[11px]"
          title="Center Camera on Capital"
        >
          <LocateFixed className="h-3.5 w-3.5" />
          Capital
        </button>
      </div>

      {/* 18 MapMode Pills (Clean 9 × 2 Grid) */}
      <div className="pointer-events-auto parchment-panel grid grid-cols-6 gap-1 p-1.5 sm:grid-cols-9">
        {MAP_MODES.map((m) => {
          const active = effectiveMode === m.id;
          return (
            <button
              key={m.id}
              onClick={() => handleSelectMode(m.id)}
              title={`${m.label} (${m.shortcut.toUpperCase()}) — ${m.description}`}
              className={`group relative flex flex-col items-center justify-center rounded-xl border-2 px-2 py-1 transition-all ${
                active
                  ? 'border-[#4a3525] bg-[#fce3a4] shadow-[0_2px_0_#4a3525] -translate-y-0.5'
                  : 'border-transparent bg-[#fffcf3] hover:border-[#cbb28b] hover:bg-[#fdf5e2]'
              }`}
            >
              <MapModeIcon mode={m.id} size={17} />
              <span className="mt-0.5 max-w-[54px] truncate text-[9px] font-extrabold leading-none text-[#4a3525]">
                {m.label}
              </span>
              <span className="absolute top-0.5 right-1 text-[7.5px] font-bold uppercase text-[#9c8268]">
                {m.shortcut}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

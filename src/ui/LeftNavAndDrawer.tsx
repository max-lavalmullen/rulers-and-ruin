// ============================================================================
// Left Navigation Rail & Cozy Slide-Out EU5 Management Drawer
// ============================================================================

import React from 'react';
import {
  Coins,
  Crown,
  Flame,
  FlaskConical,
  Handshake,
  Orbit,
  Store,
  Swords,
  Users,
  X,
} from 'lucide-react';
import { getGovernmentDef } from '../shared/constants';
import { useGameStore, type DrawerTab } from '../store/gameStore';
import { GovernmentPanel } from './panels/GovernmentPanel';
import { EconomyPanel } from './panels/EconomyPanel';
import { MarketsPanel } from './panels/MarketsPanel';
import { MilitaryPanel } from './panels/MilitaryPanel';
import { DiplomacyPanel } from './panels/DiplomacyPanel';
import { AdvancesPanel } from './panels/AdvancesPanel';
import { DemographicsPanel } from './panels/DemographicsPanel';
import { SituationsPanel } from './panels/SituationsPanel';
import { SpacePanel } from './panels/SpacePanel';

interface NavTabItem {
  id: DrawerTab;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
  accent: string;
}

const NAV_TABS: NavTabItem[] = [
  { id: 'government', label: 'Government & Court', shortLabel: 'Gov', icon: Crown, accent: '#e5a93c' },
  { id: 'economy', label: 'Economy & Builder', shortLabel: 'Econ', icon: Coins, accent: '#c9883c' },
  { id: 'markets', label: 'Markets & Trade', shortLabel: 'Trade', icon: Store, accent: '#3f9996' },
  { id: 'military', label: 'Military & Navies', shortLabel: 'Army', icon: Swords, accent: '#d95d52' },
  { id: 'diplomacy', label: 'Diplomacy & IOs', shortLabel: 'Diplo', icon: Handshake, accent: '#4c9cc4' },
  { id: 'advances', label: 'Advances & Ages', shortLabel: 'Tech', icon: FlaskConical, accent: '#9167b8' },
  { id: 'demographics', label: 'Pops & Culture', shortLabel: 'Pops', icon: Users, accent: '#5f9e64' },
  { id: 'situations', label: 'World Situations', shortLabel: 'Crisis', icon: Flame, accent: '#d97757' },
  { id: 'space', label: 'Solaris & Singularity', shortLabel: 'Space', icon: Orbit, accent: '#7c5be8' },
];

export const LeftNavAndDrawer: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const activeDrawer = useGameStore((s) => s.activeDrawer);
  const toggleDrawer = useGameStore((s) => s.toggleDrawer);
  const setActiveDrawer = useGameStore((s) => s.setActiveDrawer);

  if (!snapshot) return null;
  const playerId = snapshot.playerCountryId;
  const player = snapshot.countries[playerId];
  if (!player) return null;

  const myWarsCount = Object.values(snapshot.wars).filter(
    (w) => w.attackers.includes(playerId) || w.defenders.includes(playerId)
  ).length;
  const activeSituationsCount = Object.values(snapshot.situations).filter(
    (s) => s.active
  ).length;
  const needsResearch = !player.activeResearchId;
  const parliamentReady =
    player.parliament.inSession || player.parliament.cooldownMonths === 0;

  const getBadge = (id: DrawerTab): string | null => {
    if (id === 'diplomacy' && myWarsCount > 0) return String(myWarsCount);
    if (id === 'situations' && activeSituationsCount > 0) return String(activeSituationsCount);
    if (id === 'advances' && needsResearch) return '!';
    if (id === 'government' && parliamentReady) return '★';
    if (id === 'space' && snapshot.spaceUnlocked) return '✦';
    return null;
  };

  const govDef = getGovernmentDef(player.governmentType);
  const isModernEra =
    govDef.eraTier === 'modern' || govDef.eraTier === 'future' || snapshot.date.year >= 1900;

  const getTabLabel = (tab: NavTabItem): string => {
    if (tab.id === 'government') {
      return isModernEra ? 'Government & State' : 'Government & Court';
    }
    if (tab.id === 'military') {
      return isModernEra ? 'Military & Joint Ops' : 'Military & Navies';
    }
    return tab.label;
  };

  const activeMeta = NAV_TABS.find((t) => t.id === activeDrawer);

  return (
    <>
      {/* Left Vertical Cozy Icon Rail */}
      <nav
        aria-label="Realm Management"
        className="pointer-events-auto parchment-panel fixed top-[68px] left-3 z-20 flex w-[56px] flex-col items-center gap-1.5 p-1.5"
      >
        {NAV_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeDrawer === tab.id;
          const badge = getBadge(tab.id);

          return (
            <button
              key={tab.id}
              onClick={() => toggleDrawer(tab.id)}
              title={getTabLabel(tab)}
              className={`relative flex w-full flex-col items-center justify-center rounded-xl border-2 py-1.5 transition-all ${
                active
                  ? 'border-[#4a3525] bg-[#fce3a4] shadow-[0_2px_0_#4a3525]'
                  : 'border-transparent bg-[#fffcf3] hover:border-[#cbb28b] hover:bg-[#fdf5e2]'
              }`}
            >
              <span
                className="flex h-6 w-6 items-center justify-center rounded-lg text-white shadow-xs"
                style={{ backgroundColor: tab.accent }}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <span className="mt-0.5 text-[9px] font-extrabold leading-none text-[#4a3525]">
                {tab.shortLabel}
              </span>
              {badge && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full border border-[#4a3525] bg-[#d95d52] px-1 text-[9px] font-extrabold text-white">
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Slide-Out Parchment Drawer */}
      {activeDrawer && activeMeta && (
        <aside className="pointer-events-auto parchment-panel animate-cozy-pop fixed top-[68px] bottom-3 left-[76px] z-30 flex w-[410px] max-w-[calc(100vw-92px)] flex-col overflow-hidden">
          <div className="ribbon-header flex items-center justify-between px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span
                className="flex h-7 w-7 items-center justify-center rounded-xl border-2 border-[#4a3525] text-white"
                style={{ backgroundColor: activeMeta.accent }}
              >
                <activeMeta.icon className="h-4 w-4" />
              </span>
              <h2 className="font-display text-base font-bold text-[#3d2410]">
                {getTabLabel(activeMeta)}
              </h2>
            </div>
            <button
              onClick={() => setActiveDrawer(null)}
              className="rounded-lg border-2 border-[#4a3525] bg-[#fff8e7] p-1 hover:bg-[#f7cf6d]"
              title="Close Drawer (Esc)"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div key={activeDrawer} className="flex-1 overflow-y-auto p-3">
            {activeDrawer === 'government' && <GovernmentPanel />}
            {activeDrawer === 'economy' && <EconomyPanel />}
            {activeDrawer === 'markets' && <MarketsPanel />}
            {activeDrawer === 'military' && <MilitaryPanel />}
            {activeDrawer === 'diplomacy' && <DiplomacyPanel />}
            {activeDrawer === 'advances' && <AdvancesPanel />}
            {activeDrawer === 'demographics' && <DemographicsPanel />}
            {activeDrawer === 'situations' && <SituationsPanel />}
            {activeDrawer === 'space' && <SpacePanel />}
          </div>
        </aside>
      )}
    </>
  );
};

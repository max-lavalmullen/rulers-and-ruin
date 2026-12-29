// ============================================================================
// Collapsible Right-Side EU5 Outliner
// Armies, Navies, Sieges, Wars, Constructions, Cabinet Tasks & Alerts
// ============================================================================

import React, { useState } from 'react';
import {
  Anchor,
  Bell,
  ChevronDown,
  ChevronRight,
  Flame,
  Hammer,
  List,
  Shield,
  Swords,
  UserCheck,
} from 'lucide-react';
import { CABINET_MISSIONS } from '../shared/constants';
import { useGameStore } from '../store/gameStore';
import { PortraitAvatar } from './PortraitAvatar';
import { formatPop, getArmyStrength, getShipCount } from './formatters';

export const Outliner: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const worldStatic = useGameStore((s) => s.worldStatic);
  const selectedArmyId = useGameStore((s) => s.selectedArmyId);
  const selectedNavyId = useGameStore((s) => s.selectedNavyId);
  const selectArmy = useGameStore((s) => s.selectArmy);
  const selectNavy = useGameStore((s) => s.selectNavy);
  const selectLocation = useGameStore((s) => s.selectLocation);
  const focusLocation = useGameStore((s) => s.focusLocation);
  const setActiveDrawer = useGameStore((s) => s.setActiveDrawer);
  const openPeaceModal = useGameStore((s) => s.openPeaceModal);

  const [collapsed, setCollapsed] = useState(false);

  if (!snapshot || !worldStatic) return null;
  const playerId = snapshot.playerCountryId;
  const player = snapshot.countries[playerId];
  if (!player) return null;

  const myArmies = Object.values(snapshot.armies).filter((a) => a.ownerId === playerId);
  const myNavies = Object.values(snapshot.navies).filter((n) => n.ownerId === playerId);
  const myWars = Object.values(snapshot.wars).filter(
    (w) => w.attackers.includes(playerId) || w.defenders.includes(playerId)
  );
  const mySieges = Object.values(snapshot.sieges).filter(
    (s) => s.besiegerCountryId === playerId || s.defenderCountryId === playerId
  );
  const myBattles = Object.values(snapshot.battles).filter(
    (b) => b.attackerCountryId === playerId || b.defenderCountryId === playerId
  );
  const myConstructions = Object.values(snapshot.locations)
    .filter((l) => l.ownerId === playerId && l.constructionQueue.length > 0)
    .flatMap((l) =>
      l.constructionQueue.map((c) => ({
        ...c,
        locationName: l.name,
        buildingName: worldStatic.buildings[c.buildingId]?.name ?? c.buildingId,
      }))
    );
  const activeCabinet = player.cabinet.filter((c) => c.mission !== null);
  const recentAlerts = snapshot.notifications.slice(-4).reverse();

  if (collapsed) {
    return (
      <button
        onClick={() => setCollapsed(false)}
        className="pointer-events-auto storybook-btn fixed top-[68px] right-3 z-20 px-3 py-1.5 text-xs"
      >
        <List className="h-4 w-4" />
        Outliner
      </button>
    );
  }

  return (
    <aside className="pointer-events-auto parchment-panel fixed top-[68px] right-3 z-20 flex max-h-[calc(100vh-200px)] w-[248px] flex-col overflow-hidden">
      <div className="ribbon-header flex items-center justify-between px-3 py-1.5">
        <span className="flex items-center gap-1.5 font-display text-xs font-bold">
          <List className="h-3.5 w-3.5" />
          Realm Outliner
        </span>
        <button
          onClick={() => setCollapsed(true)}
          className="rounded-md border border-[#4a3525] bg-[#fff8e7] p-0.5 hover:bg-[#f7cf6d]"
          title="Collapse Outliner"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-2 text-xs">
        {/* Active Wars */}
        {myWars.length > 0 && (
          <OutlinerSection icon={<Swords className="h-3.5 w-3.5 text-[#cc4b41]" />} title="Active Wars" count={myWars.length}>
            {myWars.map((war) => {
              const isAttacker = war.attackers.includes(playerId);
              const myScore = Math.round(isAttacker ? war.warScore : -war.warScore);
              return (
                <button
                  key={war.id}
                  onClick={() => openPeaceModal(war.id)}
                  className="flex w-full items-center justify-between rounded-lg border border-[#e3cfa6] bg-[#fffcf3] px-2 py-1 text-left hover:border-[#4a3525]"
                >
                  <span className="truncate font-bold text-[#4a3525]">{war.name}</span>
                  <span
                    className={`ml-1 shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                      myScore >= 0 ? 'bg-[#d9f2df] text-[#2f7543]' : 'bg-[#fde4e1] text-[#a83228]'
                    }`}
                  >
                    {myScore > 0 ? `+${myScore}%` : `${myScore}%`}
                  </span>
                </button>
              );
            })}
          </OutlinerSection>
        )}

        {/* Active Battles & Sieges */}
        {(myBattles.length > 0 || mySieges.length > 0) && (
          <OutlinerSection
            icon={<Flame className="h-3.5 w-3.5 text-[#d97757]" />}
            title="Battles & Sieges"
            count={myBattles.length + mySieges.length}
          >
            {myBattles.map((b) => {
              const loc = snapshot.locations[b.locationId];
              return (
                <button
                  key={b.id}
                  onClick={() => {
                    selectLocation(b.locationId);
                    focusLocation(b.locationId);
                  }}
                  className="flex w-full items-center justify-between rounded-lg border border-[#d95d52] bg-[#fdebe8] px-2 py-1 text-left"
                >
                  <span className="truncate font-bold text-[#9c3228]">
                    Battle: {loc?.name ?? b.locationId}
                  </span>
                  <span className="text-[10px] font-extrabold text-[#9c3228]">
                    Day {b.dayCount}
                  </span>
                </button>
              );
            })}
            {mySieges.map((s) => {
              const loc = snapshot.locations[s.locationId];
              return (
                <button
                  key={s.id}
                  onClick={() => {
                    selectLocation(s.locationId);
                    focusLocation(s.locationId);
                  }}
                  className="flex w-full items-center justify-between rounded-lg border border-[#e3cfa6] bg-[#fffcf3] px-2 py-1 text-left hover:border-[#4a3525]"
                >
                  <span className="truncate font-semibold text-[#4a3525]">
                    Siege: {loc?.name ?? s.locationId}
                  </span>
                  <span className="text-[10px] font-extrabold text-[#b57b1d]">
                    {Math.round(s.progress)}%
                  </span>
                </button>
              );
            })}
          </OutlinerSection>
        )}

        {/* Armies */}
        <OutlinerSection icon={<Shield className="h-3.5 w-3.5 text-[#c75c5c]" />} title="Armies" count={myArmies.length}>
          {myArmies.length === 0 ? (
            <button
              onClick={() => setActiveDrawer('military')}
              className="w-full rounded-lg border border-dashed border-[#cbb28b] py-1.5 text-center text-[11px] font-semibold text-[#755841] hover:border-[#4a3525]"
            >
              No raised armies · Open Military
            </button>
          ) : (
            myArmies.map((army) => {
              const loc = snapshot.locations[army.locationId];
              const str = getArmyStrength(army.regiments);
              const selected = selectedArmyId === army.id;
              return (
                <button
                  key={army.id}
                  onClick={() => {
                    selectArmy(army.id);
                    focusLocation(army.locationId);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg border px-2 py-1 text-left transition ${
                    selected
                      ? 'border-[#4a3525] bg-[#fce3a4]'
                      : 'border-[#e3cfa6] bg-[#fffcf3] hover:border-[#4a3525]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold text-[#4a3525]">
                      {army.name}
                      {army.isRaisedLevy && (
                        <span className="ml-1 rounded bg-[#f4e4c1] px-1 text-[9px] text-[#8c5a18]">
                          LEVY
                        </span>
                      )}
                    </div>
                    <div className="truncate text-[10px] text-[#755841]">
                      {loc?.name ?? army.locationId}
                      {army.targetPath.length > 0 ? ' → Marching' : ''}
                    </div>
                  </div>
                  <span className="ml-1 shrink-0 font-display text-[11px] font-bold text-[#4a3525]">
                    {formatPop(str)}
                  </span>
                </button>
              );
            })
          )}
        </OutlinerSection>

        {/* Navies */}
        {myNavies.length > 0 && (
          <OutlinerSection icon={<Anchor className="h-3.5 w-3.5 text-[#4c9cc4]" />} title="Navies" count={myNavies.length}>
            {myNavies.map((navy) => {
              const loc = snapshot.locations[navy.locationId];
              const selected = selectedNavyId === navy.id;
              return (
                <button
                  key={navy.id}
                  onClick={() => {
                    selectNavy(navy.id);
                    focusLocation(navy.locationId);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg border px-2 py-1 text-left ${
                    selected
                      ? 'border-[#4a3525] bg-[#dceef7]'
                      : 'border-[#e3cfa6] bg-[#fffcf3] hover:border-[#4a3525]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold text-[#4a3525]">{navy.name}</div>
                    <div className="truncate text-[10px] text-[#755841]">
                      {loc?.name ?? navy.locationId}
                    </div>
                  </div>
                  <span className="ml-1 shrink-0 font-display text-[11px] font-bold text-[#2c668a]">
                    {getShipCount(navy.ships)} ships
                  </span>
                </button>
              );
            })}
          </OutlinerSection>
        )}

        {/* Constructions */}
        {myConstructions.length > 0 && (
          <OutlinerSection icon={<Hammer className="h-3.5 w-3.5 text-[#c4834b]" />} title="Constructions" count={myConstructions.length}>
            {myConstructions.map((item) => {
              const pct = Math.max(
                5,
                Math.min(100, Math.round(((item.totalDays - item.daysRemaining) / Math.max(1, item.totalDays)) * 100))
              );
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    selectLocation(item.locationId);
                    focusLocation(item.locationId);
                  }}
                  className="w-full rounded-lg border border-[#e3cfa6] bg-[#fffcf3] px-2 py-1 text-left hover:border-[#4a3525]"
                >
                  <div className="flex items-center justify-between">
                    <span className="truncate font-bold text-[#4a3525]">
                      {item.buildingName}
                    </span>
                    <span className="text-[10px] font-bold text-[#755841]">
                      {item.daysRemaining}d
                    </span>
                  </div>
                  <div className="text-[10px] text-[#755841]">{item.locationName}</div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#f4e4c1]">
                    <div className="h-full bg-[#4f9e66]" style={{ width: `${pct}%` }} />
                  </div>
                </button>
              );
            })}
          </OutlinerSection>
        )}

        {/* Cabinet Missions */}
        <OutlinerSection icon={<UserCheck className="h-3.5 w-3.5 text-[#9167b8]" />} title="Cabinet" count={activeCabinet.length}>
          {activeCabinet.length === 0 ? (
            <button
              onClick={() => setActiveDrawer('government')}
              className="w-full rounded-lg border border-dashed border-[#cbb28b] py-1 text-center text-[11px] font-semibold text-[#755841] hover:border-[#4a3525]"
            >
              Assign ministers in Government
            </button>
          ) : (
            activeCabinet.map((slot) => {
              const meta = slot.mission ? CABINET_MISSIONS[slot.mission] : null;
              const targetLoc = slot.targetLocationId
                ? snapshot.locations[slot.targetLocationId]?.name
                : null;
              return (
                <button
                  key={slot.id}
                  onClick={() => setActiveDrawer('government')}
                  className="flex w-full items-center gap-2 rounded-lg border border-[#e3cfa6] bg-[#fffcf3] px-2 py-1 text-left hover:border-[#4a3525]"
                >
                  <PortraitAvatar
                    seed={slot.portraitSeed}
                    size={24}
                    estateId={slot.estateId}
                    governmentType={player.governmentType}
                    year={snapshot.date.year}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11px] font-bold text-[#4a3525]">
                      {meta?.label ?? slot.mission}
                    </div>
                    <div className="truncate text-[10px] text-[#755841]">
                      {targetLoc ?? slot.ministerName} · {Math.round(slot.progress)}%
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </OutlinerSection>

        {/* Recent Chronicle Alerts */}
        {recentAlerts.length > 0 && (
          <OutlinerSection icon={<Bell className="h-3.5 w-3.5 text-[#e5a93c]" />} title="Chronicle" count={recentAlerts.length}>
            {recentAlerts.map((n) => (
              <div
                key={n.id}
                onClick={() => {
                  if (n.locationId) {
                    selectLocation(n.locationId);
                    focusLocation(n.locationId);
                  }
                }}
                className={`rounded-lg border px-2 py-1 text-[10px] leading-snug ${
                  n.locationId ? 'cursor-pointer' : ''
                } ${
                  n.severity === 'danger'
                    ? 'border-[#d95d52] bg-[#fdebe8] text-[#8a2820]'
                    : n.severity === 'warning'
                      ? 'border-[#e5a93c] bg-[#fff5db] text-[#7a4d11]'
                      : n.severity === 'good'
                        ? 'border-[#74c489] bg-[#eaf8ee] text-[#2c6b3d]'
                        : 'border-[#e3cfa6] bg-[#fffcf3] text-[#5e4430]'
                }`}
              >
                <div className="font-extrabold">{n.title}</div>
                <div className="opacity-90">{n.body}</div>
              </div>
            ))}
          </OutlinerSection>
        )}
      </div>
    </aside>
  );
};

const OutlinerSection: React.FC<{
  icon: React.ReactNode;
  title: string;
  count: number;
  children: React.ReactNode;
}> = ({ icon, title, count, children }) => {
  const [open, setOpen] = useState(true);
  return (
    <div>
      <button
        onClick={() => setOpen((o) => !o)}
        className="mb-1 flex w-full items-center justify-between px-1 text-[11px] font-extrabold uppercase tracking-wide text-[#755841] hover:text-[#4a3525]"
      >
        <span className="flex items-center gap-1.5">
          {icon}
          {title}
          <span className="rounded-full bg-[#f4e4c1] px-1.5 text-[10px] text-[#4a3525]">
            {count}
          </span>
        </span>
        {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
      </button>
      {open && <div className="space-y-1">{children}</div>}
    </div>
  );
};

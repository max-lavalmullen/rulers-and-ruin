// ============================================================================
// Military Panel — Raise/Disband Levies, Recruit Regulars & Mercs,
// Build Ships, Army & Navy Roster, Active Battle & Siege Cards
// ============================================================================

import React, { useMemo, useState } from 'react';
import {
  Anchor,
  Flame,
  GitFork,
  Layers,
  Radiation,
  Shield,
  Swords,
  Users,
} from 'lucide-react';
import {
  DEFCON_LABELS,
  NUKE_WARHEAD_COST,
  SHIP_STATS,
  UNIT_STATS,
} from '../../shared/constants';
import type { NavalMission, ShipType, UnitType } from '../../shared/types';
import { useGameStore } from '../../store/gameStore';
import { ResourceIcon } from '../CuteIcons';
import { formatPop, getArmyMaxStrength, getArmyStrength, getShipCount, titleCase } from '../formatters';

export const MilitaryPanel: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const sendCommand = useGameStore((s) => s.sendCommand);
  const selectArmy = useGameStore((s) => s.selectArmy);
  const selectNavy = useGameStore((s) => s.selectNavy);
  const focusLocation = useGameStore((s) => s.focusLocation);
  const selectedArmyId = useGameStore((s) => s.selectedArmyId);
  const selectedNavyId = useGameStore((s) => s.selectedNavyId);
  const openNukeModal = useGameStore((s) => s.openNukeModal);
  const buildNuclearWarhead = useGameStore((s) => s.buildNuclearWarhead);

  const [recruitLocId, setRecruitLocId] = useState<string>('');
  const [nukeTargetId, setNukeTargetId] = useState<string>('');

  const ownedLocations = useMemo(() => {
    if (!snapshot) return [];
    return Object.values(snapshot.locations)
      .filter((l) => l.ownerId === snapshot.playerCountryId && !l.isSea)
      .sort((a, b) => Number(b.isCapital) - Number(a.isCapital) || b.totalPopulation - a.totalPopulation);
  }, [snapshot]);

  const coastalLocations = useMemo(
    () => ownedLocations.filter((l) => l.isCoastal),
    [ownedLocations]
  );

  if (!snapshot) return null;
  const playerId = snapshot.playerCountryId;
  const player = snapshot.countries[playerId];
  if (!player) return null;

  const myArmies = Object.values(snapshot.armies).filter((a) => a.ownerId === playerId);
  const myNavies = Object.values(snapshot.navies).filter((n) => n.ownerId === playerId);
  const hasRaisedLevies = myArmies.some((a) => a.isRaisedLevy);
  const myBattles = Object.values(snapshot.battles).filter(
    (b) => b.attackerCountryId === playerId || b.defenderCountryId === playerId
  );
  const mySieges = Object.values(snapshot.sieges).filter(
    (s) => s.besiegerCountryId === playerId || s.defenderCountryId === playerId
  );

  const activeRecruitLoc =
    ownedLocations.find((l) => l.id === recruitLocId) ?? ownedLocations[0] ?? null;
  const shipLoc =
    (activeRecruitLoc?.isCoastal ? activeRecruitLoc : coastalLocations[0]) ?? null;

  const myStockpile = Math.floor(player.nuclearStockpile ?? 0);
  const hasNukeTech =
    player.researchedAdvanceIds.includes(NUKE_WARHEAD_COST.requiredAdvanceId) ||
    snapshot.date.year >= 1945 ||
    myStockpile > 0;
  const defconLevel = snapshot.defconLevel ?? player.defconLevel ?? 5;
  const defconMeta = DEFCON_LABELS[defconLevel];
  const carrierCount =
    player.carrierCount ??
    myNavies.reduce(
      (acc, n) =>
        acc + n.ships.filter((s) => s.type === 'carrier').reduce((c, s) => c + s.count, 0),
      0
    );

  const enemyCountryIds = new Set<string>();
  for (const w of Object.values(snapshot.wars)) {
    if (w.attackers.includes(playerId)) {
      for (const d of w.defenders) enemyCountryIds.add(d);
    } else if (w.defenders.includes(playerId)) {
      for (const a of w.attackers) enemyCountryIds.add(a);
    }
  }
  const enemyTargetLocations = Object.values(snapshot.locations)
    .filter((l) => !l.isSea && l.ownerId && enemyCountryIds.has(l.ownerId))
    .sort((a, b) => Number(b.isCapital) - Number(a.isCapital) || b.totalPopulation - a.totalPopulation);
  const activeNukeTarget =
    enemyTargetLocations.find((l) => l.id === nukeTargetId) ?? enemyTargetLocations[0] ?? null;

  const availableShipTypes: ShipType[] =
    snapshot.date.year >= 1910
      ? ['destroyer', 'submarine', 'carrier', 'transport']
      : ['heavy', 'light', 'galley', 'transport'];

  return (
    <div className="space-y-3 text-xs">
      {/* STRATEGIC NUCLEAR DETERRENCE & DEFCON (Modern / Cold War / 2026+) */}
      {hasNukeTech && (
        <div className="parchment-card space-y-2 border-2 border-[#9c3228] bg-gradient-to-b from-[#fdebe8] to-[#fdf3dc] p-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-display text-sm font-bold text-[#9c3228]">
              <Radiation className="h-4 w-4" />
              Strategic Nuclear Command
            </span>
            <span
              className="rounded-lg border border-[#4a3525] px-2 py-0.5 font-display text-[10px] font-extrabold text-white"
              style={{ backgroundColor: defconMeta.color }}
              title={defconMeta.description}
            >
              {defconMeta.label}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="rounded-xl border border-[#ec7c70] bg-white p-1.5">
              <div className="text-[9px] font-bold text-[#755841]">Nuclear Warheads</div>
              <div className="font-display text-sm font-bold text-[#9c3228]">
                ☢ {myStockpile.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border border-[#cbb28b] bg-white p-1.5">
              <div className="text-[9px] font-bold text-[#755841]">Carrier Strike Groups</div>
              <div className="font-display text-sm font-bold text-[#1f4d6b]">
                ⚓ {carrierCount} CVN
              </div>
            </div>
          </div>

          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={player.treasury < NUKE_WARHEAD_COST.ducats}
              onClick={buildNuclearWarhead}
              className="storybook-btn flex-1 py-1.5 text-[11px]"
            >
              <Radiation className="h-3.5 w-3.5 text-[#9c3228]" />
              Build Warhead ({NUKE_WARHEAD_COST.ducats}d)
            </button>
          </div>

          {enemyTargetLocations.length > 0 && myStockpile > 0 && activeNukeTarget && (
            <div className="flex items-center gap-1.5 border-t border-[#ec7c70] pt-2">
              <select
                value={activeNukeTarget.id}
                onChange={(e) => setNukeTargetId(e.target.value)}
                className="flex-1 rounded-xl border-2 border-[#cbb28b] bg-[#fffdf5] px-2 py-1 text-[11px] font-bold text-[#4a3525]"
              >
                {enemyTargetLocations.slice(0, 40).map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({snapshot.countries[l.ownerId ?? '']?.tag ?? 'Enemy'})
                    {l.isCapital ? ' ★' : ''}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => openNukeModal(activeNukeTarget.id)}
                className="storybook-btn storybook-btn-coral shrink-0 px-2.5 py-1.5 text-[11px]"
              >
                <Radiation className="h-3.5 w-3.5" />
                Nuclear Strike
              </button>
            </div>
          )}
        </div>
      )}

      {/* HERO: Raise / Disband EU5 Levies */}
      <div className="parchment-card space-y-2 border-2 border-[#4a3525] bg-gradient-to-b from-[#fff8e7] to-[#f8e4bd] p-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#4a3525]">
              <ResourceIcon type="levies" size={20} />
              Feudal Levies
            </div>
            <div className="text-[11px] font-semibold text-[#755841]">
              Available: <strong>{formatPop(player.availableLevies)}</strong> · Mobilizing drafts peasants & nobles from RGOs!
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            disabled={player.availableLevies < 100}
            onClick={() => sendCommand({ type: 'RAISE_LEVIES' })}
            className="storybook-btn storybook-btn-gold flex-1 py-2 text-sm"
          >
            <Swords className="h-4 w-4" />
            Raise Levies ({formatPop(player.availableLevies)})
          </button>
          {hasRaisedLevies && (
            <button
              onClick={() => sendCommand({ type: 'DISBAND_LEVIES' })}
              className="storybook-btn storybook-btn-coral px-3 py-2 text-xs"
            >
              Disband
            </button>
          )}
        </div>
      </div>

      {/* Recruit Regulars, Mercenaries & Ships */}
      {activeRecruitLoc && (
        <div className="parchment-card space-y-2.5 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-sm font-bold text-[#4a3525]">
              Recruit Standing Forces
            </span>
            <select
              value={activeRecruitLoc.id}
              onChange={(e) => setRecruitLocId(e.target.value)}
              className="max-w-[165px] rounded-xl border-2 border-[#cbb28b] bg-[#fffdf5] px-2 py-1 text-[11px] font-bold"
            >
              {ownedLocations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} {l.isCoastal ? '⚓' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(
              (snapshot.date.year >= 2030
                ? ['infantry', 'cavalry', 'artillery', 'tank', 'aircraft', 'mech']
                : snapshot.date.year >= 1910
                  ? ['infantry', 'cavalry', 'artillery', 'tank', 'aircraft']
                  : ['infantry', 'cavalry', 'artillery']) as UnitType[]
            ).map((ut) => {
              const st = UNIT_STATS[ut];
              const canRecruit =
                player.treasury >= st.cost && player.manpower >= st.manpowerCost;
              return (
                <button
                  key={ut}
                  disabled={!canRecruit}
                  onClick={() =>
                    sendCommand({
                      type: 'RECRUIT_REGULAR',
                      locationId: activeRecruitLoc.id,
                      unitType: ut,
                    })
                  }
                  className="storybook-btn flex-col py-1.5 text-[11px]"
                >
                  <span>{st.name}</span>
                  <span className="text-[10px] text-[#8c5a18]">
                    {st.cost}d · {st.manpowerCost}mp
                  </span>
                </button>
              );
            })}
          </div>

          <button
            disabled={player.treasury < 75}
            onClick={() =>
              sendCommand({
                type: 'HIRE_MERCENARIES',
                locationId: activeRecruitLoc.id,
              })
            }
            className="storybook-btn w-full py-1.5 text-xs"
          >
            <Users className="h-3.5 w-3.5" />
            Hire Free Company Mercenaries (75d)
          </button>

          {shipLoc && (
            <div className="border-t border-[#e3cfa6] pt-2">
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-[#2c668a]">
                <span className="flex items-center gap-1">
                  <Anchor className="h-3.5 w-3.5" />
                  Build Ships at {shipLoc.name}
                </span>
                <span>Sailors: {formatPop(player.sailors)}</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {availableShipTypes.map((st) => {
                  const stats = SHIP_STATS[st];
                  const canBuild =
                    player.treasury >= stats.cost && player.sailors >= stats.sailorCost;
                  return (
                    <button
                      key={st}
                      disabled={!canBuild}
                      onClick={() =>
                        sendCommand({
                          type: 'BUILD_SHIP',
                          locationId: shipLoc.id,
                          shipType: st,
                        })
                      }
                      className="storybook-btn flex-col px-1 py-1 text-[10px]"
                      title={`${stats.name} · Firepower ${stats.firepower} · Transport ${stats.transportSlots}`}
                    >
                      <span className="truncate max-w-full">
                        {st === 'destroyer'
                          ? 'Destroyer'
                          : st === 'submarine'
                            ? 'Submarine'
                            : st === 'carrier'
                              ? 'Carrier'
                              : stats.name}
                      </span>
                      <span className="text-[9px] text-[#8c5a18]">{stats.cost}d</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Active Battles & Sieges */}
      {(myBattles.length > 0 || mySieges.length > 0) && (
        <div className="space-y-2">
          {myBattles.map((battle) => {
            const loc = snapshot.locations[battle.locationId];
            const atk = snapshot.countries[battle.attackerCountryId];
            const def = snapshot.countries[battle.defenderCountryId];
            return (
              <div
                key={battle.id}
                onClick={() => focusLocation(battle.locationId)}
                className="parchment-card cursor-pointer space-y-1.5 border-2 border-[#d95d52] bg-[#fdebe8] p-2.5"
              >
                <div className="flex items-center justify-between font-display text-xs font-bold text-[#9c3228]">
                  <span className="flex items-center gap-1">
                    <Flame className="h-4 w-4" />
                    Battle of {loc?.name ?? battle.locationId}
                  </span>
                  <span className="uppercase">{battle.phase} · Day {battle.dayCount}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] font-bold">
                  <div>
                    <div>{atk?.name ?? 'Attacker'}</div>
                    <div>{formatPop(battle.attackerStrength)} (Roll {battle.attackerDice})</div>
                  </div>
                  <div className="text-right">
                    <div>{def?.name ?? 'Defender'}</div>
                    <div>{formatPop(battle.defenderStrength)} (Roll {battle.defenderDice})</div>
                  </div>
                </div>
              </div>
            );
          })}

          {mySieges.map((siege) => {
            const loc = snapshot.locations[siege.locationId];
            return (
              <div
                key={siege.id}
                onClick={() => focusLocation(siege.locationId)}
                className="parchment-card cursor-pointer space-y-1 p-2.5"
              >
                <div className="flex items-center justify-between font-bold">
                  <span>Siege of {loc?.name ?? siege.locationId} (Fort {siege.fortLevel})</span>
                  <span className="text-[#b57b1d]">{Math.round(siege.progress)}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full border border-[#4a3525] bg-[#f4e4c1]">
                  <div
                    className="h-full bg-[#e5a93c]"
                    style={{ width: `${Math.min(100, siege.progress)}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-[#755841]">
                  <span>Breach {siege.breach}/3 · Garrison {Math.round(siege.garrison)}</span>
                  <span>{siege.blockaded ? 'Blockaded' : titleCase(siege.supplyStatus)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Armies Roster */}
      <div className="parchment-card space-y-2 p-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-display text-sm font-bold text-[#4a3525]">
            <Shield className="h-4 w-4 text-[#c75c5c]" />
            Field Armies ({myArmies.length})
          </span>
          <span className="text-[10px] font-bold text-[#755841]">
            Click an army, then right-click map to march!
          </span>
        </div>
        {myArmies.length === 0 ? (
          <div className="py-2 text-center text-[11px] font-semibold text-[#755841]">
            No active armies. Raise levies or recruit regulars above!
          </div>
        ) : (
          <div className="space-y-1.5">
            {myArmies.map((army) => {
              const loc = snapshot.locations[army.locationId];
              const str = getArmyStrength(army.regiments);
              const maxStr = getArmyMaxStrength(army.regiments);
              const moralePct = Math.round((army.morale / Math.max(0.1, army.maxMorale)) * 100);
              const foodPct = Math.round((army.foodSupply / Math.max(1, army.maxFood)) * 100);
              const selected = selectedArmyId === army.id;

              return (
                <div
                  key={army.id}
                  onClick={() => {
                    selectArmy(army.id);
                    focusLocation(army.locationId);
                  }}
                  className={`cursor-pointer space-y-1.5 rounded-xl border-2 p-2.5 transition ${
                    selected
                      ? 'border-[#4a3525] bg-[#fce3a4]'
                      : 'border-[#e3cfa6] bg-[#fffdf5] hover:border-[#4a3525]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-display text-xs font-bold text-[#4a3525]">
                        {army.name}
                        {army.isRaisedLevy && (
                          <span className="ml-1.5 rounded bg-[#f4e4c1] px-1 text-[9px] text-[#8c5a18]">
                            LEVY
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-semibold text-[#755841]">
                        {loc?.name ?? army.locationId} · {army.regiments.length} regiments
                        {army.generalName ? ` · Gen. ${army.generalName}` : ''}
                      </div>
                    </div>
                    <div className="text-right font-display text-xs font-bold">
                      {formatPop(str)} / {formatPop(maxStr)}
                    </div>
                  </div>

                  {/* Morale & Food Bars */}
                  <div className="grid grid-cols-2 gap-2 text-[10px] font-bold">
                    <div>
                      <div className="flex justify-between">
                        <span>Morale</span>
                        <span>{moralePct}%</span>
                      </div>
                      <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-[#f4e4c1]">
                        <div
                          className="h-full bg-[#5ec27a]"
                          style={{ width: `${Math.min(100, moralePct)}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between">
                        <span>Rations</span>
                        <span>{foodPct}%</span>
                      </div>
                      <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-[#f4e4c1]">
                        <div
                          className="h-full bg-[#e5a93c]"
                          style={{ width: `${Math.min(100, foodPct)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-1.5 pt-0.5">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        sendCommand({ type: 'SPLIT_ARMY', armyId: army.id });
                      }}
                      disabled={army.regiments.length < 2}
                      className="storybook-btn px-2 py-0.5 text-[10px]"
                    >
                      <GitFork className="h-3 w-3" /> Split
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        sendCommand({ type: 'MERGE_ARMIES', locationId: army.locationId });
                      }}
                      className="storybook-btn px-2 py-0.5 text-[10px]"
                    >
                      <Layers className="h-3 w-3" /> Merge Here
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Navies Roster */}
      <div className="parchment-card space-y-2 p-3">
        <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#4a3525]">
          <Anchor className="h-4 w-4 text-[#4c9cc4]" />
          Royal Navies ({myNavies.length})
        </div>
        {myNavies.length === 0 ? (
          <div className="py-1 text-center text-[11px] font-semibold text-[#755841]">
            No fleets at sea. Build ships at a coastal port!
          </div>
        ) : (
          myNavies.map((navy) => {
            const loc = snapshot.locations[navy.locationId];
            const selected = selectedNavyId === navy.id;
            return (
              <div
                key={navy.id}
                onClick={() => {
                  selectNavy(navy.id);
                  focusLocation(navy.locationId);
                }}
                className={`cursor-pointer space-y-1.5 rounded-xl border-2 p-2.5 ${
                  selected
                    ? 'border-[#4a3525] bg-[#dceef7]'
                    : 'border-[#e3cfa6] bg-[#fffdf5] hover:border-[#4a3525]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-display text-xs font-bold text-[#4a3525]">
                      {navy.name}
                    </div>
                    <div className="text-[10px] font-semibold text-[#755841]">
                      {loc?.name ?? navy.locationId} · {getShipCount(navy.ships)} ships
                    </div>
                  </div>
                  <select
                    value={navy.mission}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      sendCommand({
                        type: 'SET_NAVY_MISSION',
                        navyId: navy.id,
                        mission: e.target.value as NavalMission,
                      })
                    }
                    className="rounded-lg border border-[#4a3525] bg-[#fff8e7] px-1.5 py-0.5 text-[10px] font-bold"
                  >
                    <option value="idle">Idle</option>
                    <option value="patrol_maritime">Patrol Maritime</option>
                    <option value="blockade">Blockade</option>
                    <option value="transport">Transport</option>
                  </select>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

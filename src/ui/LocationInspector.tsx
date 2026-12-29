// ============================================================================
// Bottom-Left Floating Cozy Location Inspector Card
// Terrain banner, Control/Proximity, RGO, Food/Granary, Pops, Buildings, Fort
// ============================================================================

import { RegionPlan } from './StrategicPlanning';
import { buildingCost, modernBuilding } from '../shared/strategy';
import React, { useMemo, useState } from 'react';
import {
  Anchor,
  Building2,
  Castle,
  Compass,
  Crosshair,
  Eye,
  Flag,
  Hammer,
  Handshake,
  Plus,
  Radiation,
  Rocket,
  Route,
  Scale,
  Shield,
  Store,
  Swords,
  Tent,
  Wifi,
  X,
} from 'lucide-react';
import {
  POP_CLASS_LIST,
  POP_CLASSES,
  TERRAIN_COLORS,
  getGovernmentDef,
} from '../shared/constants';
import type { PopClass } from '../shared/types';
import { useGameStore } from '../store/gameStore';
import {
  FlagShield,
  GoodIcon,
  PopClassIcon,
  ResourceIcon,
} from './CuteIcons';
import { formatPop, getArmyStrength, getShipCount, titleCase } from './formatters';

export const LocationInspector: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const worldStatic = useGameStore((s) => s.worldStatic);
  const selectedLocationId = useGameStore((s) => s.selectedLocationId);
  const selectedArmyId = useGameStore((s) => s.selectedArmyId);
  const selectedNavyId = useGameStore((s) => s.selectedNavyId);
  const selectLocation = useGameStore((s) => s.selectLocation);
  const selectArmy = useGameStore((s) => s.selectArmy);
  const selectNavy = useGameStore((s) => s.selectNavy);
  const setActiveDrawer = useGameStore((s) => s.setActiveDrawer);
  const openDeclareWarModal = useGameStore((s) => s.openDeclareWarModal);
  const openPeaceModal = useGameStore((s) => s.openPeaceModal);
  const openStrikeModal = useGameStore((s) => s.openStrikeModal);
  const openNukeModal = useGameStore((s) => s.openNukeModal);
  const requestArmyMove = useGameStore((s) => s.requestArmyMove);
  const sendCommand = useGameStore((s) => s.sendCommand);

  const [showBuildPicker, setShowBuildPicker] = useState(false);

  const loc =
    selectedLocationId && snapshot ? snapshot.locations[selectedLocationId] : null;
  const locStatic =
    selectedLocationId && worldStatic ? worldStatic.locations[selectedLocationId] : null;

  const popsByClass = useMemo(() => {
    const counts: Record<PopClass, number> = {
      nobles: 0,
      clergy: 0,
      burghers: 0,
      peasants: 0,
      laborers: 0,
      soldiers: 0,
      tribesmen: 0,
      slaves: 0,
    };
    if (!loc) return counts;
    for (const p of loc.pops) {
      counts[p.popClass] = (counts[p.popClass] ?? 0) + p.size;
    }
    return counts;
  }, [loc]);

  if (!snapshot || !worldStatic || !loc || !locStatic) return null;

  const playerId = snapshot.playerCountryId;
  const player = snapshot.countries[playerId];
  const isOwnedByPlayer = loc.ownerId === playerId;
  const owner = loc.ownerId ? snapshot.countries[loc.ownerId] : null;
  const isForeignLand = Boolean(!loc.isSea && owner && owner.id !== playerId);
  const isUnclaimedFrontier = Boolean(!loc.isSea && !loc.ownerId);
  const activeWarWithOwner = isForeignLand && owner
    ? Object.values(snapshot.wars).find(
        (w) =>
          (w.attackers.includes(playerId) && w.defenders.includes(owner.id)) ||
          (w.defenders.includes(playerId) && w.attackers.includes(owner.id))
      ) ?? null
    : null;
  const ownerCbs = isForeignLand && owner && player
    ? player.casusBellis.filter(
        (cb) => cb.targetCountryId === owner.id || cb.targetId === owner.id
      )
    : [];
  const controller = loc.controllerId ? snapshot.countries[loc.controllerId] : null;
  const isOccupied = Boolean(loc.ownerId && loc.controllerId && loc.ownerId !== loc.controllerId);

  const province = snapshot.provinces[loc.provinceId];
  const area = worldStatic.areas[loc.areaId];
  const market = snapshot.markets[loc.marketId];
  const rgoGood = worldStatic.goods[loc.rgoGoodId];
  const culture = worldStatic.cultures[loc.dominantCultureId];
  const religion = worldStatic.religions[loc.dominantReligionId];

  const stationedArmies = Object.values(snapshot.armies).filter(
    (a) => a.locationId === loc.id
  );
  const stationedNavies = Object.values(snapshot.navies).filter(
    (n) => n.locationId === loc.id
  );
  const activeSiege = Object.values(snapshot.sieges).find(
    (s) => s.locationId === loc.id
  );
  const selectedArmy = selectedArmyId ? snapshot.armies[selectedArmyId] : null;
  const selectedNavy = selectedNavyId ? snapshot.navies[selectedNavyId] : null;

  const terrainColor = TERRAIN_COLORS[loc.terrain] ?? '#b7d687';
  const buildableDefs = Object.values(worldStatic.buildings).filter((b) => {
    if (snapshot.date.year >= 1995 && !modernBuilding(b.id)) return false;
    if (b.coastalOnly && !loc.isCoastal) return false;
    if (b.requiredAdvanceId && player && !player.researchedAdvanceIds.includes(b.requiredAdvanceId)) {
      return false;
    }
    const existing = loc.buildings.find((inst) => inst.buildingId === b.id);
    if ((existing?.level ?? 0) + loc.constructionQueue.filter(q => q.buildingId === b.id).length >= b.maxLevel) return false;
    return true;
  });

  const roadUpgradeCost = Math.round((35 + loc.roadLevel * 30) * (1 + player.inflation * 0.008));
  const fortUpgradeCost = Math.round((75 + loc.fortLevel * 65) * (1 + player.inflation * 0.008));

  return (
    <section className="pointer-events-auto parchment-panel animate-cozy-pop fixed bottom-3 left-[76px] z-20 flex max-h-[68vh] w-[368px] flex-col overflow-hidden">
      {/* Terrain Banner Header */}
      <div
        className="relative flex items-start justify-between border-b-2 border-[#4a3525] px-3.5 py-2.5"
        style={{
          background: `linear-gradient(135deg, ${terrainColor} 0%, #fdf3dc 130%)`,
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {owner ? (
            <FlagShield flag={owner.flag} flagSpec={owner.flagSpec} iso2={owner.iso2} size={34} />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#4a3525] bg-[#dceef7]">
              <Anchor className="h-4 w-4 text-[#2c668a]" />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="truncate font-display text-base font-bold text-[#3a2414]">
                {loc.name}
              </h3>
              {loc.isCapital && (
                <span className="rounded-md border border-[#4a3525] bg-[#f7cf6d] px-1.5 py-0.2 text-[9px] font-extrabold text-[#3d2410]">
                  CAPITAL
                </span>
              )}
              {loc.isMarketCenter && (
                <span className="rounded-md border border-[#4a3525] bg-[#fff8e7] px-1.5 py-0.2 text-[9px] font-extrabold text-[#8c5a18]">
                  HUB
                </span>
              )}
            </div>
            <div className="truncate text-[11px] font-bold text-[#4a3525]/85">
              {loc.stateOrRegionLabel ?? locStatic.stateOrRegionLabel ?? province?.name ?? 'Sea Zone'}{' '}
              · {area?.name ?? ''} · {titleCase(loc.terrain)}
            </div>
          </div>
        </div>
        <button
          onClick={() => selectLocation(null)}
          className="rounded-lg border-2 border-[#4a3525] bg-[#fff8e7] p-1 hover:bg-[#f7cf6d]"
          title="Close Location Inspector"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3 text-xs">
        {/* Landmark / Launchpad & Radiation Alerts */}
        {(loc.landmarkName ?? locStatic.landmarkName ?? loc.hasLaunchpad ?? locStatic.hasLaunchpad) && (
          <div className="flex items-center justify-between rounded-xl border-2 border-[#7c5be8] bg-[#f3ecff] px-2.5 py-1.5 text-[11px] font-bold text-[#4c247d]">
            <span className="flex items-center gap-1.5">
              <Rocket className="h-3.5 w-3.5" />
              {loc.landmarkName ?? locStatic.landmarkName ?? 'Orbital Launch Complex'}
            </span>
            <span className="rounded bg-white px-1.5 py-0.5 text-[9px] uppercase">
              Spaceport
            </span>
          </div>
        )}
        {(loc.radiationLevel ?? 0) > 1 && (
          <div className="flex items-center justify-between rounded-xl border-2 border-[#cc4b41] bg-[#fdebe8] px-2.5 py-1.5 text-[11px] font-bold text-[#9c3228]">
            <span className="flex items-center gap-1.5">
              <Radiation className="h-3.5 w-3.5" />
              Radioactive Fallout
            </span>
            <span>{Math.round(loc.radiationLevel ?? 0)}%</span>
          </div>
        )}

        {/* Occupation / Disease Alerts */}
        {isOccupied && controller && (
          <div className="flex items-center gap-2 rounded-xl border-2 border-[#d95d52] bg-[#fdebe8] px-2.5 py-1.5 text-[11px] font-bold text-[#9c3228]">
            <Flag className="h-3.5 w-3.5" />
            Occupied by {controller.name}
          </div>
        )}

        {/* FOREIGN REALM ACTIONS CARD (Unmistakable War, CB & Diplomacy UX) */}
        {isForeignLand && owner && (
          <div className="parchment-card space-y-2 border-2 border-[#4a3525] bg-gradient-to-b from-[#fff8e7] to-[#fae4cf] p-2.5">
            <div className="flex items-center justify-between">
              <span className="font-display text-xs font-bold text-[#4a3525]">
                Foreign Realm: {owner.name}
              </span>
              <span className="rounded-md bg-[#fffdf5] px-1.5 py-0.5 text-[10px] font-extrabold text-[#755841]">
                {ownerCbs.length > 0 ? `${ownerCbs.length} CB Ready` : 'No CB Yet'}
              </span>
            </div>

            {activeWarWithOwner ? (
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => openPeaceModal(activeWarWithOwner.id)}
                  className="storybook-btn storybook-btn-gold flex-1 py-1.5 text-xs"
                >
                  <Scale className="h-3.5 w-3.5" />
                  Peace ({Math.round(activeWarWithOwner.defenders.includes(playerId) ? -activeWarWithOwner.warScore : activeWarWithOwner.warScore)}%)
                </button>
                {snapshot.date.year >= 1914 && (
                  <button
                    onClick={() =>
                      openStrikeModal(
                        loc.id,
                        (player?.airWings ?? 0) > 0
                          ? 'airstrike'
                          : (player?.droneSwarms ?? 0) > 0
                            ? 'drone_swarm'
                            : (player?.cruiseMissiles ?? 0) > 1
                              ? 'cruise_missile'
                              : (player?.carrierCount ?? 0) > 0
                                ? 'carrier_strike'
                                : snapshot.date.year >= 1995
                                  ? 'cyber_strike'
                                  : 'airstrike'
                      )
                    }
                    className="storybook-btn px-2.5 py-1.5 text-xs"
                    title="Launch HOI4 Airstrike, Missile, Drone, Carrier, or Cyber Operation"
                  >
                    <Crosshair className="h-3.5 w-3.5 text-[#9c3228]" />
                    Strike
                  </button>
                )}
                {(player?.nuclearStockpile ?? 0) > 0 && (
                  <button
                    onClick={() => openNukeModal(loc.id)}
                    className="storybook-btn storybook-btn-coral px-2.5 py-1.5 text-xs"
                    title="Authorize Strategic Nuclear Strike on this location"
                  >
                    <Radiation className="h-3.5 w-3.5" />
                    Nuke
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    onClick={() =>
                      sendCommand({
                        type: 'FABRICATE_CB',
                        targetCountryId: owner.id,
                        cbType: 'conquest',
                        warGoalLocationId: loc.id,
                      })
                    }
                    className="storybook-btn flex-col py-1.5 text-[10px]"
                    title="Fabricate a Conquest Casus Belli on this location"
                  >
                    <Eye className="h-3.5 w-3.5 text-[#9167b8]" />
                    <span>Fabricate CB</span>
                  </button>
                  <button
                    onClick={() => openDeclareWarModal(owner.id)}
                    className="storybook-btn storybook-btn-coral flex-col py-1.5 text-[10px]"
                    title={`Declare War on ${owner.name}`}
                  >
                    <Swords className="h-3.5 w-3.5" />
                    <span>Declare War</span>
                  </button>
                  <button
                    onClick={() => setActiveDrawer('diplomacy')}
                    className="storybook-btn flex-col py-1.5 text-[10px]"
                    title="Open Diplomacy Panel"
                  >
                    <Handshake className="h-3.5 w-3.5 text-[#2c668a]" />
                    <span>Diplomacy</span>
                  </button>
                </div>
                {snapshot.date.year >= 1995 && (
                  <button
                    onClick={() => openStrikeModal(loc.id, 'cyber_strike')}
                    className="storybook-btn w-full py-1 text-[11px]"
                    title="Launch a covert Cyber Grid Disruption without declaring war"
                  >
                    <Wifi className="h-3.5 w-3.5 text-[#2c668a]" />
                    Covert Cyber Strike (85d)
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* UNCLAIMED FRONTIER COLONIZATION CARD */}
        {isUnclaimedFrontier && (
          <div className="parchment-card space-y-2 border-2 border-[#4f9e66] bg-[#eaf8ee] p-2.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-display text-xs font-bold text-[#28633a]">
                <Tent className="h-4 w-4" />
                Unclaimed Frontier
              </span>
              {loc.colonizationProgress ? (
                <span className="text-[10px] font-extrabold text-[#28633a]">
                  {Math.round(loc.colonizationProgress)}% Settled
                </span>
              ) : null}
            </div>
            {loc.colonizationProgress && loc.colonizationProgress > 0 ? (
              <div className="h-2 overflow-hidden rounded-full border border-[#28633a] bg-white">
                <div
                  className="h-full bg-[#4f9e66]"
                  style={{ width: `${Math.min(100, loc.colonizationProgress)}%` }}
                />
              </div>
            ) : null}
            <button
              disabled={
                (player?.treasury ?? 0) < 50 ||
                loc.colonizerCountryId === playerId
              }
              onClick={() =>
                sendCommand({ type: 'COLONIZE_LOCATION', locationId: loc.id })
              }
              className="storybook-btn storybook-btn-emerald w-full py-1.5 text-xs"
            >
              <Tent className="h-3.5 w-3.5" />
              {loc.colonizerCountryId === playerId
                ? 'Colonists En Route...'
                : 'Colonize Location (50d)'}
            </button>
          </div>
        )}
        {loc.diseaseIntensity > 2 && (
          <div className="flex items-center justify-between rounded-xl border-2 border-[#9167b8] bg-[#f3e8fc] px-2.5 py-1.5 text-[11px] font-bold text-[#5d2f85]">
            <span className="flex items-center gap-1.5">
              <ResourceIcon type="disease" size={16} />
              Plague Outbreak Intensity
            </span>
            <span>{Math.round(loc.diseaseIntensity)}%</span>
          </div>
        )}

        {/* Sea Zone Simple View */}
        {loc.isSea ? (
          <div className="parchment-card space-y-2 p-2.5">
            <div className="flex items-center justify-between font-bold text-[#2c668a]">
              <span className="flex items-center gap-1.5">
                <Compass className="h-4 w-4" />
                Navigable Sea Zone
              </span>
              <span>Maritime Presence: {Math.round(loc.maritimePresence)}%</span>
            </div>
            {selectedNavy && selectedNavy.ownerId === playerId && (
              <button
                onClick={() =>
                  sendCommand({
                    type: 'MOVE_NAVY',
                    navyId: selectedNavy.id,
                    targetLocationId: loc.id,
                  })
                }
                className="storybook-btn storybook-btn-gold w-full py-1.5 text-xs"
              >
                <Anchor className="h-3.5 w-3.5" />
                Sail {selectedNavy.name} Here
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Control, Proximity, Development & Prosperity */}
            <div className="grid grid-cols-3 gap-1.5">
              <div className="parchment-card px-2 py-1.5">
                <div className="text-[10px] font-bold text-[#755841]">Control</div>
                <div className="flex items-baseline justify-between">
                  <span className="font-display text-sm font-bold text-[#2f7543]">
                    {Math.round(loc.control)}%
                  </span>
                  <span className="text-[9px] font-bold text-[#755841]">
                    → {Math.round(loc.targetControl)}%
                  </span>
                </div>
              </div>
              <div className="parchment-card px-2 py-1.5">
                <div className="text-[10px] font-bold text-[#755841]">Proximity</div>
                <div className="font-display text-sm font-bold text-[#2c668a]">
                  {Math.round(loc.proximity)}%
                </div>
              </div>
              <div className="parchment-card px-2 py-1.5">
                <div className="text-[10px] font-bold text-[#755841]">Dev / Prosp</div>
                <div className="font-display text-sm font-bold text-[#4a3525]">
                  {Math.round(loc.development)} · {Math.round(loc.prosperity)}%
                </div>
              </div>
            </div>

            {/* RGO Good + Market Link + Food / Granary */}
            <div className="grid grid-cols-2 gap-2">
              <div className="parchment-card flex items-center gap-2 p-2">
                <GoodIcon
                  goodId={loc.rgoGoodId}
                  color={rgoGood?.color}
                  size={24}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold text-[#755841]">
                    RGO Lv.{loc.rgoLevel}
                  </div>
                  <div className="truncate font-display text-xs font-bold text-[#4a3525]">
                    {rgoGood?.name ?? titleCase(loc.rgoGoodId)}
                  </div>
                  <div className="text-[10px] font-semibold text-[#5e4430]">
                    Out: {loc.rgoOutput.toFixed(1)}/mo
                  </div>
                </div>
              </div>

              <button
                onClick={() => setActiveDrawer('markets')}
                className="parchment-card flex items-center gap-2 p-2 text-left hover:border-[#4a3525]"
              >
                <Store className="h-5 w-5 shrink-0 text-[#d98a38]" />
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold text-[#755841]">Market</div>
                  <div className="truncate font-display text-xs font-bold text-[#4a3525]">
                    {market?.name ?? 'Local'}
                  </div>
                  <div className="text-[10px] font-semibold text-[#5e4430]">
                    Access {Math.round(loc.marketAccess)}%
                  </div>
                </div>
              </button>
            </div>

            {/* Provincial Food & Granary */}
            {province && (
              <div className="parchment-card p-2">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="flex items-center gap-1">
                    <GoodIcon goodId="wheat" size={16} />
                    Food & Granary
                  </span>
                  <span
                    className={
                      province.foodBalance >= 0
                        ? 'text-[#3c8753]'
                        : 'text-[#cc4b41]'
                    }
                  >
                    {province.foodBalance >= 0 ? '+' : ''}
                    {province.foodBalance.toFixed(1)}/mo
                  </span>
                </div>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-full border border-[#cbb28b] bg-[#f4e4c1]">
                  <div
                    className="h-full bg-[#7ab85c]"
                    style={{
                      width: `${Math.min(100, Math.round((province.foodStockpile / Math.max(1, province.foodCapacity)) * 100))}%`,
                    }}
                  />
                </div>
                <div className="mt-0.5 flex justify-between text-[10px] font-semibold text-[#755841]">
                  <span>
                    Local: +{loc.foodProduction.toFixed(1)} / -{loc.foodConsumption.toFixed(1)}
                  </span>
                  <span>
                    Store: {Math.round(province.foodStockpile)}/{Math.round(province.foodCapacity)}
                  </span>
                </div>
              </div>
            )}

            {/* Pops Breakdown */}
            <div className="parchment-card space-y-1.5 p-2">
              <div className="flex items-center justify-between">
                <span className="font-display text-xs font-bold text-[#4a3525]">
                  Pops: {formatPop(loc.totalPopulation)}
                </span>
                <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#755841]">
                  <span>{culture?.name ?? loc.dominantCultureId}</span>
                  <span>·</span>
                  <span>{religion?.name ?? loc.dominantReligionId}</span>
                  <span>·</span>
                  <span>Lit {Math.round(loc.literacy)}%</span>
                </div>
              </div>

              {/* Stacked Class Bar */}
              <div className="flex h-2.5 w-full overflow-hidden rounded-full border border-[#4a3525] bg-[#f4e4c1]">
                {POP_CLASS_LIST.map((cls) => {
                  const count = popsByClass[cls];
                  if (count <= 0 || loc.totalPopulation <= 0) return null;
                  const pct = (count / loc.totalPopulation) * 100;
                  return (
                    <div
                      key={cls}
                      style={{
                        width: `${pct}%`,
                        backgroundColor: POP_CLASSES[cls].color,
                      }}
                      title={`${getGovernmentDef(owner?.governmentType ?? player?.governmentType).popLabels[cls]}: ${formatPop(count)} (${pct.toFixed(1)}%)`}
                    />
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-1">
                {POP_CLASS_LIST.filter((c) => popsByClass[c] > 0).map((cls) => (
                  <span
                    key={cls}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#e3cfa6] bg-[#fdf8ea] px-1.5 py-0.5 text-[10px] font-bold"
                  >
                    <PopClassIcon popClass={cls} size={14} />
                    {formatPop(popsByClass[cls])}
                  </span>
                ))}
              </div>
            </div>

            {/* Fort, Roads & Active Siege */}
            <div className="parchment-card space-y-1.5 p-2">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="flex items-center gap-1.5">
                  <Castle className="h-3.5 w-3.5 text-[#755841]" />
                  Fort Lv.{loc.fortLevel}
                  <span className="text-[10px] text-[#755841]">
                    (Garrison {Math.round(loc.garrison)}/{Math.round(loc.maxGarrison)})
                  </span>
                </span>
                <span className="flex items-center gap-1 text-[10px] text-[#755841]">
                  <Route className="h-3.5 w-3.5" />
                  Road Lv.{loc.roadLevel}
                </span>
              </div>

              {activeSiege && (
                <div className="rounded-lg border border-[#d95d52] bg-[#fdebe8] p-1.5 text-[10px] font-bold text-[#9c3228]">
                  <div className="flex justify-between">
                    <span>Under Siege! Breach {activeSiege.breach}/3</span>
                    <span>{Math.round(activeSiege.progress)}%</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white">
                    <div
                      className="h-full bg-[#d95d52]"
                      style={{ width: `${Math.min(100, activeSiege.progress)}%` }}
                    />
                  </div>
                </div>
              )}

              {isOwnedByPlayer && (
                <div className="flex gap-1.5 pt-0.5">
                  <button
                    disabled={loc.roadLevel >= 3 || (player?.treasury ?? 0) < roadUpgradeCost}
                    onClick={() =>
                      sendCommand({ type: 'UPGRADE_ROAD', locationId: loc.id })
                    }
                    className="storybook-btn flex-1 py-1 text-[11px]"
                  >
                    <Route className="h-3 w-3" />
                    {loc.roadLevel >= 3 ? 'Max Road' : `Road (${roadUpgradeCost}d)`}
                  </button>
                  <button
                    disabled={loc.fortLevel >= 4 || (player?.treasury ?? 0) < fortUpgradeCost}
                    onClick={() =>
                      sendCommand({ type: 'UPGRADE_FORT', locationId: loc.id })
                    }
                    className="storybook-btn flex-1 py-1 text-[11px]"
                  >
                    <Castle className="h-3 w-3" />
                    {loc.fortLevel >= 4 ? 'Max Fort' : `Fort (${fortUpgradeCost}d)`}
                  </button>
                </div>
              )}
            </div>

            {isOwnedByPlayer && snapshot.date.year >= 1995 && <RegionPlan loc={loc} player={player} />}
            {/* Buildings + Instant "+ Build" Picker */}
            <div className="parchment-card space-y-1.5 p-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 font-display text-xs font-bold text-[#4a3525]">
                  <Building2 className="h-3.5 w-3.5 text-[#c4834b]" />
                  Buildings ({loc.buildings.length})
                </span>
                {isOwnedByPlayer && (
                  <button
                    onClick={() => setShowBuildPicker((v) => !v)}
                    className="storybook-btn storybook-btn-gold px-2 py-0.5 text-[11px]"
                  >
                    <Plus className="h-3 w-3" />
                    {showBuildPicker ? 'Close' : 'Build'}
                  </button>
                )}
              </div>

              {loc.buildings.length === 0 ? (
                <div className="text-[11px] font-semibold text-[#755841]">
                  No buildings constructed yet.
                </div>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {loc.buildings.map((inst) => {
                    const def = worldStatic.buildings[inst.buildingId];
                    return (
                      <div
                        key={inst.buildingId}
                        title={`${def?.name ?? inst.buildingId} · Staffing ${Math.round(inst.staffing * 100)}% · Profit ${inst.profitability.toFixed(2)}d`}
                        className="rounded-lg border border-[#cbb28b] bg-[#fff8e7] px-2 py-0.5 text-[10px] font-bold text-[#4a3525]"
                      >
                        {def?.name ?? inst.buildingId}{' '}
                        <span className="text-[#8c5a18]">Lv.{inst.level}</span>
                        {!inst.active && <span className="text-[#983e31]"> · Offline {inst.repairDay && Math.max(0, inst.repairDay - snapshot.dayCount) + ' days'}</span>}
                      </div>
                    );
                  })}
                </div>
              )}

              {loc.constructionQueue.map((item) => {
                const def = worldStatic.buildings[item.buildingId];
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-lg border border-[#74c489] bg-[#eaf8ee] px-2 py-1 text-[10px] font-bold text-[#2c6b3d]"
                  >
                    <span className="flex items-center gap-1">
                      <Hammer className="h-3 w-3" />
                      Building {def?.name ?? item.buildingId} ({item.daysRemaining}d)
                    </span>
                    {isOwnedByPlayer && (
                      <button
                        onClick={() =>
                          sendCommand({
                            type: 'CANCEL_CONSTRUCTION',
                            locationId: loc.id,
                            constructionId: item.id,
                          })
                        }
                        className="text-[#cc4b41] hover:underline"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                );
              })}

              {showBuildPicker && isOwnedByPlayer && (
                <div className="mt-1 max-h-40 space-y-1 overflow-y-auto rounded-xl border-2 border-[#cbb28b] bg-[#fdf3dc] p-1.5">
                  {buildableDefs.map((b) => {
                    const cost = buildingCost(b.cost, player);
                    const canAfford = player.treasury >= cost && loc.controllerId === player.id;
                    return (
                      <button
                        key={b.id}
                        disabled={!canAfford}
                        onClick={() => {
                          sendCommand({
                            type: 'BUILD_BUILDING',
                            locationId: loc.id,
                            buildingId: b.id,
                          });
                          setShowBuildPicker(false);
                        }}
                        className="flex w-full items-center justify-between rounded-lg border border-[#e3cfa6] bg-[#fffcf3] px-2 py-1 text-left text-[11px] hover:border-[#4a3525] disabled:opacity-50"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-bold text-[#4a3525]">
                            {b.name}
                          </div>
                          <div className="truncate text-[10px] text-[#755841]">
                            {b.description}
                          </div>
                        </div>
                        <span className="ml-2 shrink-0 rounded-md bg-[#fce3a4] px-1.5 py-0.5 font-display text-[10px] font-bold text-[#3d2410]">
                          {cost}d
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {/* Stationed Forces & Move Action */}
        {(stationedArmies.length > 0 ||
          stationedNavies.length > 0 ||
          (selectedArmy && selectedArmy.ownerId === playerId && !loc.isSea && selectedArmy.locationId !== loc.id)) && (
          <div className="parchment-card space-y-1.5 p-2">
            <div className="font-display text-xs font-bold text-[#4a3525]">
              Forces & Orders
            </div>
            {selectedArmy &&
              selectedArmy.ownerId === playerId &&
              !loc.isSea &&
              selectedArmy.locationId !== loc.id && (
                <button
                  onClick={() => requestArmyMove(selectedArmy.id, loc.id)}
                  className="storybook-btn storybook-btn-emerald w-full py-1.5 text-xs"
                >
                  <Shield className="h-3.5 w-3.5" />
                  March {selectedArmy.name} Here
                </button>
              )}
            {stationedArmies.map((army) => (
              <button
                key={army.id}
                onClick={() => selectArmy(army.id)}
                className={`flex w-full items-center justify-between rounded-lg border px-2 py-1 text-[11px] font-bold ${
                  selectedArmyId === army.id
                    ? 'border-[#4a3525] bg-[#fce3a4]'
                    : 'border-[#e3cfa6] bg-[#fffcf3] hover:border-[#4a3525]'
                }`}
              >
                <span className="flex items-center gap-1.5 truncate">
                  <span className="truncate">{army.name}</span>
                  {army.order && army.order !== 'idle' && (
                    <span className="rounded bg-[#f4e4c1] px-1 text-[9px] uppercase text-[#7a4d11]">
                      {army.order.replace('_', ' ')}
                    </span>
                  )}
                </span>
                <span className="shrink-0">
                  {formatPop(getArmyStrength(army.regiments))} troops
                  {(army.entrenchment ?? 0) > 5
                    ? ` · 🛡${Math.round(army.entrenchment ?? 0)}%`
                    : ''}
                </span>
              </button>
            ))}
            {stationedNavies.map((navy) => (
              <button
                key={navy.id}
                onClick={() => selectNavy(navy.id)}
                className={`flex w-full items-center justify-between rounded-lg border px-2 py-1 text-[11px] font-bold ${
                  selectedNavyId === navy.id
                    ? 'border-[#4a3525] bg-[#dceef7]'
                    : 'border-[#e3cfa6] bg-[#fffcf3] hover:border-[#4a3525]'
                }`}
              >
                <span>{navy.name}</span>
                <span>{getShipCount(navy.ships)} ships</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

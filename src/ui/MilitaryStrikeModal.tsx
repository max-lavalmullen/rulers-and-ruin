// ============================================================================
// Unified HOI4 Military Operations & Strategic Strike Modal
// Supports Airstrike, Cruise Missile, Drone Swarm, Carrier Strike,
// Cyber Grid Disruption, Strategic Bombing, and Strategic Nuclear Strike
// ============================================================================

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  Bomb,
  Cpu,
  Crosshair,
  Flame,
  Plane,
  Radiation,
  Rocket,
  ShieldAlert,
  Wifi,
  X,
} from 'lucide-react';
import {
  DEFCON_LABELS,
  MILITARY_DOCTRINES,
  MILITARY_STRIKE_DEFS,
} from '../shared/constants';
import type { MilitaryStrikeType } from '../shared/types';
import { useGameStore } from '../store/gameStore';
import { FlagShield } from './CuteIcons';
import { formatPop, getArmyStrength } from './formatters';

const STRIKE_ORDER: MilitaryStrikeType[] = [
  'airstrike',
  'cruise_missile',
  'drone_swarm',
  'carrier_strike',
  'cyber_strike',
  'strategic_bombing',
  'nuclear_strike',
];

const STRIKE_SHORT_LABELS: Record<MilitaryStrikeType, string> = {
  airstrike: 'Airstrike',
  cruise_missile: 'Cruise Missile',
  drone_swarm: 'Drone Swarm',
  carrier_strike: 'Carrier Strike',
  cyber_strike: 'Cyber Strike',
  strategic_bombing: 'Strat. Bomb',
  nuclear_strike: 'Nuclear',
};

function StrikeIcon({
  type,
  className = 'h-4 w-4',
}: {
  type: MilitaryStrikeType;
  className?: string;
}) {
  switch (type) {
    case 'airstrike':
      return <Plane className={className} />;
    case 'cruise_missile':
      return <Rocket className={className} />;
    case 'drone_swarm':
      return <Cpu className={className} />;
    case 'carrier_strike':
      return <Anchor className={className} />;
    case 'cyber_strike':
      return <Wifi className={className} />;
    case 'strategic_bombing':
      return <Bomb className={className} />;
    case 'nuclear_strike':
      return <Radiation className={className} />;
  }
}

export const MilitaryStrikeModal: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const strikeTargetLocationId = useGameStore((s) => s.strikeTargetLocationId);
  const nukeTargetLocationId = useGameStore((s) => s.nukeTargetLocationId);
  const strikeDefaultType = useGameStore((s) => s.strikeDefaultType);
  const closeStrikeModal = useGameStore((s) => s.closeStrikeModal);
  const launchMilitaryStrike = useGameStore((s) => s.launchMilitaryStrike);

  const targetLocId = strikeTargetLocationId ?? nukeTargetLocationId;

  const [selectedType, setSelectedType] = useState<MilitaryStrikeType>(strikeDefaultType);
  const [intensity, setIntensity] = useState(1);

  useEffect(() => {
    setSelectedType(strikeDefaultType);
    setIntensity(1);
  }, [targetLocId, strikeDefaultType]);

  if (!snapshot || !targetLocId) return null;
  const loc = snapshot.locations[targetLocId];
  if (!loc) return null;

  const playerId = snapshot.playerCountryId;
  const player = snapshot.countries[playerId];
  if (!player) return null;

  const effectiveTargetOwnerId = loc.controllerId ?? loc.ownerId;
  const targetCountry = effectiveTargetOwnerId
    ? snapshot.countries[effectiveTargetOwnerId]
    : null;

  const year = snapshot.date.year;
  const isAtWar = targetCountry
    ? Object.values(snapshot.wars).some(
        (w) =>
          (w.attackers.includes(playerId) && w.defenders.includes(targetCountry.id)) ||
          (w.defenders.includes(playerId) && w.attackers.includes(targetCountry.id))
      )
    : false;

  const activeCarriers =
    player.carrierCount ??
    Object.values(snapshot.navies)
      .filter((n) => n.ownerId === playerId)
      .reduce(
        (sum, n) =>
          sum + n.ships.reduce((s, g) => s + (g.type === 'carrier' ? g.count : 0), 0),
        0
      );

  const stockpiles = {
    airWings: Math.floor(player.airWings ?? 0),
    cruiseMissiles: Math.floor(player.cruiseMissiles ?? 0),
    droneSwarms: Math.floor(player.droneSwarms ?? 0),
    carrierCount: Math.floor(activeCarriers),
    nuclearStockpile: Math.floor(player.nuclearStockpile ?? 0),
  };

  const def = MILITARY_STRIKE_DEFS[selectedType];
  const isNuke = selectedType === 'nuclear_strike';

  const getAvailableOrdnance = (type: MilitaryStrikeType): number => {
    const d = MILITARY_STRIKE_DEFS[type];
    if (d.ordnanceKey === 'none') return 999;
    return stockpiles[d.ordnanceKey];
  };

  const maxIntensity = (() => {
    if (isNuke) {
      return Math.max(1, Math.min(5, stockpiles.nuclearStockpile));
    }
    if (def.ordnanceKey === 'none' || def.ordnanceKey === 'carrierCount') {
      return 3;
    }
    const avail = getAvailableOrdnance(selectedType);
    const byOrdnance = def.ordnanceCost > 0 ? Math.floor(avail / def.ordnanceCost) : 3;
    return Math.max(1, Math.min(3, byOrdnance));
  })();

  const clampedIntensity = Math.max(1, Math.min(intensity, maxIntensity));
  const totalDucats = def.ducatsCost * clampedIntensity;
  const totalOrdnance = def.ordnanceCost * clampedIntensity;

  const doctrine = MILITARY_DOCTRINES[player.militaryDoctrine ?? 'combined_arms'];
  const docAirMult = 1 + (doctrine?.airDroneBonus ?? 0);

  const stationedEnemyTroops = Object.values(snapshot.armies)
    .filter((a) => a.locationId === loc.id && a.ownerId !== playerId)
    .reduce((acc, a) => acc + getArmyStrength(a.regiments), 0);

  // Blocked reason matching sim/systems/military.ts 1:1
  const getBlockedReason = (type: MilitaryStrikeType, mult: number): string | null => {
    const d = MILITARY_STRIKE_DEFS[type];
    if (!targetCountry || targetCountry.id === playerId) {
      return 'Cannot launch a military strike against your own or unowned territory.';
    }
    if (year < d.minYear) {
      return `${d.name} unlocks in ${d.minYear} (current year: ${year}).`;
    }
    if (
      d.requiredAdvanceId &&
      !player.researchedAdvanceIds.includes(d.requiredAdvanceId) &&
      !(type === 'nuclear_strike' && stockpiles.nuclearStockpile > 0)
    ) {
      return `${d.name} requires researching ${d.requiredAdvanceId.replace(/_/g, ' ')}.`;
    }
    if (d.requiresWar && !isAtWar) {
      return `You must be at war with ${targetCountry.name} to authorize ${d.name}.`;
    }
    const costD = d.ducatsCost * mult;
    if (player.treasury < costD) {
      return `Need ${costD} ducats in treasury (have ${Math.floor(player.treasury)}d).`;
    }
    if (d.ordnanceKey === 'carrierCount') {
      if (stockpiles.carrierCount < 1) {
        return 'Requires at least 1 active Aircraft Carrier (CVN) in your fleet.';
      }
    } else if (d.ordnanceKey !== 'none') {
      const need = d.ordnanceCost * mult;
      const have = stockpiles[d.ordnanceKey];
      if (have < need) {
        const label =
          d.ordnanceKey === 'nuclearStockpile'
            ? 'Nuclear Warhead(s)'
            : d.ordnanceKey === 'airWings'
              ? 'Air Wing(s)'
              : d.ordnanceKey === 'cruiseMissiles'
                ? 'Cruise Missile(s)'
                : 'Drone Swarm(s)';
        return `Need ${need} ${label} (have ${have}). Produce more in Military Operations.`;
      }
    }
    return null;
  };

  const blockedReason = getBlockedReason(selectedType, clampedIntensity);

  // Nuclear metrics
  const enemyNukes = Math.floor(targetCountry?.nuclearStockpile ?? 0);
  const estNukePopLossPct = Math.min(85, 35 + (clampedIntensity - 1) * 14);
  const estNukeCasualties = Math.round(loc.totalPopulation * (estNukePopLossPct / 100));
  const estFallout = Math.min(100, Math.round((loc.radiationLevel ?? 0) + 70 * clampedIntensity));
  const currentDefcon = snapshot.defconLevel ?? player.defconLevel ?? 5;
  const nextDefcon = Math.max(1, currentDefcon - 1) as 1 | 2 | 3 | 4 | 5;
  const defconMeta = DEFCON_LABELS[nextDefcon];

  // Conventional metrics
  const estArmyDamagePct = Math.min(
    72,
    Math.round(def.armyDamagePct * clampedIntensity * docAirMult * 100)
  );
  const estFortDamage = Math.min(loc.fortLevel, def.fortDamage * clampedIntensity);
  const estControlDrop = Math.abs(def.controlDelta) * clampedIntensity;
  const estAntagonism = def.antagonismAdded * clampedIntensity;

  const headerGradient = isNuke
    ? 'linear-gradient(135deg, #a82c24 0%, #d95d52 100%)'
    : selectedType === 'cyber_strike'
      ? 'linear-gradient(135deg, #274a75 0%, #487bb3 100%)'
      : selectedType === 'carrier_strike'
        ? 'linear-gradient(135deg, #1f536e 0%, #3d8cb3 100%)'
        : 'linear-gradient(135deg, #7d3c23 0%, #c96c38 100%)';

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#1e120c]/60 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeStrikeModal();
      }}
    >
      <div
        className={`parchment-panel animate-cozy-pop flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden border-[3px] ${
          isNuke ? 'border-[#9c3228]' : 'border-[#4a3525]'
        }`}
      >
        {/* Tactical Header */}
        <div
          className="flex items-center justify-between border-b-2 border-[#4a3525] px-5 py-3 text-[#fffdf5]"
          style={{ background: headerGradient }}
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#fff8e7] bg-[#f7cf6d] text-[#3d2410]">
              <StrikeIcon type={selectedType} className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold leading-tight">
                {def.name}
              </h2>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#fce3a4]">
                Joint Strike Ops · Target: {loc.name}
                {targetCountry ? ` (${targetCountry.name})` : ''}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={closeStrikeModal}
            className="rounded-lg border-2 border-[#4a3525] bg-[#fff8e7] p-1 text-[#4a3525] hover:bg-[#f7cf6d]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
          {/* 7-Strike Operation Selector Grid */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-[#755841]">
              <span className="flex items-center gap-1">
                <Crosshair className="h-3.5 w-3.5" />
                Select Strike Operation
              </span>
              <span>
                Doctrine: <strong className="text-[#4a3525]">{doctrine?.name ?? 'Combined Arms'}</strong>{' '}
                (+{Math.round((doctrine?.airDroneBonus ?? 0) * 100)}% Air/Drone)
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-7">
              {STRIKE_ORDER.map((type) => {
                const sDef = MILITARY_STRIKE_DEFS[type];
                const active = selectedType === type;
                const unlockedByYear = year >= sDef.minYear;
                const avail = getAvailableOrdnance(type);
                const subLabel = !unlockedByYear
                  ? `${sDef.minYear}`
                  : sDef.ordnanceKey === 'none'
                    ? `${sDef.ducatsCost}d`
                    : sDef.ordnanceKey === 'carrierCount'
                      ? `${avail} CVN`
                      : `${avail} avail`;

                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => {
                      setSelectedType(type);
                      setIntensity(1);
                    }}
                    className={`flex flex-col items-center justify-center gap-0.5 rounded-xl border-2 px-1 py-1.5 text-center transition ${
                      active
                        ? type === 'nuclear_strike'
                          ? 'border-[#9c3228] bg-[#fdebe8] text-[#9c3228] shadow-sm'
                          : 'border-[#4a3525] bg-[#fce3a4] text-[#3d2410] shadow-sm'
                        : unlockedByYear
                          ? 'border-[#d6be96] bg-[#fffdf5] text-[#5e4430] hover:border-[#4a3525]'
                          : 'border-[#e3cfa6] bg-[#f4e9d3] text-[#9b8269] opacity-75'
                    }`}
                  >
                    <StrikeIcon type={type} className="h-4 w-4" />
                    <span className="line-clamp-1 text-[10px] font-extrabold leading-tight">
                      {STRIKE_SHORT_LABELS[type]}
                    </span>
                    <span className="text-[9px] font-bold opacity-85">{subLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {blockedReason && (
            <div className="flex items-center gap-2 rounded-xl border-2 border-[#cc4b41] bg-[#fdebe8] px-3 py-2 font-bold text-[#9c3228]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{blockedReason}</span>
            </div>
          )}

          {/* Target Summary & Description */}
          <div className="parchment-card space-y-1.5 p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {targetCountry && (
                  <FlagShield
                    flag={targetCountry.flag}
                    flagSpec={targetCountry.flagSpec}
                    iso2={targetCountry.iso2}
                    size={32}
                  />
                )}
                <div>
                  <div className="font-display text-sm font-bold text-[#4a3525]">
                    {loc.name}
                    {loc.stateOrRegionLabel && loc.stateOrRegionLabel !== loc.name
                      ? ` · ${loc.stateOrRegionLabel}`
                      : ''}
                  </div>
                  <div className="text-[11px] font-semibold text-[#755841]">
                    Pop {formatPop(loc.totalPopulation)} · Fort Lv.{loc.fortLevel} · Control{' '}
                    {Math.round(loc.control)}%
                    {stationedEnemyTroops > 0
                      ? ` · ${formatPop(stationedEnemyTroops)} enemy troops`
                      : ''}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-bold text-[#755841]">
                  {def.requiresWar ? (isAtWar ? 'At War' : 'Peace') : 'Covert / War'}
                </div>
                <div className="font-display text-xs font-bold text-[#4a3525]">
                  {def.ordnanceKey === 'none'
                    ? `${totalDucats}d Cost`
                    : def.ordnanceKey === 'carrierCount'
                      ? `⚓ ${stockpiles.carrierCount} CVN · ${totalDucats}d`
                      : isNuke
                        ? `☢ ${stockpiles.nuclearStockpile.toLocaleString()} Stockpile`
                        : `${getAvailableOrdnance(selectedType)} Avail · ${totalDucats}d`}
                </div>
              </div>
            </div>
            <p className="text-[11px] font-semibold leading-snug text-[#5e4430]">
              {def.description}
            </p>
          </div>

          {/* Salvo / Wave Intensity Selector */}
          <div className="parchment-card space-y-1.5 p-3">
            <div className="flex items-center justify-between font-bold">
              <span>
                {isNuke ? 'Salvo Size (Warheads to Launch)' : 'Operation Scale (Strike Waves)'}
              </span>
              <span className="font-display text-sm text-[#9c3228]">
                {isNuke
                  ? `${clampedIntensity} Warhead${clampedIntensity > 1 ? 's' : ''}`
                  : `Wave ×${clampedIntensity}`}{' '}
                {!isNuke && (
                  <span className="text-[11px] font-bold text-[#755841]">
                    ({totalDucats}d
                    {totalOrdnance > 0 ? ` · ${totalOrdnance} ordnance` : ''})
                  </span>
                )}
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={maxIntensity}
              value={clampedIntensity}
              disabled={maxIntensity <= 1}
              onChange={(e) => setIntensity(Number(e.target.value))}
              className="w-full accent-[#cc4b41]"
            />
          </div>

          {/* Impact Forecast Grid */}
          {isNuke ? (
            <>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="parchment-card border-[#ec7c70] bg-[#fdebe8] p-2">
                  <Flame className="mx-auto mb-0.5 h-4 w-4 text-[#cc4b41]" />
                  <div className="text-[9px] font-bold text-[#755841]">Est. Casualties</div>
                  <div className="font-display text-xs font-bold text-[#9c3228]">
                    ~{formatPop(estNukeCasualties)}
                  </div>
                </div>
                <div className="parchment-card border-[#e5a93c] bg-[#fff5db] p-2">
                  <Radiation className="mx-auto mb-0.5 h-4 w-4 text-[#b57b1d]" />
                  <div className="text-[9px] font-bold text-[#755841]">Radiation Fallout</div>
                  <div className="font-display text-xs font-bold text-[#7a4d11]">
                    {estFallout}%
                  </div>
                </div>
                <div className="parchment-card p-2">
                  <ShieldAlert
                    className="mx-auto mb-0.5 h-4 w-4"
                    style={{ color: defconMeta.color }}
                  />
                  <div className="text-[9px] font-bold text-[#755841]">Global Alert</div>
                  <div
                    className="font-display text-xs font-bold"
                    style={{ color: defconMeta.color }}
                  >
                    {defconMeta.label}
                  </div>
                </div>
              </div>

              {/* MAD Retaliation Warning */}
              {enemyNukes > 0 && targetCountry ? (
                <div className="flex items-start gap-2.5 rounded-xl border-2 border-[#9c3228] bg-[#fce0dc] p-3 text-[11px] font-bold text-[#7d1f18]">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#cc4b41]" />
                  <div>
                    <div className="font-display text-xs font-extrabold uppercase">
                      MAD Retaliation Warning!
                    </div>
                    <p className="mt-0.5 font-semibold leading-snug">
                      {targetCountry.name} possesses{' '}
                      <strong>{enemyNukes.toLocaleString()} nuclear warheads</strong> and will
                      immediately launch a retaliatory counter-strike against your homeland!
                      Global Antagonism will also surge by +35.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-[#cbb28b] bg-[#fdf3dc] px-3 py-2 text-[11px] font-semibold text-[#5e4430]">
                  Target has no nuclear arsenal. Strike will still inflict +35 Global Antagonism
                  and contaminate {loc.name} with radioactive fallout.
                </div>
              )}
            </>
          ) : (
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="parchment-card border-[#ec7c70] bg-[#fdebe8] p-2">
                <Flame className="mx-auto mb-0.5 h-4 w-4 text-[#cc4b41]" />
                <div className="text-[9px] font-bold text-[#755841]">Army Casualties</div>
                <div className="font-display text-xs font-bold text-[#9c3228]">
                  -{estArmyDamagePct}% Strength
                </div>
                <div className="text-[9px] font-semibold text-[#755841]">
                  {selectedType === 'cyber_strike'
                    ? 'Resets Plan & -35% Entr'
                    : 'Morale -20%'}
                </div>
              </div>
              <div className="parchment-card border-[#e5a93c] bg-[#fff5db] p-2">
                <Bomb className="mx-auto mb-0.5 h-4 w-4 text-[#b57b1d]" />
                <div className="text-[9px] font-bold text-[#755841]">Fort &amp; Control</div>
                <div className="font-display text-xs font-bold text-[#7a4d11]">
                  {estFortDamage > 0 ? `-${estFortDamage} Fort · ` : ''}-{estControlDrop}% Ctrl
                </div>
                <div className="text-[9px] font-semibold text-[#755841]">
                  +{def.devastationAdded * clampedIntensity}% Devastation
                </div>
              </div>
              <div className="parchment-card p-2">
                <ShieldAlert className="mx-auto mb-0.5 h-4 w-4 text-[#2c668a]" />
                <div className="text-[9px] font-bold text-[#755841]">Cost &amp; Diplomacy</div>
                <div className="font-display text-xs font-bold text-[#4a3525]">
                  {totalDucats}d · +{estAntagonism} Antag
                </div>
                <div className="text-[9px] font-semibold text-[#755841]">
                  {totalOrdnance > 0
                    ? `Uses ${totalOrdnance} ordnance`
                    : def.ordnanceKey === 'carrierCount'
                      ? 'Carrier reusable'
                      : 'No ordnance used'}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Confirm */}
        <div className="flex items-center justify-between border-t-2 border-[#cbb28b] bg-[#f4e4c1] px-5 py-3">
          <button
            type="button"
            onClick={closeStrikeModal}
            className="storybook-btn px-4 py-2 text-xs"
          >
            Abort Operation
          </button>
          <button
            type="button"
            disabled={Boolean(blockedReason)}
            onClick={() => launchMilitaryStrike(selectedType, loc.id, clampedIntensity)}
            className={`storybook-btn px-5 py-2 text-sm ${
              isNuke ? 'storybook-btn-coral' : 'storybook-btn-gold'
            }`}
          >
            <StrikeIcon type={selectedType} className="h-4 w-4" />
            Authorize {STRIKE_SHORT_LABELS[selectedType]} (
            {isNuke ? `${clampedIntensity}` : `×${clampedIntensity}`})
          </button>
        </div>
      </div>
    </div>
  );
};

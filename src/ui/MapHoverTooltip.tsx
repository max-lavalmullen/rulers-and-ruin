// ============================================================================
// Rich Paradox-Style Map Hover Atlas Tooltip
// Shows State/Region, Flag, Terrain, Pops, Control, RGO, Landmarks, Forces
// ============================================================================

import React from 'react';
import {
  Anchor,
  Castle,
  Radiation,
  Rocket,
  Shield,
} from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { FlagShield, GoodIcon } from './CuteIcons';
import { formatPop, getArmyStrength, getShipCount, titleCase } from './formatters';

export const MapHoverTooltip: React.FC = () => {
  const phase = useGameStore((s) => s.phase);
  const viewLayer = useGameStore((s) => s.viewLayer);
  const snapshot = useGameStore((s) => s.snapshot);
  const worldStatic = useGameStore((s) => s.worldStatic);
  const hoveredLocationId = useGameStore((s) => s.hoveredLocationId);

  if (phase !== 'playing' || viewLayer !== 'earth' || !snapshot || !hoveredLocationId) {
    return null;
  }

  const loc = snapshot.locations[hoveredLocationId];
  const locStatic = worldStatic?.locations[hoveredLocationId];
  if (!loc) return null;

  const owner = loc.ownerId ? snapshot.countries[loc.ownerId] : null;
  const controller = loc.controllerId ? snapshot.countries[loc.controllerId] : null;
  const isOccupied = Boolean(loc.ownerId && loc.controllerId && loc.ownerId !== loc.controllerId);
  const rgoGood = worldStatic?.goods[loc.rgoGoodId];
  const stateLabel = loc.stateOrRegionLabel ?? locStatic?.stateOrRegionLabel;
  const landmark = loc.landmarkName ?? locStatic?.landmarkName;
  const hasLaunchpad = Boolean(loc.hasLaunchpad ?? locStatic?.hasLaunchpad);
  const radiation = Math.round(loc.radiationLevel ?? 0);

  const stationedArmies = Object.values(snapshot.armies).filter(
    (a) => a.locationId === loc.id
  );
  const stationedNavies = Object.values(snapshot.navies).filter(
    (n) => n.locationId === loc.id
  );
  const totalTroops = stationedArmies.reduce(
    (acc, a) => acc + getArmyStrength(a.regiments),
    0
  );
  const totalShips = stationedNavies.reduce(
    (acc, n) => acc + getShipCount(n.ships),
    0
  );
  const carrierCount = stationedNavies.reduce(
    (acc, n) =>
      acc +
      n.ships
        .filter((s) => s.type === 'carrier')
        .reduce((sAcc, s) => sAcc + s.count, 0),
    0
  );

  return (
    <div className="pointer-events-none fixed top-[66px] left-1/2 z-10 -translate-x-1/2">
      <div className="parchment-panel flex flex-wrap items-center gap-2 px-3 py-1.5 text-xs font-bold shadow-md">
        {owner && <FlagShield flag={owner.flag} flagSpec={owner.flagSpec} iso2={owner.iso2} size={22} />}

        <div className="leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="font-display text-xs font-bold text-[#4a3525]">
              {loc.name}
            </span>
            {stateLabel && stateLabel !== loc.name && (
              <span className="rounded bg-[#fce3a4] px-1.5 py-0.2 text-[9px] font-extrabold uppercase text-[#5e3807]">
                {stateLabel}
              </span>
            )}
            {owner && (
              <span className="text-[11px] font-bold text-[#755841]">
                · {owner.name}
              </span>
            )}
            {isOccupied && controller && (
              <span className="rounded bg-[#fdebe8] px-1.5 py-0.2 text-[9px] font-extrabold text-[#9c3228]">
                Occ. {controller.tag}
              </span>
            )}
          </div>

          {!loc.isSea ? (
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-[#5e4430]">
              <span>{titleCase(loc.terrain)}</span>
              <span>·</span>
              <span>{formatPop(loc.totalPopulation)} pops</span>
              {owner ? (
                <>
                  <span>·</span>
                  <span>Ctrl {Math.round(loc.control)}%</span>
                </>
              ) : (
                <>
                  <span>·</span>
                  <span className="text-[#28633a]">Unclaimed Frontier</span>
                </>
              )}
              {rgoGood && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-0.5 font-bold text-[#4a3525]">
                    <GoodIcon goodId={rgoGood.id} color={rgoGood.color} size={13} />
                    {rgoGood.name}
                  </span>
                </>
              )}
              {loc.fortLevel > 0 && (
                <span className="inline-flex items-center gap-0.5 rounded bg-[#f4e4c1] px-1 text-[9px] font-extrabold text-[#4a3525]">
                  <Castle className="h-2.5 w-2.5" />
                  F{loc.fortLevel}
                </span>
              )}
            </div>
          ) : (
            <div className="text-[10px] font-semibold text-[#2c668a]">
              Sea Zone · Maritime Presence {Math.round(loc.maritimePresence)}%
            </div>
          )}
        </div>

        {/* Special Badges: Landmark / Launchpad, Radiation, Stationed Forces */}
        {(landmark || hasLaunchpad) && (
          <span className="inline-flex items-center gap-1 rounded-lg border border-[#7c5be8] bg-[#f3ecff] px-2 py-0.5 text-[10px] font-extrabold text-[#4c247d]">
            <Rocket className="h-3 w-3" />
            {landmark || 'Orbital Launchpad'}
          </span>
        )}

        {radiation > 0 && (
          <span className="inline-flex items-center gap-1 rounded-lg border border-[#cc4b41] bg-[#fdebe8] px-2 py-0.5 text-[10px] font-extrabold text-[#9c3228]">
            <Radiation className="h-3 w-3" />
            Fallout {radiation}%
          </span>
        )}

        {totalTroops > 0 && (
          <span className="inline-flex items-center gap-1 rounded-lg border border-[#cbb28b] bg-[#fffdf5] px-1.5 py-0.5 text-[10px] font-extrabold text-[#4a3525]">
            <Shield className="h-3 w-3 text-[#c75c5c]" />
            {formatPop(totalTroops)}
          </span>
        )}

        {totalShips > 0 && (
          <span className="inline-flex items-center gap-1 rounded-lg border border-[#cbb28b] bg-[#e1f1fa] px-1.5 py-0.5 text-[10px] font-extrabold text-[#1f4d6b]">
            <Anchor className="h-3 w-3" />
            {totalShips}
            {carrierCount > 0 ? ` (${carrierCount} CVN)` : ''}
          </span>
        )}
      </div>
    </div>
  );
};

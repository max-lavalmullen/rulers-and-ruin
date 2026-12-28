// ============================================================================
// Strategic Nuclear Strike Confirmation Modal
// Warheads selector, Fallout/Casualties preview, DEFCON & MAD Retaliation
// ============================================================================

import React, { useState } from 'react';
import {
  AlertTriangle,
  Flame,
  Radiation,
  ShieldAlert,
  X,
} from 'lucide-react';
import { DEFCON_LABELS } from '../shared/constants';
import { useGameStore } from '../store/gameStore';
import { FlagShield } from './CuteIcons';
import { formatPop, getArmyStrength } from './formatters';

export const NukeConfirmModal: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const nukeTargetLocationId = useGameStore((s) => s.nukeTargetLocationId);
  const closeNukeModal = useGameStore((s) => s.closeNukeModal);
  const launchNuke = useGameStore((s) => s.launchNuke);

  const [warheadCount, setWarheadCount] = useState(1);

  if (!snapshot || !nukeTargetLocationId) return null;
  const loc = snapshot.locations[nukeTargetLocationId];
  if (!loc) return null;

  const playerId = snapshot.playerCountryId;
  const player = snapshot.countries[playerId];
  const targetCountry = loc.ownerId ? snapshot.countries[loc.ownerId] : null;
  if (!player) return null;

  const myStockpile = Math.floor(player.nuclearStockpile ?? 0);
  const enemyStockpile = Math.floor(targetCountry?.nuclearStockpile ?? 0);
  const maxLaunch = Math.max(1, Math.min(5, myStockpile));
  const clampedCount = Math.min(warheadCount, maxLaunch);

  const isAtWar = targetCountry
    ? Object.values(snapshot.wars).some(
        (w) =>
          (w.attackers.includes(playerId) && w.defenders.includes(targetCountry.id)) ||
          (w.defenders.includes(playerId) && w.attackers.includes(targetCountry.id))
      )
    : false;

  const stationedEnemyTroops = Object.values(snapshot.armies)
    .filter((a) => a.locationId === loc.id && a.ownerId !== playerId)
    .reduce((acc, a) => acc + getArmyStrength(a.regiments), 0);

  const estPopLossPct = Math.min(85, 35 + (clampedCount - 1) * 14);
  const estCasualties = Math.round(loc.totalPopulation * (estPopLossPct / 100));
  const estFallout = Math.min(100, Math.round((loc.radiationLevel ?? 0) + 70 * clampedCount));

  const currentDefcon = snapshot.defconLevel ?? player.defconLevel ?? 5;
  const nextDefcon = Math.max(1, currentDefcon - 1) as 1 | 2 | 3 | 4 | 5;
  const defconMeta = DEFCON_LABELS[nextDefcon];

  const blockedReason =
    myStockpile < 1
      ? 'Your nuclear stockpile is empty. Construct warheads in Military first.'
      : !targetCountry || targetCountry.id === playerId
        ? 'Cannot target your own or unowned territory.'
        : !isAtWar
          ? `You must be at war with ${targetCountry.name} to authorize a nuclear strike.`
          : null;

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#230e0e]/60 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeNukeModal();
      }}
    >
      <div className="parchment-panel animate-cozy-pop w-full max-w-lg overflow-hidden border-[3px] border-[#9c3228]">
        {/* Crimson Hazard Header */}
        <div
          className="flex items-center justify-between border-b-2 border-[#4a3525] px-5 py-3 text-[#fffdf5]"
          style={{
            background: 'linear-gradient(135deg, #a82c24 0%, #d95d52 100%)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#fff8e7] bg-[#f7cf6d] text-[#3d2410]">
              <Radiation className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold leading-tight">
                Strategic Nuclear Strike
              </h2>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#fce3a4]">
                Target: {loc.name}
                {targetCountry ? ` (${targetCountry.name})` : ''}
              </div>
            </div>
          </div>
          <button
            onClick={closeNukeModal}
            className="rounded-lg border-2 border-[#4a3525] bg-[#fff8e7] p-1 text-[#4a3525] hover:bg-[#f7cf6d]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-3 p-4 text-xs">
          {blockedReason && (
            <div className="flex items-center gap-2 rounded-xl border-2 border-[#cc4b41] bg-[#fdebe8] px-3 py-2 font-bold text-[#9c3228]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{blockedReason}</span>
            </div>
          )}

          {/* Target Summary */}
          <div className="parchment-card flex items-center justify-between gap-3 p-3">
            <div className="flex items-center gap-2.5">
              {targetCountry && <FlagShield flag={targetCountry.flag} size={32} />}
              <div>
                <div className="font-display text-sm font-bold text-[#4a3525]">
                  {loc.name}
                  {loc.stateOrRegionLabel && loc.stateOrRegionLabel !== loc.name
                    ? ` · ${loc.stateOrRegionLabel}`
                    : ''}
                </div>
                <div className="text-[11px] font-semibold text-[#755841]">
                  Population {formatPop(loc.totalPopulation)} · Fort Lv.{loc.fortLevel}
                  {stationedEnemyTroops > 0
                    ? ` · ${formatPop(stationedEnemyTroops)} enemy troops`
                    : ''}
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-bold text-[#755841]">Your Arsenal</div>
              <div className="font-display text-sm font-bold text-[#9c3228]">
                ☢ {myStockpile.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Warhead Count Selector */}
          <div className="parchment-card space-y-2 p-3">
            <div className="flex items-center justify-between font-bold">
              <span>Salvo Size (Warheads to Launch)</span>
              <span className="font-display text-sm text-[#9c3228]">
                {clampedCount} Warhead{clampedCount > 1 ? 's' : ''}
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={maxLaunch}
              value={clampedCount}
              disabled={myStockpile <= 1}
              onChange={(e) => setWarheadCount(Number(e.target.value))}
              className="w-full accent-[#cc4b41]"
            />
          </div>

          {/* Impact Forecast Grid */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="parchment-card border-[#ec7c70] bg-[#fdebe8] p-2">
              <Flame className="mx-auto mb-0.5 h-4 w-4 text-[#cc4b41]" />
              <div className="text-[9px] font-bold text-[#755841]">Est. Casualties</div>
              <div className="font-display text-xs font-bold text-[#9c3228]">
                ~{formatPop(estCasualties)}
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
              <ShieldAlert className="mx-auto mb-0.5 h-4 w-4" style={{ color: defconMeta.color }} />
              <div className="text-[9px] font-bold text-[#755841]">Global Alert</div>
              <div className="font-display text-xs font-bold" style={{ color: defconMeta.color }}>
                {defconMeta.label}
              </div>
            </div>
          </div>

          {/* MAD Retaliation Warning */}
          {enemyStockpile > 0 && targetCountry ? (
            <div className="flex items-start gap-2.5 rounded-xl border-2 border-[#9c3228] bg-[#fce0dc] p-3 text-[11px] font-bold text-[#7d1f18]">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#cc4b41]" />
              <div>
                <div className="font-display text-xs font-extrabold uppercase">
                  MAD Retaliation Warning!
                </div>
                <p className="mt-0.5 font-semibold leading-snug">
                  {targetCountry.name} possesses{' '}
                  <strong>{enemyStockpile.toLocaleString()} nuclear warheads</strong> and
                  will immediately launch a retaliatory counter-strike against your homeland!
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
        </div>

        {/* Footer Confirm */}
        <div className="flex items-center justify-between border-t-2 border-[#cbb28b] bg-[#f4e4c1] px-5 py-3">
          <button
            type="button"
            onClick={closeNukeModal}
            className="storybook-btn px-4 py-2 text-xs"
          >
            Abort Launch
          </button>
          <button
            type="button"
            disabled={Boolean(blockedReason)}
            onClick={() => launchNuke(loc.id, clampedCount)}
            className="storybook-btn storybook-btn-coral px-5 py-2 text-sm"
          >
            <Radiation className="h-4 w-4" />
            Authorize Nuclear Strike ({clampedCount})
          </button>
        </div>
      </div>
    </div>
  );
};

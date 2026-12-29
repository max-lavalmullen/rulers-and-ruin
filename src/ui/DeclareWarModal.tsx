// ============================================================================
// Declare War & Casus Belli Modal
// Clear CB picker, allies & strength comparison, Fabricate CB shortcut
// ============================================================================

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Eye,
  Handshake,
  Shield,
  Swords,
  X,
} from 'lucide-react';
import type { CasusBelliType } from '../shared/types';
import { useGameStore } from '../store/gameStore';
import { FlagShield } from './CuteIcons';
import { PortraitAvatar } from './PortraitAvatar';
import { formatPop, getArmyStrength, titleCase } from './formatters';

export const DeclareWarModal: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const declareWarTargetId = useGameStore((s) => s.declareWarTargetId);
  const pendingInvasionOrder = useGameStore((s) => s.pendingInvasionOrder);
  const closeDeclareWarModal = useGameStore((s) => s.closeDeclareWarModal);
  const confirmPendingInvasionAndMarch = useGameStore(
    (s) => s.confirmPendingInvasionAndMarch
  );
  const sendCommand = useGameStore((s) => s.sendCommand);

  const [selectedCbId, setSelectedCbId] = useState<string>('auto');
  const [callAllies, setCallAllies] = useState(true);

  const context = useMemo(() => {
    if (!snapshot || !declareWarTargetId) return null;
    const playerId = snapshot.playerCountryId;
    const player = snapshot.countries[playerId];
    const target = snapshot.countries[declareWarTargetId];
    if (!player || !target) return null;

    const cbs = player.casusBellis.filter(
      (cb) => cb.targetCountryId === target.id || cb.targetId === target.id
    );

    const sumTroops = (cid: string) => {
      const standing = Object.values(snapshot.armies)
        .filter((a) => a.ownerId === cid)
        .reduce((acc, a) => acc + getArmyStrength(a.regiments), 0);
      const levies = snapshot.countries[cid]?.availableLevies ?? 0;
      return standing + levies;
    };

    const currentMonthIndex = snapshot.date.year * 12 + snapshot.date.month;
    const truceExpiry = player.truces[target.id] ?? 0;
    const hasTruce = truceExpiry > currentMonthIndex;
    const isAllied = player.allies.includes(target.id);
    const isAlreadyAtWar = Object.values(snapshot.wars).some(
      (w) =>
        (w.attackers.includes(playerId) && w.defenders.includes(target.id)) ||
        (w.defenders.includes(playerId) && w.attackers.includes(target.id))
    );

    const playerAllies = player.allies
      .map((id) => snapshot.countries[id])
      .filter((c): c is NonNullable<typeof c> => Boolean(c) && c.id !== target.id);
    const targetAllies = target.allies
      .map((id) => snapshot.countries[id])
      .filter((c): c is NonNullable<typeof c> => Boolean(c) && c.id !== playerId);

    return {
      player,
      target,
      cbs,
      playerPower: sumTroops(playerId),
      targetPower: sumTroops(target.id),
      hasTruce,
      truceMonthsLeft: Math.max(0, truceExpiry - currentMonthIndex),
      isAllied,
      isAlreadyAtWar,
      playerAllies,
      targetAllies,
    };
  }, [snapshot, declareWarTargetId]);

  if (!snapshot || !context) return null;

  const {
    player,
    target,
    cbs,
    playerPower,
    targetPower,
    hasTruce,
    truceMonthsLeft,
    isAllied,
    isAlreadyAtWar,
    playerAllies,
    targetAllies,
  } = context;

  const activeCb =
    selectedCbId === 'no_cb'
      ? null
      : cbs.find((c) => c.id === selectedCbId) ?? cbs[0] ?? null;

  const isNoCb = !activeCb;
  const blockedReason = isAlreadyAtWar
    ? 'Already at war with this realm.'
    : isAllied
      ? 'You are allied with this realm — break the alliance first.'
      : hasTruce
        ? `Active truce for ${truceMonthsLeft} more month${truceMonthsLeft === 1 ? '' : 's'}.`
        : null;

  const matchingInvasion =
    pendingInvasionOrder && pendingInvasionOrder.targetCountryId === target.id
      ? pendingInvasionOrder
      : null;
  const invadingArmy = matchingInvasion
    ? snapshot.armies[matchingInvasion.armyId]
    : null;
  const invasionTargetLoc = matchingInvasion
    ? snapshot.locations[matchingInvasion.targetLocationId]
    : null;

  const handleConfirmWar = () => {
    if (blockedReason) return;
    const cbType: CasusBelliType = activeCb ? activeCb.type : 'conquest';
    sendCommand({
      type: 'DECLARE_WAR',
      targetCountryId: target.id,
      cbType,
      cbId: activeCb?.id,
      warGoalLocationId:
        matchingInvasion?.targetLocationId ??
        activeCb?.warGoalLocationId ??
        activeCb?.targetLocationId,
      callAllies,
    });
    if (matchingInvasion) {
      confirmPendingInvasionAndMarch();
    } else {
      closeDeclareWarModal();
    }
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#2e1e12]/50 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeDeclareWarModal();
      }}
    >
      <div className="parchment-panel animate-cozy-pop flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden">
        {/* Header */}
        <div className="ribbon-header flex items-center justify-between px-5 py-3">
          <div className="flex items-center gap-2">
            <Swords className="h-5 w-5 text-[#9c3228]" />
            <h2 className="font-display text-lg font-bold text-[#3d2410]">
              Declare War on {target.name}
            </h2>
          </div>
          <button
            onClick={closeDeclareWarModal}
            className="rounded-lg border-2 border-[#4a3525] bg-[#fff8e7] p-1 hover:bg-[#f7cf6d]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Belligerents Matchup */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-b-2 border-[#e3cfa6] bg-[#fdf3dc] px-5 py-3 text-xs">
          <div className="flex items-center gap-2.5">
            <FlagShield flag={player.flag} flagSpec={player.flagSpec} iso2={player.iso2} size={34} />
            <PortraitAvatar
              seed={player.ruler.portraitSeed}
              size={40}
              rank={player.rank}
              cultureId={player.primaryCultureId}
              religionId={player.religionId}
              portraitKey={player.ruler.portraitKey}
              rulerName={player.ruler.name}
              governmentType={player.governmentType}
              year={snapshot.date.year}
              mood="stern"
            />
            <div className="min-w-0">
              <div className="truncate font-display text-sm font-bold text-[#4a3525]">
                {player.name}
              </div>
              <div className="text-[10px] font-bold text-[#3c8753]">
                Forces: ~{formatPop(playerPower)}
                {(player.nuclearStockpile ?? 0) > 0
                  ? ` · ☢${player.nuclearStockpile}`
                  : ''}
              </div>
            </div>
          </div>

          <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#4a3525] bg-[#fdebe8] font-display text-xs font-extrabold text-[#9c3228]">
            VS
          </div>

          <div className="flex items-center justify-end gap-2.5 text-right">
            <div className="min-w-0">
              <div className="truncate font-display text-sm font-bold text-[#4a3525]">
                {target.name}
              </div>
              <div className="text-[10px] font-bold text-[#cc4b41]">
                Forces: ~{formatPop(targetPower)}
                {(target.nuclearStockpile ?? 0) > 0
                  ? ` · ☢${target.nuclearStockpile}`
                  : ''}
              </div>
            </div>
            <PortraitAvatar
              seed={target.ruler.portraitSeed}
              size={40}
              rank={target.rank}
              cultureId={target.primaryCultureId}
              religionId={target.religionId}
              portraitKey={target.ruler.portraitKey}
              rulerName={target.ruler.name}
              governmentType={target.governmentType}
              year={snapshot.date.year}
              mood="stern"
            />
            <FlagShield flag={target.flag} flagSpec={target.flagSpec} iso2={target.iso2} size={34} />
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
          {matchingInvasion && (
            <div className="flex items-center gap-2 rounded-xl border-2 border-[#e5a93c] bg-[#fff5db] px-3 py-2 font-bold text-[#6e420b]">
              <Swords className="h-4 w-4 shrink-0 text-[#cc4b41]" />
              <span>
                Border Invasion Order:{' '}
                <strong>{invadingArmy?.name ?? 'Selected Army'}</strong> will
                immediately march into{' '}
                <strong>{invasionTargetLoc?.name ?? 'target territory'}</strong> upon
                declaring war!
              </span>
            </div>
          )}

          {blockedReason && (
            <div className="flex items-center gap-2 rounded-xl border-2 border-[#cc4b41] bg-[#fdebe8] px-3 py-2 font-bold text-[#9c3228]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{blockedReason}</span>
            </div>
          )}

          {/* Casus Belli Picker */}
          <div className="parchment-card space-y-2 p-3">
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-bold text-[#4a3525]">
                Choose Casus Belli ({cbs.length} Available)
              </span>
              <button
                type="button"
                onClick={() =>
                  sendCommand({
                    type: 'FABRICATE_CB',
                    targetCountryId: target.id,
                    cbType: 'conquest',
                  })
                }
                className="storybook-btn px-2.5 py-1 text-[11px]"
              >
                <Eye className="h-3.5 w-3.5 text-[#9167b8]" />
                Fabricate Conquest CB
              </button>
            </div>

            <div className="space-y-1.5">
              {cbs.map((cb) => {
                const picked = activeCb?.id === cb.id;
                const aePct = Math.round((cb.antagonismMult ?? cb.antagonismFactor) * 100);
                return (
                  <button
                    key={cb.id}
                    type="button"
                    onClick={() => setSelectedCbId(cb.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 text-left transition ${
                      picked
                        ? 'border-[#4a3525] bg-[#fce3a4] shadow-[0_2px_0_#4a3525]'
                        : 'border-[#e3cfa6] bg-[#fffdf5] hover:border-[#4a3525]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[#4a3525] ${
                          picked ? 'bg-[#4f9e66] text-white' : 'bg-white'
                        }`}
                      >
                        {picked && <Check className="h-2.5 w-2.5" />}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-bold text-[#4a3525]">
                          {cb.label || titleCase(cb.type)}
                        </div>
                        <div className="text-[10px] font-semibold text-[#755841]">
                          Valid until {cb.expiresYear} · AE {aePct}% · 0 Stability Penalty
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md bg-[#eaf8ee] px-1.5 py-0.5 text-[10px] font-extrabold text-[#28633a]">
                      Valid CB
                    </span>
                  </button>
                );
              })}

              {/* Explicit No-CB Option */}
              <button
                type="button"
                onClick={() => setSelectedCbId('no_cb')}
                className={`flex w-full items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 text-left transition ${
                  isNoCb
                    ? 'border-[#cc4b41] bg-[#fdebe8] shadow-[0_2px_0_#9c3228]'
                    : 'border-[#e3cfa6] bg-[#fffdf5] hover:border-[#4a3525]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[#4a3525] ${
                      isNoCb ? 'bg-[#cc4b41] text-white' : 'bg-white'
                    }`}
                  >
                    {isNoCb && <Check className="h-2.5 w-2.5" />}
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-[#9c3228]">
                      No-CB Surprise War (Unjustified)
                    </div>
                    <div className="text-[10px] font-semibold text-[#755841]">
                      Costs -18 Stability &amp; +14 Antagonism — fabricate a CB first to avoid penalties!
                    </div>
                  </div>
                </div>
                <span className="shrink-0 rounded-md bg-[#fdebe8] px-1.5 py-0.5 text-[10px] font-extrabold text-[#9c3228]">
                  -18 Stab
                </span>
              </button>
            </div>
          </div>

          {/* Allies Comparison */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="parchment-card space-y-1.5 p-2.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 font-display text-xs font-bold text-[#3c8753]">
                  <Handshake className="h-3.5 w-3.5" />
                  Your Allies ({playerAllies.length})
                </span>
                <label className="flex cursor-pointer items-center gap-1 text-[10px] font-extrabold text-[#4a3525]">
                  <input
                    type="checkbox"
                    checked={callAllies}
                    onChange={(e) => setCallAllies(e.target.checked)}
                    className="accent-[#4f9e66]"
                  />
                  Call
                </label>
              </div>
              {playerAllies.length === 0 ? (
                <div className="text-[10px] font-semibold text-[#755841]">
                  Fighting solo
                </div>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {playerAllies.map((a) => (
                    <span
                      key={a.id}
                      className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[10px] font-bold ${
                        callAllies
                          ? 'border-[#74c489] bg-[#eaf8ee] text-[#28633a]'
                          : 'border-[#e3cfa6] bg-[#fffdf5] text-[#755841] opacity-60'
                      }`}
                    >
                      <FlagShield flag={a.flag} flagSpec={a.flagSpec} iso2={a.iso2} size={14} />
                      {a.name}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="parchment-card space-y-1.5 p-2.5">
              <div className="flex items-center gap-1 font-display text-xs font-bold text-[#cc4b41]">
                <Shield className="h-3.5 w-3.5" />
                Enemy Allies ({targetAllies.length})
              </div>
              {targetAllies.length === 0 ? (
                <div className="text-[10px] font-semibold text-[#755841]">
                  Target has no defensive allies
                </div>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {targetAllies.map((a) => (
                    <span
                      key={a.id}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#ec7c70] bg-[#fdebe8] px-1.5 py-0.5 text-[10px] font-bold text-[#9c3228]"
                    >
                      <FlagShield flag={a.flag} flagSpec={a.flagSpec} iso2={a.iso2} size={14} />
                      {a.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer Confirm */}
        <div className="flex items-center justify-between border-t-2 border-[#cbb28b] bg-[#f4e4c1] px-5 py-3">
          <button
            type="button"
            onClick={closeDeclareWarModal}
            className="storybook-btn px-4 py-2 text-xs"
          >
            Stand Down
          </button>
          <button
            type="button"
            disabled={Boolean(blockedReason)}
            onClick={handleConfirmWar}
            className="storybook-btn storybook-btn-coral px-5 py-2 text-sm"
          >
            <Swords className="h-4 w-4" />
            {matchingInvasion
              ? 'Declare War & March Across Border!'
              : isNoCb
                ? 'Declare No-CB War'
                : `Declare War (${activeCb?.label ?? 'CB'})`}
          </button>
        </div>
      </div>
    </div>
  );
};

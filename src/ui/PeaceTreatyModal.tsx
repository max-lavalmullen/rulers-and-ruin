// ============================================================================
// Interactive EU5 Peace Treaty Builder Modal
// Select locations, ducats, war reps, humiliate, vassalize with WarScore & AE
// ============================================================================

import React, { useMemo, useState } from 'react';
import { Check, CheckCircle2, Coins, Scale, Swords, X, XCircle } from 'lucide-react';
import type { PeaceTreatyProposal } from '../shared/types';
import { useGameStore } from '../store/gameStore';
import { FlagShield } from './CuteIcons';

export const PeaceTreatyModal: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const peaceModalWarId = useGameStore((s) => s.peaceModalWarId);
  const openPeaceModal = useGameStore((s) => s.openPeaceModal);
  const sendCommand = useGameStore((s) => s.sendCommand);

  const [selectedLocationIds, setSelectedLocationIds] = useState<string[]>([]);
  const [ducats, setDucats] = useState(0);
  const [warReparations, setWarReparations] = useState(false);
  const [humiliate, setHumiliate] = useState(false);
  const [forceVassalize, setForceVassalize] = useState(false);

  const war = peaceModalWarId && snapshot ? snapshot.wars[peaceModalWarId] : null;

  const context = useMemo(() => {
    if (!snapshot || !war) return null;
    const playerId = snapshot.playerCountryId;
    const playerIsAttacker = war.attackers.includes(playerId);
    const enemyLeaderId = playerIsAttacker ? war.defenderLeaderId : war.attackerLeaderId;
    const enemyCountry = snapshot.countries[enemyLeaderId];
    const playerCountry = snapshot.countries[playerId];
    const myWarScore = Math.round(playerIsAttacker ? war.warScore : -war.warScore);

    const enemyLocations = Object.values(snapshot.locations)
      .filter((l) => l.ownerId === enemyLeaderId && !l.isSea)
      .sort((a, b) => {
        const aOcc = a.controllerId === playerId ? 1 : 0;
        const bOcc = b.controllerId === playerId ? 1 : 0;
        if (bOcc !== aOcc) return bOcc - aOcc;
        return b.development - a.development;
      });

    return {
      playerId,
      playerIsAttacker,
      enemyLeaderId,
      enemyCountry,
      playerCountry,
      myWarScore,
      enemyLocations,
    };
  }, [snapshot, war]);

  if (!snapshot || !war || !context || !context.enemyCountry || !context.playerCountry) {
    return null;
  }

  const locationCost = (locId: string) => {
    const loc = snapshot.locations[locId];
    if (!loc) return 10;
    const base = Math.max(6, Math.min(28, Math.round(8 + loc.development * 0.45)));
    return loc.isCapital ? base + 12 : base;
  };

  let totalCost = 0;
  let totalAntagonism = 0;
  for (const id of selectedLocationIds) {
    const c = locationCost(id);
    totalCost += c;
    totalAntagonism += Math.round(c * 0.75);
  }
  totalCost += Math.round(ducats / 25);
  if (warReparations) totalCost += 10;
  if (humiliate) totalCost += 25;
  if (forceVassalize) {
    totalCost += Math.min(85, Math.max(40, context.enemyLocations.length * 10));
    totalAntagonism += 22;
  }

  const maxDucats = Math.min(500, Math.max(50, Math.round(context.enemyCountry.treasury + 150)));
  const willAccept =
    totalCost === 0 || context.myWarScore >= totalCost - 5 || context.myWarScore >= 95;

  const toggleLoc = (id: string) => {
    setSelectedLocationIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = () => {
    const proposal: PeaceTreatyProposal = {
      warId: war.id,
      proposerId: context.playerId,
      targetId: context.enemyLeaderId,
      cedeLocationIds: selectedLocationIds,
      ducats,
      warReparations,
      humiliate,
      forceVassalize,
      releaseCountryIds: [],
    };
    sendCommand({ type: 'PROPOSE_PEACE', proposal });
    setSelectedLocationIds([]);
    setDucats(0);
    setWarReparations(false);
    setHumiliate(false);
    setForceVassalize(false);
    openPeaceModal(null);
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#2e1e12]/45 p-4 backdrop-blur-[2px]">
      <div className="parchment-panel animate-cozy-pop flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden">
        {/* Header */}
        <div className="ribbon-header flex items-center justify-between px-5 py-3">
          <div className="flex items-center gap-2">
            <Scale className="h-5 w-5 text-[#3d2410]" />
            <h2 className="font-display text-lg font-bold text-[#3d2410]">
              Sue for Peace — {war.name}
            </h2>
          </div>
          <button
            onClick={() => openPeaceModal(null)}
            className="rounded-lg border-2 border-[#4a3525] bg-[#fff8e7] p-1 hover:bg-[#f7cf6d]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Belligerents & War Score Bar */}
        <div className="border-b-2 border-[#e3cfa6] bg-[#fdf3dc] px-5 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FlagShield
                flag={context.playerCountry.flag}
                flagSpec={context.playerCountry.flagSpec}
                iso2={context.playerCountry.iso2}
                size={30}
              />
              <span className="font-display text-sm font-bold">
                {context.playerCountry.name}
              </span>
            </div>
            <div className="flex items-center gap-1.5 rounded-xl border-2 border-[#4a3525] bg-[#fffdf5] px-3 py-1 font-display text-sm font-bold">
              <Swords className="h-4 w-4 text-[#d95d52]" />
              <span>
                War Score:{' '}
                <span
                  className={
                    context.myWarScore >= 0 ? 'text-[#3c8753]' : 'text-[#cc4b41]'
                  }
                >
                  {context.myWarScore > 0 ? `+${context.myWarScore}%` : `${context.myWarScore}%`}
                </span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-display text-sm font-bold">
                {context.enemyCountry.name}
              </span>
              <FlagShield
                flag={context.enemyCountry.flag}
                flagSpec={context.enemyCountry.flagSpec}
                iso2={context.enemyCountry.iso2}
                size={30}
              />
            </div>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full border-2 border-[#4a3525] bg-[#f4e4c1]">
            <div
              className={`h-full transition-all ${
                context.myWarScore >= 0 ? 'bg-[#5ec27a]' : 'bg-[#ec7c70]'
              }`}
              style={{
                width: `${Math.max(4, Math.min(100, 50 + context.myWarScore / 2))}%`,
              }}
            />
          </div>
        </div>

        {/* Body: Locations + Treaty Terms */}
        <div className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto p-4 md:grid-cols-2">
          {/* Left: Cede Locations */}
          <div className="parchment-card flex flex-col overflow-hidden p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-display text-sm font-bold text-[#4a3525]">
                Demand Locations ({selectedLocationIds.length})
              </span>
              <span className="text-[11px] font-bold text-[#755841]">
                WS Cost
              </span>
            </div>
            <div className="max-h-64 flex-1 space-y-1.5 overflow-y-auto pr-1">
              {context.enemyLocations.map((loc) => {
                const picked = selectedLocationIds.includes(loc.id);
                const occupied = loc.controllerId === context.playerId;
                const cost = locationCost(loc.id);
                return (
                  <button
                    key={loc.id}
                    onClick={() => toggleLoc(loc.id)}
                    className={`flex w-full items-center justify-between rounded-xl border-2 px-2.5 py-1.5 text-left text-xs transition ${
                      picked
                        ? 'border-[#4a3525] bg-[#fce3a4]'
                        : 'border-[#e3cfa6] bg-[#fffcf3] hover:border-[#4a3525]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border border-[#4a3525] ${
                          picked ? 'bg-[#4f9e66] text-white' : 'bg-white'
                        }`}
                      >
                        {picked && <Check className="h-3 w-3" />}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-bold text-[#4a3525]">
                          {loc.name}
                          {loc.isCapital && ' ★'}
                        </div>
                        <div className="text-[10px] font-semibold text-[#755841]">
                          Dev {Math.round(loc.development)}
                          {occupied && (
                            <span className="ml-1.5 text-[#3c8753]">· Occupied</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <span className="ml-2 shrink-0 rounded-md bg-[#f4e4c1] px-1.5 py-0.5 font-display text-[11px] font-bold">
                      {cost}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Financial & Diplomatic Terms */}
          <div className="space-y-2.5">
            <div className="parchment-card space-y-2 p-3">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-1.5">
                  <Coins className="h-4 w-4 text-[#e5a93c]" />
                  Demand Ducats
                </span>
                <span className="font-display text-sm text-[#8c5a18]">
                  {ducats} d ({Math.round(ducats / 25)}% WS)
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={maxDucats}
                step={25}
                value={ducats}
                onChange={(e) => setDucats(Number(e.target.value))}
                className="w-full accent-[#e5a93c]"
              />
            </div>

            <div className="parchment-card space-y-2 p-3 text-xs">
              <div className="font-display text-sm font-bold text-[#4a3525]">
                Additional Clauses
              </div>
              <ToggleTerm
                label="War Reparations"
                desc="10% of enemy income for 10 years"
                cost="10% WS"
                checked={warReparations}
                onChange={setWarReparations}
              />
              <ToggleTerm
                label="Humiliate Rival"
                desc="+25 Prestige for you, -25 for enemy"
                cost="25% WS"
                checked={humiliate}
                onChange={setHumiliate}
              />
              <ToggleTerm
                label="Force Vassalization"
                desc="Make enemy your loyal subject"
                cost={`${Math.min(85, Math.max(40, context.enemyLocations.length * 10))}% WS`}
                checked={forceVassalize}
                onChange={setForceVassalize}
              />
            </div>

            {/* Summary Box */}
            <div className="parchment-card space-y-1.5 bg-[#fff8e7] p-3 text-xs">
              <div className="flex justify-between font-bold">
                <span>Total War Score Cost:</span>
                <span className="font-display text-sm">{totalCost}%</span>
              </div>
              <div className="flex justify-between font-bold">
                <span>Antagonism (AE) Added:</span>
                <span className={totalAntagonism > 35 ? 'text-[#cc4b41]' : 'text-[#4a3525]'}>
                  +{totalAntagonism}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2 rounded-xl border-2 px-2.5 py-1.5 font-bold">
                {willAccept ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-[#3c8753]" />
                    <span className="text-[#2f7543]">
                      {totalCost === 0
                        ? 'White Peace — Enemy will likely accept'
                        : `${context.enemyCountry.name} will accept this treaty!`}
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4 text-[#cc4b41]" />
                    <span className="text-[#9c3228]">
                      Demands exceed your War Score ({totalCost}% &gt; {context.myWarScore}%)
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t-2 border-[#cbb28b] bg-[#f4e4c1] px-5 py-3">
          <button
            onClick={() => {
              setSelectedLocationIds([]);
              setDucats(0);
              setWarReparations(false);
              setHumiliate(false);
              setForceVassalize(false);
            }}
            className="storybook-btn px-3 py-2 text-xs"
          >
            Reset to White Peace
          </button>
          <button
            onClick={handleSubmit}
            className={`storybook-btn px-5 py-2 text-sm ${
              willAccept ? 'storybook-btn-gold' : ''
            }`}
          >
            Send Peace Offer
          </button>
        </div>
      </div>
    </div>
  );
};

const ToggleTerm: React.FC<{
  label: string;
  desc: string;
  cost: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}> = ({ label, desc, cost, checked, onChange }) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    className={`flex w-full items-center justify-between rounded-xl border-2 px-2.5 py-1.5 text-left transition ${
      checked
        ? 'border-[#4a3525] bg-[#fce3a4]'
        : 'border-[#e3cfa6] bg-[#fffcf3] hover:border-[#4a3525]'
    }`}
  >
    <div>
      <div className="font-bold text-[#4a3525]">{label}</div>
      <div className="text-[10px] text-[#755841]">{desc}</div>
    </div>
    <span className="rounded-md bg-[#f4e4c1] px-1.5 py-0.5 font-display text-[11px] font-bold">
      {cost}
    </span>
  </button>
);

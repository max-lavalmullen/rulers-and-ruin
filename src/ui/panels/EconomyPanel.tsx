// ============================================================================
// Economy Panel — Budget Ledger, Minting & Loans, Construction Queue,
// Location Building Builder & Road/Fort Expansion
// ============================================================================

import React, { useMemo, useState } from 'react';
import {
  Building2,
  Castle,
  Coins,
  Hammer,
  Landmark,
  Route,
  X,
} from 'lucide-react';
import { NationalBudget, RegionPlan } from '../StrategicPlanning';
import { buildingCost, modernBuilding } from '../../shared/strategy';
import { getGovernmentDef } from '../../shared/constants';
import { useGameStore } from '../../store/gameStore';
import { formatDucats } from '../formatters';

export const EconomyPanel: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const worldStatic = useGameStore((s) => s.worldStatic);
  const sendCommand = useGameStore((s) => s.sendCommand);
  const selectLocation = useGameStore((s) => s.selectLocation);
  const focusLocation = useGameStore((s) => s.focusLocation);

  const [selectedLocId, setSelectedLocId] = useState<string>('');
  const [buildingFilter, setBuildingFilter] = useState<string>('all');

  const ownedLocations = useMemo(() => {
    if (!snapshot) return [];
    return Object.values(snapshot.locations)
      .filter((l) => l.ownerId === snapshot.playerCountryId && !l.isSea)
      .sort((a, b) => b.totalPopulation - a.totalPopulation);
  }, [snapshot]);

  if (!snapshot || !worldStatic) return null;
  const player = snapshot.countries[snapshot.playerCountryId];
  if (!player) return null;
  const gov = getGovernmentDef(player.governmentType);
  const isModern = gov.eraTier === 'modern' || gov.eraTier === 'future' || snapshot.date.year >= 1914;

  const b = player.monthlyBalance;
  const targetLoc =
    ownedLocations.find((l) => l.id === selectedLocId) ?? ownedLocations[0] ?? null;

  const modern = snapshot.date.year >= 1995;
  const roadCost = Math.round((35 + (targetLoc?.roadLevel ?? 0) * 30) * (1 + player.inflation * 0.008));
  const fortCost = Math.round((75 + (targetLoc?.fortLevel ?? 0) * 65) * (1 + player.inflation * 0.008));
  const constructions = ownedLocations.flatMap((l) =>
    l.constructionQueue.map((c) => ({
      ...c,
      locationName: l.name,
      buildingName: worldStatic.buildings[c.buildingId]?.name ?? c.buildingId,
    }))
  );

  const buildableDefs = Object.values(worldStatic.buildings).filter((def) => {
    if (modern && !modernBuilding(def.id)) return false;
    if (buildingFilter !== 'all' && def.category !== buildingFilter) return false;
    if (targetLoc && def.coastalOnly && !targetLoc.isCoastal) return false;
    if (def.requiredAdvanceId && !player.researchedAdvanceIds.includes(def.requiredAdvanceId)) {
      return false;
    }
    return true;
  }).sort((a, b) => {
    const priority = ['power_plant', 'research_lab', 'data_center', 'launchpad'];
    return Number(priority.includes(b.id)) - Number(priority.includes(a.id));
  });

  return (
    <div className="space-y-3 text-xs">
      {/* Full EU5 Budget Ledger */}
      <div className="parchment-card space-y-2 p-3">
        <div className="flex items-center justify-between border-b-2 border-[#e3cfa6] pb-1.5">
          <span className="flex items-center gap-1.5 font-display text-sm font-bold text-[#4a3525]">
            <Coins className="h-4 w-4 text-[#e5a93c]" />
            Monthly Budget Ledger
          </span>
          <span
            className={`font-display text-sm font-bold ${
              b.netBalance >= 0 ? 'text-[#3c8753]' : 'text-[#cc4b41]'
            }`}
          >
            {formatDucats(b.netBalance, true)} d/mo
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 text-[11px] font-semibold">
          <div className="space-y-1">
            <div className="text-[10px] font-extrabold uppercase text-[#3c8753]">
              Income (+{b.totalIncome.toFixed(1)})
            </div>
            <Row label={isModern ? 'Tax Revenue' : 'Estate Taxes'} val={`+${b.taxIncome.toFixed(2)}`} good />
            <Row label={isModern ? `${gov.estateLabels.crown} Revenue` : 'Crown Estates'} val={`+${b.crownIncome.toFixed(2)}`} good />
            <Row label="Trade Profit" val={`+${b.tradeIncome.toFixed(2)}`} good />
            <Row label="Gold & Silver" val={`+${b.goldIncome.toFixed(2)}`} good />
            <Row label="Subjects" val={`+${b.vassalIncome.toFixed(2)}`} good />
            <Row label="Minting" val={`+${b.mintingIncome.toFixed(2)}`} good />
          </div>
          <div className="space-y-1">
            <div className="text-[10px] font-extrabold uppercase text-[#cc4b41]">
              Expenses (-{b.totalExpense.toFixed(1)})
            </div>
            {modern && <>
              <Row label="Public services" val={`-${(b.publicServices ?? 0).toFixed(2)}`} />
              <Row label="Infrastructure" val={`-${(b.renewalExpense ?? 0).toFixed(2)}`} />
              <Row label="Colony support" val={`-${(b.colonyExpense ?? 0).toFixed(2)}`} />
              <Row label="Space & AI" val={`-${(b.programExpense ?? 0).toFixed(2)}`} />
              <Row label="Priority" val={`-${(b.priorityExpense ?? 0).toFixed(2)}`} />
            </>}
            <Row label="Army Maint." val={`-${b.armyMaintenance.toFixed(2)}`} />
            <Row label="Navy Maint." val={`-${b.navyMaintenance.toFixed(2)}`} />
            <Row label="Forts" val={`-${b.fortMaintenance.toFixed(2)}`} />
            <Row label="Buildings" val={`-${b.buildingMaintenance.toFixed(2)}`} />
            <Row label="Court & Diplo" val={`-${(b.courtMaintenance + b.diplomaticExpense).toFixed(2)}`} />
            <Row label="Loan Interest" val={`-${b.interestExpense.toFixed(2)}`} />
          </div>
        </div>
      </div>

      {modern && <NationalBudget snapshot={snapshot} player={player} />}
      {/* Minting & Loans */}
      <div className="parchment-card space-y-2.5 p-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-display text-sm font-bold text-[#4a3525]">
            <Landmark className="h-4 w-4 text-[#b57b1d]" />
            Treasury, Minting & Loans
          </span>
          <span className="text-[11px] font-bold text-[#755841]">
            Inflation: <strong className={player.inflation > 5 ? 'text-[#cc4b41]' : ''}>{player.inflation.toFixed(1)}%</strong>
          </span>
        </div>

        <div>
          <div className="flex justify-between text-[11px] font-bold">
            <span>Coin Minting Rate</span>
            <span>{Math.round(player.mintingRate * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(player.mintingRate * 100)}
            onChange={(e) =>
              sendCommand({ type: 'SET_MINTING', rate: Number(e.target.value) / 100 })
            }
            className="mt-1 w-full accent-[#e5a93c]"
          />
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="text-[11px] font-bold text-[#5e4430]">
            Active Loans: <strong>{player.loans}</strong> ({Math.round(player.loanSize)}d each)
          </div>
          <div className="flex gap-1.5">
            <button
              onClick={() => sendCommand({ type: 'TAKE_LOAN' })}
              className="storybook-btn px-2.5 py-1 text-[11px]"
            >
              Take Loan
            </button>
            <button
              disabled={player.loans <= 0 || player.treasury < player.loanSize}
              onClick={() => sendCommand({ type: 'REPAY_LOAN' })}
              className="storybook-btn storybook-btn-emerald px-2.5 py-1 text-[11px]"
            >
              Repay
            </button>
          </div>
        </div>
      </div>

      {/* Active Construction Queue */}
      {constructions.length > 0 && (
        <div className="parchment-card space-y-1.5 p-3">
          <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#4a3525]">
            <Hammer className="h-4 w-4 text-[#4f9e66]" />
            Construction Queue ({constructions.length})
          </div>
          {constructions.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between rounded-xl border border-[#e3cfa6] bg-[#fffdf5] px-2.5 py-1.5"
            >
              <button
                onClick={() => {
                  selectLocation(item.locationId);
                  focusLocation(item.locationId);
                }}
                className="text-left hover:underline"
              >
                <div className="font-bold text-[#4a3525]">{item.buildingName}</div>
                <div className="text-[10px] text-[#755841]">
                  {item.locationName} · {item.daysRemaining}d remaining
                </div>
              </button>
              <button
                onClick={() =>
                  sendCommand({
                    type: 'CANCEL_CONSTRUCTION',
                    locationId: item.locationId,
                    constructionId: item.id,
                  })
                }
                className="rounded-lg border border-[#d95d52] bg-[#fdebe8] p-1 text-[#9c3228]"
                title="Cancel Construction"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Location Builder & Infrastructure Expansion */}
      {targetLoc && (
        <div className="parchment-card space-y-2.5 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-display text-sm font-bold text-[#4a3525]">
              <Building2 className="h-4 w-4 text-[#c4834b]" />
              {modern ? 'Regional investment' : 'Realm Builder'}
            </span>
            <select
              value={targetLoc.id}
              onChange={(e) => setSelectedLocId(e.target.value)}
              className="max-w-[190px] rounded-xl border-2 border-[#cbb28b] bg-[#fffdf5] px-2 py-1 text-xs font-bold text-[#4a3525]"
            >
              {ownedLocations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} (Ctrl {Math.round(l.control)}%)
                </option>
              ))}
            </select>
          </div>

          {modern && <RegionPlan loc={targetLoc} player={player} />}
          {/* Quick Road & Fort Upgrade */}
          <div className="grid grid-cols-2 gap-2">
            <button
              disabled={
                targetLoc.roadLevel >= 3 ||
                player.treasury < roadCost
              }
              onClick={() =>
                sendCommand({ type: 'UPGRADE_ROAD', locationId: targetLoc.id })
              }
              className="storybook-btn py-1.5 text-[11px]"
            >
              <Route className="h-3.5 w-3.5" />
              {targetLoc.roadLevel >= 3
                ? 'Max Road (Lv.3)'
                : `Road Lv.${targetLoc.roadLevel}→${targetLoc.roadLevel + 1} (${roadCost}d)`}
            </button>
            <button
              disabled={
                targetLoc.fortLevel >= 4 ||
                player.treasury < fortCost
              }
              onClick={() =>
                sendCommand({ type: 'UPGRADE_FORT', locationId: targetLoc.id })
              }
              className="storybook-btn py-1.5 text-[11px]"
            >
              <Castle className="h-3.5 w-3.5" />
              {targetLoc.fortLevel >= 4
                ? 'Max Fort (Lv.4)'
                : `Fort Lv.${targetLoc.fortLevel}→${targetLoc.fortLevel + 1} (${fortCost}d)`}
            </button>
          </div>

          {/* Category Filter */}
          <div className="flex flex-wrap gap-1">
            {['all', 'economy', 'production', 'military', 'naval', 'government', 'culture', 'infrastructure'].map(
              (cat) => (
                <button
                  key={cat}
                  onClick={() => setBuildingFilter(cat)}
                  className={`rounded-lg border px-2 py-0.5 text-[10px] font-extrabold capitalize ${
                    buildingFilter === cat
                      ? 'border-[#4a3525] bg-[#fce3a4] text-[#3d2410]'
                      : 'border-[#e3cfa6] bg-[#fffdf5] text-[#755841]'
                  }`}
                >
                  {cat}
                </button>
              )
            )}
          </div>

          {/* Building List */}
          <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
            {buildableDefs.map((def) => {
              const existing = targetLoc.buildings.find((i) => i.buildingId === def.id);
              const maxed = (existing?.level ?? 0) + targetLoc.constructionQueue.filter(q => q.buildingId === def.id).length >= def.maxLevel;
              const cost = buildingCost(def.cost, player);
              const canAfford = player.treasury >= cost && targetLoc.controllerId === player.id;
              return (
                <div
                  key={def.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#e3cfa6] bg-[#fffdf5] px-2.5 py-2"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-[#4a3525]">
                      {def.name}
                      {existing && (
                        <span className="ml-1.5 rounded bg-[#f4e4c1] px-1 text-[10px] text-[#8c5a18]">
                          Lv.{existing.level}/{def.maxLevel}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-[#755841]">{def.description}</div>
                  </div>
                  <button
                    disabled={maxed || !canAfford}
                    onClick={() =>
                      sendCommand({
                        type: 'BUILD_BUILDING',
                        locationId: targetLoc.id,
                        buildingId: def.id,
                      })
                    }
                    className="storybook-btn storybook-btn-gold shrink-0 px-2.5 py-1 text-[11px]"
                  >
                    {maxed ? 'Max' : `${cost}d`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

const Row: React.FC<{ label: string; val: string; good?: boolean }> = ({
  label,
  val,
  good,
}) => (
  <div className="flex justify-between">
    <span className="text-[#5e4430]">{label}</span>
    <span className={good ? 'text-[#3c8753]' : 'text-[#b8463d]'}>{val}</span>
  </div>
);

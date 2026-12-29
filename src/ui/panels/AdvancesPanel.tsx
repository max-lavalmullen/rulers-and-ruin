// ============================================================================
// Advances & Institutions Panel — Visual 6-Age Advance Tech Tree,
// Focus Track Selector, Literacy/Research Rate & 12 Institutions
// ============================================================================

import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  FlaskConical,
  Lock,
  Sparkles,
} from 'lucide-react';
import { TechnologyRace } from '../StrategicPlanning';
import { institutionCost, institutionCoverage, nationalCapacity, researchBarrier } from '../../shared/strategy';
import { AGES } from '../../shared/constants';
import type { AgeFocus, AgeId } from '../../shared/types';
import { useGameStore } from '../../store/gameStore';
import { formatModifierKey, formatModifierValue } from '../formatters';

export const AdvancesPanel: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const worldStatic = useGameStore((s) => s.worldStatic);
  const sendCommand = useGameStore((s) => s.sendCommand);

  const [viewMode, setViewMode] = useState<'advances' | 'institutions'>('advances');
  const [selectedAge, setSelectedAge] = useState<AgeId | null>(null);

  const ownedLocations = useMemo(() => {
    if (!snapshot) return [];
    return Object.values(snapshot.locations).filter(
      (l) => l.ownerId === snapshot.playerCountryId && !l.isSea
    );
  }, [snapshot]);

  if (!snapshot || !worldStatic) return null;
  const player = snapshot.countries[snapshot.playerCountryId];
  if (!player) return null;

  const activeAgeId: AgeId = selectedAge ?? snapshot.currentAge;
  const activeAgeMeta = AGES.find((a) => a.id === activeAgeId) ?? AGES[0];

  const advancesInAge = Object.values(worldStatic.advances).filter(
    (a) => a.ageId === activeAgeId
  );
  const activeAdv = player.activeResearchId
    ? worldStatic.advances[player.activeResearchId]
    : null;
  const researchPct = activeAdv
    ? Math.min(100, Math.max(0, Math.round(player.researchProgress)))
    : 0;

  const capacity = nationalCapacity(snapshot.locations, player.id);
  const institutions = Object.values(worldStatic.institutions);

  return (
    <div className="space-y-3 text-xs">
      {/* Mode Toggle + Literacy & Research Readout */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          onClick={() => setViewMode('advances')}
          className={`flex items-center justify-center gap-1.5 rounded-xl border-2 py-1.5 font-display text-xs font-bold ${
            viewMode === 'advances'
              ? 'border-[#4a3525] bg-[#fce3a4] text-[#3d2410] shadow-[0_2px_0_#4a3525]'
              : 'border-[#cbb28b] bg-[#fffcf3] text-[#755841]'
          }`}
        >
          <FlaskConical className="h-4 w-4" />
          Age Advances ({player.researchedAdvanceIds.length})
        </button>
        <button
          onClick={() => setViewMode('institutions')}
          className={`flex items-center justify-center gap-1.5 rounded-xl border-2 py-1.5 font-display text-xs font-bold ${
            viewMode === 'institutions'
              ? 'border-[#4a3525] bg-[#fce3a4] text-[#3d2410] shadow-[0_2px_0_#4a3525]'
              : 'border-[#cbb28b] bg-[#fffcf3] text-[#755841]'
          }`}
        >
          <Sparkles className="h-4 w-4" />
          Institutions ({player.embracedInstitutionIds.length}/{institutions.length})
        </button>
      </div>

      {/* Research Progress & Age Focus Card */}
      <div className="parchment-card space-y-2 p-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] font-extrabold uppercase text-[#755841]">
              Active Research · Literacy {Math.round(player.averageLiteracy)}%
            </div>
            <div className="font-display text-sm font-bold text-[#4a3525]">
              {activeAdv ? activeAdv.name : 'No Advance Selected'}
            </div>
          </div>
          <div className="text-right">
            <div className="font-display text-sm font-bold text-[#2c668a]">
              +{player.monthlyResearchRate.toFixed(1)}/mo
            </div>
            {activeAdv && (
              <div className="text-[10px] font-bold text-[#755841]">
                {researchPct}% · {player.monthlyResearchRate > 0
                  ? Math.ceil((100 - player.researchProgress) * activeAdv.cost / (100 * player.monthlyResearchRate)) + ' months'
                  : 'Paused'}
              </div>
            )}
          </div>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full border-2 border-[#4a3525] bg-[#f4e4c1]">
          <div
            className="h-full bg-[#4c9cc4] transition-all"
            style={{ width: `${researchPct}%` }}
          />
        </div>

        {/* Focus Track Selector */}
        <div className="flex items-center justify-between gap-1.5 pt-1">
          <span className="text-[10px] font-extrabold uppercase text-[#755841]">
            Age Focus:
          </span>
          <div className="flex gap-1">
            {(
              [
                { id: 'admin', label: 'Admin', color: '#e5a93c' },
                { id: 'diplo', label: 'Diplo', color: '#4c9cc4' },
                { id: 'mil', label: 'Military', color: '#d95d52' },
              ] as Array<{ id: AgeFocus; label: string; color: string }>
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => sendCommand({ type: 'SET_AGE_FOCUS', focus: f.id })}
                className={`rounded-lg border-2 px-2.5 py-0.5 text-[10px] font-extrabold transition ${
                  player.ageFocus === f.id
                    ? 'border-[#4a3525] text-white shadow-xs'
                    : 'border-[#cbb28b] bg-[#fffdf5] text-[#5e4430]'
                }`}
                style={
                  player.ageFocus === f.id ? { backgroundColor: f.color } : undefined
                }
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {snapshot.date.year >= 1995 && <TechnologyRace snapshot={snapshot} player={player} />}
      {/* ADVANCES TREE */}
      {viewMode === 'advances' && (
        <div className="space-y-2.5">
          {/* 10 Age Tabs (1337 Traditions -> 2050+ Stellar) */}
          <div className="grid grid-cols-5 gap-1">
            {AGES.map((age) => {
              const active = age.id === activeAgeId;
              const isCurrent = age.id === snapshot.currentAge;
              return (
                <button
                  key={age.id}
                  onClick={() => setSelectedAge(age.id)}
                  className={`rounded-xl border-2 px-2 py-1 text-left text-[10px] font-extrabold transition ${
                    active
                      ? 'border-[#4a3525] text-white shadow-[0_2px_0_#4a3525]'
                      : 'border-[#e3cfa6] bg-[#fffdf5] text-[#5e4430] hover:border-[#4a3525]'
                  }`}
                  style={active ? { backgroundColor: age.color } : undefined}
                >
                  <div className="truncate">
                    {age.name.replace('Age of ', '')}
                    {isCurrent ? ' ★' : ''}
                  </div>
                  <div className="text-[9px] opacity-85">{age.startYear}</div>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-[#cbb28b] bg-[#fdf3dc] px-2.5 py-1.5 text-[11px] font-semibold text-[#5e4430]">
            <strong>{activeAgeMeta.name}:</strong> {activeAgeMeta.description}
          </div>

          {/* Track Columns (Admin / Diplo / Mil) */}
          {(['admin', 'diplo', 'mil'] as AgeFocus[]).map((track) => {
            const trackAdvs = advancesInAge.filter((a) => a.track === track);
            if (trackAdvs.length === 0) return null;
            const trackTitle =
              track === 'admin'
                ? 'Administrative Track'
                : track === 'diplo'
                  ? 'Diplomatic & Trade Track'
                  : 'Military & Naval Track';
            const trackAccent =
              track === 'admin'
                ? '#e5a93c'
                : track === 'diplo'
                  ? '#4c9cc4'
                  : '#d95d52';

            return (
              <div key={track} className="space-y-1.5">
                <div
                  className="flex items-center gap-1.5 font-display text-xs font-bold"
                  style={{ color: trackAccent }}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  {trackTitle}
                </div>
                <div className="space-y-1.5">
                  {trackAdvs.map((adv) => {
                    const researched = player.researchedAdvanceIds.includes(adv.id);
                    const isResearching = player.activeResearchId === adv.id;
                    const prereqsMet = adv.prerequisites.every((p) =>
                      player.researchedAdvanceIds.includes(p)
                    );
                    const instMet =
                      !adv.requiredInstitutionId ||
                      player.embracedInstitutionIds.includes(adv.requiredInstitutionId);
                    const blocked =
                      activeAgeMeta.startYear > snapshot.date.year ? 'Available from ' + activeAgeMeta.startYear :
                      !prereqsMet ? 'Requires ' + adv.prerequisites.filter(id => !player.researchedAdvanceIds.includes(id)).map(id => worldStatic.advances[id].name).join(', ') :
                      !instMet ? 'Embrace ' + worldStatic.institutions[adv.requiredInstitutionId!].name :
                      researchBarrier(adv.id, capacity);
                    const canPick = !researched && !blocked;

                    return (
                      <button
                        key={adv.id}
                        disabled={!canPick}
                        onClick={() =>
                          sendCommand({ type: 'SELECT_RESEARCH', advanceId: adv.id })
                        }
                        className={`flex w-full flex-col gap-1 rounded-xl border-2 p-2.5 text-left transition ${
                          researched
                            ? 'border-[#4f9e66] bg-[#eaf8ee]'
                            : isResearching
                              ? 'border-[#4a3525] bg-[#fce3a4] shadow-[0_2px_0_#4a3525]'
                              : canPick
                                ? 'border-[#cbb28b] bg-[#fffcf3] hover:border-[#4a3525]'
                                : 'border-[#e3cfa6] bg-[#f7efe0] opacity-70'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 font-display text-xs font-bold text-[#4a3525]">
                            {researched ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-[#3c8753]" />
                            ) : !canPick ? (
                              <Lock className="h-3.5 w-3.5 text-[#8c7864]" />
                            ) : (
                              <FlaskConical className="h-3.5 w-3.5 text-[#4c9cc4]" />
                            )}
                            {adv.name}
                          </span>
                          <span className="rounded-md bg-[#f4e4c1] px-1.5 py-0.5 text-[10px] font-extrabold text-[#5e4430]">
                            {researched
                              ? 'Done'
                              : isResearching
                                ? `${researchPct}%`
                                : `${adv.cost} pts`}
                          </span>
                        </div>
                        <div className="text-[10px] font-semibold text-[#755841]">
                          {adv.description}
                          {!researched && blocked && <div className="mt-1 font-bold text-[#923d28]">{blocked}</div>}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {Object.entries(adv.effects).map(([k, v]) => (
                            <span
                              key={k}
                              className="rounded bg-[#fff8e7] px-1.5 py-0.5 text-[9px] font-extrabold text-[#3c8753]"
                            >
                              {formatModifierKey(k)} {formatModifierValue(k, v)}
                            </span>
                          ))}
                          {adv.unlocksBuildingId && (
                            <span className="rounded bg-[#dceef7] px-1.5 py-0.5 text-[9px] font-extrabold text-[#2c668a]">
                              Unlocks {worldStatic.buildings[adv.unlocksBuildingId]?.name ?? adv.unlocksBuildingId}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* INSTITUTIONS */}
      {viewMode === 'institutions' && (
        <div className="space-y-2">
          {institutions.map((inst) => {
            const spawned = snapshot.spawnedInstitutionIds.includes(inst.id);
            const embraced = player.embracedInstitutionIds.includes(inst.id);
            const coverage = institutionCoverage(ownedLocations, inst.id);
            const avgSpread = coverage * 100;
            const cost = institutionCost(coverage, ownedLocations.length);
            const canEmbrace = spawned && !embraced && coverage >= 0.2 && player.treasury >= cost;

            return (
              <div
                key={inst.id}
                className={`parchment-card space-y-1.5 p-2.5 ${
                  embraced ? 'border-[#4f9e66] bg-[#eaf8ee]' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-display text-xs font-bold text-[#4a3525]">
                      {inst.name}
                    </div>
                    <div className="text-[10px] font-bold text-[#755841]">
                      Era {inst.spawnYear}+ · {spawned ? `Coverage ${Math.floor(avgSpread)}%` : 'Not Spawned Yet'}
                    </div>
                  </div>
                  {embraced ? (
                    <span className="rounded-lg bg-[#4f9e66] px-2 py-0.5 text-[10px] font-extrabold text-white">
                      Embraced
                    </span>
                  ) : (
                    <button
                      disabled={!canEmbrace}
                      onClick={() =>
                        sendCommand({
                          type: 'EMBRACE_INSTITUTION',
                          institutionId: inst.id,
                        })
                      }
                      className="storybook-btn storybook-btn-gold px-2.5 py-1 text-[10px]"
                    >
                      {avgSpread < 20 ? 'Needs 20%' : 'Embrace · ' + cost + 'd'}
                    </button>
                  )}
                </div>
                <p className="text-[10px] font-semibold text-[#5e4430]">
                  {inst.description}
                </p>
                {spawned && !embraced && (
                  <div className="h-1.5 overflow-hidden rounded-full bg-[#f4e4c1]">
                    <div
                      className="h-full bg-[#9b6bc2]"
                      style={{ width: `${Math.min(100, avgSpread)}%` }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

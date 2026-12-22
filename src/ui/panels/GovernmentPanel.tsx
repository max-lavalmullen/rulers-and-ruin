// ============================================================================
// Government Panel — Estates, Crown Power, 12 Societal Values, Laws,
// Parliament Agenda/Votes & Cute Chibi Cabinet Ministers
// ============================================================================

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Crown,
  Landmark,
  Scale,
  SlidersHorizontal,
  UserCheck,
} from 'lucide-react';
import {
  CABINET_MISSIONS,
  ESTATE_LIST,
  ESTATES,
  SOCIETAL_VALUES,
} from '../../shared/constants';
import type { CabinetMissionType, EstateId } from '../../shared/types';
import { useGameStore } from '../../store/gameStore';
import { EstateIcon } from '../CuteIcons';
import { PortraitAvatar } from '../PortraitAvatar';
import { formatDucats, formatSigned } from '../formatters';

type GovSubTab = 'estates' | 'values' | 'laws' | 'parliament' | 'cabinet';

export const GovernmentPanel: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const worldStatic = useGameStore((s) => s.worldStatic);
  const sendCommand = useGameStore((s) => s.sendCommand);

  const [subTab, setSubTab] = useState<GovSubTab>('estates');
  const [expandedEstate, setExpandedEstate] = useState<EstateId | null>('nobles');
  const [cabinetTargets, setCabinetTargets] = useState<
    Record<string, { mission: CabinetMissionType | ''; locId: string; countryId: string }>
  >({});

  const playerLocations = useMemo(() => {
    if (!snapshot) return [];
    return Object.values(snapshot.locations)
      .filter((l) => l.ownerId === snapshot.playerCountryId && !l.isSea)
      .sort((a, b) => a.control - b.control);
  }, [snapshot]);

  const otherCountries = useMemo(() => {
    if (!snapshot) return [];
    return Object.values(snapshot.countries)
      .filter((c) => c.id !== snapshot.playerCountryId)
      .sort((a, b) => b.totalPopulation - a.totalPopulation);
  }, [snapshot]);

  if (!snapshot || !worldStatic) return null;
  const player = snapshot.countries[snapshot.playerCountryId];
  if (!player) return null;

  const privilegesByEstate = Object.values(worldStatic.privileges).reduce<
    Record<string, typeof worldStatic.privileges[string][]>
  >((acc, priv) => {
    (acc[priv.estateId] ??= []).push(priv);
    return acc;
  }, {});

  return (
    <div className="space-y-3">
      {/* Sub-tab Pills */}
      <div className="grid grid-cols-5 gap-1">
        {(
          [
            { id: 'estates', label: 'Estates', icon: Crown },
            { id: 'values', label: 'Values', icon: SlidersHorizontal },
            { id: 'laws', label: 'Laws', icon: Scale },
            { id: 'parliament', label: 'Parl.', icon: Landmark },
            { id: 'cabinet', label: 'Cabinet', icon: UserCheck },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`flex flex-col items-center gap-0.5 rounded-xl border-2 px-1.5 py-1.5 text-[10px] font-extrabold transition ${
                active
                  ? 'border-[#4a3525] bg-[#fce3a4] text-[#3d2410] shadow-[0_2px_0_#4a3525]'
                  : 'border-[#cbb28b] bg-[#fffcf3] text-[#755841] hover:border-[#4a3525]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* 1. ESTATES & CROWN POWER */}
      {subTab === 'estates' && (
        <div className="space-y-2.5">
          {/* Crown Power Gauge */}
          <div className="parchment-card p-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-display text-sm font-bold">
                <EstateIcon estateId="crown" size={20} />
                Crown Power Balance
              </span>
              <span className="font-display text-base font-bold text-[#b57b1d]">
                {Math.round(player.crownPower)}%
              </span>
            </div>
            <div className="mt-2 flex h-3.5 w-full overflow-hidden rounded-full border-2 border-[#4a3525] bg-[#f4e4c1]">
              {ESTATE_LIST.map((eid) => {
                const est = player.estates[eid];
                if (!est || est.power <= 0) return null;
                return (
                  <div
                    key={eid}
                    style={{
                      width: `${est.power}%`,
                      backgroundColor: ESTATES[eid].color,
                    }}
                    title={`${ESTATES[eid].name}: ${est.power.toFixed(1)}%`}
                  />
                );
              })}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-2 text-[10px] font-bold text-[#5e4430]">
              {ESTATE_LIST.map((eid) => (
                <span key={eid} className="flex items-center gap-1">
                  <span
                    className="h-2 w-2 rounded-full border border-[#4a3525]"
                    style={{ backgroundColor: ESTATES[eid].color }}
                  />
                  {ESTATES[eid].name} {Math.round(player.estates[eid]?.power ?? 0)}%
                </span>
              ))}
            </div>
          </div>

          {/* 5 Estate Cards */}
          {ESTATE_LIST.filter((e) => e !== 'crown').map((eid) => {
            const est = player.estates[eid];
            const meta = ESTATES[eid];
            const privs = privilegesByEstate[eid] ?? [];
            const isExpanded = expandedEstate === eid;
            if (!est) return null;

            return (
              <div key={eid} className="parchment-card space-y-2 p-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <EstateIcon estateId={eid} size={26} />
                    <div>
                      <div className="font-display text-sm font-bold text-[#4a3525]">
                        {meta.name}
                      </div>
                      <div className="text-[10px] font-bold text-[#755841]">
                        Power {Math.round(est.power)}% · Wealth {formatDucats(est.wealth)}d
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div
                      className={`font-display text-sm font-bold ${
                        est.satisfaction >= 50
                          ? 'text-[#3c8753]'
                          : est.satisfaction >= 30
                            ? 'text-[#b57b1d]'
                            : 'text-[#cc4b41]'
                      }`}
                    >
                      {Math.round(est.satisfaction)}% Sat.
                    </div>
                    <div className="text-[10px] font-bold text-[#755841]">
                      Target {Math.round(est.targetSatisfaction)}%
                    </div>
                  </div>
                </div>

                {/* Tax Rate Slider */}
                <div className="rounded-xl border border-[#e3cfa6] bg-[#fdf8ea] px-2.5 py-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span>Estate Tax Rate</span>
                    <span className="font-display text-[#8c5a18]">
                      {Math.round(est.taxRate * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={60}
                    step={5}
                    value={Math.round(est.taxRate * 100)}
                    onChange={(e) =>
                      sendCommand({
                        type: 'SET_ESTATE_TAX',
                        estateId: eid,
                        taxRate: Number(e.target.value) / 100,
                      })
                    }
                    className="mt-1 w-full accent-[#e5a93c]"
                  />
                </div>

                {/* Privileges Toggle */}
                <div>
                  <button
                    onClick={() => setExpandedEstate(isExpanded ? null : eid)}
                    className="text-[11px] font-extrabold text-[#755841] hover:text-[#4a3525]"
                  >
                    {isExpanded ? '▾' : '▸'} Privileges ({est.privileges.length}/{privs.length})
                  </button>
                  {isExpanded && (
                    <div className="mt-1.5 space-y-1">
                      {privs.map((priv) => {
                        const granted = est.privileges.includes(priv.id);
                        return (
                          <div
                            key={priv.id}
                            className={`flex items-center justify-between gap-2 rounded-xl border px-2 py-1.5 ${
                              granted
                                ? 'border-[#4a3525] bg-[#fce3a4]'
                                : 'border-[#e3cfa6] bg-[#fffdf5]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-[#4a3525]">{priv.name}</div>
                              <div className="text-[10px] text-[#755841]">
                                {priv.description}
                              </div>
                              <div className="mt-0.5 flex flex-wrap gap-1 text-[9px] font-extrabold">
                                <span className="rounded bg-[#fff8e7] px-1 text-[#3c8753]">
                                  Sat {formatSigned(priv.satisfactionDelta)}
                                </span>
                                <span className="rounded bg-[#fff8e7] px-1 text-[#cc4b41]">
                                  Crown {formatSigned(priv.crownPowerDelta)}
                                </span>
                              </div>
                            </div>
                            <button
                              onClick={() =>
                                sendCommand({
                                  type: granted ? 'REVOKE_PRIVILEGE' : 'GRANT_PRIVILEGE',
                                  estateId: eid,
                                  privilegeId: priv.id,
                                })
                              }
                              className={`storybook-btn shrink-0 px-2 py-1 text-[10px] ${
                                granted ? 'storybook-btn-coral' : 'storybook-btn-emerald'
                              }`}
                            >
                              {granted ? 'Revoke' : 'Grant'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 2. 12 EU5 SOCIETAL VALUES */}
      {subTab === 'values' && (
        <div className="space-y-2">
          <div className="parchment-card px-3 py-2 text-[11px] font-semibold text-[#5e4430]">
            Societal Values drift monthly toward their target based on your Laws,
            Estate Privileges, and Events.
          </div>
          {SOCIETAL_VALUES.map((meta) => {
            const st = player.societalValues[meta.id] ?? { value: 0, target: 0 };
            const pct = ((st.value + 100) / 200) * 100;
            const targetPct = ((st.target + 100) / 200) * 100;
            const driftDir =
              st.target > st.value + 0.5
                ? 'right'
                : st.target < st.value - 0.5
                  ? 'left'
                  : 'steady';

            return (
              <div key={meta.id} className="parchment-card p-2.5 text-xs">
                <div className="flex items-center justify-between font-display text-xs font-bold">
                  <span style={{ color: meta.leftColor }}>{meta.leftLabel}</span>
                  <span className="flex items-center gap-1 rounded-lg bg-[#f4e4c1] px-2 py-0.5 text-[10px] text-[#4a3525]">
                    {driftDir === 'left' && <ArrowLeft className="h-3 w-3" />}
                    {Math.round(st.value)}
                    {driftDir === 'right' && <ArrowRight className="h-3 w-3" />}
                  </span>
                  <span style={{ color: meta.rightColor }}>{meta.rightLabel}</span>
                </div>

                {/* Tug-of-war bar */}
                <div className="relative mt-1.5 h-3 w-full overflow-hidden rounded-full border-2 border-[#4a3525] bg-[#f4e4c1]">
                  {/* Center divider */}
                  <div className="absolute top-0 bottom-0 left-1/2 w-[2px] -translate-x-1/2 bg-[#4a3525]/35" />
                  {/* Fill from center */}
                  <div
                    className="absolute top-0 bottom-0 transition-all"
                    style={{
                      left: st.value >= 0 ? '50%' : `${pct}%`,
                      width: `${Math.abs(st.value) / 2}%`,
                      backgroundColor: st.value < 0 ? meta.leftColor : meta.rightColor,
                    }}
                  />
                  {/* Target pin */}
                  <div
                    className="absolute top-0 bottom-0 w-1 bg-[#4a3525]"
                    style={{ left: `calc(${targetPct}% - 2px)` }}
                    title={`Target: ${Math.round(st.target)}`}
                  />
                </div>

                <div className="mt-1 flex justify-between gap-2 text-[10px] font-semibold text-[#755841]">
                  <span>{meta.leftEffect}</span>
                  <span className="text-right">{meta.rightEffect}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. LAWS */}
      {subTab === 'laws' && (
        <div className="space-y-2.5">
          {worldStatic.lawCategories.map((cat) => {
            const activeOptId = player.laws[cat.id];
            return (
              <div key={cat.id} className="parchment-card space-y-2 p-3 text-xs">
                <div>
                  <div className="font-display text-sm font-bold text-[#4a3525]">
                    {cat.name}
                  </div>
                  <div className="text-[11px] font-semibold text-[#755841]">
                    {cat.description}
                  </div>
                </div>
                <div className="space-y-1.5">
                  {cat.options.map((opt) => {
                    const enacted = activeOptId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        disabled={enacted}
                        onClick={() =>
                          sendCommand({
                            type: 'ENACT_LAW',
                            categoryId: cat.id,
                            optionId: opt.id,
                          })
                        }
                        className={`flex w-full items-center justify-between gap-2 rounded-xl border-2 px-2.5 py-2 text-left transition ${
                          enacted
                            ? 'border-[#4a3525] bg-[#fce3a4]'
                            : 'border-[#e3cfa6] bg-[#fffcf3] hover:border-[#4a3525]'
                        }`}
                      >
                        <div>
                          <div className="font-bold text-[#4a3525]">{opt.name}</div>
                          <div className="text-[10px] text-[#755841]">{opt.description}</div>
                        </div>
                        <span
                          className={`shrink-0 rounded-lg px-2 py-0.5 text-[10px] font-extrabold ${
                            enacted
                              ? 'bg-[#4f9e66] text-white'
                              : 'border border-[#4a3525] bg-[#fff8e7] text-[#4a3525]'
                          }`}
                        >
                          {enacted ? 'Enacted' : 'Enact'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. PARLIAMENT */}
      {subTab === 'parliament' && (
        <div className="parchment-card space-y-3 p-3.5 text-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Landmark className="h-5 w-5 text-[#b57b1d]" />
              <div>
                <div className="font-display text-sm font-bold text-[#4a3525]">
                  Estates Parliament
                </div>
                <div className="text-[11px] font-semibold text-[#755841]">
                  {player.parliament.inSession
                    ? 'Parliament is currently in session!'
                    : player.parliament.cooldownMonths > 0
                      ? `Next session ready in ${player.parliament.cooldownMonths} months`
                      : 'Ready to summon the Estates'}
                </div>
              </div>
            </div>
          </div>

          {player.parliament.inSession && player.parliament.agenda ? (
            <div className="space-y-2.5 rounded-xl border-2 border-[#4a3525] bg-[#fff8e7] p-3">
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-[#3d2410]">
                  {player.parliament.agenda.title}
                </span>
                <span className="rounded-lg bg-[#fce3a4] px-2 py-0.5 text-[10px] font-extrabold">
                  {player.parliament.agenda.monthsRemaining} mo left
                </span>
              </div>
              <p className="text-[11px] font-semibold text-[#5e4430]">
                {player.parliament.agenda.description}
              </p>
              <div className="rounded-lg bg-[#eaf8ee] px-2 py-1 text-[11px] font-bold text-[#2c6b3d]">
                Reward: {player.parliament.agenda.rewardEffect}
              </div>

              {/* Support Meter */}
              <div>
                <div className="flex justify-between text-[11px] font-bold">
                  <span>Parliament Support</span>
                  <span
                    className={
                      player.parliament.agenda.support >= 50
                        ? 'text-[#3c8753]'
                        : 'text-[#cc4b41]'
                    }
                  >
                    {Math.round(player.parliament.agenda.support)}% (needs 50%)
                  </span>
                </div>
                <div className="mt-1 h-3 overflow-hidden rounded-full border-2 border-[#4a3525] bg-[#f4e4c1]">
                  <div
                    className={`h-full transition-all ${
                      player.parliament.agenda.support >= 50
                        ? 'bg-[#5ec27a]'
                        : 'bg-[#e5a93c]'
                    }`}
                    style={{
                      width: `${Math.min(100, player.parliament.agenda.support)}%`,
                    }}
                  />
                </div>
              </div>

              {/* Bribe / Persuade Estates */}
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                {ESTATE_LIST.filter((e) => e !== 'crown').map((eid) => {
                  const cost = player.parliament.agenda?.estateBribeCost[eid] ?? 25;
                  return (
                    <button
                      key={eid}
                      disabled={player.treasury < cost}
                      onClick={() =>
                        sendCommand({ type: 'BRIBE_PARLIAMENT_ESTATE', estateId: eid })
                      }
                      className="storybook-btn flex items-center justify-between px-2 py-1.5 text-[11px]"
                    >
                      <span className="flex items-center gap-1">
                        <EstateIcon estateId={eid} size={16} />
                        {ESTATES[eid].name}
                      </span>
                      <span className="text-[#8c5a18]">{cost}d</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <button
              disabled={player.parliament.cooldownMonths > 0}
              onClick={() => sendCommand({ type: 'CALL_PARLIAMENT' })}
              className="storybook-btn storybook-btn-gold w-full py-2.5 text-sm"
            >
              <Landmark className="h-4 w-4" />
              Summon Parliament
            </button>
          )}

          {player.parliament.lastOutcome && (
            <div className="rounded-xl border border-[#cbb28b] bg-[#fdf3dc] px-2.5 py-1.5 text-[11px] font-semibold text-[#5e4430]">
              Last Session: {player.parliament.lastOutcome}
            </div>
          )}
        </div>
      )}

      {/* 5. CABINET MINISTERS */}
      {subTab === 'cabinet' && (
        <div className="space-y-2.5">
          {player.cabinet.map((slot) => {
            const draft = cabinetTargets[slot.id] ?? {
              mission: slot.mission ?? 'increase_control',
              locId: slot.targetLocationId ?? playerLocations[0]?.id ?? '',
              countryId: slot.targetCountryId ?? otherCountries[0]?.id ?? '',
            };
            const missionMeta = draft.mission ? CABINET_MISSIONS[draft.mission] : null;
            const currentMeta = slot.mission ? CABINET_MISSIONS[slot.mission] : null;

            return (
              <div key={slot.id} className="parchment-card space-y-2 p-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <PortraitAvatar
                    seed={slot.portraitSeed}
                    size={48}
                    estateId={slot.estateId}
                    cultureId={player.primaryCultureId}
                    religionId={player.religionId}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="truncate font-display text-sm font-bold text-[#4a3525]">
                        {slot.ministerName}
                      </span>
                      <span className="rounded-md bg-[#fce3a4] px-1.5 py-0.5 text-[10px] font-extrabold text-[#3d2410]">
                        Skill {slot.skill}
                      </span>
                    </div>
                    <div className="text-[10px] font-bold text-[#755841]">
                      {ESTATES[slot.estateId]?.name} Minister ·{' '}
                      {currentMeta ? currentMeta.label : 'Idle'}
                    </div>
                    {slot.mission && (
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#f4e4c1]">
                        <div
                          className="h-full bg-[#9167b8]"
                          style={{ width: `${Math.min(100, slot.progress)}%` }}
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Mission Controls */}
                <div className="grid grid-cols-1 gap-1.5">
                  <select
                    value={draft.mission}
                    onChange={(e) =>
                      setCabinetTargets((prev) => ({
                        ...prev,
                        [slot.id]: {
                          ...draft,
                          mission: e.target.value as CabinetMissionType,
                        },
                      }))
                    }
                    className="rounded-xl border-2 border-[#cbb28b] bg-[#fffdf5] px-2 py-1 text-xs font-bold text-[#4a3525]"
                  >
                    {Object.values(CABINET_MISSIONS).map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>

                  {missionMeta?.needsLocation && (
                    <select
                      value={draft.locId}
                      onChange={(e) =>
                        setCabinetTargets((prev) => ({
                          ...prev,
                          [slot.id]: { ...draft, locId: e.target.value },
                        }))
                      }
                      className="rounded-xl border-2 border-[#cbb28b] bg-[#fffdf5] px-2 py-1 text-xs font-bold text-[#4a3525]"
                    >
                      {playerLocations.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name} (Ctrl {Math.round(l.control)}%)
                        </option>
                      ))}
                    </select>
                  )}

                  {missionMeta?.needsCountry && (
                    <select
                      value={draft.countryId}
                      onChange={(e) =>
                        setCabinetTargets((prev) => ({
                          ...prev,
                          [slot.id]: { ...draft, countryId: e.target.value },
                        }))
                      }
                      className="rounded-xl border-2 border-[#cbb28b] bg-[#fffdf5] px-2 py-1 text-xs font-bold text-[#4a3525]"
                    >
                      {otherCountries.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  )}

                  <div className="flex gap-1.5">
                    <button
                      onClick={() =>
                        sendCommand({
                          type: 'ASSIGN_CABINET',
                          slotId: slot.id,
                          mission: (draft.mission || 'increase_control') as CabinetMissionType,
                          targetLocationId: missionMeta?.needsLocation ? draft.locId : null,
                          targetCountryId: missionMeta?.needsCountry ? draft.countryId : null,
                        })
                      }
                      className="storybook-btn storybook-btn-gold flex-1 py-1.5 text-xs"
                    >
                      Assign Task
                    </button>
                    {slot.mission && (
                      <button
                        onClick={() =>
                          sendCommand({
                            type: 'ASSIGN_CABINET',
                            slotId: slot.id,
                            mission: null,
                          })
                        }
                        className="storybook-btn px-2.5 py-1.5 text-xs"
                      >
                        Recall
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Diplomacy Panel — Nations & Relations, Declare War, Active Wars &
// International Organizations (HRE, Catholic Church, PUs, Trade Leagues)
// ============================================================================

import React, { useMemo, useState } from 'react';
import {
  Crown,
  Globe,
  Handshake,
  Heart,
  Scale,
  Search,
  Swords,
} from 'lucide-react';
import type { CasusBelliType } from '../../shared/types';
import { getGovernmentDef } from '../../shared/constants';
import { useGameStore } from '../../store/gameStore';
import { FlagShield } from '../CuteIcons';
import { PortraitAvatar } from '../PortraitAvatar';
import { formatPop, formatSigned, titleCase } from '../formatters';

type DipSubTab = 'nations' | 'wars' | 'ios';

export const DiplomacyPanel: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const sendCommand = useGameStore((s) => s.sendCommand);
  const openPeaceModal = useGameStore((s) => s.openPeaceModal);
  const openDeclareWarModal = useGameStore((s) => s.openDeclareWarModal);
  const focusLocation = useGameStore((s) => s.focusLocation);

  const [subTab, setSubTab] = useState<DipSubTab>('nations');
  const [search, setSearch] = useState('');
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);

  const otherCountries = useMemo(() => {
    if (!snapshot) return [];
    const q = search.trim().toLowerCase();
    return Object.values(snapshot.countries)
      .filter((c) => c.id !== snapshot.playerCountryId)
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.tag.toLowerCase().includes(q)
      )
      .sort((a, b) => b.greatPowerScore - a.greatPowerScore || b.totalPopulation - a.totalPopulation);
  }, [snapshot, search]);

  if (!snapshot) return null;
  const playerId = snapshot.playerCountryId;
  const player = snapshot.countries[playerId];
  if (!player) return null;

  const target =
    (selectedTargetId && snapshot.countries[selectedTargetId]) ||
    otherCountries[0] ||
    null;

  const allWars = Object.values(snapshot.wars);
  const myWars = allWars.filter(
    (w) => w.attackers.includes(playerId) || w.defenders.includes(playerId)
  );
  const ios = Object.values(snapshot.ios);

  const isAtWarWithTarget = target
    ? myWars.some(
        (w) =>
          (w.attackers.includes(playerId) && w.defenders.includes(target.id)) ||
          (w.defenders.includes(playerId) && w.attackers.includes(target.id))
      )
    : false;
  const isAllied = target ? player.allies.includes(target.id) : false;
  const isRival = target ? player.rivals.includes(target.id) : false;
  const isMarried = target ? player.royalMarriages.includes(target.id) : false;
  const isMonarchyGov = (g?: string) =>
    !g || g === 'feudal_monarchy' || g === 'absolute_monarchy' || g === 'constitutional_monarchy';
  const useStrategicPartnership =
    snapshot.date.year >= 1900 ||
    !isMonarchyGov(player.governmentType) ||
    !isMonarchyGov(target?.governmentType);
  const targetRelation = target ? Math.round(player.relations[target.id] ?? 0) : 0;
  const targetCbs = target
    ? player.casusBellis.filter((cb) => cb.targetCountryId === target.id)
    : [];

  return (
    <div className="space-y-3 text-xs">
      {/* Sub-tabs */}
      <div className="grid grid-cols-3 gap-1.5">
        {(
          [
            { id: 'nations', label: `Nations (${otherCountries.length})`, icon: Handshake },
            { id: 'wars', label: `Wars (${myWars.length})`, icon: Swords },
            { id: 'ios', label: `IOs (${ios.length})`, icon: Globe },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`flex items-center justify-center gap-1 rounded-xl border-2 px-2 py-1.5 text-[11px] font-extrabold ${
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

      {/* 1. NATIONS & DIPLOMATIC ACTIONS */}
      {subTab === 'nations' && (
        <div className="space-y-2.5">
          {/* Selected Target Detail Card */}
          {target && (
            <div className="parchment-card space-y-2.5 border-2 border-[#4a3525] p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FlagShield flag={target.flag} flagSpec={target.flagSpec} iso2={target.iso2} size={32} />
                  <PortraitAvatar
                    seed={target.ruler.portraitSeed}
                    size={42}
                    rank={target.rank}
                    cultureId={target.primaryCultureId}
                    religionId={target.religionId}
                    portraitKey={target.ruler.portraitKey}
                    rulerName={target.ruler.name}
                    governmentType={target.governmentType}
                    year={snapshot.date.year}
                    mood={targetRelation >= 30 ? 'happy' : targetRelation <= -30 ? 'stern' : 'neutral'}
                  />
                  <div className="min-w-0">
                    <button
                      onClick={() => focusLocation(target.capitalLocationId)}
                      className="truncate font-display text-sm font-bold text-[#4a3525] hover:underline"
                    >
                      {target.name}
                    </button>
                    <div className="text-[10px] font-bold text-[#755841]">
                      {target.governmentType
                        ? getGovernmentDef(target.governmentType).name
                        : titleCase(target.rank)}{' '}
                      · {formatPop(target.totalPopulation)} pops
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div
                    className={`font-display text-sm font-bold ${
                      targetRelation >= 25
                        ? 'text-[#3c8753]'
                        : targetRelation <= -25
                          ? 'text-[#cc4b41]'
                          : 'text-[#4a3525]'
                    }`}
                  >
                    {formatSigned(targetRelation)} Rel.
                  </div>
                  <div className="text-[10px] font-bold text-[#755841]">
                    Spy {Math.round(player.spyNetworks[target.id] ?? 0)}
                  </div>
                </div>
              </div>

              {/* Status Badges */}
              <div className="flex flex-wrap gap-1 text-[10px] font-extrabold">
                {isAllied && (
                  <span className="rounded-md bg-[#eaf8ee] px-1.5 py-0.5 text-[#2c6b3d]">
                    Allied
                  </span>
                )}
                {isMarried && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 ${
                      useStrategicPartnership
                        ? 'bg-[#e1f1fa] text-[#1f4d6b]'
                        : 'bg-[#fce4ec] text-[#a8325a]'
                    }`}
                  >
                    {useStrategicPartnership ? 'Strategic Partnership' : 'Royal Marriage'}
                  </span>
                )}
                {isRival && (
                  <span className="rounded-md bg-[#fdebe8] px-1.5 py-0.5 text-[#9c3228]">
                    Rival
                  </span>
                )}
                {isAtWarWithTarget && (
                  <span className="rounded-md bg-[#cc4b41] px-1.5 py-0.5 text-white">
                    AT WAR
                  </span>
                )}
                {targetCbs.map((cb) => (
                  <span
                    key={cb.id}
                    className="rounded-md bg-[#fff3d1] px-1.5 py-0.5 text-[#8c5a18]"
                  >
                    CB: {cb.label}
                  </span>
                ))}
              </div>

              {/* Diplomatic Action Buttons */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() =>
                    sendCommand({
                      type: 'DIPLOMACY_ACTION',
                      targetCountryId: target.id,
                      action: 'improve_relations',
                    })
                  }
                  className="storybook-btn py-1.5 text-[11px]"
                >
                  Improve Relations
                </button>
                <button
                  onClick={() =>
                    sendCommand({
                      type: 'DIPLOMACY_ACTION',
                      targetCountryId: target.id,
                      action: isAllied ? 'break_alliance' : 'ally',
                    })
                  }
                  className={`storybook-btn py-1.5 text-[11px] ${
                    isAllied ? 'storybook-btn-coral' : 'storybook-btn-emerald'
                  }`}
                >
                  {isAllied ? 'Break Alliance' : 'Offer Alliance'}
                </button>
                <button
                  disabled={isMarried}
                  onClick={() =>
                    sendCommand({
                      type: 'DIPLOMACY_ACTION',
                      targetCountryId: target.id,
                      action: 'royal_marriage',
                    })
                  }
                  className="storybook-btn py-1.5 text-[11px]"
                >
                  {useStrategicPartnership ? (
                    <>
                      <Handshake className="h-3 w-3 text-[#2c668a]" />
                      Strategic Partnership
                    </>
                  ) : (
                    <>
                      <Heart className="h-3 w-3 text-[#d95d7a]" />
                      Royal Marriage
                    </>
                  )}
                </button>
                <button
                  onClick={() =>
                    sendCommand({
                      type: 'FABRICATE_CB',
                      targetCountryId: target.id,
                      cbType: 'conquest',
                    })
                  }
                  className="storybook-btn py-1.5 text-[11px]"
                >
                  Fabricate CB
                </button>
                <button
                  onClick={() =>
                    sendCommand({
                      type: 'DIPLOMACY_ACTION',
                      targetCountryId: target.id,
                      action: 'rival',
                    })
                  }
                  className="storybook-btn py-1.5 text-[11px]"
                >
                  {isRival ? 'Rivaled' : 'Declare Rival'}
                </button>
                <button
                  onClick={() =>
                    sendCommand({
                      type: 'DIPLOMACY_ACTION',
                      targetCountryId: target.id,
                      action: 'offer_vassalize',
                    })
                  }
                  className="storybook-btn py-1.5 text-[11px]"
                >
                  Offer Vassalize
                </button>
              </div>

              {/* Covert Espionage & Subject Integration */}
              <div className="grid grid-cols-3 gap-1 border-t border-[#e3cfa6] pt-2">
                <button
                  onClick={() =>
                    sendCommand({
                      type: 'ESPIONAGE_ACTION',
                      targetCountryId: target.id,
                      action: 'build_spy_network',
                    })
                  }
                  className="storybook-btn py-1 text-[10px]"
                >
                  Spy Network
                </button>
                <button
                  onClick={() =>
                    sendCommand({
                      type: 'ESPIONAGE_ACTION',
                      targetCountryId: target.id,
                      action: 'sabotage',
                    })
                  }
                  className="storybook-btn py-1 text-[10px]"
                >
                  Sabotage
                </button>
                <button
                  onClick={() =>
                    sendCommand({
                      type: 'ESPIONAGE_ACTION',
                      targetCountryId: target.id,
                      action: 'support_rebels',
                    })
                  }
                  className="storybook-btn py-1 text-[10px]"
                >
                  Fund Rebels
                </button>
              </div>

              {player.subjects.includes(target.id) && (
                <button
                  onClick={() =>
                    sendCommand({
                      type: 'ANNEX_SUBJECT',
                      subjectCountryId: target.id,
                    })
                  }
                  className="storybook-btn storybook-btn-gold w-full py-1.5 text-xs"
                >
                  Integrate / Annex Subject
                </button>
              )}

              {/* Declare War Strip -> Opens Clear DeclareWarModal */}
              {!isAtWarWithTarget && (
                <div className="border-t border-[#e3cfa6] pt-2">
                  <button
                    onClick={() => openDeclareWarModal(target.id)}
                    className="storybook-btn storybook-btn-coral w-full py-2 text-xs"
                  >
                    <Swords className="h-3.5 w-3.5" />
                    Declare War on {target.name} ({targetCbs.length} CB)
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Search & Nation Directory */}
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#755841]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search foreign realms..."
              className="w-full rounded-xl border-2 border-[#cbb28b] bg-[#fffdf5] py-1.5 pr-3 pl-8 text-xs font-bold text-[#4a3525] outline-none focus:border-[#4a3525]"
            />
          </div>

          <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
            {otherCountries.map((c) => {
              const rel = Math.round(player.relations[c.id] ?? 0);
              const selected = target?.id === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setSelectedTargetId(c.id)}
                  className={`flex w-full items-center justify-between rounded-xl border-2 px-2.5 py-1.5 text-left transition ${
                    selected
                      ? 'border-[#4a3525] bg-[#fce3a4]'
                      : 'border-[#e3cfa6] bg-[#fffdf5] hover:border-[#4a3525]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FlagShield flag={c.flag} flagSpec={c.flagSpec} iso2={c.iso2} size={22} />
                    <div className="min-w-0">
                      <div className="truncate font-bold text-[#4a3525]">{c.name}</div>
                      <div className="text-[10px] text-[#755841]">
                        {formatPop(c.totalPopulation)} pops
                        {player.allies.includes(c.id) ? ' · Ally' : ''}
                        {player.subjects.includes(c.id) ? ' · Subject' : ''}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`font-display text-xs font-bold ${
                      rel >= 20 ? 'text-[#3c8753]' : rel <= -20 ? 'text-[#cc4b41]' : 'text-[#755841]'
                    }`}
                  >
                    {formatSigned(rel)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. ACTIVE WARS */}
      {subTab === 'wars' && (
        <div className="space-y-2.5">
          {allWars.length === 0 ? (
            <div className="parchment-card py-6 text-center text-xs font-bold text-[#755841]">
              Peace reigns across the Old World!
            </div>
          ) : (
            allWars.map((war) => {
              const atk = snapshot.countries[war.attackerLeaderId];
              const def = snapshot.countries[war.defenderLeaderId];
              const involvesPlayer =
                war.attackers.includes(playerId) || war.defenders.includes(playerId);
              const score = Math.round(
                war.defenders.includes(playerId) ? -war.warScore : war.warScore
              );
              return (
                <div key={war.id} className="parchment-card space-y-2 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold text-[#4a3525]">
                      {war.name}
                    </span>
                    <span className="rounded-lg bg-[#f4e4c1] px-2 py-0.5 text-[10px] font-extrabold">
                      {titleCase(war.casusBelliType)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="flex items-center gap-1.5">
                      {atk && <FlagShield flag={atk.flag} flagSpec={atk.flagSpec} iso2={atk.iso2} size={20} />}
                      {atk?.name ?? war.attackerLeaderId} ({war.attackers.length})
                    </span>
                    <span className="font-display text-xs text-[#cc4b41]">VS</span>
                    <span className="flex items-center gap-1.5">
                      {def?.name ?? war.defenderLeaderId} ({war.defenders.length})
                      {def && <FlagShield flag={def.flag} flagSpec={def.flagSpec} iso2={def.iso2} size={20} />}
                    </span>
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] font-bold text-[#755841]">
                      <span>War Score: {formatSigned(score)}%</span>
                      <span>
                        Casualties: {formatPop(war.attackerCasualties)} / {formatPop(war.defenderCasualties)}
                      </span>
                    </div>
                    <div className="mt-1 h-2.5 overflow-hidden rounded-full border border-[#4a3525] bg-[#f4e4c1]">
                      <div
                        className={`h-full ${score >= 0 ? 'bg-[#5ec27a]' : 'bg-[#ec7c70]'}`}
                        style={{ width: `${Math.max(4, Math.min(100, 50 + score / 2))}%` }}
                      />
                    </div>
                  </div>
                  {involvesPlayer && (
                    <button
                      onClick={() => openPeaceModal(war.id)}
                      className="storybook-btn storybook-btn-gold w-full py-1.5 text-xs"
                    >
                      <Scale className="h-3.5 w-3.5" />
                      Negotiate Peace Treaty
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 3. INTERNATIONAL ORGANIZATIONS */}
      {subTab === 'ios' && (
        <div className="space-y-2.5">
          {ios.map((io) => {
            const leader = io.leaderId ? snapshot.countries[io.leaderId] : null;
            const isMember = io.memberIds.includes(playerId);
            const isLeader = io.leaderId === playerId;
            return (
              <div key={io.id} className="parchment-card space-y-2 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#4a3525]">
                      <Crown className="h-4 w-4 text-[#e5a93c]" />
                      {io.name}
                    </div>
                    <div className="text-[10px] font-bold text-[#755841]">
                      {titleCase(io.type)} · {io.memberIds.length} members
                    </div>
                  </div>
                  <span className="rounded-lg bg-[#fce3a4] px-2 py-0.5 font-display text-xs font-bold text-[#3d2410]">
                    Auth {Math.round(io.authority)}
                  </span>
                </div>

                <p className="text-[11px] font-semibold text-[#5e4430]">
                  {io.description}
                </p>

                {leader && (
                  <div className="flex items-center gap-2 rounded-xl bg-[#fdf3dc] px-2.5 py-1.5 text-[11px] font-bold">
                    <FlagShield flag={leader.flag} flagSpec={leader.flagSpec} iso2={leader.iso2} size={20} />
                    <span>
                      {io.type === 'hre' ? 'Emperor' : 'Leader'}: {leader.name}
                    </span>
                  </div>
                )}

                {io.electorIds && io.electorIds.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[10px] font-extrabold uppercase text-[#755841]">
                      Prince-Electors
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {io.electorIds.map((eid) => (
                        <span
                          key={eid}
                          className="rounded-lg border border-[#e3cfa6] bg-[#fffdf5] px-1.5 py-0.5 text-[10px] font-bold"
                        >
                          {snapshot.countries[eid]?.name ?? eid}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {io.reforms.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[10px] font-extrabold uppercase text-[#755841]">
                      Reforms
                    </div>
                    {io.reforms.map((ref) => (
                      <div
                        key={ref.id}
                        className={`flex items-center justify-between rounded-lg border px-2 py-1 text-[10px] font-bold ${
                          ref.enacted
                            ? 'border-[#4f9e66] bg-[#eaf8ee] text-[#2c6b3d]'
                            : 'border-[#e3cfa6] bg-[#fffdf5] text-[#5e4430]'
                        }`}
                      >
                        <span>{ref.name}</span>
                        <span>{ref.enacted ? 'Passed' : `${ref.cost} Auth`}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* IO Actions */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {io.type === 'hre' && isLeader && (
                    <>
                      <button
                        onClick={() =>
                          sendCommand({
                            type: 'IO_ACTION',
                            ioId: io.id,
                            action: 'hre_pass_reform',
                          })
                        }
                        className="storybook-btn storybook-btn-gold flex-1 py-1 text-[11px]"
                      >
                        Pass Imperial Reform
                      </button>
                      <button
                        onClick={() =>
                          sendCommand({
                            type: 'IO_ACTION',
                            ioId: io.id,
                            action: 'hre_improve_authority',
                          })
                        }
                        className="storybook-btn py-1 px-2 text-[11px]"
                      >
                        Bolster Auth.
                      </button>
                    </>
                  )}
                  {io.type === 'catholic_church' && isMember && (
                    <>
                      <button
                        onClick={() =>
                          sendCommand({
                            type: 'IO_ACTION',
                            ioId: io.id,
                            action: 'papacy_blessing',
                          })
                        }
                        className="storybook-btn storybook-btn-gold flex-1 py-1 text-[11px]"
                      >
                        Papal Blessing
                      </button>
                      <button
                        onClick={() =>
                          sendCommand({
                            type: 'IO_ACTION',
                            ioId: io.id,
                            action: 'papacy_indulgence',
                          })
                        }
                        className="storybook-btn py-1 px-2 text-[11px]"
                      >
                        Indulgence
                      </button>
                    </>
                  )}
                  {(io.type === 'trade_league' || io.type === 'defensive_league') && (
                    <button
                      onClick={() =>
                        sendCommand({
                          type: 'IO_ACTION',
                          ioId: io.id,
                          action: isMember ? 'league_leave' : 'league_join',
                        })
                      }
                      className={`storybook-btn flex-1 py-1 text-[11px] ${
                        isMember ? 'storybook-btn-coral' : 'storybook-btn-emerald'
                      }`}
                    >
                      {isMember ? 'Leave League' : 'Join League'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

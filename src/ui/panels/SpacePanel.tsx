// ============================================================================
// 2-Tier Solaris Space Conquest & Accelerated 2026+ AI Singularity Panel
// Tier 1: Real Sol System (Starbase/2026) · Tier 2: Interstellar Star Systems
// ============================================================================

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Globe2,
  Lock,
  Navigation,
  Orbit,
  Rocket,
  Shield,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import { decisionBarrier, nationalCapacity, SHIP_TECH, SHIP_UPKEEP, STRUCTURE_TECH } from '../../shared/strategy';
import { SPACE_SHIP_STATS, SPACE_STRUCTURE_COSTS } from '../../shared/constants';
import type {
  SingularityDecisionId,
  SpaceShipClass,
} from '../../shared/protocol';
import type { SpaceStructureType } from '../../shared/types';
import { useGameStore } from '../../store/gameStore';
import { formatPop, titleCase } from '../formatters';

const AI_TRACK_STEPS: Array<{ id: string; label: string }> = [
  { id: 'frontier_llms', label: 'Frontier LLMs' },
  { id: 'agentic_swarms', label: 'Agentic Swarms' },
  { id: 'gigawatt_datacenters', label: 'GW Datacenters' },
  { id: 'embodied_robotics', label: 'Robotics' },
  { id: 'proto_agi', label: 'Proto-AGI' },
  { id: 'artificial_general_intelligence', label: 'AGI' },
  { id: 'recursive_self_improvement', label: 'Recursive AI' },
  { id: 'singularity_core', label: 'Singularity' },
];

const SINGULARITY_DECISIONS: Array<{
  id: SingularityDecisionId;
  label: string;
  desc: string;
  stageReq: string[];
  tone: 'gold' | 'emerald' | 'coral' | 'default';
}> = [
  {
    id: 'initiate_proto_agi',
    label: 'Awaken Proto-AGI Core',
    desc: '400d · 3% of monthly receipts for operations.',
    stageReq: ['dormant'],
    tone: 'gold',
  },
  {
    id: 'align_safety',
    label: 'Invest in alignment research',
    desc: '350d · +28 Alignment, +12% Ascension (prevents Rogue AI Crisis).',
    stageReq: ['proto_agi', 'agi_awakened', 'recursive_ascent'],
    tone: 'emerald',
  },
  {
    id: 'accelerate_compute',
    label: 'Accelerate Recursive Compute',
    desc: '300d · +24% Ascension, +45 Compute, -18 Alignment.',
    stageReq: ['proto_agi', 'agi_awakened', 'recursive_ascent'],
    tone: 'default',
  },
  {
    id: 'contain_rogue',
    label: 'Contain Rogue AI Subroutines',
    desc: '500d · Restore alignment and end the crisis. Keep up to 45% progress.',
    stageReq: ['rogue_crisis'],
    tone: 'coral',
  },
  {
    id: 'launch_ascension',
    label: 'Trigger Universal Singularity Victory',
    desc: 'Singularity Core · 100% progress · 250 compute · 40 alignment',
    stageReq: ['recursive_ascent', 'agi_awakened'],
    tone: 'gold',
  },
];

export const SpacePanel: React.FC = () => {
  const catalog = useGameStore(s => s.worldStatic);
  const open = useGameStore(s => s.setActiveDrawer);
  const snapshot = useGameStore((s) => s.snapshot);
  const viewLayer = useGameStore((s) => s.viewLayer);
  const setViewLayer = useGameStore((s) => s.setViewLayer);
  const selectedSpaceBodyId = useGameStore((s) => s.selectedSpaceBodyId);
  const selectedSpaceFleetId = useGameStore((s) => s.selectedSpaceFleetId);
  const selectSpaceBody = useGameStore((s) => s.selectSpaceBody);
  const selectSpaceFleet = useGameStore((s) => s.selectSpaceFleet);
  const sendCommand = useGameStore((s) => s.sendCommand);

  const [tierFilter, setTierFilter] = useState<'solar' | 'interstellar' | 'all'>('solar');

  const bodies = useMemo(() => {
    if (!snapshot?.spaceBodies) return [];
    return Object.values(snapshot.spaceBodies);
  }, [snapshot?.spaceBodies]);

  const fleets = useMemo(() => {
    if (!snapshot?.spaceFleets) return [];
    return Object.values(snapshot.spaceFleets);
  }, [snapshot?.spaceFleets]);

  if (!snapshot) return null;
  const playerId = snapshot.playerCountryId;
  const player = snapshot.countries[playerId];
  if (!player) return null;

  const capacity = nationalCapacity(snapshot.locations, player.id);
  const needs = (tech: string) => player.researchedAdvanceIds.includes(tech) ? '' : 'Needs ' + (catalog?.advances[tech]?.name ?? tech);
  const earthPct = Math.round(snapshot.earthUnificationPct ?? 0);
  const hasReusableRockets =
    player.researchedAdvanceIds.includes('reusable_rockets') ||
    player.researchedAdvanceIds.includes('orbital_colonization');
  const hasFusionDrives = player.researchedAdvanceIds.includes('fusion_drives');
  const solarSystemUnlocked = Boolean(snapshot.solarSystemUnlocked ?? snapshot.spaceUnlocked);
  const interstellarUnlocked = Boolean(snapshot.interstellarUnlocked);
  const singularity = snapshot.singularity;
  const spaceMinerals = Math.round(player.spaceMinerals ?? 0);
  const spaceEnergy = Math.round(player.spaceEnergy ?? 0);
  const spaceCompute = Math.round(player.spaceCompute ?? singularity?.computePower ?? 0);

  const solarBodies = bodies.filter((b) => b.tier === 'solar');
  const interstellarBodies = bodies.filter((b) => b.tier === 'interstellar');
  const displayedBodies =
    tierFilter === 'solar'
      ? solarBodies
      : tierFilter === 'interstellar'
        ? interstellarBodies
        : bodies;

  const rivals = Object.values(snapshot.countries).filter(c=>c.id!==playerId&&c.orbitalProgram).map(c=>({
    country:c, colonies:bodies.filter(b=>b.ownerId===c.id&&b.id!=='sol_earth'),
    expedition:fleets.find(f=>f.countryId===c.id&&f.colonyShips>0),
  })).sort((a,b)=>b.colonies.length-a.colonies.length);
  const myFleets = fleets.filter((f) => f.countryId === playerId);
  const activeBody =
    (selectedSpaceBodyId && snapshot.spaceBodies?.[selectedSpaceBodyId]) ||
    bodies.find((b) => b.ownerId === playerId) ||
    solarBodies[0] ||
    bodies[0] ||
    null;
  const selectedFleet =
    (selectedSpaceFleetId && snapshot.spaceFleets?.[selectedSpaceFleetId]) ||
    myFleets[0] ||
    null;

  const parentBodyName = activeBody?.parentBodyId
    ? snapshot.spaceBodies?.[activeBody.parentBodyId]?.name
    : null;

  return (
    <div className="space-y-3 text-xs">
      {/* 2-Tier Space Access Status + Earth / Space Switcher */}
      <div className="parchment-card space-y-2.5 border-2 border-[#4a3525] bg-gradient-to-b from-[#f3ecff] to-[#fdf3dc] p-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-display text-sm font-bold text-[#4c247d]">
            <Orbit className="h-4 w-4 text-[#7c5be8]" />
            Orbital program
          </span>
          <span className="text-[10px] font-extrabold text-[#5e4430]">
            {bodies.filter((b) => b.ownerId === playerId).length}/{bodies.length} Worlds
          </span>
        </div>

        {/* Tier 1 & Tier 2 Status Badges */}
        <div className="grid grid-cols-2 gap-1.5 text-[10px]">
          <div
            className={`rounded-xl border-2 p-2 ${
              solarSystemUnlocked
                ? 'border-[#4f9e66] bg-[#eaf8ee]'
                : 'border-[#cbb28b] bg-[#fffdf5]'
            }`}
          >
            <div className="flex items-center justify-between font-display font-bold text-[#4a3525]">
              <span>Tier 1: Sol</span>
              {solarSystemUnlocked ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-[#3c8753]" />
              ) : (
                <Lock className="h-3.5 w-3.5 text-[#8c7864]" />
              )}
            </div>
            <div className="mt-0.5 font-semibold text-[#5e4430]">
              {solarSystemUnlocked
                ? 'Earth Orbit operational'
                : !hasReusableRockets ? 'Needs Reusable Heavy Lift' : !capacity.pads ? 'Build a launchpad' : 'Research Orbital Colonization'}
            </div>
          </div>

          <div
            className={`rounded-xl border-2 p-2 ${
              interstellarUnlocked
                ? 'border-[#7c5be8] bg-[#f3ecff]'
                : 'border-[#cbb28b] bg-[#fffdf5]'
            }`}
          >
            <div className="flex items-center justify-between font-display font-bold text-[#4a3525]">
              <span>Tier 2: Stars</span>
              {interstellarUnlocked ? (
                <Sparkles className="h-3.5 w-3.5 text-[#7c5be8]" />
              ) : (
                <Lock className="h-3.5 w-3.5 text-[#8c7864]" />
              )}
            </div>
            <div className="mt-0.5 font-semibold text-[#5e4430]">
              {interstellarUnlocked
                ? 'FTL Hyperlanes Online!'
                : hasFusionDrives
                  ? `Earth ${earthPct}% / Sol Dominance`
                  : 'FTL or Fusion + 4 colonies / 80% Earth'}
            </div>
          </div>
        </div>

        {/* Space Resource Stockpiles */}
        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="rounded-xl border border-[#cbb28b] bg-[#fffdf5] p-1.5">
            <div className="text-[9px] font-bold text-[#755841]">Minerals</div>
            <div className="font-display text-xs font-bold text-[#b85a2a]">
              {spaceMinerals} m
            </div>
          </div>
          <div className="rounded-xl border border-[#cbb28b] bg-[#fffdf5] p-1.5">
            <div className="text-[9px] font-bold text-[#755841]">Orbital Energy</div>
            <div className="font-display text-xs font-bold text-[#b57b1d]">
              {spaceEnergy} GW
            </div>
          </div>
          <div className="rounded-xl border border-[#cbb28b] bg-[#fffdf5] p-1.5">
            <div className="text-[9px] font-bold text-[#755841]">Compute</div>
            <div className="font-display text-xs font-bold text-[#4c247d]">
              {spaceCompute} PF
            </div>
          </div>
        </div>

        {/* Big Earth / Space Layer Toggle */}
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => setViewLayer('earth')}
            className={`storybook-btn py-2 text-xs ${
              viewLayer === 'earth' ? 'storybook-btn-emerald' : ''
            }`}
          >
            <Globe2 className="h-4 w-4" />
            Earth Map
          </button>
          <button
            type="button"
            onClick={() => solarSystemUnlocked ? setViewLayer('space') : open('advances')}
            className={`storybook-btn py-2 text-xs ${
              viewLayer === 'space' ? 'storybook-btn-gold' : ''
            }`}
          >
            <Orbit className="h-4 w-4" />
            {solarSystemUnlocked ? 'Solaris Space View' : 'Open research'}
          </button>
        </div>
      </div>

      {rivals.length>0 && <div className="parchment-card space-y-1.5 p-3">
        <div className="font-display text-sm font-bold">Rival programs · {rivals.length}</div>
        <div className="max-h-36 overflow-y-auto">
          {rivals.map(({country,colonies,expedition})=>{
            const destination=expedition?.targetPath[expedition.targetPath.length-1]??expedition?.bodyId;
            return <div key={country.id} className="border-b border-[#e2cdab] py-1 text-[11px]">
              <div className="flex justify-between font-bold"><span>{country.name}</span><span>{country.interstellarProgram?'Interstellar':'Orbital'}</span></div>
              {colonies.length>0 && <div>{colonies.map(b=>b.name).join(' · ')}</div>}
              {destination && <div className="font-bold text-[#604080]">Expedition → {snapshot.spaceBodies?.[destination]?.name}</div>}
            </div>
          })}
        </div>
      </div>}
      {!solarSystemUnlocked && <div className="parchment-card space-y-1.5 p-3 font-semibold text-[#523826]">
        <strong className="font-display">Path to Earth orbit</strong>
        <div>{hasReusableRockets ? '✓' : '1.'} Research Reusable Heavy Lift.</div>
        <div>{capacity.pads ? '✓' : '2.'} Build an Orbital Launchpad in a controlled region.</div>
        <div>{!needs('orbital_colonization') ? '✓' : '3.'} Complete Orbital Colonization to open the shipyard.</div>
        <button className="text-[#336850] underline" onClick={() => open('economy')}>Open regional investment</button>
      </div>}

      {/* Accelerated 2026+ AI -> AGI -> Singularity Track */}
      <div className="parchment-card space-y-2 border-2 border-[#7c5be8] bg-[#f8f3ff] p-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-display text-sm font-bold text-[#4c247d]">
            <Cpu className="h-4 w-4 text-[#7c5be8]" />
            AI &amp; Singularity Ascension
          </span>
          {singularity && (
            <span className="rounded-lg border border-[#7c5be8] bg-white px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#4c247d]">
              {titleCase(singularity.stage)}
            </span>
          )}
        </div>

        {/* AI Tech Milestone Chips */}
        <div className="flex flex-wrap gap-1">
          {AI_TRACK_STEPS.map((step) => {
            const done = player.researchedAdvanceIds.includes(step.id);
            const active = player.activeResearchId === step.id;
            return (
              <span
                key={step.id}
                className={`inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 text-[9px] font-extrabold ${
                  done
                    ? 'border-[#4f9e66] bg-[#eaf8ee] text-[#28633a]'
                    : active
                      ? 'border-[#4a3525] bg-[#fce3a4] text-[#3d2410]'
                      : 'border-[#d8c4fa] bg-white text-[#755841]'
                }`}
              >
                {done ? '✓' : active ? '…' : '·'} {step.label}
              </span>
            );
          })}
        </div>

        {singularity && (
          <>
            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded-xl border border-[#d8c4fa] bg-white p-1.5">
                <div className="text-[9px] font-bold text-[#755841]">Compute</div>
                <div className="font-display text-xs font-bold text-[#4c247d]">
                  {Math.round(singularity.computePower)} PF
                </div>
              </div>
              <div className="rounded-xl border border-[#d8c4fa] bg-white p-1.5">
                <div className="text-[9px] font-bold text-[#755841]">Alignment</div>
                <div
                  className={`font-display text-xs font-bold ${
                    singularity.alignmentScore >= 20
                      ? 'text-[#3c8753]'
                      : singularity.alignmentScore < 0
                        ? 'text-[#cc4b41]'
                        : 'text-[#b57b1d]'
                  }`}
                >
                  {Math.round(singularity.alignmentScore)}
                </div>
              </div>
              <div className="rounded-xl border border-[#d8c4fa] bg-white p-1.5">
                <div className="text-[9px] font-bold text-[#755841]">Ascension</div>
                <div className="font-display text-xs font-bold text-[#7c5be8]">
                  {Math.round(singularity.ascensionProgress)}%
                </div>
              </div>
            </div>

            <div className="h-2.5 overflow-hidden rounded-full border-2 border-[#4a3525] bg-white">
              <div
                className="h-full bg-gradient-to-r from-[#7c5be8] via-[#d96bd9] to-[#f7cf6d] transition-all"
                style={{ width: `${Math.min(100, singularity.ascensionProgress)}%` }}
              />
            </div>

            <div className="text-[11px] font-semibold">
              {capacity.online} online data center levels · 3 required · Reviews every 90 days
              <p>Victory requires a Dyson Collector Ring on a colony beyond Earth orbit.</p>
              {singularity.stage === 'proto_agi' && <p>Research Artificial General Intelligence to pass 34%.</p>}
              {singularity.stage === 'agi_awakened' && <p>Research Recursive Self-Improvement to pass 69%.</p>}
            </div>
            {/* Singularity Decisions */}
            <div className="space-y-1.5 pt-0.5">
              {SINGULARITY_DECISIONS.filter((d) =>
                d.stageReq.includes(singularity.stage)
              ).map((dec) => {
                const block = decisionBarrier(player, singularity, snapshot.dayCount, dec.id, capacity, snapshot.spaceBodies);
                return (
                <button
                  key={dec.id}
                  type="button"
                  disabled={!!block}
                  onClick={() =>
                    sendCommand({
                      type: 'SINGULARITY_DECISION',
                      decisionId: dec.id,
                    })
                  }
                  className={`storybook-btn flex w-full flex-col items-start px-3 py-2 text-left ${
                    dec.tone === 'gold'
                      ? 'storybook-btn-gold'
                      : dec.tone === 'emerald'
                        ? 'storybook-btn-emerald'
                        : dec.tone === 'coral'
                          ? 'storybook-btn-coral'
                          : ''
                  }`}
                >
                  <span className="flex items-center gap-1.5 font-display text-xs font-bold">
                    <Sparkles className="h-3.5 w-3.5" />
                    {dec.label}
                  </span>
                  <span className="text-[10px] font-semibold opacity-90">{block || dec.desc}</span>
                </button>
              );})}
            </div>
          </>
        )}
      </div>

      {solarSystemUnlocked && <>
      {/* Selected Celestial Body Inspector */}
      {activeBody && (
        <div className="parchment-card space-y-2.5 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="h-6 w-6 shrink-0 rounded-full border-2 border-[#4a3525] shadow-inner"
                style={{ backgroundColor: activeBody.color }}
              />
              <div>
                <div className="font-display text-sm font-bold text-[#4a3525]">
                  {activeBody.name}
                </div>
                <div className="text-[10px] font-bold text-[#755841]">
                  {titleCase(activeBody.type)}
                  {parentBodyName ? ` · Orbits ${parentBodyName}` : ''}
                  {activeBody.systemName ? ` · ${activeBody.systemName}` : ''}
                </div>
              </div>
            </div>
            <span className="rounded-lg bg-[#f4e4c1] px-2 py-0.5 text-[10px] font-extrabold text-[#4a3525]">
              Pop {formatPop(activeBody.population)}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1 text-center text-[10px] font-bold">
            <div className="rounded-lg bg-[#fdf3dc] p-1">
              <Zap className="mx-auto h-3 w-3 text-[#e5a93c]" />
              {activeBody.energyOutput}
            </div>
            <div className="rounded-lg bg-[#fdf3dc] p-1">
              <Cpu className="mx-auto h-3 w-3 text-[#7c5be8]" />
              {activeBody.computeOutput}
            </div>
            <div className="rounded-lg bg-[#fdf3dc] p-1">
              <Sun className="mx-auto h-3 w-3 text-[#d97757]" />
              {activeBody.mineralsOutput}
            </div>
            <div className="rounded-lg bg-[#fdf3dc] p-1">
              <Shield className="mx-auto h-3 w-3 text-[#2c668a]" />
              {activeBody.defenseStrength}
            </div>
          </div>

          {/* Structures & Ships if owned by player */}
          {activeBody.ownerId === playerId ? (
            <>
              <div className="space-y-1">
                <div className="text-[10px] font-extrabold uppercase text-[#755841]">
                  Orbital Megastructures
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    ['dyson_ring', 'orbital_shipyard', 'agi_sanctum', 'defense_grid'] as SpaceStructureType[]
                  ).map((st) => {
                    const meta = SPACE_STRUCTURE_COSTS[st];
                    const block = needs(STRUCTURE_TECH[st]);
                    const built =
                      (st === 'dyson_ring' && activeBody.hasDysonRing) ||
                      (st === 'orbital_shipyard' && activeBody.hasOrbitalShipyard) ||
                      (st === 'agi_sanctum' && activeBody.hasAgiSanctum);
                    return (
                      <button
                        key={st}
                        type="button"
                        disabled={
                          built || !!block ||
                          player.treasury < meta.ducats ||
                          spaceMinerals < meta.minerals
                        }
                        onClick={() =>
                          sendCommand({
                            type: 'BUILD_SPACE_STRUCTURE',
                            bodyId: activeBody.id,
                            structure: st,
                          })
                        }
                        className="storybook-btn flex-col py-1.5 text-[10px]"
                      >
                        <span className="truncate">{meta.name}</span>
                        <span className="text-[9px] text-[#8c5a18]">
                          {built ? 'Built ✓' : block || `${meta.ducats}d · ${meta.minerals}m`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[10px] font-extrabold uppercase text-[#755841]">
                  Build Starfleet Ships
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    ['corvette', 'cruiser', 'dreadnought', 'colony_ship'] as SpaceShipClass[]
                  ).map((cls) => {
                    const stats = SPACE_SHIP_STATS[cls];
                    const block = !activeBody.hasOrbitalShipyard ? 'Build a shipyard' :
                      activeBody.id === 'sol_earth' && !capacity.pads ? 'Restore launchpad' : needs(SHIP_TECH[cls]);
                    return (
                      <button
                        key={cls}
                        type="button"
                        disabled={
                          !!block || player.treasury < stats.costDucats ||
                          spaceMinerals < stats.costMinerals
                        }
                        onClick={() =>
                          sendCommand({
                            type: 'BUILD_SPACE_FLEET',
                            bodyId: activeBody.id,
                            shipClass: cls,
                            count: 1,
                          })
                        }
                        className="storybook-btn flex-col py-1.5 text-[10px]"
                      >
                        <span>{stats.name}</span>
                        <span className="text-[9px] text-[#8c5a18]">
                          {block || `${stats.costDucats}d · ${stats.costMinerals}m · ${SHIP_UPKEEP[cls]}d/mo`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            selectedFleet && (
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={activeBody.tier === 'interstellar' && !interstellarUnlocked}
                  onClick={() =>
                    sendCommand({
                      type: 'MOVE_SPACE_FLEET',
                      fleetId: selectedFleet.id,
                      targetBodyId: activeBody.id,
                    })
                  }
                  className="storybook-btn storybook-btn-gold flex-1 py-1.5 text-[11px]"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  {activeBody.tier === 'interstellar' && !interstellarUnlocked
                    ? 'Needs Tier 2 FTL'
                    : `Send ${selectedFleet.name}`}
                </button>
                {!activeBody.ownerId && activeBody.type !== 'star' && selectedFleet.colonyShips > 0 && (() => {
                  const lockedTier2 =
                    activeBody.tier === 'interstellar' && !interstellarUnlocked;
                  const fleetNotHere = selectedFleet.bodyId !== activeBody.id;
                  const hasDefenses = activeBody.defenseStrength > 0;
                  const barrier = activeBody.tier === 'solar' && activeBody.id !== 'sol_luna' && needs('mars_starship');
                  const disabled = !!barrier || lockedTier2 || fleetNotHere || hasDefenses;
                  const label = barrier ? barrier : lockedTier2
                    ? 'Needs Tier 2 FTL'
                    : fleetNotHere
                      ? 'Fly Fleet Here'
                      : hasDefenses
                        ? 'Clear Defenses'
                        : 'Colonize';
                  return (
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        sendCommand({
                          type: 'COLONIZE_PLANET',
                          fleetId: selectedFleet.id,
                          bodyId: activeBody.id,
                        })
                      }
                      className="storybook-btn storybook-btn-emerald flex-1 py-1.5 text-[11px]"
                    >
                      <Rocket className="h-3.5 w-3.5" />
                      {label}
                    </button>
                  );
                })()}
              </div>
            )
          )}
        </div>
      )}

      {/* Starfleets List */}
      {myFleets.length > 0 && (
        <div className="parchment-card space-y-1.5 p-3">
          <div className="flex items-center gap-1.5 font-display text-xs font-bold text-[#4a3525]">
            <Rocket className="h-3.5 w-3.5 text-[#7c5be8]" />
            Your Starfleets ({myFleets.length})
          </div>
          {myFleets.map((fl) => {
            const locName = snapshot.spaceBodies?.[fl.bodyId]?.name ?? fl.bodyId;
            const picked = selectedFleet?.id === fl.id;
            return (
              <button
                key={fl.id}
                type="button"
                onClick={() => selectSpaceFleet(fl.id)}
                className={`flex w-full items-center justify-between rounded-xl border-2 px-2.5 py-1.5 text-left ${
                  picked
                    ? 'border-[#4a3525] bg-[#fce3a4]'
                    : 'border-[#e3cfa6] bg-[#fffdf5] hover:border-[#4a3525]'
                }`}
              >
                <div>
                  <div className="font-bold text-[#4a3525]">{fl.name}</div>
                  <div className="text-[10px] text-[#755841]">
                    At {locName} · {fl.corvettes}C / {fl.cruisers}Cr / {fl.dreadnoughts}Dr / {fl.colonyShips}Ark
                  </div>
                </div>
                <span className="font-display text-xs font-bold text-[#4c247d]">
                  {Math.round(fl.strength)} str
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* 2-Tier Celestial Bodies Directory */}
      <div className="parchment-card space-y-2 p-3">
        <div className="flex items-center justify-between">
          <span className="font-display text-xs font-bold text-[#4a3525]">
            Star Charts ({displayedBodies.length})
          </span>
          <div className="flex gap-1 text-[10px] font-extrabold">
            <button
              type="button"
              onClick={() => setTierFilter('solar')}
              className={`rounded-lg border px-2 py-0.5 ${
                tierFilter === 'solar'
                  ? 'border-[#4a3525] bg-[#fce3a4] text-[#3d2410]'
                  : 'border-[#e3cfa6] bg-[#fffdf5] text-[#755841]'
              }`}
            >
              Sol ({solarBodies.length})
            </button>
            <button
              type="button"
              onClick={() => setTierFilter('interstellar')}
              className={`rounded-lg border px-2 py-0.5 ${
                tierFilter === 'interstellar'
                  ? 'border-[#4a3525] bg-[#ead8ff] text-[#4c247d]'
                  : 'border-[#e3cfa6] bg-[#fffdf5] text-[#755841]'
              }`}
            >
              Stars ({interstellarBodies.length})
            </button>
            <button
              type="button"
              onClick={() => setTierFilter('all')}
              className={`rounded-lg border px-2 py-0.5 ${
                tierFilter === 'all'
                  ? 'border-[#4a3525] bg-[#fce3a4] text-[#3d2410]'
                  : 'border-[#e3cfa6] bg-[#fffdf5] text-[#755841]'
              }`}
            >
              All
            </button>
          </div>
        </div>

        <div className="max-h-48 space-y-1 overflow-y-auto pr-1">
          {displayedBodies.map((b) => {
            const selected = activeBody?.id === b.id;
            const lockedTier2 = b.tier === 'interstellar' && !interstellarUnlocked;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => selectSpaceBody(b.id)}
                className={`flex w-full items-center justify-between rounded-xl border px-2.5 py-1.5 text-left ${
                  selected
                    ? 'border-[#4a3525] bg-[#fce3a4]'
                    : 'border-[#e3cfa6] bg-[#fffdf5] hover:border-[#4a3525]'
                } ${lockedTier2 ? 'opacity-75' : ''}`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full border border-[#4a3525]"
                    style={{ backgroundColor: b.color }}
                  />
                  <span className="truncate font-bold text-[#4a3525]">
                    {b.name}
                    {b.parentBodyId ? ' ☾' : ''}
                  </span>
                </div>
                <span className="shrink-0 text-[10px] font-bold text-[#755841]">
                  {b.ownerId === playerId
                    ? 'Owned ★'
                    : b.ownerId
                      ? snapshot.countries[b.ownerId]?.tag ?? 'Rival'
                      : lockedTier2
                        ? 'FTL Lock'
                        : 'Unclaimed'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      </>}
    </div>
  );
};

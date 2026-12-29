// ============================================================================
// Rulers & Ruin Master Simulation Engine
// Combines sim/core/* and sim/systems/* across 7 start bookmarks (1337–2026),
// 10 unbounded Ages (1337–2500+), global colonization, Solaris space conquest,
// AI Singularity ascension, 24 live achievements, and multiplayer command sync.
// ============================================================================

import { START_BOOKMARKS_BY_ID } from '../../shared/constants';
import type {
  FlagSpec,
  GameState,
  LocationStatic,
  SaveGamePayload,
  StartDateId,
  WorldStaticData,
} from '../../shared/types';
import type {
  DynamicLocation,
  RenderArmyState,
  RenderBattleState,
  RenderFrameState,
  RenderLocationState,
  RenderNavyState,
  RenderSiegeState,
  RenderTradeArc,
  SimCommand,
  SimSnapshot,
} from '../../shared/protocol';
import { createInitialWorldState } from '../../data/index';
import {
  handleAdvancesCommand,
  handleDiplomacyCommand,
  handleIOCommand,
  handleMilitaryCommand,
  handleSituationsCommand,
  handleSpaceCommand,
  tickAIMonthly,
  tickAdvancesMonthly,
  tickDiplomacyMonthly,
  tickIOsMonthly,
  tickMilitaryDaily,
  tickMilitaryMonthly,
  tickSituationsMonthly,
  tickSpaceDaily,
  tickSpaceMonthly,
} from '../systems/index';
import {
  type AchievementTracker,
  createAchievementTracker,
  evaluateAchievements,
} from './achievements';
import { advanceDay, createStateRng } from './clock';
import {
  handleColonizeLocation,
  refreshGlobalMetrics,
  tickColonizationMonthly,
} from './colonization';
import { tickControlMonthly } from './control';
import {
  handleEconomyCommand,
  tickConstructionDaily,
  tickEconomyMonthly,
} from './economy';
import {
  handleGovernmentCommand,
  tickGovernmentMonthly,
  tickYearlyRulers,
} from './government';
import {
  refreshCountryDemographics,
  refreshLocationPopSummaries,
  tickPopsMonthly,
} from './pops';

export type SoundHint =
  | 'coin'
  | 'build'
  | 'march'
  | 'battle'
  | 'war'
  | 'peace'
  | 'event'
  | 'advance'
  | 'click';

const SOUND_PRIORITY: Record<SoundHint, number> = {
  war: 9,
  peace: 8,
  battle: 7,
  event: 6,
  advance: 5,
  build: 4,
  march: 3,
  coin: 2,
  click: 1,
};

function pickHigherPrioritySound(
  a: SoundHint | undefined,
  b: SoundHint | undefined,
): SoundHint | undefined {
  if (!a) return b;
  if (!b) return a;
  return SOUND_PRIORITY[b] > SOUND_PRIORITY[a] ? b : a;
}

function syncCountryAIFlags(state: GameState): void {
  const humanSet = new Set<string>([state.playerCountryId]);
  if (state.multiplayerCountryIds) {
    for (const cid of state.multiplayerCountryIds) {
      if (cid) humanSet.add(cid);
    }
  }
  for (const c of Object.values(state.countries)) {
    c.isAI = !humanSet.has(c.id);
  }
}

/**
 * Extracts immutable map geometry and static reference catalogs for main-thread
 * 3D rendering and UI lookups.
 */
export function extractWorldStatic(state: GameState): WorldStaticData {
  const locations: Record<string, LocationStatic> = {};
  const locationOrder = Object.keys(state.locations);

  for (const id of locationOrder) {
    const loc = state.locations[id];
    locations[id] = {
      id: loc.id,
      name: loc.name,
      provinceId: loc.provinceId,
      areaId: loc.areaId,
      regionId: loc.regionId,
      continent: loc.continent,
      polygon: loc.polygon,
      centroid: loc.centroid,
      adjacentIds: loc.adjacentIds,
      seaAdjacentIds: loc.seaAdjacentIds,
      riverEdges: loc.riverEdges,
      elevation: loc.elevation,
      terrain: loc.terrain,
      topography: loc.topography,
      vegetation: loc.vegetation,
      climate: loc.climate,
      isCoastal: loc.isCoastal,
      isSea: loc.isSea,
      naturalHarbor: loc.naturalHarbor,
      rgoGoodId: loc.rgoGoodId,
      isColonizable: loc.isColonizable,
      hasLaunchpad: loc.hasLaunchpad,
      landmarkName: loc.landmarkName,
      stateOrRegionLabel: loc.stateOrRegionLabel,
      isMajorCity: loc.isMajorCity,
      countryShortLabel: loc.countryShortLabel,
    };
  }

  const provinces: WorldStaticData['provinces'] = {};
  for (const [id, prov] of Object.entries(state.provinces)) {
    provinces[id] = {
      id: prov.id,
      name: prov.name,
      areaId: prov.areaId,
      regionId: prov.regionId,
      locationIds: prov.locationIds,
    };
  }

  return {
    locations,
    locationOrder,
    provinces,
    areas: state.areas,
    regions: state.regions,
    rivers: state.rivers,
    goods: state.goods,
    buildings: state.buildings,
    advances: state.advances,
    institutions: state.institutions,
    privileges: state.privileges,
    lawCategories: state.lawCategories,
    cultures: state.cultures,
    religions: state.religions,
  };
}

/**
 * Builds a compact UI snapshot omitting immutable geometry arrays.
 */
export function buildSimSnapshot(state: GameState): SimSnapshot {
  const locations: Record<string, DynamicLocation> = {};
  for (const [id, loc] of Object.entries(state.locations)) {
    const {
      polygon: _polygon,
      centroid: _centroid,
      adjacentIds: _adj,
      seaAdjacentIds: _seaAdj,
      riverEdges: _rivers,
      ...dyn
    } = loc;
    locations[id] = dyn;
  }

  return {
    bookmarkId: state.bookmarkId ?? '1337',
    date: { ...state.date },
    dayCount: state.dayCount,
    season: state.season,
    currentAge: state.currentAge,
    paused: state.paused,
    speed: state.speed,
    playerCountryId: state.playerCountryId,
    locations,
    provinces: state.provinces,
    markets: state.markets,
    tradeRoutes: state.tradeRoutes,
    countries: state.countries,
    armies: state.armies,
    navies: state.navies,
    battles: state.battles,
    sieges: state.sieges,
    wars: state.wars,
    rebelFactions: state.rebelFactions ?? [],
    greatPowerRanks: state.greatPowerRanks ?? [],
    defconLevel: state.defconLevel ?? 5,
    nukeStrikes: state.nukeStrikes ?? [],
    strikeEvents: state.strikeEvents ?? [],
    spaceBodies: state.spaceBodies ?? {},
    spaceFleets: state.spaceFleets ?? {},
    spaceBattles: state.spaceBattles ?? [],
    earthUnificationPct: state.earthUnificationPct ?? 0,
    solarSystemUnlocked: Boolean(state.solarSystemUnlocked),
    interstellarUnlocked: Boolean(state.interstellarUnlocked),
    spaceUnlocked: Boolean(state.spaceUnlocked),
    singularity: state.singularity,
    ios: state.ios,
    situations: state.situations,
    spawnedInstitutionIds: state.spawnedInstitutionIds,
    activeEvents: state.activeEvents,
    notifications: state.notifications,
    recentAchievementIds: state.recentAchievementIds ?? [],
  };
}

/**
 * Builds the ultra-compact 60fps Three.js / WebGPU diorama frame state.
 */
export function buildRenderFrame(state: GameState): RenderFrameState {
  const siegedLocationIds = new Set<string>();
  for (const siege of Object.values(state.sieges)) {
    siegedLocationIds.add(siege.locationId);
  }

  const spawnedInsts = state.spawnedInstitutionIds;

  const locations: Record<string, RenderLocationState> = {};
  for (const [id, loc] of Object.entries(state.locations)) {
    let hasTown = loc.totalPopulation >= 4500 || loc.development >= 18;
    let hasCastle = loc.fortLevel > 0;
    let hasCathedral = false;
    let hasPort = loc.isCoastal && loc.naturalHarbor >= 45;
    let hasWindmill = (state.goods[loc.rgoGoodId]?.foodValue ?? 0) > 0 && !loc.isSea;

    for (const b of loc.buildings) {
      if (!b.active || b.level <= 0) continue;
      const prop = state.buildings[b.buildingId]?.dioramaProp;
      if (prop === 'town' || prop === 'market') hasTown = true;
      else if (prop === 'castle') hasCastle = true;
      else if (prop === 'cathedral') hasCathedral = true;
      else if (prop === 'port') hasPort = true;
      else if (prop === 'windmill') hasWindmill = true;
    }

    let institutionPct = 0;
    if (!loc.isSea && spawnedInsts.length > 0) {
      let sum = 0;
      for (const instId of spawnedInsts) {
        sum += loc.institutions[instId] ?? 0;
      }
      institutionPct = Math.round(sum / spawnedInsts.length);
    }

    locations[id] = {
      id: loc.id,
      ownerId: loc.ownerId,
      controllerId: loc.controllerId,
      marketId: loc.marketId,
      control: loc.control,
      proximity: loc.proximity,
      totalPopulation: loc.totalPopulation,
      dominantCultureId: loc.dominantCultureId,
      dominantReligionId: loc.dominantReligionId,
      rgoGoodId: loc.rgoGoodId,
      foodBalance: Number((loc.foodProduction - loc.foodConsumption).toFixed(2)),
      fortLevel: loc.fortLevel,
      roadLevel: loc.roadLevel,
      diseaseIntensity: loc.diseaseIntensity,
      prosperity: loc.prosperity,
      devastation: loc.devastation,
      maritimePresence: loc.maritimePresence,
      hasTown,
      hasCastle,
      hasCathedral,
      hasPort,
      hasWindmill,
      isCapital: loc.isCapital,
      isMarketCenter: loc.isMarketCenter,
      underSiege: siegedLocationIds.has(loc.id),
      isColonizable: loc.isColonizable,
      isTerraIncognita: loc.isTerraIncognita,
      colonizationProgress: loc.colonizationProgress ?? 0,
      colonizerCountryId: loc.colonizerCountryId ?? null,
      institutionPct,
      radiationLevel: loc.radiationLevel ?? 0,
      hasLaunchpad: Boolean(
        loc.hasLaunchpad ||
          loc.buildings.some((b) => b.active && b.level > 0 && b.buildingId === 'launchpad'),
      ),
      landmarkName: loc.landmarkName,
    };
  }

  const countryColors: Record<string, string> = {};
  const countryNames: Record<string, string> = {};
  const countryFlags: Record<string, FlagSpec> = {};
  for (const [id, c] of Object.entries(state.countries)) {
    countryColors[id] = c.color;
    countryNames[id] = c.name;
    if (c.flagSpec) {
      countryFlags[id] = c.flagSpec;
    }
  }

  const armies: RenderArmyState[] = Object.values(state.armies).map((a) => {
    let totalStrength = 0;
    for (const r of a.regiments) totalStrength += r.strength;
    return {
      id: a.id,
      name: a.name,
      ownerId: a.ownerId,
      color: countryColors[a.ownerId] ?? '#d97757',
      locationId: a.locationId,
      nextLocationId: a.targetPath.length > 0 ? a.targetPath[0] : null,
      moveProgress: a.moveProgress,
      totalStrength: Math.round(totalStrength),
      moraleRatio: a.maxMorale > 0 ? Math.min(1, Math.max(0, a.morale / a.maxMorale)) : 1,
      isRaisedLevy: a.isRaisedLevy,
      isRetreating: a.isRetreating,
      inBattle: a.inBattleId !== null,
      isSieging: a.siegingLocationId !== null,
    };
  });

  const navies: RenderNavyState[] = Object.values(state.navies).map((n) => {
    let shipCount = 0;
    for (const s of n.ships) shipCount += s.count;
    return {
      id: n.id,
      name: n.name,
      ownerId: n.ownerId,
      color: countryColors[n.ownerId] ?? '#4e7cc2',
      locationId: n.locationId,
      nextLocationId: n.targetPath.length > 0 ? n.targetPath[0] : null,
      moveProgress: n.moveProgress,
      shipCount,
      mission: n.mission,
    };
  });

  const battles: RenderBattleState[] = Object.values(state.battles).map((b) => ({
    id: b.id,
    locationId: b.locationId,
    attackerColor: countryColors[b.attackerCountryId] ?? '#d15660',
    defenderColor: countryColors[b.defenderCountryId] ?? '#4e7cc2',
    attackerStrength: Math.round(b.attackerStrength),
    defenderStrength: Math.round(b.defenderStrength),
    attackerMorale: b.attackerMorale,
    defenderMorale: b.defenderMorale,
    phase: b.phase,
  }));

  const sieges: RenderSiegeState[] = Object.values(state.sieges).map((s) => ({
    id: s.id,
    locationId: s.locationId,
    besiegerColor: countryColors[s.besiegerCountryId] ?? '#d15660',
    progress: s.progress,
    breach: s.breach,
  }));

  // Top profitable trade arcs across markets for crisp 3D trade route visualization
  const sortedRoutes = [...state.tradeRoutes]
    .filter((r) => r.profitPerMonth > 0)
    .sort((a, b) => b.profitPerMonth - a.profitPerMonth)
    .slice(0, 32);

  const tradeArcs: RenderTradeArc[] = [];
  for (const r of sortedRoutes) {
    const fromM = state.markets[r.fromMarketId];
    const toM = state.markets[r.toMarketId];
    if (!fromM || !toM) continue;
    tradeArcs.push({
      id: r.id,
      fromLocationId: fromM.centerLocationId,
      toLocationId: toM.centerLocationId,
      goodId: r.goodId,
      color: state.goods[r.goodId]?.color ?? '#e5a93c',
      volume: r.volume,
    });
  }

  return {
    date: { ...state.date },
    dayCount: state.dayCount,
    season: state.season,
    locations,
    armies,
    navies,
    battles,
    sieges,
    tradeArcs,
    countryColors,
    countryNames,
    countryFlags,
    defconLevel: state.defconLevel ?? 5,
    nukeStrikes: state.nukeStrikes ?? [],
    strikeEvents: state.strikeEvents ?? [],
    spaceBodies: state.spaceBodies ?? {},
    spaceFleets: state.spaceFleets ?? {},
    spaceBattles: state.spaceBattles ?? [],
    earthUnificationPct: state.earthUnificationPct ?? 0,
    solarSystemUnlocked: Boolean(state.solarSystemUnlocked),
    interstellarUnlocked: Boolean(state.interstellarUnlocked),
    spaceUnlocked: Boolean(state.spaceUnlocked),
    singularity: state.singularity,
    greatPowerRanks: state.greatPowerRanks ?? [],
  };
}

export interface DispatchOutcome {
  kind: 'WORLD_READY' | 'TICK_UPDATE' | 'SAVE_DATA';
  soundHint?: SoundHint;
  savePayload?: SaveGamePayload;
}

/**
 * Headless Rulers & Ruin Simulation Engine.
 */
export class SimulationEngine {
  public state: GameState;
  private achievementTracker: AchievementTracker;

  constructor(
    seed = 1337,
    playerCountryId?: string,
    bookmarkId: StartDateId = '1337',
    multiplayerCountryIds?: string[],
  ) {
    this.state = this.createBootstrappedState(
      seed,
      playerCountryId,
      bookmarkId,
      multiplayerCountryIds,
    );
    this.achievementTracker = createAchievementTracker(this.state);
    evaluateAchievements(this.state, this.achievementTracker);
  }

  private createBootstrappedState(
    seed: number,
    playerCountryId: string | undefined,
    bookmarkId: StartDateId,
    multiplayerCountryIds?: string[],
  ): GameState {
    const bmMeta = START_BOOKMARKS_BY_ID[bookmarkId] ?? START_BOOKMARKS_BY_ID['1337'];
    const defaultCountry = playerCountryId ?? bmMeta?.featuredCountryIds[0] ?? 'france';
    const state: GameState = createInitialWorldState(seed, defaultCountry, bookmarkId);

    state.bookmarkId = bookmarkId;
    if (multiplayerCountryIds && multiplayerCountryIds.length > 0) {
      state.multiplayerCountryIds = [...multiplayerCountryIds];
    }

    // Ensure valid player country & clean isAI flags
    if (!state.countries[state.playerCountryId]) {
      const featuredFallback = bmMeta?.featuredCountryIds.find((id) => Boolean(state.countries[id]));
      const firstId = featuredFallback ?? Object.keys(state.countries)[0];
      if (firstId) state.playerCountryId = firstId;
    }
    syncCountryAIFlags(state);

    // Bootstrap all derived Turn-0 metrics so UI and map open with accurate data
    for (const loc of Object.values(state.locations)) {
      if (!loc.isSea) {
        refreshLocationPopSummaries(loc);
      }
    }
    const rng = createStateRng(state);
    tickGovernmentMonthly(state, rng, false);
    tickControlMonthly(state, true);
    refreshCountryDemographics(state, undefined, false);
    tickEconomyMonthly(state, false);
    refreshGlobalMetrics(state);

    return state;
  }

  public initNewGame(
    seed = 1337,
    playerCountryId?: string,
    bookmarkId: StartDateId = '1337',
    multiplayerCountryIds?: string[],
  ): void {
    this.state = this.createBootstrappedState(
      seed,
      playerCountryId,
      bookmarkId,
      multiplayerCountryIds,
    );
    this.achievementTracker = createAchievementTracker(this.state);
    evaluateAchievements(this.state, this.achievementTracker);
  }

  /**
   * Advances simulation by exactly one day, firing monthly and yearly hooks
   * at calendar boundaries. Unbounded from 1337 through 2500+.
   */
  public stepDay(): SoundHint | undefined {
    const { isNewMonth, isNewYear } = advanceDay(this.state);

    const rng = createStateRng(this.state);
    let soundHint: SoundHint | undefined;

    // Daily ticks
    soundHint = pickHigherPrioritySound(soundHint, tickConstructionDaily(this.state));
    soundHint = pickHigherPrioritySound(soundHint, tickMilitaryDaily(this.state, rng) ?? undefined);
    soundHint = pickHigherPrioritySound(soundHint, tickSpaceDaily(this.state, rng) ?? undefined);

    // Monthly ticks (on day 1 of each new month)
    if (isNewMonth) {
      tickGovernmentMonthly(this.state, rng, true);
      tickControlMonthly(this.state, false);
      tickPopsMonthly(this.state, rng);
      const colRes = tickColonizationMonthly(this.state, rng);
      if (colRes.completedByCountryIds.includes(this.state.playerCountryId)) {
        this.achievementTracker.establishedColony = true;
      }
      soundHint = pickHigherPrioritySound(soundHint, colRes.soundHint);

      tickEconomyMonthly(this.state, true);
      tickMilitaryMonthly(this.state, rng);
      soundHint = pickHigherPrioritySound(
        soundHint,
        tickDiplomacyMonthly(this.state, rng) ?? undefined,
      );
      tickIOsMonthly(this.state, rng);
      soundHint = pickHigherPrioritySound(
        soundHint,
        tickAdvancesMonthly(this.state, rng) ?? undefined,
      );
      soundHint = pickHigherPrioritySound(
        soundHint,
        tickSituationsMonthly(this.state, rng) ?? undefined,
      );
      soundHint = pickHigherPrioritySound(
        soundHint,
        tickSpaceMonthly(this.state, rng) ?? undefined,
      );
      tickAIMonthly(this.state, rng);
      refreshGlobalMetrics(this.state);
    }

    // Yearly ticks (January 1)
    if (isNewYear) {
      tickYearlyRulers(this.state, rng);
    }

    // Evaluate achievements on Day 1 and every monthly boundary (player commands also evaluate immediately)
    if (isNewMonth || this.state.dayCount === 1) {
      const newlyUnlocked = evaluateAchievements(this.state, this.achievementTracker);
      if (newlyUnlocked.length > 0) {
        soundHint = pickHigherPrioritySound(soundHint, 'advance');
      }
    }

    return soundHint;
  }

  private dispatchActorCommand(command: SimCommand, isLocalPlayer: boolean): SoundHint | undefined {
    const rng = createStateRng(this.state);
    const pid = this.state.playerCountryId;

    // Colonization command
    if (command.type === 'COLONIZE_LOCATION') {
      const res = handleColonizeLocation(this.state, command.locationId, pid);
      if (res.ok) {
        refreshGlobalMetrics(this.state);
      }
      return res.soundHint;
    }

    // 1. Core Economy & Trade commands
    const prevQueueLen =
      command.type === 'BUILD_BUILDING'
        ? this.state.locations[command.locationId]?.constructionQueue.length ?? 0
        : 0;
    const econRes = handleEconomyCommand(this.state, command);
    if (econRes.handled) {
      if (
        isLocalPlayer &&
        command.type === 'BUILD_BUILDING' &&
        (this.state.locations[command.locationId]?.constructionQueue.length ?? 0) > prevQueueLen
      ) {
        this.achievementTracker.buildingsBuilt += 1;
      }
      return econRes.soundHint;
    }

    // 2. Core Government, Regime Reform, Elections, Estates, Laws, Parliament & Cabinet commands
    const govRes = handleGovernmentCommand(this.state, command, rng);
    if (govRes.handled) {
      if (command.type === 'TRANSITION_GOVERNMENT' || command.type === 'CALL_ELECTION') {
        refreshGlobalMetrics(this.state);
      }
      return govRes.soundHint;
    }

    // 3. Systems commands (Military, Diplomacy, Espionage, Subjects, Rebels, IOs, Advances, Situations, Space)
    switch (command.type) {
      case 'RAISE_LEVIES':
      case 'DISBAND_LEVIES':
      case 'RECRUIT_REGULAR':
      case 'HIRE_MERCENARIES':
      case 'BUILD_SHIP':
      case 'MOVE_ARMY':
      case 'MERGE_ARMIES':
      case 'SPLIT_ARMY':
      case 'MOVE_NAVY':
      case 'SET_NAVY_MISSION':
      case 'BUILD_NUCLEAR_WARHEAD':
      case 'LAUNCH_NUKE':
      case 'LAUNCH_MILITARY_STRIKE':
      case 'SET_ARMY_ORDER':
      case 'SET_MILITARY_DOCTRINE':
      case 'PRODUCE_ORDNANCE': {
        const soundHint = handleMilitaryCommand(this.state, command, rng, pid);
        if (
          isLocalPlayer &&
          (command.type === 'RAISE_LEVIES' || command.type === 'RECRUIT_REGULAR') &&
          soundHint
        ) {
          this.achievementTracker.raisedOrRecruited = true;
        }
        if (
          command.type === 'RAISE_LEVIES' ||
          command.type === 'DISBAND_LEVIES' ||
          command.type === 'RECRUIT_REGULAR' ||
          command.type === 'HIRE_MERCENARIES' ||
          command.type === 'BUILD_SHIP' ||
          command.type === 'BUILD_NUCLEAR_WARHEAD' ||
          command.type === 'LAUNCH_NUKE' ||
          command.type === 'LAUNCH_MILITARY_STRIKE' ||
          command.type === 'PRODUCE_ORDNANCE'
        ) {
          if (
            command.type === 'LAUNCH_NUKE' ||
            command.type === 'LAUNCH_MILITARY_STRIKE'
          ) {
            const targetLoc = this.state.locations[command.targetLocationId];
            if (targetLoc && !targetLoc.isSea) {
              refreshLocationPopSummaries(targetLoc);
            }
            if (
              command.type === 'LAUNCH_NUKE' ||
              (command.type === 'LAUNCH_MILITARY_STRIKE' && command.strikeType === 'nuclear_strike')
            ) {
              for (const loc of Object.values(this.state.locations)) {
                if (!loc.isSea && (loc.radiationLevel ?? 0) > 0) {
                  refreshLocationPopSummaries(loc);
                }
              }
            }
            tickControlMonthly(this.state, false);
          }
          refreshCountryDemographics(this.state, undefined, false);
          tickEconomyMonthly(this.state, false);
          refreshGlobalMetrics(this.state);
        }
        return soundHint;
      }

      case 'DIPLOMACY_ACTION':
      case 'FABRICATE_CB':
      case 'DECLARE_WAR':
      case 'PROPOSE_PEACE':
      case 'ESPIONAGE_ACTION':
      case 'ANNEX_SUBJECT':
      case 'SUPPRESS_REBELS': {
        const prevSubjects = this.state.countries[pid]?.subjects.length ?? 0;
        const soundHint = handleDiplomacyCommand(this.state, command, rng, pid);

        if (isLocalPlayer) {
          if (
            (command.type === 'FABRICATE_CB' ||
              (command.type === 'DIPLOMACY_ACTION' && command.action === 'fabricate_cb')) &&
            soundHint
          ) {
            this.achievementTracker.fabricatedCb = true;
          }
          if (
            command.type === 'PROPOSE_PEACE' &&
            command.proposal.cedeLocationIds.length > 0 &&
            soundHint === 'peace'
          ) {
            this.achievementTracker.annexedLocation = true;
          }
          const nextSubjects = this.state.countries[pid]?.subjects.length ?? 0;
          if (command.type === 'ANNEX_SUBJECT' && nextSubjects < prevSubjects) {
            this.achievementTracker.annexedSubject = true;
          }
        }

        if (command.type === 'PROPOSE_PEACE' || command.type === 'ANNEX_SUBJECT') {
          tickControlMonthly(this.state, false);
          refreshCountryDemographics(this.state, undefined, false);
          tickEconomyMonthly(this.state, false);
          refreshGlobalMetrics(this.state);
        }
        return soundHint;
      }

      case 'BUILD_SPACE_FLEET':
      case 'MOVE_SPACE_FLEET':
      case 'COLONIZE_PLANET':
      case 'BUILD_SPACE_STRUCTURE':
      case 'SINGULARITY_DECISION': {
        const prevFleetCount = Object.values(this.state.spaceFleets ?? {}).filter(
          (f) => f.countryId === pid,
        ).length;
        const soundHint = handleSpaceCommand(this.state, command, rng, pid);
        if (isLocalPlayer && command.type === 'BUILD_SPACE_FLEET') {
          const nextFleetCount = Object.values(this.state.spaceFleets ?? {}).filter(
            (f) => f.countryId === pid,
          ).length;
          if (nextFleetCount > prevFleetCount || soundHint) {
            this.achievementTracker.builtSpaceFleet = true;
          }
        }
        refreshGlobalMetrics(this.state);
        return soundHint;
      }

      case 'IO_ACTION': {
        return handleIOCommand(this.state, command, rng);
      }

      case 'SET_AGE_FOCUS':
      case 'SELECT_RESEARCH':
      case 'EMBRACE_INSTITUTION': {
        const soundHint = handleAdvancesCommand(this.state, command, rng);
        refreshGlobalMetrics(this.state);
        return soundHint;
      }

      case 'SITUATION_ACTION':
      case 'RESOLVE_EVENT': {
        const soundHint = handleSituationsCommand(this.state, command, rng);
        tickGovernmentMonthly(this.state, rng, false);
        refreshCountryDemographics(this.state, undefined, false);
        tickEconomyMonthly(this.state, false);
        refreshGlobalMetrics(this.state);
        return soundHint;
      }
    }

    return undefined;
  }

  /**
   * Processes any `SimCommand` from the UI, Multiplayer host batch, or tests.
   */
  public dispatch(command: SimCommand): DispatchOutcome {
    switch (command.type) {
      case 'INIT_NEW_GAME': {
        this.initNewGame(
          command.seed ?? 1337,
          command.playerCountryId,
          command.bookmarkId ?? '1337',
          command.multiplayerCountryIds,
        );
        return { kind: 'WORLD_READY' };
      }

      case 'START_NEW_GAME': {
        this.initNewGame(
          command.seed ?? 1337,
          command.playerCountryId,
          command.bookmarkId,
          command.multiplayerCountryIds,
        );
        return { kind: 'WORLD_READY' };
      }

      case 'SELECT_PLAYER_COUNTRY':
      case 'SET_PLAYER_COUNTRY': {
        if (this.state.countries[command.countryId]) {
          const prevPlayerId = this.state.playerCountryId;
          this.state.playerCountryId = command.countryId;

          // Before campaign clock starts (lobby nation selection), transfer
          // starter orbital base (e.g. sol_luna) & vanguard fleet to the chosen nation.
          if (this.state.dayCount === 0 && prevPlayerId !== command.countryId) {
            for (const body of Object.values(this.state.spaceBodies ?? {})) {
              if (body.ownerId === prevPlayerId) {
                body.ownerId = command.countryId;
              }
            }
            for (const fleet of Object.values(this.state.spaceFleets ?? {})) {
              if (fleet.countryId === prevPlayerId) {
                fleet.countryId = command.countryId;
              }
            }
          }

          syncCountryAIFlags(this.state);
          if (command.type === 'SELECT_PLAYER_COUNTRY' && command.startPlaying) {
            this.state.paused = true;
          }
          refreshGlobalMetrics(this.state);
          const preservedUnlocked = new Set(this.achievementTracker.unlockedIds);
          this.achievementTracker = createAchievementTracker(this.state);
          for (const id of preservedUnlocked) this.achievementTracker.unlockedIds.add(id);
          evaluateAchievements(this.state, this.achievementTracker);
        }
        return { kind: 'TICK_UPDATE', soundHint: 'click' };
      }

      case 'SET_PAUSED': {
        this.state.paused = command.paused;
        return { kind: 'TICK_UPDATE', soundHint: 'click' };
      }

      case 'TOGGLE_PAUSE': {
        this.state.paused = !this.state.paused;
        return { kind: 'TICK_UPDATE', soundHint: 'click' };
      }

      case 'SET_SPEED': {
        this.state.speed = command.speed;
        return { kind: 'TICK_UPDATE', soundHint: 'click' };
      }

      case 'STEP_DAYS': {
        const count = Math.max(1, Math.min(3650, Math.floor(command.days)));
        let hint: SoundHint | undefined;
        for (let i = 0; i < count; i++) {
          hint = pickHigherPrioritySound(hint, this.stepDay());
        }
        return { kind: 'TICK_UPDATE', soundHint: hint };
      }

      case 'APPLY_MULTIPLAYER_COMMANDS': {
        const originalPlayerId = this.state.playerCountryId;
        let hint: SoundHint | undefined;
        try {
          for (const item of command.commands) {
            if (!item || !item.command || !this.state.countries[item.countryId]) continue;
            const nestedType = item.command.type;
            if (
              nestedType === 'INIT_NEW_GAME' ||
              nestedType === 'START_NEW_GAME' ||
              nestedType === 'LOAD_SAVE' ||
              nestedType === 'REQUEST_SAVE' ||
              nestedType === 'APPLY_MULTIPLAYER_COMMANDS'
            ) {
              continue;
            }
            this.state.playerCountryId = item.countryId;
            const subHint = this.dispatchActorCommand(
              item.command,
              item.countryId === originalPlayerId,
            );
            if (item.countryId === originalPlayerId) {
              hint = pickHigherPrioritySound(hint, subHint);
            }
          }
        } finally {
          this.state.playerCountryId = originalPlayerId;
        }
        refreshGlobalMetrics(this.state);
        evaluateAchievements(this.state, this.achievementTracker);
        return { kind: 'TICK_UPDATE', soundHint: hint };
      }

      case 'REQUEST_SAVE': {
        return { kind: 'SAVE_DATA', savePayload: this.createSavePayload() };
      }

      case 'LOAD_SAVE': {
        this.loadSavePayload(command.payload);
        return { kind: 'WORLD_READY' };
      }
    }

    const soundHint = this.dispatchActorCommand(command, true);
    const newlyUnlocked = evaluateAchievements(this.state, this.achievementTracker);
    return {
      kind: 'TICK_UPDATE',
      soundHint:
        newlyUnlocked.length > 0
          ? pickHigherPrioritySound(soundHint, 'advance')
          : soundHint,
    };
  }

  public getWorldStatic(): WorldStaticData {
    return extractWorldStatic(this.state);
  }

  public getSnapshot(): SimSnapshot {
    return buildSimSnapshot(this.state);
  }

  public getRenderFrame(): RenderFrameState {
    return buildRenderFrame(this.state);
  }

  public createSavePayload(): SaveGamePayload {
    const clonedState = JSON.parse(JSON.stringify(this.state)) as GameState;
    return {
      version: 2,
      savedAt: new Date().toISOString(),
      state: clonedState,
    };
  }

  public loadSavePayload(payload: SaveGamePayload): void {
    if (!payload || typeof payload !== 'object' || !payload.state) {
      throw new Error('Invalid save payload: missing simulation state.');
    }
    const restored = JSON.parse(JSON.stringify(payload.state)) as GameState;
    if (!restored.locations || !restored.countries || !restored.date) {
      throw new Error('Invalid save payload: corrupted world data.');
    }
    restored.paused = true;
    syncCountryAIFlags(restored);
    refreshGlobalMetrics(restored);
    this.state = restored;
    this.achievementTracker = createAchievementTracker(this.state);
    evaluateAchievements(this.state, this.achievementTracker);
  }
}

// ============================================================================
// EU5 Master Simulation Engine
// Combines sim/core/* and sim/systems/*, executes all SimCommands,
// builds WorldStaticData / SimSnapshot / RenderFrameState, and Save/Load JSON.
// Runs both inside Web Worker and headlessly in Vitest!
// ============================================================================

import type {
  GameState,
  LocationStatic,
  SaveGamePayload,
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
  tickAIMonthly,
  tickAdvancesMonthly,
  tickDiplomacyMonthly,
  tickIOsMonthly,
  tickMilitaryDaily,
  tickMilitaryMonthly,
  tickSituationsMonthly,
} from '../systems/index';
import { advanceDay, createStateRng } from './clock';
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
    ios: state.ios,
    situations: state.situations,
    spawnedInstitutionIds: state.spawnedInstitutionIds,
    activeEvents: state.activeEvents,
    notifications: state.notifications,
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
    };
  }

  const countryColors: Record<string, string> = {};
  const countryNames: Record<string, string> = {};
  for (const [id, c] of Object.entries(state.countries)) {
    countryColors[id] = c.color;
    countryNames[id] = c.name;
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
  };
}

export interface DispatchOutcome {
  kind: 'WORLD_READY' | 'TICK_UPDATE' | 'SAVE_DATA';
  soundHint?: SoundHint;
  savePayload?: SaveGamePayload;
}

/**
 * Headless EU5 Simulation Engine.
 */
export class SimulationEngine {
  public state: GameState;

  constructor(seed = 1337, playerCountryId = 'france') {
    this.state = this.createBootstrappedState(seed, playerCountryId);
  }

  private createBootstrappedState(seed: number, playerCountryId: string): GameState {
    const state: GameState = createInitialWorldState(seed, playerCountryId);

    // Ensure valid player country & clean isAI flags
    if (!state.countries[state.playerCountryId]) {
      const firstId = Object.keys(state.countries)[0];
      if (firstId) state.playerCountryId = firstId;
    }
    for (const c of Object.values(state.countries)) {
      c.isAI = c.id !== state.playerCountryId;
    }

    // Bootstrap all derived Turn-0 metrics so UI and map open with accurate EU5 data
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

    return state;
  }

  public initNewGame(seed = 1337, playerCountryId = 'france'): void {
    this.state = this.createBootstrappedState(seed, playerCountryId);
  }

  /**
   * Advances simulation by exactly one day, firing monthly and yearly hooks
   * at calendar boundaries.
   */
  public stepDay(): SoundHint | undefined {
    const { isNewMonth, isNewYear, reachedEnd } = advanceDay(this.state);
    if (reachedEnd) return 'event';

    const rng = createStateRng(this.state);
    let soundHint: SoundHint | undefined;

    // Daily ticks
    soundHint = pickHigherPrioritySound(soundHint, tickConstructionDaily(this.state));
    soundHint = pickHigherPrioritySound(soundHint, tickMilitaryDaily(this.state, rng) ?? undefined);

    // Monthly ticks (on day 1 of each new month)
    if (isNewMonth) {
      tickGovernmentMonthly(this.state, rng, true);
      tickControlMonthly(this.state, false);
      tickPopsMonthly(this.state, rng);
      tickEconomyMonthly(this.state, true);
      tickMilitaryMonthly(this.state, rng);
      tickDiplomacyMonthly(this.state, rng);
      tickIOsMonthly(this.state, rng);
      soundHint = pickHigherPrioritySound(
        soundHint,
        tickAdvancesMonthly(this.state, rng) ?? undefined,
      );
      soundHint = pickHigherPrioritySound(
        soundHint,
        tickSituationsMonthly(this.state, rng) ?? undefined,
      );
      tickAIMonthly(this.state, rng);
    }

    // Yearly ticks (January 1)
    if (isNewYear) {
      tickYearlyRulers(this.state, rng);
    }

    return soundHint;
  }

  /**
   * Processes any `SimCommand` from the UI or tests.
   */
  public dispatch(command: SimCommand): DispatchOutcome {
    const rng = createStateRng(this.state);

    switch (command.type) {
      case 'INIT_NEW_GAME': {
        this.initNewGame(command.seed ?? 1337, command.playerCountryId ?? 'france');
        return { kind: 'WORLD_READY' };
      }

      case 'SELECT_PLAYER_COUNTRY': {
        if (this.state.countries[command.countryId]) {
          this.state.playerCountryId = command.countryId;
          for (const c of Object.values(this.state.countries)) {
            c.isAI = c.id !== command.countryId;
          }
          if (command.startPlaying) {
            this.state.paused = true;
          }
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
        const count = Math.max(1, Math.min(365, Math.floor(command.days)));
        let hint: SoundHint | undefined;
        for (let i = 0; i < count; i++) {
          hint = pickHigherPrioritySound(hint, this.stepDay());
        }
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

    // 1. Core Economy & Trade commands
    const econRes = handleEconomyCommand(this.state, command);
    if (econRes.handled) {
      return { kind: 'TICK_UPDATE', soundHint: econRes.soundHint };
    }

    // 2. Core Government, Estates, Laws, Parliament & Cabinet commands
    const govRes = handleGovernmentCommand(this.state, command, rng);
    if (govRes.handled) {
      return { kind: 'TICK_UPDATE', soundHint: govRes.soundHint };
    }

    // 3. Systems commands (Military, Diplomacy, IOs, Advances, Situations, Events)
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
      case 'SET_NAVY_MISSION': {
        const soundHint = handleMilitaryCommand(this.state, command, rng);
        if (
          command.type === 'RAISE_LEVIES' ||
          command.type === 'DISBAND_LEVIES' ||
          command.type === 'RECRUIT_REGULAR' ||
          command.type === 'HIRE_MERCENARIES' ||
          command.type === 'BUILD_SHIP'
        ) {
          refreshCountryDemographics(this.state, undefined, false);
          tickEconomyMonthly(this.state, false);
        }
        return { kind: 'TICK_UPDATE', soundHint };
      }

      case 'DIPLOMACY_ACTION':
      case 'DECLARE_WAR':
      case 'PROPOSE_PEACE': {
        const soundHint = handleDiplomacyCommand(this.state, command, rng);
        if (command.type === 'PROPOSE_PEACE') {
          tickControlMonthly(this.state, false);
          refreshCountryDemographics(this.state, undefined, false);
          tickEconomyMonthly(this.state, false);
        }
        return { kind: 'TICK_UPDATE', soundHint };
      }

      case 'IO_ACTION': {
        const soundHint = handleIOCommand(this.state, command, rng);
        return { kind: 'TICK_UPDATE', soundHint };
      }

      case 'SET_AGE_FOCUS':
      case 'SELECT_RESEARCH':
      case 'EMBRACE_INSTITUTION': {
        const soundHint = handleAdvancesCommand(this.state, command, rng);
        return { kind: 'TICK_UPDATE', soundHint };
      }

      case 'SITUATION_ACTION':
      case 'RESOLVE_EVENT': {
        const soundHint = handleSituationsCommand(this.state, command, rng);
        if (command.type === 'RESOLVE_EVENT' || command.type === 'SITUATION_ACTION') {
          tickGovernmentMonthly(this.state, rng, false);
          refreshCountryDemographics(this.state, undefined, false);
          tickEconomyMonthly(this.state, false);
        }
        return { kind: 'TICK_UPDATE', soundHint };
      }
    }

    return { kind: 'TICK_UPDATE' };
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
      version: 1,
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
    for (const c of Object.values(restored.countries)) {
      c.isAI = c.id !== restored.playerCountryId;
    }
    this.state = restored;
  }
}

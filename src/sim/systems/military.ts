// ============================================================================
// EU5 Military & Naval Warfare System
// - Pop-linked Levies (Raise/Disband with actual Pop casualties & return home)
// - Regulars & Mercenaries, Merge/Split, A* pathfinding with Fort ZoC
// - Army Food Logistics, Granary resupply, foraging & winter/hostile attrition
// - Daily Tactical Battles: Frontage, Left/Center/Right/Reserve Flanks,
//   Bombardment -> Engagement phases, terrain/river/discipline/general mods,
//   shattered retreat
// - Fort ZoC & Sieges (dice + artillery + breaches + blockade + supply -> occupation)
// - Navies: Sea A*, Patrol Maritime Presence, Blockades, Naval Combat, Transport
// ============================================================================

import { supplyCapacity, supplyDemand } from '../../shared/strategy';
import {
  AGES,
  getGovernmentDef,
  MILITARY_DOCTRINES,
  MILITARY_STRIKE_DEFS,
  NUKE_WARHEAD_COST,
  ORDNANCE_COSTS,
  POP_CLASSES,
  SHIP_STATS,
  TERRAIN_COMBAT_MODIFIERS,
  UNIT_STATS,
} from '../../shared/constants';
import type {
  Army,
  ArmyOrder,
  Battle,
  BattleFlankState,
  DefconLevel,
  GameState,
  Location,
  MilitaryDoctrine,
  MilitaryStrikeEvent,
  MilitaryStrikeType,
  Navy,
  NavalMission,
  NukeStrikeEvent,
  OrdnanceType,
  PopClass,
  Regiment,
  ShipType,
  Siege,
  UnitType,
  War,
} from '../../shared/types';
import type { SimCommand } from '../../shared/protocol';
import {
  areAtWar,
  areWarAllies,
  buildLocationsByCountry,
  clamp,
  getArmyMaxStrength,
  getArmyStrength,
  getCountryModifierSum,
  getDistanceSq,
  getNavyShipCount,
  getOwnedLocations,
  getSharedWar,
  hasMilitaryAccessTo,
  makeId,
  nextRandom,
  pushNotification,
  randInt,
  type SoundHint,
  type SystemCommandResult,
} from './utils';

const GENERAL_FIRST_NAMES = [
  'Jean', 'Henry', 'Wilhelm', 'Alfonso', 'Giovanni', 'Orhan', 'Konstantinos',
  'Wladyslaw', 'Dmitri', 'Tariq', 'Erik', 'Sigismund', 'Charles', 'Gaston', 'bertrand',
];
const GENERAL_SURNAMES = [
  'du Guesclin', 'de Chandos', 'von Habsburg', 'de Guzman', 'Visconti', 'Pasha',
  'Palaiologos', 'Jagiello', 'Donskoy', 'al-Mansur', 'Vasa', 'de Valois', 'Talbot',
];

function generateLeaderName(state: GameState): string {
  const first = GENERAL_FIRST_NAMES[randInt(state, 0, GENERAL_FIRST_NAMES.length - 1)]!;
  const last = GENERAL_SURNAMES[randInt(state, 0, GENERAL_SURNAMES.length - 1)]!;
  return `${first.charAt(0).toUpperCase() + first.slice(1)} ${last}`;
}

// ----------------------------------------------------------------------------
// Fort Zone of Control (ZoC) & A* Pathfinding
// ----------------------------------------------------------------------------

function isHostileFort(state: GameState, loc: Location, countryId: string): boolean {
  if (loc.isSea || loc.fortLevel <= 0) return false;
  const controller = loc.controllerId ?? loc.ownerId;
  if (!controller) return false;
  return areAtWar(state, countryId, controller);
}

function getBlockingHostileForts(
  state: GameState,
  locId: string,
  countryId: string,
): string[] {
  const loc = state.locations[locId];
  if (!loc || loc.isSea) return [];
  const forts: string[] = [];
  if (isHostileFort(state, loc, countryId)) {
    forts.push(loc.id);
  }
  for (const adjId of loc.adjacentIds) {
    const adj = state.locations[adjId];
    if (adj && isHostileFort(state, adj, countryId)) {
      forts.push(adj.id);
    }
  }
  return forts;
}

/**
 * A* shortest path over Land Locations respecting military access and Fort ZoC.
 * Returns ordered list of locationIds EXCLUDING startId and INCLUDING targetId.
 */
export function findLandPath(
  state: GameState,
  startId: string,
  targetId: string,
  countryId: string,
  ignoreZoC = false,
): string[] {
  if (startId === targetId) return [];
  const start = state.locations[startId];
  const goal = state.locations[targetId];
  if (!start || !goal || start.isSea || goal.isSea) return [];

  const open: string[] = [startId];
  const inOpen = new Set<string>([startId]);
  const closed = new Set<string>();
  const cameFrom = new Map<string, string>();
  const gScore = new Map<string, number>([[startId, 0]]);
  const fScore = new Map<string, number>([[startId, Math.sqrt(getDistanceSq(start, goal))]]);

  while (open.length > 0) {
    // Pick lowest fScore
    let bestIdx = 0;
    let bestF = fScore.get(open[0]!) ?? Infinity;
    for (let i = 1; i < open.length; i++) {
      const f = fScore.get(open[i]!) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        bestIdx = i;
      }
    }
    const currentId = open.splice(bestIdx, 1)[0]!;
    inOpen.delete(currentId);

    if (currentId === targetId) {
      const path: string[] = [];
      let cur: string | undefined = targetId;
      while (cur && cur !== startId) {
        path.push(cur);
        cur = cameFrom.get(cur);
      }
      path.reverse();
      return path;
    }

    closed.add(currentId);
    const current = state.locations[currentId];
    if (!current) continue;

    const curBlockingForts = ignoreZoC
      ? []
      : getBlockingHostileForts(state, currentId, countryId);
    const prevId = cameFrom.get(currentId);

    for (const nextId of current.adjacentIds) {
      if (closed.has(nextId)) continue;
      if (current.seaAdjacentIds.includes(nextId)) continue; // Strict: never walk over sea links
      const next = state.locations[nextId];
      if (!next || next.isSea) continue;

      if (!hasMilitaryAccessTo(state, countryId, next.ownerId)) {
        // Also check controller (can enter occupied enemy land)
        if (!hasMilitaryAccessTo(state, countryId, next.controllerId)) {
          continue;
        }
      }

      // Fort ZoC rule: when inside a hostile fort's ZoC (or on a hostile fort),
      // you may only move onto that fort, back to the tile you came from, or into friendly controlled land.
      if (!ignoreZoC && curBlockingForts.length > 0) {
        const isFriendly =
          next.controllerId === countryId ||
          (next.controllerId !== null && areWarAllies(state, countryId, next.controllerId));
        const isFortTile = curBlockingForts.includes(nextId);
        const isReturnTile = nextId === prevId;
        if (!isFriendly && !isFortTile && !isReturnTile) {
          continue;
        }
      }

      const terrainMod = TERRAIN_COMBAT_MODIFIERS[next.terrain]?.moveCost ?? 1.0;
      const roadFactor = Math.max(0.55, 1 - next.roadLevel * 0.14);
      const dist = Math.max(1, Math.sqrt(getDistanceSq(current, next)));
      const stepCost = dist * terrainMod * roadFactor;
      const tentativeG = (gScore.get(currentId) ?? Infinity) + stepCost;

      if (tentativeG < (gScore.get(nextId) ?? Infinity)) {
        cameFrom.set(nextId, currentId);
        gScore.set(nextId, tentativeG);
        const h = Math.sqrt(getDistanceSq(next, goal)) * 0.7;
        fScore.set(nextId, tentativeG + h);
        if (!inOpen.has(nextId)) {
          open.push(nextId);
          inOpen.add(nextId);
        }
      }
    }
  }

  // Fallback if ZoC blocked the only route: allow pathing up to the blocking fort
  if (!ignoreZoC) {
    const rawPath = findLandPath(state, startId, targetId, countryId, true);
    if (rawPath.length > 0) {
      // Truncate at first hostile fort along path so army marches straight to besiege it
      const truncated: string[] = [];
      for (const locId of rawPath) {
        truncated.push(locId);
        const loc = state.locations[locId];
        if (loc && isHostileFort(state, loc, countryId)) {
          break;
        }
      }
      return truncated;
    }
  }

  return [];
}

/**
 * A* shortest path for Navies across sea zones (and starting/ending in coastal ports).
 */
export function findSeaPath(
  state: GameState,
  startId: string,
  targetId: string,
): string[] {
  if (startId === targetId) return [];
  const start = state.locations[startId];
  const goal = state.locations[targetId];
  if (!start || !goal) return [];
  if (!goal.isSea && !goal.isCoastal) return [];

  const open: string[] = [startId];
  const inOpen = new Set<string>([startId]);
  const closed = new Set<string>();
  const cameFrom = new Map<string, string>();
  const gScore = new Map<string, number>([[startId, 0]]);
  const fScore = new Map<string, number>([[startId, Math.sqrt(getDistanceSq(start, goal))]]);

  while (open.length > 0) {
    let bestIdx = 0;
    let bestF = fScore.get(open[0]!) ?? Infinity;
    for (let i = 1; i < open.length; i++) {
      const f = fScore.get(open[i]!) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        bestIdx = i;
      }
    }
    const currentId = open.splice(bestIdx, 1)[0]!;
    inOpen.delete(currentId);

    if (currentId === targetId) {
      const path: string[] = [];
      let cur: string | undefined = targetId;
      while (cur && cur !== startId) {
        path.push(cur);
        cur = cameFrom.get(cur);
      }
      path.reverse();
      return path;
    }

    closed.add(currentId);
    const current = state.locations[currentId];
    if (!current) continue;

    // Navigable neighbors: seaAdjacentIds + adjacent sea zones
    const neighborIds = new Set<string>(current.seaAdjacentIds);
    for (const adj of current.adjacentIds) {
      const loc = state.locations[adj];
      if (loc && (loc.isSea || adj === targetId)) {
        neighborIds.add(adj);
      }
    }

    for (const nextId of neighborIds) {
      if (closed.has(nextId)) continue;
      const next = state.locations[nextId];
      if (!next) continue;
      // Only traverse sea zones, except docking into final coastal destination
      if (!next.isSea && nextId !== targetId) continue;

      const dist = Math.max(1, Math.sqrt(getDistanceSq(current, next)));
      const moveCost = TERRAIN_COMBAT_MODIFIERS[next.terrain]?.moveCost ?? 0.85;
      const tentativeG = (gScore.get(currentId) ?? Infinity) + dist * moveCost;

      if (tentativeG < (gScore.get(nextId) ?? Infinity)) {
        cameFrom.set(nextId, currentId);
        gScore.set(nextId, tentativeG);
        fScore.set(nextId, tentativeG + Math.sqrt(getDistanceSq(next, goal)) * 0.7);
        if (!inOpen.has(nextId)) {
          open.push(nextId);
          inOpen.add(nextId);
        }
      }
    }
  }

  return [];
}

// ----------------------------------------------------------------------------
// Pop-linked Levies: Availability, Raise, Casualties & Disband
// ----------------------------------------------------------------------------

export function calculateAvailableLevies(state: GameState, countryId: string): number {
  const country = state.countries[countryId];
  if (!country) return 0;
  const levyBonus = 1 + getCountryModifierSum(state, countryId, 'levySize');
  let total = 0;

  for (const loc of Object.values(state.locations)) {
    if (loc.isSea || loc.ownerId !== countryId || loc.controllerId !== countryId) continue;
    const controlFactor = 0.2 + 0.8 * (loc.control / 100);
    for (const pop of loc.pops) {
      const meta = POP_CLASSES[pop.popClass];
      if (!meta || meta.levyWeight <= 0) continue;
      const maxMobilizable = Math.floor(pop.size * meta.levyWeight * controlFactor * levyBonus);
      const remaining = Math.max(0, maxMobilizable - pop.raisedAsLevy);
      total += remaining;
    }
  }
  return total;
}

export function raiseLevies(
  state: GameState,
  countryId: string,
  locationIds?: string[],
): SystemCommandResult {
  const country = state.countries[countryId];
  if (!country) return { ok: false, message: 'Unknown country.' };

  const levyBonus = 1 + getCountryModifierSum(state, countryId, 'levySize');
  const moraleBonus = 1 + getCountryModifierSum(state, countryId, 'morale');
  const filterSet = locationIds && locationIds.length > 0 ? new Set(locationIds) : null;

  const regimentsByRally = new Map<string, Regiment[]>();
  const owned = getOwnedLocations(state, countryId).filter(
    (l) => l.controllerId === countryId && (!filterSet || filterSet.has(l.id)),
  );

  // Pick rally points (capital + regional hubs, or each area)
  const capitalId =
    state.locations[country.capitalLocationId]?.controllerId === countryId
      ? country.capitalLocationId
      : owned[0]?.id;

  if (!capitalId) {
    return { ok: false, message: 'No controlled locations available to raise levies.' };
  }

  let totalRaised = 0;

  const govDef = getGovernmentDef(country.governmentType);
  const levyLabel = govDef.levyLabel;
  const isModernEra = govDef.eraTier === 'modern' || govDef.eraTier === 'future' || govDef.eraTier === 'industrial';

  for (const loc of owned) {
    const controlFactor = 0.2 + 0.8 * (loc.control / 100);
    for (const pop of loc.pops) {
      const meta = POP_CLASSES[pop.popClass];
      if (!meta || meta.levyWeight <= 0) continue;

      const maxMobilizable = Math.floor(pop.size * meta.levyWeight * controlFactor * levyBonus);
      const toRaise = Math.max(0, maxMobilizable - pop.raisedAsLevy);
      if (toRaise < 30) continue;

      pop.raisedAsLevy += toRaise;
      totalRaised += toRaise;

      // Nobles & Tribesmen raise cavalry levies; Peasants/Laborers/Burghers raise infantry levies
      const unitType: UnitType =
        !isModernEra && (pop.popClass === 'nobles' || pop.popClass === 'tribesmen')
          ? 'cavalry'
          : 'infantry';
      const baseMorale = UNIT_STATS[unitType].morale * 0.85 * moraleBonus;

      // Rally in capital or regional fort/hub if large realm
      const rallyLocId = owned.length > 10 && loc.fortLevel > 0 ? loc.id : capitalId;
      const list = regimentsByRally.get(rallyLocId) ?? [];
      const popLabel = govDef.popLabels[pop.popClass] ?? meta.name;
      list.push({
        id: makeId(state, 'reg'),
        name: `${loc.name} ${popLabel} ${isModernEra ? 'Reserve' : 'Levy'}`,
        category: 'levy',
        unitType,
        strength: toRaise,
        maxStrength: toRaise,
        morale: baseMorale,
        maxMorale: baseMorale,
        experience: pop.popClass === 'nobles' ? 25 : 8,
        sourceLocationId: loc.id,
        sourcePopClass: pop.popClass,
      });
      regimentsByRally.set(rallyLocId, list);
    }
  }

  if (totalRaised === 0) {
    return { ok: false, message: `No eligible ${levyLabel.toLowerCase()} remain to be mobilized.` };
  }

  // Keep per-pop linkage intact so casualties & disbandment accurately adjust each source Location's Pop!
  let createdArmies = 0;
  for (const [rallyId, regs] of regimentsByRally.entries()) {
    const rallyLoc = state.locations[rallyId];
    const avgMorale = regs.reduce((s, r) => s + r.morale, 0) / regs.length;
    const avgMaxMorale = regs.reduce((s, r) => s + r.maxMorale, 0) / regs.length;
    const totalStr = regs.reduce((s, r) => s + r.strength, 0);
    const maxFood = Math.max(30, Math.round(totalStr / 40));

    const army: Army = {
      id: makeId(state, 'army'),
      name: `${country.adjective} ${levyLabel} (${rallyLoc?.name ?? 'Realm'})`,
      ownerId: countryId,
      locationId: rallyId,
      targetPath: [],
      moveProgress: 0,
      regiments: regs,
      morale: avgMorale,
      maxMorale: avgMaxMorale,
      foodSupply: maxFood,
      maxFood,
      isRaisedLevy: true,
      isRetreating: false,
      generalName: generateLeaderName(state),
      generalSkill: clamp(Math.round(country.ruler.mil * 0.6 + randInt(state, 10, 35)), 20, 95),
      inBattleId: null,
      siegingLocationId: null,
    };
    state.armies[army.id] = army;
    createdArmies++;
  }

  country.availableLevies = calculateAvailableLevies(state, countryId);

  if (countryId === state.playerCountryId) {
    pushNotification(state, {
      title: `${levyLabel} Mobilized`,
      body: `Mobilized ${totalRaised.toLocaleString()} ${levyLabel.toLowerCase()} across ${createdArmies} unit(s).`,
      severity: 'info',
      countryId,
      locationId: capitalId,
    });
  }

  return {
    ok: true,
    message: `Mobilized ${totalRaised.toLocaleString()} ${levyLabel.toLowerCase()}.`,
    soundHint: 'march',
  };
}

/**
 * Applies casualties to a regiment; if it's a pop-linked levy, immediately reduces
 * the home location's Pop size & raisedAsLevy count (authentic EU5 demographics!).
 */
function applyRegimentCasualties(state: GameState, reg: Regiment, losses: number): number {
  const actual = Math.min(reg.strength, Math.max(0, Math.round(losses)));
  if (actual <= 0) return 0;
  reg.strength -= actual;

  if (reg.category === 'levy' && reg.sourceLocationId && reg.sourcePopClass) {
    const homeLoc = state.locations[reg.sourceLocationId];
    if (homeLoc) {
      const pop = homeLoc.pops.find((p) => p.popClass === reg.sourcePopClass && p.raisedAsLevy > 0);
      if (pop) {
        const popLoss = Math.min(pop.size, actual);
        pop.size = Math.max(0, pop.size - popLoss);
        pop.raisedAsLevy = Math.max(0, pop.raisedAsLevy - actual);
        homeLoc.totalPopulation = Math.max(0, homeLoc.totalPopulation - popLoss);
      }
    }
  }
  return actual;
}

/**
 * Returns surviving levy soldiers back to their home Location Pops and deletes levy regiments.
 */
export function disbandLevies(state: GameState, countryId: string): SystemCommandResult {
  const country = state.countries[countryId];
  if (!country) return { ok: false, message: 'Unknown country.' };

  let returnedTotal = 0;
  const armyIds = Object.keys(state.armies);

  for (const armyId of armyIds) {
    const army = state.armies[armyId];
    if (!army || army.ownerId !== countryId || army.inBattleId) continue;

    const kept: Regiment[] = [];
    for (const reg of army.regiments) {
      if (reg.category === 'levy') {
        returnedTotal += reg.strength;
        if (reg.sourceLocationId && reg.sourcePopClass) {
          const homeLoc = state.locations[reg.sourceLocationId];
          const pop = homeLoc?.pops.find(
            (p) => p.popClass === reg.sourcePopClass && p.raisedAsLevy > 0,
          );
          if (pop) {
            pop.raisedAsLevy = Math.max(0, pop.raisedAsLevy - reg.strength);
          }
        }
      } else {
        kept.push(reg);
      }
    }

    if (kept.length === 0) {
      cleanupArmySiege(state, army);
      delete state.armies[armyId];
    } else if (kept.length !== army.regiments.length) {
      army.regiments = kept;
      army.isRaisedLevy = kept.every((r) => r.category === 'levy');
      recomputeArmyStats(army);
    }
  }

  // Safety pass: clear any residual raisedAsLevy if country has zero levy regiments left
  const hasAnyLevy = Object.values(state.armies).some(
    (a) => a.ownerId === countryId && a.regiments.some((r) => r.category === 'levy'),
  );
  if (!hasAnyLevy) {
    for (const loc of Object.values(state.locations)) {
      if (loc.ownerId === countryId) {
        for (const pop of loc.pops) pop.raisedAsLevy = 0;
      }
    }
  }

  country.availableLevies = calculateAvailableLevies(state, countryId);
  const levyLabel = getGovernmentDef(country.governmentType).levyLabel;

  if (returnedTotal === 0) {
    return {
      ok: false,
      message: `No active ${levyLabel.toLowerCase()} available to demobilize (or units are in combat).`,
    };
  }

  return {
    ok: true,
    message: `Demobilized ${levyLabel}; ${returnedTotal.toLocaleString()} personnel returned home.`,
    soundHint: 'click',
  };
}

// ----------------------------------------------------------------------------
// Regulars, Mercenaries, Ships, Merge/Split, Movement Orders
// ----------------------------------------------------------------------------

function recomputeArmyStats(army: Army): void {
  if (army.regiments.length === 0) {
    army.morale = 0;
    army.maxMorale = 3;
    return;
  }
  let m = 0;
  let mm = 0;
  let str = 0;
  for (const r of army.regiments) {
    m += r.morale;
    mm += r.maxMorale;
    str += r.strength;
  }
  army.morale = m / army.regiments.length;
  army.maxMorale = mm / army.regiments.length;
  army.maxFood = Math.max(30, Math.round(str / 35));
  army.foodSupply = Math.min(army.foodSupply, army.maxFood);
  army.isRaisedLevy = army.regiments.every((r) => r.category === 'levy');
}

export function recruitRegular(
  state: GameState,
  countryId: string,
  locationId: string,
  unitType: UnitType,
): SystemCommandResult {
  const country = state.countries[countryId];
  const loc = state.locations[locationId];
  if (!country || !loc || loc.isSea || loc.ownerId !== countryId || loc.controllerId !== countryId) {
    return { ok: false, message: 'Must recruit in an owned, controlled land location.' };
  }

  // Era / tech gate for modern & future units (Ages 7–10)
  const ageIdx = Math.max(0, AGES.findIndex((a) => a.id === state.currentAge));
  const hasAdvMatch = (pattern: RegExp) =>
    country.researchedAdvanceIds.some((id) => pattern.test(id));
  if (unitType === 'tank' && ageIdx < 6 && !hasAdvMatch(/tank|armor|mechaniz/i)) {
    return {
      ok: false,
      message: 'Armor Divisions unlock in the Industrial Age (1850+) or via Armored Warfare advances.',
    };
  }
  if (unitType === 'aircraft' && ageIdx < 6 && !hasAdvMatch(/air|aviat|flight/i)) {
    return {
      ok: false,
      message: 'Air Wings unlock in the Industrial/Atomic Age or via Aviation advances.',
    };
  }
  if (unitType === 'mech' && ageIdx < 8 && !hasAdvMatch(/mech|robot|autonom|agi/i)) {
    return {
      ok: false,
      message: 'Autonomous Mechs unlock in the Information/Stellar Age (1995+) or via Robotics advances.',
    };
  }

  const stats = UNIT_STATS[unitType];
  if (country.treasury < stats.cost) {
    return { ok: false, message: `Need ${stats.cost} ducats to recruit ${stats.name}.` };
  }
  if (country.manpower < stats.manpowerCost) {
    return { ok: false, message: `Need ${stats.manpowerCost} manpower to recruit ${stats.name}.` };
  }

  country.treasury -= stats.cost;
  country.manpower -= stats.manpowerCost;

  const moraleBonus = 1 + getCountryModifierSum(state, countryId, 'morale');
  const maxMorale = stats.morale * moraleBonus;
  const reg: Regiment = {
    id: makeId(state, 'reg'),
    name: `${loc.name} ${stats.name}`,
    category: 'regular',
    unitType,
    strength: stats.manpowerCost,
    maxStrength: stats.manpowerCost,
    morale: maxMorale * 0.75,
    maxMorale,
    experience: 20,
  };

  // Join existing idle regular army at location or create new standing army
  const existing = Object.values(state.armies).find(
    (a) =>
      a.ownerId === countryId &&
      a.locationId === locationId &&
      !a.inBattleId &&
      !a.isRetreating &&
      !a.isRaisedLevy &&
      a.targetPath.length === 0,
  );

  if (existing) {
    existing.regiments.push(reg);
    recomputeArmyStats(existing);
    existing.foodSupply = existing.maxFood;
  } else {
    const army: Army = {
      id: makeId(state, 'army'),
      name: `${country.adjective} Regulars`,
      ownerId: countryId,
      locationId,
      targetPath: [],
      moveProgress: 0,
      regiments: [reg],
      morale: reg.morale,
      maxMorale: reg.maxMorale,
      foodSupply: 45,
      maxFood: 45,
      isRaisedLevy: false,
      isRetreating: false,
      generalName: generateLeaderName(state),
      generalSkill: clamp(Math.round(country.armyTradition * 0.5 + randInt(state, 20, 45)), 25, 95),
      inBattleId: null,
      siegingLocationId: null,
    };
    state.armies[army.id] = army;
  }

  return { ok: true, message: `Recruited ${stats.name} in ${loc.name}.`, soundHint: 'march' };
}

export function hireMercenaries(
  state: GameState,
  countryId: string,
  locationId: string,
): SystemCommandResult {
  const country = state.countries[countryId];
  const loc = state.locations[locationId];
  if (!country || !loc || loc.isSea || loc.controllerId !== countryId) {
    return { ok: false, message: 'Must hire mercenaries in a controlled land location.' };
  }

  const cost = 95;
  if (country.treasury < cost) {
    return { ok: false, message: `Need ${cost} ducats to hire a Free Company.` };
  }
  country.treasury -= cost;

  const companyNames = [
    'White Company', 'Great Catalan Company', 'Swiss Pikemen',
    'Genoese Crossbowmen', 'Black Band', 'Flemish Free Lancers', 'Varangian Guard',
  ];
  const companyName = companyNames[randInt(state, 0, companyNames.length - 1)]!;
  const moraleBonus = 1 + getCountryModifierSum(state, countryId, 'morale');

  const regs: Regiment[] = [
    {
      id: makeId(state, 'reg'),
      name: `${companyName} Foot I`,
      category: 'mercenary',
      unitType: 'infantry',
      strength: 750,
      maxStrength: 750,
      morale: UNIT_STATS.infantry.morale * 1.1 * moraleBonus,
      maxMorale: UNIT_STATS.infantry.morale * 1.1 * moraleBonus,
      experience: 45,
    },
    {
      id: makeId(state, 'reg'),
      name: `${companyName} Foot II`,
      category: 'mercenary',
      unitType: 'infantry',
      strength: 750,
      maxStrength: 750,
      morale: UNIT_STATS.infantry.morale * 1.1 * moraleBonus,
      maxMorale: UNIT_STATS.infantry.morale * 1.1 * moraleBonus,
      experience: 45,
    },
    {
      id: makeId(state, 'reg'),
      name: `${companyName} Lancers`,
      category: 'mercenary',
      unitType: 'cavalry',
      strength: 500,
      maxStrength: 500,
      morale: UNIT_STATS.cavalry.morale * 1.1 * moraleBonus,
      maxMorale: UNIT_STATS.cavalry.morale * 1.1 * moraleBonus,
      experience: 50,
    },
  ];

  const army: Army = {
    id: makeId(state, 'army'),
    name: companyName,
    ownerId: countryId,
    locationId,
    targetPath: [],
    moveProgress: 0,
    regiments: regs,
    morale: regs[0]!.morale,
    maxMorale: regs[0]!.maxMorale,
    foodSupply: 65,
    maxFood: 65,
    isRaisedLevy: false,
    isRetreating: false,
    generalName: generateLeaderName(state),
    generalSkill: randInt(state, 48, 78),
    inBattleId: null,
    siegingLocationId: null,
  };
  state.armies[army.id] = army;

  return { ok: true, message: `Hired the ${companyName} (2,000 men) in ${loc.name}.`, soundHint: 'coin' };
}

export function buildShip(
  state: GameState,
  countryId: string,
  locationId: string,
  shipType: ShipType,
): SystemCommandResult {
  const country = state.countries[countryId];
  const loc = state.locations[locationId];
  if (!country || !loc || loc.isSea || !loc.isCoastal || loc.ownerId !== countryId) {
    return { ok: false, message: 'Ships can only be built in owned coastal locations.' };
  }

  // Era / tech gate for modern naval vessels (destroyer, submarine, carrier)
  const ageIdx = Math.max(0, AGES.findIndex((a) => a.id === state.currentAge));
  const hasAdvMatch = (pattern: RegExp) =>
    country.researchedAdvanceIds.some((id) => pattern.test(id));
  if (shipType === 'destroyer' && ageIdx < 6 && !hasAdvMatch(/destroyer|dreadnought|steel|industrial/i)) {
    return {
      ok: false,
      message: 'Guided-Missile Destroyers unlock in the Industrial Age (1850+) or via modern naval tech.',
    };
  }
  if (shipType === 'submarine' && ageIdx < 6 && !hasAdvMatch(/sub|nuclear|atomic|diesel/i)) {
    return {
      ok: false,
      message: 'Nuclear Submarines unlock in the Industrial/Atomic Age or via submarine tech.',
    };
  }
  if (shipType === 'carrier' && ageIdx < 7 && !hasAdvMatch(/carrier|aviat|air|atomic|nuclear/i)) {
    return {
      ok: false,
      message: 'Aircraft Carriers unlock in the Atomic Age (1935+) or via naval aviation tech.',
    };
  }

  const stats = SHIP_STATS[shipType];
  if (country.treasury < stats.cost) {
    return { ok: false, message: `Need ${stats.cost} ducats to build a ${stats.name}.` };
  }
  if (country.sailors < stats.sailorCost) {
    return { ok: false, message: `Need ${stats.sailorCost} sailors to crew a ${stats.name}.` };
  }

  country.treasury -= stats.cost;
  country.sailors -= stats.sailorCost;

  // Place in adjacent sea zone if available, else coastal port
  const spawnLocId = loc.seaAdjacentIds[0] ?? loc.id;
  const existing = Object.values(state.navies).find(
    (n) => n.ownerId === countryId && (n.locationId === spawnLocId || n.locationId === locationId),
  );

  if (existing) {
    const group = existing.ships.find((s) => s.type === shipType);
    if (group) {
      group.count += 1;
      group.hull = (group.hull * (group.count - 1) + 100) / group.count;
    } else {
      existing.ships.push({ type: shipType, count: 1, hull: 100 });
    }
  } else {
    const navy: Navy = {
      id: makeId(state, 'navy'),
      name:
        shipType === 'carrier'
          ? `${country.adjective} Carrier Strike Group`
          : `${country.adjective} Fleet`,
      ownerId: countryId,
      locationId: spawnLocId,
      targetPath: [],
      moveProgress: 0,
      ships: [{ type: shipType, count: 1, hull: 100 }],
      mission: 'patrol_maritime',
      morale: 3.0,
      admiralName: generateLeaderName(state),
      embarkedArmyId: null,
    };
    state.navies[navy.id] = navy;
  }

  if (shipType === 'carrier') {
    country.carrierCount = (country.carrierCount ?? 0) + 1;
  }

  return { ok: true, message: `Launched a ${stats.name} from ${loc.name}.`, soundHint: 'build' };
}

// ----------------------------------------------------------------------------
// Nuclear Arsenal, Strategic Deterrence (DEFCON) & MAD Retaliation
// ----------------------------------------------------------------------------

export function buildNuclearWarhead(
  state: GameState,
  countryId: string,
): SystemCommandResult {
  const country = state.countries[countryId];
  if (!country) return { ok: false, message: 'Country not found.' };

  const hasTech =
    country.researchedAdvanceIds.includes(NUKE_WARHEAD_COST.requiredAdvanceId) ||
    Boolean(country.nuclearReadiness);
  if (!hasTech) {
    return {
      ok: false,
      message: 'Research Nuclear Fission (Atomic Age) before assembling nuclear warheads.',
    };
  }
  if (country.treasury < NUKE_WARHEAD_COST.ducats) {
    return {
      ok: false,
      message: `Need ${NUKE_WARHEAD_COST.ducats} ducats to assemble a nuclear warhead.`,
    };
  }

  country.treasury -= NUKE_WARHEAD_COST.ducats;
  country.nuclearStockpile = (country.nuclearStockpile ?? 0) + 1;
  country.nuclearReadiness = true;
  if (!country.defconLevel || country.defconLevel === 5) {
    country.defconLevel = 4;
  }

  if (countryId === state.playerCountryId) {
    pushNotification(state, {
      title: 'Nuclear Warhead Assembled',
      body: `Strategic stockpile is now ${country.nuclearStockpile.toLocaleString()} warhead(s).`,
      severity: 'warning',
      countryId,
    });
  }

  return {
    ok: true,
    message: `Assembled nuclear warhead (stockpile: ${country.nuclearStockpile}).`,
    soundHint: 'build',
  };
}

function executeNuclearDetonation(
  state: GameState,
  attackerId: string,
  targetLoc: Location,
  warheadCount: number,
): NukeStrikeEvent {
  const attacker = state.countries[attackerId];
  const victimId = targetLoc.ownerId;
  const victim = victimId ? state.countries[victimId] : undefined;

  if (attacker) {
    attacker.nuclearStockpile = Math.max(0, (attacker.nuclearStockpile ?? 0) - warheadCount);
  }

  // Fallout & severe devastation
  const radGain = Math.round(70 * Math.min(1.45, 0.85 + warheadCount * 0.15));
  targetLoc.radiationLevel = clamp((targetLoc.radiationLevel ?? 0) + radGain, 0, 100);
  targetLoc.devastation = clamp(targetLoc.devastation + 45 + warheadCount * 10, 0, 100);
  targetLoc.control = Math.max(0, targetLoc.control - 35);
  targetLoc.prosperity = 0;

  // Shatter garrison & forts
  let totalCasualties = 0;
  if (targetLoc.garrison > 0) {
    const gLoss = Math.round(targetLoc.garrison * 0.85);
    targetLoc.garrison = Math.max(0, targetLoc.garrison - gLoss);
    totalCasualties += gLoss;
  }
  if (targetLoc.fortLevel > 0) {
    targetLoc.fortLevel = Math.max(0, targetLoc.fortLevel - 1);
  }

  // Devastate stationed armies at the target location
  const armyLossRate = clamp(0.55 + (warheadCount - 1) * 0.1, 0.55, 0.9);
  for (const armyId of Object.keys(state.armies)) {
    const army = state.armies[armyId];
    if (!army || army.locationId !== targetLoc.id) continue;
    for (const reg of army.regiments) {
      totalCasualties += applyRegimentCasualties(state, reg, Math.ceil(reg.strength * armyLossRate));
      reg.morale = Math.max(0.05, reg.morale * 0.25);
    }
    army.regiments = army.regiments.filter((r) => r.strength > 0);
    if (army.regiments.length === 0) {
      cleanupArmySiege(state, army);
      delete state.armies[armyId];
    } else {
      recomputeArmyStats(army);
    }
  }

  // Devastate local Pops
  const popLossRate = clamp(0.22 + (warheadCount - 1) * 0.06, 0.22, 0.5);
  for (const pop of targetLoc.pops) {
    const loss = Math.floor(pop.size * popLossRate);
    if (loss > 0) {
      pop.size = Math.max(10, pop.size - loss);
      pop.employed = Math.min(pop.employed, pop.size);
      pop.raisedAsLevy = Math.min(pop.raisedAsLevy, pop.size);
      totalCasualties += loss;
    }
  }
  targetLoc.totalPopulation = targetLoc.pops.reduce((s, p) => s + p.size, 0);

  // Damage local buildings
  for (let i = 0; i < targetLoc.buildings.length; i++) {
    const b = targetLoc.buildings[i]!;
    if (b.level > 1) {
      b.level = Math.max(1, b.level - 1);
    } else if (i % 2 === 0) {
      b.active = false;
      b.repairDay = state.dayCount + 90;
    }
  }

  // Update war scores & war exhaustion
  if (victim) {
    victim.warExhaustion = clamp(victim.warExhaustion + 2.5 + warheadCount * 0.6, 0, 20);
    victim.stability = clamp(victim.stability - 12, -100, 100);
    const war = getSharedWar(state, attackerId, victim.id);
    if (war) {
      const atkIsWarAtk = war.attackers.includes(attackerId);
      war.battleScore = clamp(war.battleScore + (atkIsWarAtk ? 6 : -6), -40, 40);
      if (atkIsWarAtk) war.defenderCasualties += totalCasualties;
      else war.attackerCasualties += totalCasualties;
    }
  }
  if (attacker) {
    attacker.warExhaustion = clamp(attacker.warExhaustion + 0.8, 0, 20);
  }

  const strike: NukeStrikeEvent = {
    id: makeId(state, 'nuke'),
    attackerId,
    targetLocationId: targetLoc.id,
    x: targetLoc.centroid[0],
    z: targetLoc.centroid[1],
    dayCount: state.dayCount,
    casualties: totalCasualties,
  };
  if (!state.nukeStrikes) state.nukeStrikes = [];
  state.nukeStrikes.push(strike);
  if (state.nukeStrikes.length > 24) {
    state.nukeStrikes = state.nukeStrikes.slice(-24);
  }
  if (!state.strikeEvents) state.strikeEvents = [];
  state.strikeEvents.push({
    id: strike.id,
    strikeType: 'nuclear_strike',
    attackerId,
    targetLocationId: targetLoc.id,
    x: targetLoc.centroid[0],
    z: targetLoc.centroid[1],
    dayCount: state.dayCount,
    casualties: totalCasualties,
    fortDamage: Math.min(4, warheadCount + 1),
  });
  if (state.strikeEvents.length > 36) {
    state.strikeEvents = state.strikeEvents.slice(-36);
  }

  return strike;
}

export function launchNuke(
  state: GameState,
  attackerId: string,
  targetLocationId: string,
  warheadCount = 1,
): SystemCommandResult {
  const attacker = state.countries[attackerId];
  const targetLoc = state.locations[targetLocationId];
  if (!attacker || !targetLoc || targetLoc.isSea) {
    return { ok: false, message: 'Invalid nuclear strike target.' };
  }

  const targetCountryId = targetLoc.controllerId ?? targetLoc.ownerId;
  if (!targetCountryId || targetCountryId === attackerId) {
    return { ok: false, message: 'Cannot launch a nuclear strike on your own or unowned territory.' };
  }

  const targetCountry = state.countries[targetCountryId];
  if (!targetCountry) return { ok: false, message: 'Target nation not found.' };

  if (!areAtWar(state, attackerId, targetCountryId)) {
    return {
      ok: false,
      message: `Must be at war with ${targetCountry.name} before launching a nuclear strike.`,
    };
  }

  const count = clamp(Math.floor(warheadCount || 1), 1, 10);
  const stockpile = attacker.nuclearStockpile ?? 0;
  if (stockpile < count) {
    return {
      ok: false,
      message: `Insufficient nuclear warheads (need ${count}, stockpile: ${stockpile}).`,
    };
  }

  // 1. Primary nuclear detonation
  const strike = executeNuclearDetonation(state, attackerId, targetLoc, count);

  // 2. Escalate DEFCON globally
  const nextDefcon = Math.max(1, Math.min((state.defconLevel ?? 5) - 2, 2)) as DefconLevel;
  state.defconLevel = nextDefcon;
  attacker.defconLevel = nextDefcon;
  targetCountry.defconLevel = 1;

  // 3. Global Antagonism +35 spike
  attacker.antagonism = clamp(attacker.antagonism + 35, 0, 100);
  for (const other of Object.values(state.countries)) {
    if (other.id === attackerId) continue;
    other.antagonismAgainst[attackerId] = clamp(
      (other.antagonismAgainst[attackerId] ?? 0) + 35,
      0,
      100,
    );
    other.relations[attackerId] = clamp((other.relations[attackerId] ?? 0) - 45, -200, 200);
  }

  pushNotification(state, {
    title: `Nuclear Strike on ${targetLoc.name}!`,
    body: `${attacker.name} detonated ${count} warhead(s) on ${targetLoc.name} (${strike.casualties.toLocaleString()} casualties, Radiation ${Math.round(targetLoc.radiationLevel ?? 0)}%, Global Antagonism +35).`,
    severity: 'danger',
    locationId: targetLoc.id,
    countryId: targetCountryId,
  });

  // 4. MAD (Mutually Assured Destruction) Retaliation if target holds nuclear warheads!
  const targetStockpile = targetCountry.nuclearStockpile ?? 0;
  if (targetStockpile > 0) {
    const attackerOwned = getOwnedLocations(state, attackerId);
    const retaliationTarget =
      state.locations[attacker.capitalLocationId]?.ownerId === attackerId
        ? state.locations[attacker.capitalLocationId]!
        : attackerOwned.sort((a, b) => b.totalPopulation - a.totalPopulation)[0];

    if (retaliationTarget) {
      const retCount = Math.min(targetStockpile, Math.max(1, Math.min(3, count)));
      const retStrike = executeNuclearDetonation(state, targetCountryId, retaliationTarget, retCount);
      state.defconLevel = 1;
      attacker.defconLevel = 1;
      targetCountry.defconLevel = 1;

      pushNotification(state, {
        title: `MAD RETALIATION: ${targetCountry.name} Strikes ${retaliationTarget.name}!`,
        body: `DEFCON 1! ${targetCountry.name} retaliated with ${retCount} nuclear warhead(s) on ${retaliationTarget.name} (${retStrike.casualties.toLocaleString()} casualties)!`,
        severity: 'danger',
        locationId: retaliationTarget.id,
        countryId: attackerId,
      });
    }
  }

  return {
    ok: true,
    message: `Launched ${count} nuclear warhead(s) at ${targetLoc.name}!`,
    soundHint: 'war',
  };
}

// ----------------------------------------------------------------------------
// HOI4-Style Unified Military Operations: Strikes, Doctrines, Army Orders, Ordnance
// ----------------------------------------------------------------------------

function ensureModernStarterOrdnance(state: GameState, countryId: string): void {
  const country = state.countries[countryId];
  if (!country) return;
  const year = state.date.year;
  const isMajor = (country.greatPowerRank ?? 99) <= 8 || country.greatPowerScore >= 300;
  if (year >= 1914 && country.airWings === undefined) {
    country.airWings = isMajor ? 10 : 3;
  }
  if (year >= 1970 && country.cruiseMissiles === undefined) {
    country.cruiseMissiles = isMajor ? 16 : 4;
  }
  if (year >= 2015 && country.droneSwarms === undefined) {
    country.droneSwarms = isMajor ? 12 : 4;
  }
  if (!country.militaryDoctrine) {
    country.militaryDoctrine =
      year >= 2015 && isMajor
        ? 'air_land_battle'
        : year >= 1914
          ? 'combined_arms'
          : 'combined_arms';
  }
}

export function setMilitaryDoctrine(
  state: GameState,
  countryId: string,
  doctrine: MilitaryDoctrine,
): SystemCommandResult {
  const country = state.countries[countryId];
  const def = MILITARY_DOCTRINES[doctrine];
  if (!country || !def) return { ok: false, message: 'Unknown military doctrine.' };
  if (state.date.year < def.minYear) {
    return {
      ok: false,
      message: `${def.name} unlocks in ${def.minYear} (current year: ${state.date.year}).`,
    };
  }
  if (country.militaryDoctrine === doctrine) {
    return { ok: true, message: `${def.name} is already our active military doctrine.` };
  }
  country.militaryDoctrine = doctrine;
  if (countryId === state.playerCountryId) {
    pushNotification(state, {
      title: `Military Doctrine Adopted: ${def.name}`,
      body: def.description,
      severity: 'good',
      countryId,
    });
  }
  return { ok: true, message: `Adopted ${def.name} doctrine!`, soundHint: 'advance' };
}

export function setArmyOrder(
  state: GameState,
  countryId: string,
  armyId: string,
  order: ArmyOrder,
): SystemCommandResult {
  const army = state.armies[armyId];
  if (!army || army.ownerId !== countryId) {
    return { ok: false, message: 'Army not found.' };
  }
  army.order = order;
  if (army.entrenchment === undefined) army.entrenchment = 0;
  if (army.planningBonus === undefined) army.planningBonus = 0;

  const labels: Record<ArmyOrder, string> = {
    idle: 'Stand Down / Ready',
    spearhead: 'Spearhead Breakthrough (+Planning & Speed)',
    frontline_attack: 'Frontline Offensive (+Planning & Cohesion)',
    entrench_defense: 'Entrench Defense (+Dig-In Bonus)',
    garrison: 'Regional Garrison (+Defense & Security)',
  };
  return { ok: true, message: `${army.name}: ${labels[order]}.`, soundHint: 'click' };
}

export function produceOrdnance(
  state: GameState,
  countryId: string,
  ordnanceType: OrdnanceType,
): SystemCommandResult {
  if (ordnanceType === 'nuclear_warhead') {
    return buildNuclearWarhead(state, countryId);
  }
  const country = state.countries[countryId];
  const spec = ORDNANCE_COSTS[ordnanceType];
  if (!country || !spec) return { ok: false, message: 'Unknown ordnance type.' };
  if (state.date.year < spec.minYear) {
    return {
      ok: false,
      message: `${spec.name} unlocks in ${spec.minYear}.`,
    };
  }
  if (country.treasury < spec.ducats) {
    return { ok: false, message: `Need ${spec.ducats} ducats to produce ${spec.name}.` };
  }

  ensureModernStarterOrdnance(state, countryId);
  country.treasury -= spec.ducats;

  if (ordnanceType === 'air_wing') {
    country.airWings = (country.airWings ?? 0) + spec.batchSize;
  } else if (ordnanceType === 'cruise_missile') {
    country.cruiseMissiles = (country.cruiseMissiles ?? 0) + spec.batchSize;
  } else if (ordnanceType === 'drone_swarm') {
    country.droneSwarms = (country.droneSwarms ?? 0) + spec.batchSize;
  }

  if (countryId === state.playerCountryId) {
    pushNotification(state, {
      title: `Ordnance Produced: ${spec.name}`,
      body: `Added +${spec.batchSize} ${spec.name} to national strategic reserve.`,
      severity: 'good',
      countryId,
    });
  }
  return { ok: true, message: `Produced +${spec.batchSize} ${spec.name}.`, soundHint: 'build' };
}

export function launchMilitaryStrike(
  state: GameState,
  attackerId: string,
  strikeType: MilitaryStrikeType,
  targetLocationId: string,
  intensity = 1,
): SystemCommandResult {
  if (strikeType === 'nuclear_strike') {
    return launchNuke(state, attackerId, targetLocationId, intensity);
  }

  const attacker = state.countries[attackerId];
  const targetLoc = state.locations[targetLocationId];
  const def = MILITARY_STRIKE_DEFS[strikeType];
  if (!attacker || !targetLoc || targetLoc.isSea || !def) {
    return { ok: false, message: 'Invalid strike target or operation type.' };
  }

  if (state.date.year < def.minYear) {
    return {
      ok: false,
      message: `${def.name} unlocks in ${def.minYear} (current year: ${state.date.year}).`,
    };
  }
  if (def.requiredAdvanceId && !attacker.researchedAdvanceIds.includes(def.requiredAdvanceId)) {
    return { ok: false, message: `${def.name} requires ${def.requiredAdvanceId}.` };
  }

  const targetCountryId = targetLoc.controllerId ?? targetLoc.ownerId;
  if (!targetCountryId || targetCountryId === attackerId) {
    return { ok: false, message: 'Cannot launch a military strike against your own or unowned territory.' };
  }
  const targetCountry = state.countries[targetCountryId];
  if (!targetCountry) return { ok: false, message: 'Target nation not found.' };

  if (def.requiresWar && !areAtWar(state, attackerId, targetCountryId)) {
    return {
      ok: false,
      message: `Must be at war with ${targetCountry.name} before launching ${def.name}.`,
    };
  }

  ensureModernStarterOrdnance(state, attackerId);
  const mult = clamp(Math.floor(intensity || 1), 1, 3);
  const ducatCost = def.ducatsCost * mult;
  if (attacker.treasury < ducatCost) {
    return { ok: false, message: `Need ${ducatCost} ducats to execute ${def.name}.` };
  }

  // Validate & consume ordnance (carriers are reusable; cyber uses none)
  if (def.ordnanceKey === 'carrierCount') {
    const activeCarriers =
      attacker.carrierCount ??
      Object.values(state.navies)
        .filter((n) => n.ownerId === attackerId)
        .reduce(
          (sum, n) => sum + n.ships.reduce((s, g) => s + (g.type === 'carrier' ? g.count : 0), 0),
          0,
        );
    if (activeCarriers < 1) {
      return {
        ok: false,
        message: 'Carrier Air Wing Strike requires at least 1 active Aircraft Carrier!',
      };
    }
  } else if (def.ordnanceKey === 'airWings') {
    const need = def.ordnanceCost * mult;
    if ((attacker.airWings ?? 0) < need) {
      return {
        ok: false,
        message: `Need ${need} Air Wing(s) for ${def.name} (have ${attacker.airWings ?? 0}). Produce Air Wings in Military Operations!`,
      };
    }
    attacker.airWings = (attacker.airWings ?? 0) - need;
  } else if (def.ordnanceKey === 'cruiseMissiles') {
    const need = def.ordnanceCost * mult;
    if ((attacker.cruiseMissiles ?? 0) < need) {
      return {
        ok: false,
        message: `Need ${need} Cruise Missiles for ${def.name} (have ${attacker.cruiseMissiles ?? 0}).`,
      };
    }
    attacker.cruiseMissiles = (attacker.cruiseMissiles ?? 0) - need;
  } else if (def.ordnanceKey === 'droneSwarms') {
    const need = def.ordnanceCost * mult;
    if ((attacker.droneSwarms ?? 0) < need) {
      return {
        ok: false,
        message: `Need ${need} Autonomous Drone Swarm(s) for ${def.name} (have ${attacker.droneSwarms ?? 0}).`,
      };
    }
    attacker.droneSwarms = (attacker.droneSwarms ?? 0) - need;
  }

  attacker.treasury -= ducatCost;

  // Apply doctrine air/drone effectiveness multiplier
  const docDef = MILITARY_DOCTRINES[attacker.militaryDoctrine ?? 'combined_arms'];
  const docMult = 1 + (docDef?.airDroneBonus ?? 0);
  const effectiveDamagePct = clamp(def.armyDamagePct * mult * docMult, 0.03, 0.72);

  let casualties = 0;

  // Damage enemy armies stationed in target location
  for (const armyId of Object.keys(state.armies)) {
    const army = state.armies[armyId];
    if (!army || army.locationId !== targetLoc.id || army.ownerId === attackerId) continue;
    for (const reg of army.regiments) {
      casualties += applyRegimentCasualties(state, reg, Math.ceil(reg.strength * effectiveDamagePct));
      reg.morale = Math.max(0.1, reg.morale * (strikeType === 'cyber_strike' ? 0.75 : 0.8));
    }
    if (strikeType === 'cyber_strike') {
      army.planningBonus = 0;
      army.entrenchment = Math.max(0, (army.entrenchment ?? 0) - 35);
    }
    army.regiments = army.regiments.filter((r) => r.strength > 0);
    if (army.regiments.length === 0) {
      cleanupArmySiege(state, army);
      delete state.armies[armyId];
    } else {
      recomputeArmyStats(army);
    }
  }

  // Damage fortifications & garrison
  let actualFortDmg = 0;
  if (def.fortDamage > 0 && targetLoc.fortLevel > 0) {
    actualFortDmg = Math.min(targetLoc.fortLevel, def.fortDamage);
    targetLoc.fortLevel = Math.max(0, targetLoc.fortLevel - actualFortDmg);
  }
  if (targetLoc.garrison > 0 && def.armyDamagePct >= 0.1) {
    const gLoss = Math.round(targetLoc.garrison * effectiveDamagePct);
    targetLoc.garrison = Math.max(0, targetLoc.garrison - gLoss);
    casualties += gLoss;
  }

  // Devastation, Control & Cyber disruption
  targetLoc.devastation = clamp(targetLoc.devastation + def.devastationAdded * mult, 0, 100);
  targetLoc.control = clamp(targetLoc.control + def.controlDelta * mult, 0, 100);
  if (strikeType === 'cyber_strike') {
    targetCountry.stability = clamp(targetCountry.stability - 4 * mult, -100, 100);
  }

  // Antagonism & war score contribution
  if (def.antagonismAdded > 0) {
    attacker.antagonism = clamp(attacker.antagonism + def.antagonismAdded, 0, 100);
    targetCountry.relations[attackerId] = clamp((targetCountry.relations[attackerId] ?? 0) - 15, -200, 200);
  }
  const war = getSharedWar(state, attackerId, targetCountryId);
  if (war) {
    const atkIsWarAtk = war.attackers.includes(attackerId);
    war.battleScore = clamp(war.battleScore + (atkIsWarAtk ? 1.5 : -1.5), -40, 40);
    if (atkIsWarAtk) war.defenderCasualties += casualties;
    else war.attackerCasualties += casualties;
  }

  const evt: MilitaryStrikeEvent = {
    id: makeId(state, 'stk'),
    strikeType,
    attackerId,
    targetLocationId: targetLoc.id,
    x: targetLoc.centroid[0],
    z: targetLoc.centroid[1],
    dayCount: state.dayCount,
    casualties,
    fortDamage: actualFortDmg,
  };
  if (!state.strikeEvents) state.strikeEvents = [];
  state.strikeEvents.push(evt);
  if (state.strikeEvents.length > 36) {
    state.strikeEvents = state.strikeEvents.slice(-36);
  }

  if (attackerId === state.playerCountryId || targetCountryId === state.playerCountryId) {
    pushNotification(state, {
      title: `${def.name}: ${targetLoc.name}`,
      body: `${attacker.name} struck ${targetLoc.name} (${casualties.toLocaleString()} casualties, Control ${def.controlDelta * mult}%${actualFortDmg > 0 ? `, -${actualFortDmg} Fort` : ''}).`,
      severity: attackerId === state.playerCountryId ? 'good' : 'warning',
      locationId: targetLoc.id,
      countryId: targetCountryId,
    });
  }

  return { ok: true, message: `Executed ${def.name} on ${targetLoc.name}!`, soundHint: 'battle' };
}

function isSameLandmass(state: GameState, startId: string, targetId: string): boolean {
  if (startId === targetId) return true;
  const start = state.locations[startId];
  const goal = state.locations[targetId];
  if (!start || !goal || start.isSea || goal.isSea) return false;
  const visited = new Set<string>([startId]);
  const queue: string[] = [startId];
  while (queue.length > 0) {
    const curId = queue.shift()!;
    if (curId === targetId) return true;
    const cur = state.locations[curId];
    if (!cur) continue;
    for (const nextId of cur.adjacentIds) {
      if (visited.has(nextId) || cur.seaAdjacentIds.includes(nextId)) continue;
      const next = state.locations[nextId];
      if (next && !next.isSea) {
        visited.add(nextId);
        queue.push(nextId);
      }
    }
  }
  return false;
}

function findNearestCoastalOnLandmass(
  state: GameState,
  originId: string,
  countryId: string,
  requireAccess: boolean,
): Location | null {
  const origin = state.locations[originId];
  if (!origin || origin.isSea) return null;
  if (origin.isCoastal && origin.seaAdjacentIds.length > 0) return origin;

  const visited = new Set<string>([originId]);
  const queue: string[] = [originId];
  while (queue.length > 0) {
    const curId = queue.shift()!;
    const cur = state.locations[curId];
    if (!cur) continue;
    if (cur.isCoastal && cur.seaAdjacentIds.length > 0) {
      return cur;
    }
    for (const nextId of cur.adjacentIds) {
      if (visited.has(nextId) || cur.seaAdjacentIds.includes(nextId)) continue;
      const next = state.locations[nextId];
      if (!next || next.isSea) continue;
      if (
        requireAccess &&
        !hasMilitaryAccessTo(state, countryId, next.ownerId) &&
        !hasMilitaryAccessTo(state, countryId, next.controllerId)
      ) {
        continue;
      }
      visited.add(nextId);
      queue.push(nextId);
    }
  }
  return null;
}

function findNearestAvailableTransportNavy(
  state: GameState,
  countryId: string,
  referenceLoc: Location,
): Navy | null {
  let best: Navy | null = null;
  let bestDist = Infinity;
  for (const navy of Object.values(state.navies)) {
    if (navy.ownerId !== countryId || navy.embarkedArmyId) continue;
    const cap = navy.ships.reduce(
      (s, g) => s + g.count * SHIP_STATS[g.type].transportSlots,
      0,
    );
    if (cap <= 0) continue;
    const nLoc = state.locations[navy.locationId];
    const dist = nLoc ? getDistanceSq(nLoc, referenceLoc) : Infinity;
    if (dist < bestDist) {
      bestDist = dist;
      best = navy;
    }
  }
  return best;
}

export function orderMoveArmy(
  state: GameState,
  countryId: string,
  armyId: string,
  targetLocationId: string,
): SystemCommandResult {
  const army = state.armies[armyId];
  if (!army || army.ownerId !== countryId) {
    return { ok: false, message: 'Army not found.' };
  }
  if (army.inBattleId || army.isRetreating) {
    return { ok: false, message: 'Army cannot change orders while in battle or retreating.' };
  }
  if (army.locationId === targetLocationId) {
    army.targetPath = [];
    army.moveProgress = 0;
    return { ok: true, message: 'Army halted.' };
  }

  const target = state.locations[targetLocationId];
  if (!target) return { ok: false, message: 'Invalid destination.' };
  if (target.isSea) {
    return {
      ok: false,
      message: 'Armies cannot march directly into open sea — target a coastal land location with Transport Ships.',
    };
  }

  // 1. Try pure land A* first (never crosses water)
  const path = findLandPath(state, army.locationId, targetLocationId, countryId);
  if (path.length > 0) {
    cleanupArmySiege(state, army);
    army.targetPath = path;
    army.moveProgress = 0;
    return { ok: true, message: `${army.name} marching to ${target.name}.`, soundHint: 'march' };
  }

  // 2. Check if blocked by neutral borders on the same landmass vs separated by water
  if (isSameLandmass(state, army.locationId, targetLocationId)) {
    return {
      ok: false,
      message: `No land access to ${target.name} — request Military Access or Declare War to cross foreign borders.`,
    };
  }

  // 3. Separated by water! STRICT SEA CROSSING: requires a friendly Navy with Transport Ships AND landing access/war!
  const curLoc = state.locations[army.locationId];
  if (!curLoc || curLoc.isSea) {
    return { ok: false, message: 'Army is already at sea.' };
  }

  const transportNavy = findNearestAvailableTransportNavy(state, countryId, curLoc);
  if (!transportNavy) {
    return {
      ok: false,
      message: `Cannot cross water to ${target.name} without Transport Ships! Build or assign Transport Ships (Cogs) at a coastal port to ferry armies overseas.`,
    };
  }

  if (
    !hasMilitaryAccessTo(state, countryId, target.ownerId) &&
    !hasMilitaryAccessTo(state, countryId, target.controllerId)
  ) {
    return {
      ok: false,
      message: `No access to land in ${target.name} — Declare War or secure Military Access first.`,
    };
  }

  const embarkLoc = findNearestCoastalOnLandmass(state, army.locationId, countryId, true);
  const landingLoc = findNearestCoastalOnLandmass(state, targetLocationId, countryId, true);
  if (!embarkLoc || !landingLoc) {
    return {
      ok: false,
      message: `No accessible coastal port available to ferry ${army.name} across to ${target.name}.`,
    };
  }
  if (
    !hasMilitaryAccessTo(state, countryId, landingLoc.ownerId) &&
    !hasMilitaryAccessTo(state, countryId, landingLoc.controllerId)
  ) {
    return {
      ok: false,
      message: `No access to land in ${landingLoc.name} — Declare War or secure Military Access first.`,
    };
  }

  // Verify sea route exists between embarkation coast and landing coast
  const embarkSeaId = embarkLoc.seaAdjacentIds[0] ?? embarkLoc.id;
  const crossingPath = findSeaPath(state, embarkSeaId, landingLoc.id);
  if (crossingPath.length === 0) {
    return {
      ok: false,
      message: `No navigable sea lane connects ${embarkLoc.name} to ${landingLoc.name}.`,
    };
  }

  // If army is on a coastal tile (or embarkLoc), immediately embark onto the transport navy
  // and route the navy across sea zones (moving from its current sea zone if needed)!
  if (curLoc.isCoastal) {
    const approachPath =
      transportNavy.locationId === embarkSeaId || transportNavy.locationId === embarkLoc.id
        ? []
        : findSeaPath(state, transportNavy.locationId, embarkSeaId);
    const fullSeaPath = [...approachPath, ...crossingPath];
    if (fullSeaPath.length === 0) {
      return { ok: false, message: `${transportNavy.name} cannot reach ${landingLoc.name} by sea.` };
    }
    transportNavy.embarkedArmyId = army.id;
    transportNavy.mission = 'transport';
    transportNavy.targetPath = fullSeaPath;
    transportNavy.moveProgress = 0;
    // Keep final inland target queued on army so it marches inland after landing if target wasn't coastal
    army.targetPath =
      landingLoc.id === targetLocationId ? [landingLoc.id] : [landingLoc.id, targetLocationId];
    army.moveProgress = 0;
    cleanupArmySiege(state, army);
    return {
      ok: true,
      message: `${army.name} embarked on ${transportNavy.name} to sail across to ${landingLoc.name}!`,
      soundHint: 'march',
    };
  }

  // Army is inland: march army to nearest coastal embarkation port AND summon the transport fleet there
  const toPortPath = findLandPath(state, army.locationId, embarkLoc.id, countryId);
  if (toPortPath.length === 0) {
    return {
      ok: false,
      message: `${army.name} cannot reach a friendly coastal port to board Transport Ships.`,
    };
  }
  cleanupArmySiege(state, army);
  army.targetPath = toPortPath;
  army.moveProgress = 0;

  if (transportNavy.locationId !== embarkSeaId) {
    const fleetToPort = findSeaPath(state, transportNavy.locationId, embarkSeaId);
    if (fleetToPort.length > 0) {
      transportNavy.targetPath = fleetToPort;
      transportNavy.mission = 'transport';
      transportNavy.moveProgress = 0;
    }
  }
  return {
    ok: true,
    message: `${army.name} marching to port ${embarkLoc.name} to board ${transportNavy.name} for overseas crossing to ${target.name}.`,
    soundHint: 'march',
  };
}

export function mergeArmiesAtLocation(
  state: GameState,
  countryId: string,
  locationId: string,
): SystemCommandResult {
  const candidates = Object.values(state.armies).filter(
    (a) =>
      a.ownerId === countryId &&
      a.locationId === locationId &&
      !a.inBattleId &&
      !a.isRetreating,
  );
  if (candidates.length < 2) {
    return { ok: false, message: 'Need at least two friendly armies in this location to merge.' };
  }

  const primary = candidates[0]!;
  for (let i = 1; i < candidates.length; i++) {
    const other = candidates[i]!;
    primary.regiments.push(...other.regiments);
    primary.foodSupply += other.foodSupply;
    if (other.generalSkill > primary.generalSkill && other.generalName) {
      primary.generalName = other.generalName;
      primary.generalSkill = other.generalSkill;
    }
    cleanupArmySiege(state, other);
    delete state.armies[other.id];
  }
  recomputeArmyStats(primary);
  return { ok: true, message: `Merged ${candidates.length} armies into ${primary.name}.`, soundHint: 'click' };
}

export function splitArmy(
  state: GameState,
  countryId: string,
  armyId: string,
): SystemCommandResult {
  const army = state.armies[armyId];
  if (!army || army.ownerId !== countryId || army.inBattleId || army.isRetreating) {
    return { ok: false, message: 'Cannot split this army right now.' };
  }
  if (army.regiments.length < 2) {
    return { ok: false, message: 'Army needs at least 2 regiments to split.' };
  }

  const half = Math.ceil(army.regiments.length / 2);
  const splitRegs = army.regiments.splice(half);
  const halfFood = Math.round(army.foodSupply / 2);
  army.foodSupply -= halfFood;

  const second: Army = {
    id: makeId(state, 'army'),
    name: `${army.name} II`,
    ownerId: countryId,
    locationId: army.locationId,
    targetPath: [],
    moveProgress: 0,
    regiments: splitRegs,
    morale: army.morale,
    maxMorale: army.maxMorale,
    foodSupply: halfFood,
    maxFood: army.maxFood,
    isRaisedLevy: splitRegs.every((r) => r.category === 'levy'),
    isRetreating: false,
    generalName: null,
    generalSkill: 20,
    inBattleId: null,
    siegingLocationId: null,
  };
  recomputeArmyStats(army);
  recomputeArmyStats(second);
  state.armies[second.id] = second;

  return { ok: true, message: `Split ${army.name} into two armies.`, soundHint: 'click' };
}

export function orderMoveNavy(
  state: GameState,
  countryId: string,
  navyId: string,
  targetLocationId: string,
): SystemCommandResult {
  const navy = state.navies[navyId];
  if (!navy || navy.ownerId !== countryId) {
    return { ok: false, message: 'Fleet not found.' };
  }
  const path = findSeaPath(state, navy.locationId, targetLocationId);
  if (path.length === 0) {
    return { ok: false, message: 'No navigable sea route to that location.' };
  }
  navy.targetPath = path;
  navy.moveProgress = 0;
  return { ok: true, message: `${navy.name} setting sail.`, soundHint: 'march' };
}

export function setNavyMission(
  state: GameState,
  countryId: string,
  navyId: string,
  mission: NavalMission,
): SystemCommandResult {
  const navy = state.navies[navyId];
  if (!navy || navy.ownerId !== countryId) {
    return { ok: false, message: 'Fleet not found.' };
  }
  navy.mission = mission;
  return { ok: true, message: `${navy.name} assigned to ${mission.replace('_', ' ')}.`, soundHint: 'click' };
}

// ----------------------------------------------------------------------------
// EU5 Tactical Battles (Frontage, Flanks, Bombardment -> Engagement, Retreat)
// ----------------------------------------------------------------------------

function computeArmyCombatValues(state: GameState, army: Army) {
  const discipline = 1 + getCountryModifierSum(state, army.ownerId, 'discipline');
  const cavBonus = 1 + getCountryModifierSum(state, army.ownerId, 'cavalryPower');
  const country = state.countries[army.ownerId];
  const rulerMil = (country?.ruler.mil ?? 50) / 200; // 0..0.5

  let inf = 0;
  let cav = 0;
  let art = 0;
  let atkPower = 0;
  let defPower = 0;
  let bombardPower = 0;

  for (const reg of army.regiments) {
    if (reg.strength <= 0) continue;
    const stats = UNIT_STATS[reg.unitType];
    const catMult =
      reg.category === 'regular' ? 1.15 : reg.category === 'mercenary' ? 1.1 : 0.85;
    const expMult = 1 + reg.experience / 250;
    const scale = (reg.strength / 1000) * catMult * expMult * discipline *
      (0.55 + 0.45 * (army.supplyRatio ?? 1));

    if (reg.unitType === 'infantry') inf += reg.strength;
    else if (reg.unitType === 'cavalry') cav += reg.strength;
    else art += reg.strength;

    const typeMult = reg.unitType === 'cavalry' ? cavBonus : 1;
    atkPower += stats.attack * scale * typeMult;
    defPower += stats.defense * scale;
    bombardPower += stats.bombardment * scale;
  }

  const docDef = MILITARY_DOCTRINES[country?.militaryDoctrine ?? 'combined_arms'];
  const planMult = 1 + (army.planningBonus ?? 0) * 0.0025 + (army.order === 'spearhead' ? 0.1 : army.order === 'frontline_attack' ? 0.06 : 0);
  const entrenchMult = 1 + (army.entrenchment ?? 0) * 0.003;

  return {
    total: inf + cav + art,
    inf,
    cav,
    art,
    atkPower: atkPower * (1 + rulerMil * 0.25 + (docDef?.attackBonus ?? 0)) * planMult,
    defPower: defPower * (1 + (docDef?.defenseBonus ?? 0)) * entrenchMult,
    bombardPower,
    generalBonus: Math.floor(army.generalSkill / 25), // 0..4 dice bonus
  };
}

function buildFlanks(
  atkTotal: number,
  defTotal: number,
  atkMorale: number,
  defMorale: number,
  frontageCap: number,
): Battle['flanks'] {
  const frontageMen = frontageCap * 400; // e.g. 30 frontage = 12,000 front-line men
  const atkFront = Math.min(atkTotal, frontageMen);
  const defFront = Math.min(defTotal, frontageMen);
  const atkRes = Math.max(0, atkTotal - atkFront);
  const defRes = Math.max(0, defTotal - defFront);

  const makeFlank = (aFrac: number, dFrac: number, fFrac: number): BattleFlankState => ({
    attackerStrength: Math.round(atkFront * aFrac),
    defenderStrength: Math.round(defFront * dFrac),
    attackerMorale: atkMorale,
    defenderMorale: defMorale,
    frontageUsed: Math.round(frontageCap * fFrac),
  });

  return {
    left: makeFlank(0.25, 0.25, 0.25),
    center: makeFlank(0.5, 0.5, 0.5),
    right: makeFlank(0.25, 0.25, 0.25),
    reserve: {
      attackerStrength: Math.round(atkRes),
      defenderStrength: Math.round(defRes),
      attackerMorale: atkMorale,
      defenderMorale: defMorale,
      frontageUsed: 0,
    },
  };
}

function startOrJoinBattle(
  state: GameState,
  arrivingArmy: Army,
  loc: Location,
): boolean {
  // Check existing battle at location first
  const existingBattle = Object.values(state.battles).find((b) => b.locationId === loc.id);
  if (existingBattle) {
    const war = state.wars[existingBattle.warId];
    if (!war) return false;
    const isAtkSide =
      arrivingArmy.ownerId === existingBattle.attackerCountryId ||
      areWarAllies(state, arrivingArmy.ownerId, existingBattle.attackerCountryId);
    const isDefSide =
      arrivingArmy.ownerId === existingBattle.defenderCountryId ||
      areWarAllies(state, arrivingArmy.ownerId, existingBattle.defenderCountryId);

    if (isAtkSide && !existingBattle.attackerArmyIds.includes(arrivingArmy.id)) {
      existingBattle.attackerArmyIds.push(arrivingArmy.id);
      arrivingArmy.inBattleId = existingBattle.id;
      arrivingArmy.targetPath = [];
      return true;
    }
    if (isDefSide && !existingBattle.defenderArmyIds.includes(arrivingArmy.id)) {
      existingBattle.defenderArmyIds.push(arrivingArmy.id);
      arrivingArmy.inBattleId = existingBattle.id;
      arrivingArmy.targetPath = [];
      return true;
    }
    return false;
  }

  // Find hostile armies in this location
  const enemies = Object.values(state.armies).filter(
    (a) =>
      a.locationId === loc.id &&
      !a.isRetreating &&
      !a.inBattleId &&
      getArmyStrength(a) > 0 &&
      areAtWar(state, arrivingArmy.ownerId, a.ownerId),
  );
  if (enemies.length === 0) return false;

  const defenderLead = enemies[0]!;
  const war = getSharedWar(state, arrivingArmy.ownerId, defenderLead.ownerId);
  if (!war) return false;

  // Gather all friendly armies already at location
  const friendlies = Object.values(state.armies).filter(
    (a) =>
      a.locationId === loc.id &&
      !a.isRetreating &&
      !a.inBattleId &&
      getArmyStrength(a) > 0 &&
      (a.id === arrivingArmy.id || areWarAllies(state, arrivingArmy.ownerId, a.ownerId)),
  );

  const atkStr = friendlies.reduce((s, a) => s + getArmyStrength(a), 0);
  const defStr = enemies.reduce((s, a) => s + getArmyStrength(a), 0);
  const atkMor = friendlies.reduce((s, a) => s + a.morale, 0) / friendlies.length;
  const defMor = enemies.reduce((s, a) => s + a.morale, 0) / enemies.length;
  const frontage = TERRAIN_COMBAT_MODIFIERS[loc.terrain]?.frontage ?? 26;

  const battleId = makeId(state, 'bat');
  const battle: Battle = {
    id: battleId,
    locationId: loc.id,
    warId: war.id,
    attackerCountryId: arrivingArmy.ownerId,
    defenderCountryId: defenderLead.ownerId,
    attackerArmyIds: friendlies.map((a) => a.id),
    defenderArmyIds: enemies.map((a) => a.id),
    phase: 'bombardment',
    dayCount: 0,
    flanks: buildFlanks(atkStr, defStr, atkMor, defMor, frontage),
    attackerInitialStrength: atkStr,
    defenderInitialStrength: defStr,
    attackerStrength: atkStr,
    defenderStrength: defStr,
    attackerMorale: atkMor,
    defenderMorale: defMor,
    attackerLosses: 0,
    defenderLosses: 0,
    terrain: loc.terrain,
    riverCrossing: loc.riverEdges.length > 0,
    attackerDice: 5,
    defenderDice: 5,
  };

  for (const a of [...friendlies, ...enemies]) {
    a.inBattleId = battleId;
    a.targetPath = [];
    a.moveProgress = 0;
    cleanupArmySiege(state, a);
  }

  state.battles[battleId] = battle;
  return true;
}

function tickBattlesDaily(state: GameState): SoundHint | undefined {
  let soundHint: SoundHint | undefined;
  const battleIds = Object.keys(state.battles);

  for (const battleId of battleIds) {
    const battle = state.battles[battleId];
    if (!battle) continue;

    const loc = state.locations[battle.locationId];
    if (!loc) {
      delete state.battles[battleId];
      continue;
    }

    const atkArmies = battle.attackerArmyIds
      .map((id) => state.armies[id])
      .filter((a): a is Army => Boolean(a));
    const defArmies = battle.defenderArmyIds
      .map((id) => state.armies[id])
      .filter((a): a is Army => Boolean(a));

    if (atkArmies.length === 0 || defArmies.length === 0) {
      finishBattle(state, battle, atkArmies.length > 0 ? 'attacker' : 'defender');
      continue;
    }

    battle.dayCount += 1;
    // Days 1..3: Bombardment phase (artillery & skirmishers); Day 4+: Engagement phase
    battle.phase = battle.dayCount <= 3 ? 'bombardment' : 'engagement';

    // Roll new dice every 3 days
    if (battle.dayCount % 3 === 1) {
      battle.attackerDice = randInt(state, 1, 9);
      battle.defenderDice = randInt(state, 1, 9);
    }

    const terrainMod = TERRAIN_COMBAT_MODIFIERS[loc.terrain] ?? {
      defenderDice: 0,
      frontage: 26,
      moveCost: 1,
      proximityCost: 10,
    };

    const atkStats = atkArmies.map((a) => computeArmyCombatValues(state, a));
    const defStats = defArmies.map((a) => computeArmyCombatValues(state, a));

    const atkGeneral = Math.max(...atkStats.map((s) => s.generalBonus), 0);
    const defGeneral = Math.max(...defStats.map((s) => s.generalBonus), 0);
    const riverPenalty = battle.riverCrossing ? 1 : 0;

    const effAtkDice = Math.max(1, battle.attackerDice + atkGeneral - terrainMod.defenderDice - riverPenalty);
    const effDefDice = Math.max(1, battle.defenderDice + defGeneral);

    const totalAtkPower = atkStats.reduce(
      (s, x) => s + (battle.phase === 'bombardment' ? x.bombardPower + x.atkPower * 0.15 : x.atkPower),
      0,
    );
    const totalDefPower = defStats.reduce(
      (s, x) => s + (battle.phase === 'bombardment' ? x.bombardPower + x.atkPower * 0.15 : x.atkPower),
      0,
    );

    const frontageCapMen = terrainMod.frontage * 400;
    const atkActive = Math.min(battle.attackerStrength, frontageCapMen);
    const defActive = Math.min(battle.defenderStrength, frontageCapMen);

    // Flank advantage if one side overlaps the other's line
    const atkFlankMult = atkActive > defActive * 1.2 ? 1.18 : 1.0;
    const defFlankMult = defActive > atkActive * 1.2 ? 1.18 : 1.0;

    const phaseDamageScale = battle.phase === 'bombardment' ? 0.45 : 1.0;
    const defDailyLosses = Math.max(
      12,
      Math.round((totalAtkPower * (0.6 + effAtkDice * 0.14) * atkFlankMult * phaseDamageScale) * 2.4),
    );
    const atkDailyLosses = Math.max(
      12,
      Math.round((totalDefPower * (0.6 + effDefDice * 0.14) * defFlankMult * phaseDamageScale) * 2.4),
    );

    // Distribute casualties and morale shock across armies & regiments
    const actualAtkLoss = distributeSideCasualties(state, atkArmies, atkDailyLosses, 0.12 + effDefDice * 0.032);
    const actualDefLoss = distributeSideCasualties(state, defArmies, defDailyLosses, 0.12 + effAtkDice * 0.032);

    battle.attackerLosses += actualAtkLoss;
    battle.defenderLosses += actualDefLoss;

    const war = state.wars[battle.warId];
    if (war) {
      if (war.attackers.includes(battle.attackerCountryId)) {
        war.attackerCasualties += actualAtkLoss;
        war.defenderCasualties += actualDefLoss;
      } else {
        war.defenderCasualties += actualAtkLoss;
        war.attackerCasualties += actualDefLoss;
      }
    }

    battle.attackerStrength = atkArmies.reduce((s, a) => s + getArmyStrength(a), 0);
    battle.defenderStrength = defArmies.reduce((s, a) => s + getArmyStrength(a), 0);
    battle.attackerMorale = atkArmies.reduce((s, a) => s + a.morale, 0) / atkArmies.length;
    battle.defenderMorale = defArmies.reduce((s, a) => s + a.morale, 0) / defArmies.length;

    battle.flanks = buildFlanks(
      battle.attackerStrength,
      battle.defenderStrength,
      battle.attackerMorale,
      battle.defenderMorale,
      terrainMod.frontage,
    );

    if (
      battle.attackerCountryId === state.playerCountryId ||
      battle.defenderCountryId === state.playerCountryId
    ) {
      soundHint = 'battle';
    }

    // Check victory / morale break
    if (battle.attackerStrength <= 0 || battle.attackerMorale <= 0.12) {
      finishBattle(state, battle, 'defender');
    } else if (battle.defenderStrength <= 0 || battle.defenderMorale <= 0.12) {
      finishBattle(state, battle, 'attacker');
    }
  }

  return soundHint;
}

function distributeSideCasualties(
  state: GameState,
  armies: Army[],
  totalLoss: number,
  moraleDamage: number,
): number {
  const totalStr = Math.max(1, armies.reduce((s, a) => s + getArmyStrength(a), 0));
  let actualTotal = 0;

  for (const army of armies) {
    const share = getArmyStrength(army) / totalStr;
    const armyLoss = totalLoss * share;
    const activeRegs = army.regiments.filter((r) => r.strength > 0);
    if (activeRegs.length === 0) continue;

    const perReg = armyLoss / activeRegs.length;
    for (const reg of activeRegs) {
      actualTotal += applyRegimentCasualties(state, reg, perReg);
      reg.morale = Math.max(0, reg.morale - moraleDamage * (0.85 + nextRandom(state) * 0.3));
      reg.experience = clamp(reg.experience + 0.35, 0, 100);
    }
    army.regiments = army.regiments.filter((r) => r.strength > 0);
    recomputeArmyStats(army);
  }
  return actualTotal;
}

function finishBattle(
  state: GameState,
  battle: Battle,
  winner: 'attacker' | 'defender',
): void {
  const loc = state.locations[battle.locationId];
  const winIds = winner === 'attacker' ? battle.attackerArmyIds : battle.defenderArmyIds;
  const loseIds = winner === 'attacker' ? battle.defenderArmyIds : battle.attackerArmyIds;

  const winnerCountryId = winner === 'attacker' ? battle.attackerCountryId : battle.defenderCountryId;
  const loserCountryId = winner === 'attacker' ? battle.defenderCountryId : battle.attackerCountryId;

  // Award battle war score, prestige, army tradition
  const war = state.wars[battle.warId];
  const scale = clamp((battle.attackerLosses + battle.defenderLosses) / 1400, 1, 14);
  if (war) {
    const winnerIsWarAttacker = war.attackers.includes(winnerCountryId);
    war.battleScore = clamp(
      war.battleScore + (winnerIsWarAttacker ? scale : -scale),
      -40,
      40,
    );
  }

  const winCountry = state.countries[winnerCountryId];
  const loseCountry = state.countries[loserCountryId];
  if (winCountry) {
    winCountry.prestige = clamp(winCountry.prestige + scale * 0.5, -100, 100);
    winCountry.armyTradition = clamp(winCountry.armyTradition + 1.5, 0, 100);
  }
  if (loseCountry) {
    loseCountry.prestige = clamp(loseCountry.prestige - scale * 0.4, -100, 100);
    loseCountry.warExhaustion = clamp(loseCountry.warExhaustion + 0.6, 0, 20);
  }

  // Devastate battle location slightly
  if (loc) {
    loc.devastation = clamp(loc.devastation + 6, 0, 100);
  }

  // Release winners
  for (const id of winIds) {
    const a = state.armies[id];
    if (!a) continue;
    a.inBattleId = null;
    if (getArmyStrength(a) <= 0) {
      delete state.armies[id];
    }
  }

  // Shattered retreat for losers (or stackwipe if shattered under 150 men)
  for (const id of loseIds) {
    const a = state.armies[id];
    if (!a) continue;
    a.inBattleId = null;
    if (getArmyStrength(a) < 120) {
      // Stackwipe remaining levies properly
      for (const r of a.regiments) {
        applyRegimentCasualties(state, r, r.strength);
      }
      delete state.armies[id];
      continue;
    }

    a.isRetreating = true;
    const retreatTarget = findRetreatLocation(state, a.ownerId, a.locationId);
    if (retreatTarget && retreatTarget !== a.locationId) {
      const path = findLandPath(state, a.locationId, retreatTarget, a.ownerId, true);
      a.targetPath = path.slice(0, 4); // Shatter up to 4 hops back
      a.moveProgress = 0;
    } else {
      a.isRetreating = false;
    }
  }

  if (
    winnerCountryId === state.playerCountryId ||
    loserCountryId === state.playerCountryId
  ) {
    const playerWon = winnerCountryId === state.playerCountryId;
    pushNotification(state, {
      title: playerWon ? `Victory at ${loc?.name ?? 'Battle'}!` : `Defeat at ${loc?.name ?? 'Battle'}`,
      body: `Losses — Attacker: ${battle.attackerLosses.toLocaleString()}, Defender: ${battle.defenderLosses.toLocaleString()}.`,
      severity: playerWon ? 'good' : 'danger',
      locationId: battle.locationId,
    });
  }

  delete state.battles[battle.id];
}

function findRetreatLocation(
  state: GameState,
  countryId: string,
  fromLocId: string,
): string | null {
  const country = state.countries[countryId];
  if (country) {
    const cap = state.locations[country.capitalLocationId];
    if (cap && cap.controllerId === countryId && cap.id !== fromLocId) {
      return cap.id;
    }
  }
  const owned = getOwnedLocations(state, countryId).filter(
    (l) => l.controllerId === countryId && l.id !== fromLocId,
  );
  return owned[0]?.id ?? null;
}

// ----------------------------------------------------------------------------
// Sieges & Occupation
// ----------------------------------------------------------------------------

function cleanupArmySiege(state: GameState, army: Army): void {
  if (!army.siegingLocationId) return;
  const siege = Object.values(state.sieges).find((s) => s.locationId === army.siegingLocationId);
  if (siege) {
    siege.armyIds = siege.armyIds.filter((id) => id !== army.id);
    if (siege.armyIds.length === 0) {
      delete state.sieges[siege.id];
    }
  }
  army.siegingLocationId = null;
}

function checkStartSiegeOrOccupy(state: GameState, army: Army): void {
  if (army.inBattleId || army.isRetreating || army.targetPath.length > 0) return;
  const loc = state.locations[army.locationId];
  if (!loc || loc.isSea) return;

  const controller = loc.controllerId ?? loc.ownerId;
  if (!controller || !areAtWar(state, army.ownerId, controller)) return;

  const war = getSharedWar(state, army.ownerId, controller);
  if (!war) return;

  // Unfortified location occupies quickly via a short 10-day skirmish siege
  const existing = Object.values(state.sieges).find((s) => s.locationId === loc.id);
  if (existing) {
    if (!existing.armyIds.includes(army.id)) {
      existing.armyIds.push(army.id);
    }
    army.siegingLocationId = loc.id;
    return;
  }

  const siegeId = makeId(state, 'sge');
  const siege: Siege = {
    id: siegeId,
    locationId: loc.id,
    warId: war.id,
    besiegerCountryId: army.ownerId,
    defenderCountryId: controller,
    armyIds: [army.id],
    fortLevel: loc.fortLevel,
    progress: 0,
    phaseDays: 0,
    breach: 0,
    garrison: loc.fortLevel > 0 ? Math.max(200, loc.garrison) : 0,
    maxGarrison: loc.fortLevel > 0 ? Math.max(200, loc.maxGarrison) : 0,
    artilleryBonus: 0,
    blockaded: false,
    supplyStatus: 'supplied',
  };
  state.sieges[siegeId] = siege;
  army.siegingLocationId = loc.id;
}

function tickSiegesDaily(state: GameState): void {
  const siegeIds = Object.keys(state.sieges);

  for (const siegeId of siegeIds) {
    const siege = state.sieges[siegeId];
    if (!siege) continue;

    const loc = state.locations[siege.locationId];
    const war = state.wars[siege.warId];
    if (!loc || !war || loc.controllerId === siege.besiegerCountryId) {
      delete state.sieges[siegeId];
      continue;
    }

    // Filter valid besieging armies still present
    siege.armyIds = siege.armyIds.filter((id) => {
      const a = state.armies[id];
      return Boolean(a && a.locationId === loc.id && !a.inBattleId && getArmyStrength(a) > 0);
    });
    if (siege.armyIds.length === 0) {
      delete state.sieges[siegeId];
      continue;
    }

    const totalBesiegers = siege.armyIds.reduce(
      (s, id) => s + getArmyStrength(state.armies[id]!),
      0,
    );
    const minRequired = siege.fortLevel > 0 ? siege.fortLevel * 1000 : 150;
    if (totalBesiegers < minRequired) {
      continue; // Too few troops to advance siege
    }

    // Artillery / heavy armor / air / mech siege bonus
    let artStrength = 0;
    for (const id of siege.armyIds) {
      const a = state.armies[id]!;
      for (const r of a.regiments) {
        if (
          r.unitType === 'artillery' ||
          r.unitType === 'tank' ||
          r.unitType === 'aircraft' ||
          r.unitType === 'mech'
        ) {
          artStrength += r.strength;
        }
      }
    }
    siege.artilleryBonus = Math.min(5, Math.floor(artStrength / 300));

    // Check coastal blockade & modern Carrier/Destroyer coastal air-wing bombardment
    let navalBombardBonus = 0;
    const blockadingNavies = loc.isCoastal
      ? Object.values(state.navies).filter(
          (n) =>
            (n.ownerId === siege.besiegerCountryId ||
              areWarAllies(state, n.ownerId, siege.besiegerCountryId)) &&
            loc.seaAdjacentIds.includes(n.locationId) &&
            getNavyShipCount(n) > 0,
        )
      : [];
    siege.blockaded = blockadingNavies.length > 0;
    for (const n of blockadingNavies) {
      for (const g of n.ships) {
        if (g.type === 'carrier') navalBombardBonus += g.count * 2;
        else if (g.type === 'destroyer') navalBombardBonus += g.count;
      }
    }
    siege.artilleryBonus = Math.min(8, siege.artilleryBonus + Math.min(4, navalBombardBonus));

    // Unfortified locations occupy in ~10 days
    if (siege.fortLevel <= 0) {
      siege.progress = clamp(siege.progress + 11, 0, 100);
      if (siege.progress >= 100) {
        completeOccupation(state, siege, loc);
      }
      continue;
    }

    // Fortified siege phase ticks every 18 days (modified by siege ability & fort defense)
    const siegeAbility = getCountryModifierSum(state, siege.besiegerCountryId, 'siegeAbility');
    const fortDefense = getCountryModifierSum(state, siege.defenderCountryId, 'fortDefense');
    const phaseLength = Math.max(8, Math.round(18 * (1 + fortDefense - siegeAbility)));

    siege.phaseDays += 1;
    if (siege.phaseDays >= phaseLength) {
      siege.phaseDays = 0;
      const roll = randInt(state, 1, 14);
      const blockadeMod = loc.isCoastal ? (siege.blockaded ? 2 : -1) : 0;
      const totalRoll = roll + siege.artilleryBonus + siege.breach + blockadeMod - siege.fortLevel;

      if (roll >= 13 && siege.breach < 3) {
        siege.breach += 1;
      }
      if (totalRoll >= 12) {
        siege.progress += 28;
        siege.supplyStatus = 'starving';
        siege.garrison = Math.max(0, siege.garrison - 180);
      } else if (totalRoll >= 7) {
        siege.progress += 18;
        siege.supplyStatus = 'short';
        siege.garrison = Math.max(0, siege.garrison - 90);
      } else if (totalRoll >= 4) {
        siege.progress += 10;
      } else {
        // Defender sortie / disease in camp
        const campLoss = Math.round(totalBesiegers * 0.015);
        const lead = state.armies[siege.armyIds[0]!];
        if (lead && lead.regiments[0]) {
          applyRegimentCasualties(state, lead.regiments[0], campLoss);
        }
      }

      siege.progress = clamp(siege.progress, 0, 100);
      loc.devastation = clamp(loc.devastation + 2, 0, 100);

      if (siege.progress >= 100 || siege.garrison <= 0) {
        completeOccupation(state, siege, loc);
      }
    }
  }
}

function completeOccupation(state: GameState, siege: Siege, loc: Location): void {
  const prevController = loc.controllerId;
  loc.controllerId = siege.besiegerCountryId;
  loc.garrison = loc.fortLevel > 0 ? Math.min(loc.maxGarrison, 150) : 0;
  loc.devastation = clamp(loc.devastation + 5, 0, 100);

  for (const id of siege.armyIds) {
    const a = state.armies[id];
    if (a) a.siegingLocationId = null;
  }

  if (
    siege.besiegerCountryId === state.playerCountryId ||
    prevController === state.playerCountryId ||
    loc.ownerId === state.playerCountryId
  ) {
    const won = siege.besiegerCountryId === state.playerCountryId;
    pushNotification(state, {
      title: won ? `Occupied ${loc.name}!` : `${loc.name} Occupied!`,
      body: won
        ? `Our forces have secured ${loc.name}.`
        : `${state.countries[siege.besiegerCountryId]?.name ?? 'Enemy'} forces captured ${loc.name}.`,
      severity: won ? 'good' : 'warning',
      locationId: loc.id,
    });
  }

  delete state.sieges[siege.id];
}

// ----------------------------------------------------------------------------
// Daily Military & Naval Movement, Food Logistics, Patrols & Naval Combat
// ----------------------------------------------------------------------------

function tickArmiesDaily(state: GameState): void {
  const speedBonusCache = new Map<string, number>();
  // Freeze demand before movement so splitting a stack or changing iteration
  // order cannot create extra capacity. Include units already fighting.
  if (state.date.year >= 1995) {
    const loads = new Map<string, number>();
    for (const army of Object.values(state.armies)) {
      const key = army.ownerId + '/' + army.locationId;
      loads.set(key, (loads.get(key) ?? 0) + supplyDemand(army));
    }
    for (const army of Object.values(state.armies)) {
      const loc = state.locations[army.locationId];
      const c = state.countries[army.ownerId];
      const demand = loads.get(army.ownerId + '/' + army.locationId) ?? 0;
      army.supplyRatio = c && loc && !loc.isSea && demand > 0
        ? Math.min(1, supplyCapacity(loc, c) / demand) : 1;
    }
  }

  for (const army of Object.values(state.armies)) {
    if (army.inBattleId) continue;

    // Skip armies embarked on a navy (navy carries them)
    const carrier = Object.values(state.navies).find((n) => n.embarkedArmyId === army.id);
    if (carrier) {
      army.locationId = carrier.locationId;
      continue;
    }

    // Movement tick + HOI4 entrenchment / planning bonus updates
    const ownerDoc = MILITARY_DOCTRINES[state.countries[army.ownerId]?.militaryDoctrine ?? 'combined_arms'];
    if (army.targetPath.length > 0) {
      army.entrenchment = Math.max(0, (army.entrenchment ?? 0) - 12);
      army.planningBonus = Math.max(0, (army.planningBonus ?? 0) - 1.5);
      const nextLocId = army.targetPath[0]!;
      const nextLoc = state.locations[nextLocId];
      if (!nextLoc) {
        army.targetPath = [];
        army.moveProgress = 0;
      } else {
        let bonus = speedBonusCache.get(army.ownerId);
        if (bonus === undefined) {
          bonus = 1 + getCountryModifierSum(state, army.ownerId, 'movementSpeed') + (ownerDoc?.speedBonus ?? 0);
          speedBonusCache.set(army.ownerId, bonus);
        }

        // Army speed = slowest regiment speed
        let slowest = 1.1;
        for (const r of army.regiments) {
          slowest = Math.min(slowest, UNIT_STATS[r.unitType].speed);
        }

        const terrainCost = TERRAIN_COMBAT_MODIFIERS[nextLoc.terrain]?.moveCost ?? 1.0;
        const roadBonus = 1 + nextLoc.roadLevel * 0.2;
        const spearheadBoost = army.order === 'spearhead' ? 1.14 : 1.0;
        const retreatBoost = army.isRetreating ? 1.45 : 1.0;
        const dailyStep = ((0.6 + 0.4 * (army.supplyRatio ?? 1)) * 0.14 * slowest * bonus * roadBonus * spearheadBoost * retreatBoost) / terrainCost;

        army.moveProgress += dailyStep;
        if (army.moveProgress >= 1.0) {
          army.moveProgress = 0;
          army.locationId = nextLocId;
          army.targetPath.shift();

          // Check battle upon arrival
          if (!army.isRetreating) {
            const fought = startOrJoinBattle(state, army, nextLoc);
            if (fought) continue;
          }

          if (army.targetPath.length === 0) {
            if (army.isRetreating) {
              army.isRetreating = false;
            } else {
              checkStartSiegeOrOccupy(state, army);
            }
          }
        }
      }
    } else if (!army.isRetreating) {
      // Stationary army: build HOI4 entrenchment / planning bonus according to order
      if (army.order === 'entrench_defense' || army.order === 'garrison') {
        army.entrenchment = clamp((army.entrenchment ?? 0) + 3.5 * (ownerDoc?.entrenchRate ?? 1), 0, 100);
      } else if (army.order === 'spearhead' || army.order === 'frontline_attack') {
        army.planningBonus = clamp((army.planningBonus ?? 0) + 3.0 * (army.supplyRatio ?? 1) * (ownerDoc?.planningRate ?? 1), 0, 100);
      } else {
        // Gentle baseline dig-in while holding position
        army.entrenchment = clamp((army.entrenchment ?? 0) + 1.0 * (ownerDoc?.entrenchRate ?? 1), 0, 45);
      }

      // Stationary army: engage enemy if any arrived, or start siege
      const loc = state.locations[army.locationId];
      if (loc && !loc.isSea) {
        if (!startOrJoinBattle(state, army, loc)) {
          checkStartSiegeOrOccupy(state, army);
        }
      }
    }

    // Daily food consumption & supply from friendly locations
    const loc = state.locations[army.locationId];
    if (loc && !loc.isSea) {
      const dailyFoodUse = Math.max(0.2, getArmyStrength(army) / 2500);
      const isFriendlyControlled =
        loc.controllerId === army.ownerId ||
        (loc.controllerId !== null && areWarAllies(state, army.ownerId, loc.controllerId));

      if (isFriendlyControlled) {
        // Draw food from location/province granary
        const prov = state.provinces[loc.provinceId];
        const needed = Math.min(army.maxFood - army.foodSupply, dailyFoodUse * 3);
        if (loc.foodStockpile > needed) {
          loc.foodStockpile -= needed;
          army.foodSupply = Math.min(army.maxFood, army.foodSupply + needed);
        } else if (prov && prov.foodStockpile > needed) {
          prov.foodStockpile -= needed;
          army.foodSupply = Math.min(army.maxFood, army.foodSupply + needed);
        } else {
          army.foodSupply = Math.max(0, army.foodSupply - dailyFoodUse);
        }
      } else {
        // Hostile land: consume carried rations, forage lightly outside winter
        const forage = state.season === 'winter' ? 0.15 : 0.45;
        army.foodSupply = Math.max(0, army.foodSupply - dailyFoodUse * (1 - forage));
      }
    }
  }
}

function tickNaviesDaily(state: GameState): void {
  const navies = Object.values(state.navies);

  for (const navy of navies) {
    if (getNavyShipCount(navy) <= 0) {
      delete state.navies[navy.id];
      continue;
    }

    if (navy.targetPath.length > 0) {
      const nextId = navy.targetPath[0]!;
      const nextLoc = state.locations[nextId];
      if (!nextLoc) {
        navy.targetPath = [];
        navy.moveProgress = 0;
        continue;
      }

      navy.moveProgress += 0.24;
      if (navy.moveProgress >= 1) {
        navy.moveProgress = 0;
        navy.locationId = nextId;
        navy.targetPath.shift();

        // Check naval clash in sea zone
        if (nextLoc.isSea) {
          resolveNavalEncounter(state, navy);
        }

        // Disembark army on arrival at coastal target
        if (navy.targetPath.length === 0 && navy.embarkedArmyId) {
          const army = state.armies[navy.embarkedArmyId];
          if (army && !nextLoc.isSea) {
            const finalTarget =
              army.targetPath.length > 1 ? army.targetPath[army.targetPath.length - 1] : null;
            army.locationId = nextLoc.id;
            army.targetPath = [];
            navy.embarkedArmyId = null;
            navy.mission = 'patrol_maritime';
            // Step fleet back out to sea zone
            if (nextLoc.seaAdjacentIds[0]) {
              navy.locationId = nextLoc.seaAdjacentIds[0];
            }
            if (!startOrJoinBattle(state, army, nextLoc)) {
              if (finalTarget && finalTarget !== nextLoc.id) {
                const inlandPath = findLandPath(state, nextLoc.id, finalTarget, army.ownerId);
                if (inlandPath.length > 0) {
                  army.targetPath = inlandPath;
                } else {
                  checkStartSiegeOrOccupy(state, army);
                }
              } else {
                checkStartSiegeOrOccupy(state, army);
              }
            }
          }
        }
      }
    } else if (navy.mission === 'patrol_maritime') {
      // Boost Maritime Presence on current sea zone and adjacent owned coasts!
      const curLoc = state.locations[navy.locationId];
      if (curLoc) {
        const power = navy.ships.reduce(
          (s, g) => s + g.count * SHIP_STATS[g.type].maritimePower,
          0,
        );
        const mod = 1 + getCountryModifierSum(state, navy.ownerId, 'maritimePresence');
        const gain = clamp((power * mod) / 600, 0.05, 0.9);
        curLoc.maritimePresence = clamp(curLoc.maritimePresence + gain, 0, 100);

        // Spread maritime presence to adjacent coastal owned locations (feeds Control & Trade!)
        for (const adjId of [...curLoc.adjacentIds, ...curLoc.seaAdjacentIds]) {
          const adj = state.locations[adjId];
          if (adj && !adj.isSea && adj.isCoastal && adj.ownerId === navy.ownerId) {
            adj.maritimePresence = clamp(adj.maritimePresence + gain * 1.1, 0, 100);
          }
        }
      }
    }
  }
}

function resolveNavalEncounter(state: GameState, mover: Navy): void {
  const enemy = Object.values(state.navies).find(
    (n) =>
      n.id !== mover.id &&
      n.locationId === mover.locationId &&
      getNavyShipCount(n) > 0 &&
      areAtWar(state, mover.ownerId, n.ownerId),
  );
  if (!enemy) return;

  const powerOf = (navy: Navy) => {
    const mod = 1 + getCountryModifierSum(state, navy.ownerId, 'navalPower');
    return (
      navy.ships.reduce((s, g) => s + g.count * SHIP_STATS[g.type].firepower * (g.hull / 100), 0) *
      mod *
      (0.85 + nextRandom(state) * 0.3)
    );
  };

  const pA = powerOf(mover);
  const pB = powerOf(enemy);
  const dmgToB = pA / Math.max(1, getNavyShipCount(enemy));
  const dmgToA = pB / Math.max(1, getNavyShipCount(mover));

  applyNavalDamage(enemy, dmgToB);
  applyNavalDamage(mover, dmgToA);

  const loser = pA >= pB ? enemy : mover;
  const winner = pA >= pB ? mover : enemy;
  const war = getSharedWar(state, winner.ownerId, loser.ownerId);
  if (war) {
    const winIsAtk = war.attackers.includes(winner.ownerId);
    war.battleScore = clamp(war.battleScore + (winIsAtk ? 2.5 : -2.5), -40, 40);
  }

  // Push loser to an adjacent sea zone
  const loc = state.locations[loser.locationId];
  if (loc && loc.seaAdjacentIds.length > 0) {
    loser.locationId = loc.seaAdjacentIds[0]!;
    loser.targetPath = [];
  }
}

function applyNavalDamage(navy: Navy, dmg: number): void {
  for (const g of navy.ships) {
    g.hull -= dmg * 1.4;
    while (g.hull <= 0 && g.count > 0) {
      g.count -= 1;
      g.hull += 70;
    }
  }
  navy.ships = navy.ships.filter((g) => g.count > 0);
}

// ----------------------------------------------------------------------------
// Public Tick Entrypoints & Command Dispatcher
// ----------------------------------------------------------------------------

export function tickMilitaryDaily(state: GameState): SoundHint | undefined {
  tickArmiesDaily(state);
  const battleSound = tickBattlesDaily(state);
  tickSiegesDaily(state);
  tickNaviesDaily(state);
  return battleSound;
}

export function tickMilitaryMonthly(state: GameState): void {
  // Pre-index locations by owner & sieged locations once in O(L + S) for 175+ country performance!
  const locsByCountry = buildLocationsByCountry(state);
  const siegedLocIds = new Set<string>();
  for (const s of Object.values(state.sieges)) siegedLocIds.add(s.locationId);

  // 1. Update Manpower, Sailors, Available Levies, Garrisons, Maritime Presence decay
  for (const country of Object.values(state.countries)) {
    const owned = locsByCountry.get(country.id) ?? [];
    let soldierPops = 0;
    let coastalPops = 0;
    let coastalCount = 0;
    let availLevies = 0;
    const levyBonus = 1 + getCountryModifierSum(state, country.id, 'levySize');

    for (const loc of owned) {
      const ctrl = 0.25 + 0.75 * (loc.control / 100);
      const levyCtrl = 0.2 + 0.8 * (loc.control / 100);
      const isControlled = loc.controllerId === country.id;
      if (loc.isCoastal) coastalCount++;

      for (const pop of loc.pops) {
        if (pop.popClass === 'soldiers') soldierPops += pop.size * ctrl;
        if (loc.isCoastal && (pop.popClass === 'peasants' || pop.popClass === 'laborers' || pop.popClass === 'burghers')) {
          coastalPops += pop.size * ctrl;
        }
        if (isControlled) {
          const meta = POP_CLASSES[pop.popClass];
          if (meta && meta.levyWeight > 0) {
            const maxMob = Math.floor(pop.size * meta.levyWeight * levyCtrl * levyBonus);
            availLevies += Math.max(0, maxMob - pop.raisedAsLevy);
          }
        }
      }
      // Recover garrison in friendly forts not under siege
      if (loc.fortLevel > 0) {
        loc.maxGarrison = loc.fortLevel * 500;
        if (!siegedLocIds.has(loc.id) && loc.garrison < loc.maxGarrison) {
          loc.garrison = Math.min(loc.maxGarrison, loc.garrison + 45);
        }
      }
      // Natural decay of maritime presence without active patrols
      if (loc.isCoastal) {
        const harborFloor = loc.naturalHarbor * 0.25;
        if (loc.maritimePresence > harborFloor) {
          loc.maritimePresence = Math.max(harborFloor, loc.maritimePresence - 1.5);
        }
      }
    }

    const mpMod = 1 + getCountryModifierSum(state, country.id, 'manpowerModifier');
    country.maxManpower = Math.max(1500, Math.round((1500 + soldierPops * 0.7 + owned.length * 250) * mpMod));
    const monthlyMp = Math.max(40, Math.round(country.maxManpower / 96));
    country.manpower = Math.min(country.maxManpower, country.manpower + monthlyMp);

    country.maxSailors = Math.max(400, Math.round(coastalPops * 0.05 + coastalCount * 160));
    country.sailors = Math.min(country.maxSailors, country.sailors + Math.round(country.maxSailors / 80));

    country.availableLevies = availLevies;
    country.armyTradition = clamp(country.armyTradition - 0.15, 0, 100);
    country.navyTradition = clamp(country.navyTradition - 0.15, 0, 100);
  }

  // 2. Army monthly attrition, morale recovery, regular reinforcement
  for (const armyId of Object.keys(state.armies)) {
    const army = state.armies[armyId];
    if (!army || army.inBattleId) continue;

    const loc = state.locations[army.locationId];
    const country = state.countries[army.ownerId];
    if (!loc || !country) continue;

    // Attrition from starvation, winter in hostile land, or severe disease
    const supply = army.supplyRatio ?? 1;
    let attritionRate = (1 - supply) * 0.045;
    if (army.foodSupply <= 0.5) attritionRate += 0.05;
    if (state.season === 'winter' && loc.controllerId !== army.ownerId) attritionRate += 0.025;
    if (loc.diseaseIntensity > 20) attritionRate += (loc.diseaseIntensity / 100) * 0.03;

    if (attritionRate > 0) {
      for (const reg of army.regiments) {
        applyRegimentCasualties(state, reg, Math.ceil(reg.strength * attritionRate));
      }
      army.regiments = army.regiments.filter((r) => r.strength > 0);
      if (army.regiments.length === 0) {
        cleanupArmySiege(state, army);
        delete state.armies[armyId];
        continue;
      }
    }

    // Morale recovery & reinforcement in friendly territory
    const inFriendly = loc.controllerId === army.ownerId;
    for (const reg of army.regiments) {
      reg.morale = Math.min(reg.maxMorale, reg.morale + reg.maxMorale * (inFriendly ? 0.25 : 0.12));

      if (inFriendly && reg.category !== 'levy' && reg.strength < reg.maxStrength) {
        const need = Math.min(reg.maxStrength - reg.strength,
          Math.floor((country.priority === 'logistics' ? 95 : 65) * supply ** 2));
        if (reg.category === 'mercenary') {
          reg.strength += need;
        } else if (country.manpower >= need) {
          country.manpower -= need;
          reg.strength += need;
        }
      }
    }
    recomputeArmyStats(army);
  }

  // 3. Navy monthly hull repair in owned ports or coastal seas + refresh carrierCount
  const carriersByCountry: Record<string, number> = {};
  for (const navy of Object.values(state.navies)) {
    for (const g of navy.ships) {
      if (g.type === 'carrier') {
        carriersByCountry[navy.ownerId] = (carriersByCountry[navy.ownerId] ?? 0) + g.count;
      }
    }
    const loc = state.locations[navy.locationId];
    const nearFriendlyPort =
      loc &&
      (loc.ownerId === navy.ownerId ||
        loc.seaAdjacentIds.some((id) => state.locations[id]?.ownerId === navy.ownerId));
    if (nearFriendlyPort) {
      for (const g of navy.ships) {
        g.hull = Math.min(100, g.hull + 8);
      }
    }
  }
  for (const country of Object.values(state.countries)) {
    country.carrierCount = carriersByCountry[country.id] ?? 0;
    if (state.date.year >= 1914) {
      ensureModernStarterOrdnance(state, country.id);
    }
  }

  // 4. Prune old nuke & conventional strike VFX events (>45d / >30d) & gently relax DEFCON during peace
  if (state.nukeStrikes && state.nukeStrikes.length > 0) {
    state.nukeStrikes = state.nukeStrikes.filter((s) => state.dayCount - s.dayCount <= 45);
  }
  if (state.strikeEvents && state.strikeEvents.length > 0) {
    state.strikeEvents = state.strikeEvents.filter((s) => state.dayCount - s.dayCount <= 30);
  }
  if (state.defconLevel && state.defconLevel < 5) {
    const anyRecentStrike = (state.nukeStrikes ?? []).some((s) => state.dayCount - s.dayCount <= 30);
    const anyNuclearWar = Object.values(state.wars).some(
      (w) =>
        w.attackers.some((id) => (state.countries[id]?.nuclearStockpile ?? 0) > 0) ||
        w.defenders.some((id) => (state.countries[id]?.nuclearStockpile ?? 0) > 0),
    );
    if (!anyRecentStrike && !anyNuclearWar) {
      state.defconLevel = Math.min(5, state.defconLevel + 1) as DefconLevel;
    } else if (!anyRecentStrike && anyNuclearWar && state.defconLevel < 3) {
      state.defconLevel = Math.min(3, state.defconLevel + 1) as DefconLevel;
    }
  }
}

export function handleMilitaryCommand(
  state: GameState,
  countryId: string,
  cmd: SimCommand,
): SystemCommandResult | null {
  switch (cmd.type) {
    case 'RAISE_LEVIES':
      return raiseLevies(state, countryId, cmd.locationIds);
    case 'DISBAND_LEVIES':
      return disbandLevies(state, countryId);
    case 'RECRUIT_REGULAR':
      return recruitRegular(state, countryId, cmd.locationId, cmd.unitType);
    case 'HIRE_MERCENARIES':
      return hireMercenaries(state, countryId, cmd.locationId);
    case 'BUILD_SHIP':
      return buildShip(state, countryId, cmd.locationId, cmd.shipType);
    case 'MOVE_ARMY':
      return orderMoveArmy(state, countryId, cmd.armyId, cmd.targetLocationId);
    case 'MERGE_ARMIES':
      return mergeArmiesAtLocation(state, countryId, cmd.locationId);
    case 'SPLIT_ARMY':
      return splitArmy(state, countryId, cmd.armyId);
    case 'MOVE_NAVY':
      return orderMoveNavy(state, countryId, cmd.navyId, cmd.targetLocationId);
    case 'SET_NAVY_MISSION':
      return setNavyMission(state, countryId, cmd.navyId, cmd.mission);
    case 'BUILD_NUCLEAR_WARHEAD':
      return buildNuclearWarhead(state, countryId);
    case 'LAUNCH_NUKE':
      return launchNuke(state, countryId, cmd.targetLocationId, cmd.warheadCount ?? 1);
    case 'LAUNCH_MILITARY_STRIKE':
      return launchMilitaryStrike(
        state,
        countryId,
        cmd.strikeType,
        cmd.targetLocationId,
        cmd.intensity ?? 1,
      );
    case 'SET_ARMY_ORDER':
      return setArmyOrder(state, countryId, cmd.armyId, cmd.order);
    case 'SET_MILITARY_DOCTRINE':
      return setMilitaryDoctrine(state, countryId, cmd.doctrine);
    case 'PRODUCE_ORDNANCE':
      return produceOrdnance(state, countryId, cmd.ordnanceType);
    default:
      return null;
  }
}

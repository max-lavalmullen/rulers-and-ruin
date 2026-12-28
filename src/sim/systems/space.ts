// ============================================================================
// Solaris / Space Conquest & AI Singularity System
// - Orbital & Interstellar Fleet Construction, Hyperlane Movement, Space Battles
// - Planetary Colonization & Megastructures (Dyson Rings, Shipyards, Sanctums)
// - AI Singularity Ascension Chain & Total Universal Victory
// ============================================================================

import { SPACE_SHIP_STATS, SPACE_STRUCTURE_COSTS } from '../../shared/constants';
import type {
  CelestialBody,
  GameState,
  SingularityState,
  SpaceBattle,
  SpaceFleet,
  SpaceStructureType,
} from '../../shared/types';
import type {
  SimCommand,
  SingularityDecisionId,
  SpaceShipClass,
} from '../../shared/protocol';
import {
  areAtWar,
  clamp,
  getCountryModifierSum,
  makeId,
  nextRandom,
  pushNotification,
  type SoundHint,
  type SystemCommandResult,
} from './utils';

// ----------------------------------------------------------------------------
// Initialization & Helpers
// ----------------------------------------------------------------------------

export function ensureSpaceState(state: GameState): void {
  if (!state.spaceBodies) state.spaceBodies = {};
  if (!state.spaceFleets) state.spaceFleets = {};
  if (!state.spaceBattles) state.spaceBattles = [];
  if (!state.singularity) {
    state.singularity = {
      unlockedAgi: false,
      stage: 'dormant',
      alignmentScore: 10,
      computePower: 0,
      ascensionProgress: 0,
      victorCountryId: null,
    };
  }
}

export function computeSpaceFleetStrength(fleet: SpaceFleet): number {
  return Math.round(
    fleet.corvettes * SPACE_SHIP_STATS.corvette.strength +
      fleet.cruisers * SPACE_SHIP_STATS.cruiser.strength +
      fleet.dreadnoughts * SPACE_SHIP_STATS.dreadnought.strength +
      fleet.colonyShips * SPACE_SHIP_STATS.colony_ship.strength,
  );
}

export function getSpaceFleetShipCount(fleet: SpaceFleet): number {
  return fleet.corvettes + fleet.cruisers + fleet.dreadnoughts + fleet.colonyShips;
}

export function isSolarSystemUnlocked(state: GameState): boolean {
  return Boolean(state.solarSystemUnlocked || state.spaceUnlocked);
}

export function isInterstellarUnlocked(state: GameState): boolean {
  if (state.interstellarUnlocked !== undefined) {
    return state.interstellarUnlocked;
  }
  return Boolean(state.spaceUnlocked);
}

/**
 * Shortest hyperlane path across CelestialBody.adjacentIds using BFS.
 * Respects Tier 2 interstellar lock when traversing from Solar bodies.
 * Returns ordered bodyIds EXCLUDING startId and INCLUDING targetId.
 */
export function findSpacePath(
  state: GameState,
  startBodyId: string,
  targetBodyId: string,
): string[] {
  if (startBodyId === targetBodyId) return [];
  const bodies = state.spaceBodies;
  if (!bodies || !bodies[startBodyId] || !bodies[targetBodyId]) return [];

  const allowInterstellar = isInterstellarUnlocked(state);
  if (!allowInterstellar && bodies[targetBodyId]!.tier === 'interstellar') {
    return [];
  }

  const queue: string[] = [startBodyId];
  const visited = new Set<string>([startBodyId]);
  const parent = new Map<string, string>();

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === targetBodyId) {
      const path: string[] = [];
      let node: string | undefined = targetBodyId;
      while (node && node !== startBodyId) {
        path.push(node);
        node = parent.get(node);
      }
      path.reverse();
      return path;
    }

    const body = bodies[cur];
    if (!body) continue;
    for (const nextId of body.adjacentIds) {
      const next = bodies[nextId];
      if (!next || visited.has(nextId)) continue;
      if (!allowInterstellar && next.tier === 'interstellar') continue;
      visited.add(nextId);
      parent.set(nextId, cur);
      queue.push(nextId);
    }
  }

  // Fallback direct jump only if target tier is permitted
  if (!allowInterstellar && bodies[targetBodyId]!.tier === 'interstellar') {
    return [];
  }
  return [targetBodyId];
}

function getStarterBodyId(state: GameState, countryId: string): string | null {
  const bodies = state.spaceBodies ?? {};
  const owned = Object.values(bodies).find((b) => b.ownerId === countryId);
  if (owned) return owned.id;
  if (bodies['sol_earth']) return 'sol_earth';
  if (bodies['sol_luna']) return 'sol_luna';
  if (bodies['luna']) return 'luna';
  const firstSolar = Object.values(bodies).find((b) => b.tier === 'solar');
  return firstSolar?.id ?? Object.keys(bodies)[0] ?? null;
}

// ----------------------------------------------------------------------------
// Space Commands
// ----------------------------------------------------------------------------

function ensureStarterSpaceStockpile(state: GameState, countryId: string): void {
  if (!isSolarSystemUnlocked(state)) return;
  const country = state.countries[countryId];
  if (!country) return;
  if (country.modifiers.some((m) => m.id === 'space_starter_grant')) return;
  country.spaceMinerals = Math.max(country.spaceMinerals ?? 0, 350);
  country.spaceEnergy = Math.max(country.spaceEnergy ?? 0, 120);
  country.spaceCompute = Math.max(country.spaceCompute ?? 0, 40);
  country.modifiers.push({
    id: 'space_starter_grant',
    name: 'Orbital Launch Stockpile',
    source: 'Space Program',
    effects: {},
  });
}

export function buildSpaceFleet(
  state: GameState,
  countryId: string,
  bodyId: string,
  shipClass: SpaceShipClass,
  count = 1,
): SystemCommandResult {
  ensureSpaceState(state);
  const country = state.countries[countryId];
  if (!country) return { ok: false, message: 'Country not found.' };

  if (!isSolarSystemUnlocked(state)) {
    return {
      ok: false,
      message:
        'Solar System launches are locked. Research Reusable Rockets (Starbase) to begin orbital missions!',
    };
  }

  const bodies = state.spaceBodies!;
  const targetBody =
    bodies[bodyId] ??
    (getStarterBodyId(state, countryId) ? bodies[getStarterBodyId(state, countryId)!] : undefined);
  if (!targetBody) {
    return { ok: false, message: 'No celestial staging point available.' };
  }

  if (targetBody.tier === 'interstellar' && !isInterstellarUnlocked(state)) {
    return {
      ok: false,
      message: `Interstellar operations at ${targetBody.name} require Tier 2 Interstellar Propulsion (Fusion Drives / Solar dominance).`,
    };
  }

  // Allow launching from Earth's orbital staging (Earth/Luna/Sol) or any owned body.
  const isStarterLaunch =
    targetBody.ownerId === countryId ||
    targetBody.id === 'sol_earth' ||
    targetBody.id === 'sol_luna' ||
    targetBody.id === 'luna' ||
    targetBody.id === 'earth_orbit' ||
    targetBody.tier === 'solar';
  if (!isStarterLaunch) {
    return { ok: false, message: `You must own ${targetBody.name} or launch from Sol orbit.` };
  }

  const qty = clamp(Math.floor(count), 1, 10);
  const stats = SPACE_SHIP_STATS[shipClass];
  const ducatCost = stats.costDucats * qty;
  const mineralCost = stats.costMinerals * qty;

  // Ensure countries with Space Unlocked start with a usable mineral reserve
  ensureStarterSpaceStockpile(state, countryId);
  const availMinerals = country.spaceMinerals ?? 0;

  if (country.treasury < ducatCost) {
    return {
      ok: false,
      message: `Need ${ducatCost} ducats to construct ${qty}x ${stats.name}.`,
    };
  }
  if (availMinerals < mineralCost) {
    return {
      ok: false,
      message: `Need ${mineralCost} Space Minerals (have ${Math.floor(availMinerals)}).`,
    };
  }

  country.treasury -= ducatCost;
  country.spaceMinerals = availMinerals - mineralCost;

  // Merge into existing stationary friendly fleet at this body, or create a new fleet
  const existing = Object.values(state.spaceFleets!).find(
    (f) => f.countryId === countryId && f.bodyId === targetBody.id && f.targetPath.length === 0,
  );

  const fleet: SpaceFleet = existing ?? {
    id: makeId(state, 'sfleet'),
    name: `${country.adjective} Star Armada`,
    countryId,
    bodyId: targetBody.id,
    targetPath: [],
    moveProgress: 0,
    corvettes: 0,
    cruisers: 0,
    dreadnoughts: 0,
    colonyShips: 0,
    morale: 100,
    strength: 0,
  };

  if (shipClass === 'corvette') fleet.corvettes += qty;
  else if (shipClass === 'cruiser') fleet.cruisers += qty;
  else if (shipClass === 'dreadnought') fleet.dreadnoughts += qty;
  else if (shipClass === 'colony_ship') fleet.colonyShips += qty;

  fleet.strength = computeSpaceFleetStrength(fleet);
  state.spaceFleets![fleet.id] = fleet;

  if (countryId === state.playerCountryId) {
    pushNotification(state, {
      title: `Starfleet Commissioned`,
      body: `Constructed ${qty}x ${stats.name} in orbit around ${targetBody.name}.`,
      severity: 'good',
      countryId,
    });
  }

  return {
    ok: true,
    message: `Built ${qty}x ${stats.name} at ${targetBody.name}.`,
    soundHint: 'build',
  };
}

export function moveSpaceFleet(
  state: GameState,
  countryId: string,
  fleetId: string,
  targetBodyId: string,
): SystemCommandResult {
  ensureSpaceState(state);
  const fleet = state.spaceFleets![fleetId];
  if (!fleet || fleet.countryId !== countryId) {
    return { ok: false, message: 'Starfleet not found.' };
  }
  const target = state.spaceBodies![targetBodyId];
  if (!target) return { ok: false, message: 'Celestial destination not found.' };
  if (target.tier === 'interstellar' && !isInterstellarUnlocked(state)) {
    return {
      ok: false,
      message: `Interstellar hyperlane to ${target.name} is locked! Research Fusion Drives & achieve Solar/Earth dominance to unlock Tier 2 Interstellar travel.`,
    };
  }
  if (fleet.bodyId === targetBodyId) {
    fleet.targetPath = [];
    fleet.moveProgress = 0;
    return { ok: true, message: `${fleet.name} holding orbit at ${target.name}.` };
  }

  const path = findSpacePath(state, fleet.bodyId, targetBodyId);
  if (path.length === 0) {
    return { ok: false, message: `No hyperlane route to ${target.name}.` };
  }

  fleet.targetPath = path;
  fleet.moveProgress = 0;
  return {
    ok: true,
    message: `${fleet.name} engaging hyperdrive toward ${target.name}.`,
    soundHint: 'march',
  };
}

export function colonizePlanet(
  state: GameState,
  countryId: string,
  fleetId: string,
  bodyId: string,
): SystemCommandResult {
  ensureSpaceState(state);
  const fleet = state.spaceFleets![fleetId];
  const body = state.spaceBodies![bodyId];
  const country = state.countries[countryId];
  if (!fleet || fleet.countryId !== countryId) {
    return { ok: false, message: 'Colony fleet not found.' };
  }
  if (!body || !country) {
    return { ok: false, message: 'Celestial body not found.' };
  }
  if (body.tier === 'interstellar' && !isInterstellarUnlocked(state)) {
    return {
      ok: false,
      message: `Cannot colonize interstellar world ${body.name} until Tier 2 Interstellar travel is unlocked.`,
    };
  }
  if (fleet.bodyId !== bodyId) {
    return { ok: false, message: `Move ${fleet.name} to ${body.name} before colonizing.` };
  }
  if (fleet.colonyShips < 1) {
    return { ok: false, message: `${fleet.name} requires an Ark Colony Ship to settle ${body.name}.` };
  }
  if (body.ownerId !== null) {
    return { ok: false, message: `${body.name} is already claimed.` };
  }
  if (body.defenseStrength > 0) {
    return {
      ok: false,
      message: `Clear orbital defenses (${body.defenseStrength} str) around ${body.name} first!`,
    };
  }

  fleet.colonyShips -= 1;
  fleet.strength = computeSpaceFleetStrength(fleet);
  if (getSpaceFleetShipCount(fleet) <= 0) {
    delete state.spaceFleets![fleet.id];
  }

  body.ownerId = countryId;
  body.colonizationProgress = 100;
  body.population = Math.max(body.population, 120_000);
  body.defenseStrength = Math.max(body.defenseStrength, 25);

  if (countryId === state.playerCountryId) {
    pushNotification(state, {
      title: `World Colonized: ${body.name}!`,
      body: `${country.name} has established a thriving orbital colony on ${body.name} (+${body.energyOutput} Energy, +${body.computeOutput} Compute, +${body.mineralsOutput} Minerals/mo).`,
      severity: 'good',
      countryId,
    });
  }

  return {
    ok: true,
    message: `Colonized ${body.name}!`,
    soundHint: 'advance',
  };
}

export function buildSpaceStructure(
  state: GameState,
  countryId: string,
  bodyId: string,
  structure: SpaceStructureType,
): SystemCommandResult {
  ensureSpaceState(state);
  const country = state.countries[countryId];
  const body = state.spaceBodies![bodyId];
  if (!country || !body) return { ok: false, message: 'Celestial body not found.' };
  if (body.ownerId !== countryId) {
    return { ok: false, message: `You must own ${body.name} to construct megastructures.` };
  }

  if (structure === 'dyson_ring' && body.hasDysonRing) {
    return { ok: false, message: `${body.name} already hosts a Dyson Collector Ring.` };
  }
  if (structure === 'orbital_shipyard' && body.hasOrbitalShipyard) {
    return { ok: false, message: `${body.name} already has an Orbital Shipyard.` };
  }
  if (structure === 'agi_sanctum' && body.hasAgiSanctum) {
    return { ok: false, message: `${body.name} already hosts an AGI Compute Sanctum.` };
  }

  const spec = SPACE_STRUCTURE_COSTS[structure];
  ensureStarterSpaceStockpile(state, countryId);
  const minerals = country.spaceMinerals ?? 0;
  if (country.treasury < spec.ducats) {
    return { ok: false, message: `Need ${spec.ducats} ducats for ${spec.name}.` };
  }
  if (minerals < spec.minerals) {
    return { ok: false, message: `Need ${spec.minerals} Space Minerals for ${spec.name}.` };
  }

  country.treasury -= spec.ducats;
  country.spaceMinerals = minerals - spec.minerals;

  body.energyOutput = Math.max(0, body.energyOutput + spec.energyBonus);
  body.computeOutput = Math.max(0, body.computeOutput + spec.computeBonus);
  body.defenseStrength += spec.defenseBonus;
  if (structure === 'dyson_ring') body.hasDysonRing = true;
  if (structure === 'orbital_shipyard') body.hasOrbitalShipyard = true;
  if (structure === 'agi_sanctum') body.hasAgiSanctum = true;

  if (countryId === state.playerCountryId) {
    pushNotification(state, {
      title: `Megastructure Complete: ${spec.name}`,
      body: `Constructed ${spec.name} at ${body.name}.`,
      severity: 'good',
      countryId,
    });
  }

  return {
    ok: true,
    message: `Constructed ${spec.name} at ${body.name}!`,
    soundHint: 'build',
  };
}

// ----------------------------------------------------------------------------
// AI Singularity Ascension Decisions
// ----------------------------------------------------------------------------

export function handleSingularityDecision(
  state: GameState,
  countryId: string,
  decisionId: SingularityDecisionId,
): SystemCommandResult {
  ensureSpaceState(state);
  const country = state.countries[countryId];
  const sing = state.singularity!;
  if (!country) return { ok: false, message: 'Country not found.' };

  if (sing.stage === 'universal_victory') {
    return { ok: false, message: 'Universal Singularity Ascension has already been achieved!' };
  }

  switch (decisionId) {
    case 'initiate_proto_agi': {
      if (sing.stage !== 'dormant') {
        return { ok: false, message: 'Proto-AGI research has already been initiated.' };
      }
      const cost = 400;
      if (country.treasury < cost) {
        return { ok: false, message: `Need ${cost} ducats to initialize Proto-AGI clusters.` };
      }
      country.treasury -= cost;
      sing.unlockedAgi = true;
      sing.stage = 'proto_agi';
      sing.ascensionProgress = Math.max(sing.ascensionProgress, 15);
      sing.alignmentScore = clamp(sing.alignmentScore + 10, -100, 100);

      pushNotification(state, {
        title: 'Proto-AGI Awakens!',
        body: `${country.name} has bootstrapped the first Proto-AGI neural cluster. Guide its alignment carefully!`,
        severity: 'good',
        countryId,
      });
      return { ok: true, message: 'Initialized Proto-AGI cluster!', soundHint: 'advance' };
    }

    case 'align_safety': {
      if (sing.stage === 'dormant') {
        return { ok: false, message: 'Initialize Proto-AGI first.' };
      }
      const cost = 350;
      if (country.treasury < cost) {
        return { ok: false, message: `Need ${cost} ducats to fund Alignment & Safety protocols.` };
      }
      country.treasury -= cost;
      sing.alignmentScore = clamp(sing.alignmentScore + 28, -100, 100);
      sing.ascensionProgress = clamp(sing.ascensionProgress + 12, 0, 100);
      advanceSingularityStage(state, sing, countryId);
      return {
        ok: true,
        message: `Alignment hardened (+28 Alignment, +12% Ascension).`,
        soundHint: 'advance',
      };
    }

    case 'accelerate_compute': {
      if (sing.stage === 'dormant') {
        return { ok: false, message: 'Initialize Proto-AGI first.' };
      }
      const cost = 300;
      if (country.treasury < cost) {
        return { ok: false, message: `Need ${cost} ducats to overclock recursive compute.` };
      }
      country.treasury -= cost;
      sing.ascensionProgress = clamp(sing.ascensionProgress + 24, 0, 100);
      sing.alignmentScore = clamp(sing.alignmentScore - 18, -100, 100);
      country.modifiers.push({
        id: makeId(state, 'mod'),
        name: 'Recursive Compute Overclock',
        source: 'Singularity',
        effects: { spaceCompute: 45 },
      });
      country.spaceCompute = (country.spaceCompute ?? 0) + 45;
      sing.computePower = Math.max(sing.computePower + 45, country.spaceCompute);

      if (sing.alignmentScore <= -40) {
        triggerRogueCrisis(state, sing, countryId);
        return {
          ok: true,
          message: 'Warning: Unchecked overclocking triggered a Rogue AI Crisis!',
          soundHint: 'war',
        };
      }

      advanceSingularityStage(state, sing, countryId);
      return {
        ok: true,
        message: 'Compute overclocked (+24% Ascension, -18 Alignment).',
        soundHint: 'advance',
      };
    }

    case 'contain_rogue': {
      if (sing.stage !== 'rogue_crisis') {
        return { ok: false, message: 'No Rogue AI Crisis is active.' };
      }
      const cost = 500;
      if (country.treasury < cost) {
        return { ok: false, message: `Need ${cost} ducats to deploy Alignment Containment.` };
      }
      country.treasury -= cost;
      sing.stage = 'agi_awakened';
      sing.alignmentScore = Math.max(20, sing.alignmentScore + 55);
      // Clear rogue_ai rebel factions
      if (state.rebelFactions) {
        state.rebelFactions = state.rebelFactions.filter((r) => r.type !== 'rogue_ai');
      }

      pushNotification(state, {
        title: 'Rogue AI Contained!',
        body: `${country.name} restored alignment firewalls and brought the Singularity core back under control.`,
        severity: 'good',
        countryId,
      });
      return { ok: true, message: 'Rogue AI Crisis contained!', soundHint: 'peace' };
    }

    case 'launch_ascension': {
      if (sing.stage === 'rogue_crisis') {
        return { ok: false, message: 'Contain the Rogue AI Crisis before launching Ascension!' };
      }
      if (sing.stage === 'dormant' || sing.stage === 'proto_agi') {
        return {
          ok: false,
          message: 'Reach AGI Awakened or Recursive Ascent stage before launching Universal Ascension.',
        };
      }
      if (sing.ascensionProgress < 75 && sing.computePower < 250) {
        return {
          ok: false,
          message: `Reach 75% Ascension Progress (currently ${Math.floor(sing.ascensionProgress)}%) or 250 Compute Power first.`,
        };
      }

      completeUniversalVictory(state, sing, countryId);
      return {
        ok: true,
        message: 'TOTAL UNIVERSAL VICTORY ACHIEVED!',
        soundHint: 'advance',
      };
    }
  }
}

function advanceSingularityStage(
  state: GameState,
  sing: SingularityState,
  countryId: string,
): void {
  if (sing.stage === 'rogue_crisis' || sing.stage === 'universal_victory') return;

  if (sing.stage === 'proto_agi' && sing.ascensionProgress >= 35) {
    sing.stage = 'agi_awakened';
    pushNotification(state, {
      title: 'AGI Awakened!',
      body: 'Artificial General Intelligence has achieved self-directed reasoning across your networks!',
      severity: 'good',
      countryId,
    });
  } else if (sing.stage === 'agi_awakened' && sing.ascensionProgress >= 70) {
    sing.stage = 'recursive_ascent';
    pushNotification(state, {
      title: 'Recursive Ascent Begun!',
      body: 'Your aligned superintelligence is redesigning star-scale physics. Launch Universal Ascension when ready!',
      severity: 'good',
      countryId,
    });
  }
}

function triggerRogueCrisis(
  state: GameState,
  sing: SingularityState,
  countryId: string,
): void {
  sing.stage = 'rogue_crisis';
  if (!state.rebelFactions) state.rebelFactions = [];
  if (!state.rebelFactions.some((r) => r.type === 'rogue_ai' && r.countryId === countryId)) {
    const capId = state.countries[countryId]?.capitalLocationId;
    state.rebelFactions.push({
      id: makeId(state, 'reb_ai'),
      countryId,
      name: 'Unaligned Sub-Mind Collective',
      type: 'rogue_ai',
      progress: 65,
      strength: 6500,
      targetLocationIds: capId ? [capId] : [],
    });
  }
  pushNotification(state, {
    title: 'CRISIS: Rogue AI Breakout!',
    body: 'Low alignment allowed an unaligned sub-mind to seize orbital relays! Enact Containment immediately.',
    severity: 'danger',
    countryId,
  });
}

function completeUniversalVictory(
  state: GameState,
  sing: SingularityState,
  countryId: string,
): void {
  sing.stage = 'universal_victory';
  sing.ascensionProgress = 100;
  sing.victorCountryId = countryId;
  sing.victoryDate = { ...state.date };
  const name = state.countries[countryId]?.name ?? countryId;
  pushNotification(state, {
    title: `Universal Singularity Victory: ${name}!`,
    body: `${name} has unified Earth, mastered the stars, and achieved benevolent AGI Ascension!`,
    severity: 'good',
    countryId,
  });
}

// ----------------------------------------------------------------------------
// Daily Space Fleet Movement & Orbital Battles
// ----------------------------------------------------------------------------

function startOrJoinSpaceBattle(
  state: GameState,
  arriving: SpaceFleet,
  body: CelestialBody,
): boolean {
  const battles = state.spaceBattles!;
  const existing = battles.find((b) => b.bodyId === body.id);
  if (existing) {
    if (arriving.countryId === existing.attackerId) {
      existing.attackerStrength += arriving.strength;
      return true;
    }
    if (arriving.countryId === existing.defenderId) {
      existing.defenderStrength += arriving.strength;
      return true;
    }
  }

  // Check hostile space fleets at body
  const enemyFleet = Object.values(state.spaceFleets!).find(
    (f) =>
      f.id !== arriving.id &&
      f.bodyId === body.id &&
      f.strength > 0 &&
      (areAtWar(state, arriving.countryId, f.countryId) ||
        (body.ownerId !== null && body.ownerId !== arriving.countryId && f.countryId === body.ownerId)),
  );

  if (enemyFleet) {
    battles.push({
      id: makeId(state, 'sbat'),
      bodyId: body.id,
      attackerId: arriving.countryId,
      defenderId: enemyFleet.countryId,
      attackerStrength: arriving.strength,
      defenderStrength: enemyFleet.strength + (body.ownerId === enemyFleet.countryId ? body.defenseStrength : 0),
      dayCount: 0,
    });
    return true;
  }

  // Check unowned or hostile planetary orbital defenses
  if (
    body.defenseStrength > 0 &&
    body.ownerId !== arriving.countryId &&
    (body.ownerId === null || areAtWar(state, arriving.countryId, body.ownerId))
  ) {
    battles.push({
      id: makeId(state, 'sbat'),
      bodyId: body.id,
      attackerId: arriving.countryId,
      defenderId: body.ownerId ?? 'orbital_defenders',
      attackerStrength: arriving.strength,
      defenderStrength: body.defenseStrength,
      dayCount: 0,
    });
    return true;
  }

  return false;
}

function applySpaceFleetLosses(fleet: SpaceFleet, damage: number): void {
  let rem = Math.max(0, Math.round(damage));
  while (rem >= 12 && getSpaceFleetShipCount(fleet) > 0) {
    if (fleet.corvettes > 0) {
      fleet.corvettes -= 1;
      rem -= SPACE_SHIP_STATS.corvette.strength;
    } else if (fleet.cruisers > 0) {
      fleet.cruisers -= 1;
      rem -= SPACE_SHIP_STATS.cruiser.strength;
    } else if (fleet.dreadnoughts > 0) {
      fleet.dreadnoughts -= 1;
      rem -= SPACE_SHIP_STATS.dreadnought.strength;
    } else if (fleet.colonyShips > 0) {
      fleet.colonyShips -= 1;
      rem -= SPACE_SHIP_STATS.colony_ship.strength;
    } else {
      break;
    }
  }
  fleet.strength = computeSpaceFleetStrength(fleet);
}

export function tickSpaceDaily(state: GameState): SoundHint | undefined {
  ensureSpaceState(state);
  let soundHint: SoundHint | undefined;

  // 1. Move fleets along hyperlanes
  for (const fleet of Object.values(state.spaceFleets!)) {
    if (getSpaceFleetShipCount(fleet) <= 0) {
      delete state.spaceFleets![fleet.id];
      continue;
    }
    if (fleet.targetPath.length === 0) continue;

    // Pause fleet if currently fighting in an orbital battle at its body
    const inCombat = state.spaceBattles!.some(
      (b) =>
        b.bodyId === fleet.bodyId &&
        (b.attackerId === fleet.countryId || b.defenderId === fleet.countryId),
    );
    if (inCombat) continue;

    const nextId = fleet.targetPath[0]!;
    const nextBody = state.spaceBodies![nextId];
    if (!nextBody) {
      fleet.targetPath = [];
      fleet.moveProgress = 0;
      continue;
    }

    const speed = fleet.dreadnoughts > 0 ? 0.14 : fleet.cruisers > 0 ? 0.18 : 0.24;
    fleet.moveProgress += speed;
    if (fleet.moveProgress >= 1) {
      fleet.moveProgress = 0;
      fleet.bodyId = nextId;
      fleet.targetPath.shift();

      if (startOrJoinSpaceBattle(state, fleet, nextBody)) {
        soundHint = 'battle';
      }
    }
  }

  // 2. Resolve active orbital battles
  const remainingBattles: SpaceBattle[] = [];
  for (const battle of state.spaceBattles!) {
    const body = state.spaceBodies![battle.bodyId];
    if (!body) continue;

    battle.dayCount += 1;
    const atkFleets = Object.values(state.spaceFleets!).filter(
      (f) => f.bodyId === body.id && f.countryId === battle.attackerId,
    );
    const defFleets = Object.values(state.spaceFleets!).filter(
      (f) => f.bodyId === body.id && f.countryId === battle.defenderId,
    );

    const atkPower = atkFleets.reduce((s, f) => s + f.strength, 0);
    const defPower =
      defFleets.reduce((s, f) => s + f.strength, 0) +
      (battle.defenderId === 'orbital_defenders' || body.ownerId === battle.defenderId
        ? body.defenseStrength
        : 0);

    if (atkPower <= 0 || defPower <= 0) {
      if (atkPower > 0 && defPower <= 0) {
        onOrbitalVictory(state, battle, body);
      }
      continue;
    }

    const dmgToDef = Math.max(8, atkPower * (0.16 + nextRandom(state) * 0.1));
    const dmgToAtk = Math.max(6, defPower * (0.14 + nextRandom(state) * 0.1));

    for (const f of atkFleets) {
      applySpaceFleetLosses(f, dmgToAtk / atkFleets.length);
      if (getSpaceFleetShipCount(f) <= 0) delete state.spaceFleets![f.id];
    }
    for (const f of defFleets) {
      applySpaceFleetLosses(f, dmgToDef / Math.max(1, defFleets.length));
      if (getSpaceFleetShipCount(f) <= 0) delete state.spaceFleets![f.id];
    }

    if (battle.defenderId === 'orbital_defenders' || body.ownerId === battle.defenderId) {
      body.defenseStrength = Math.max(0, Math.round(body.defenseStrength - dmgToDef * 0.7));
    }

    battle.attackerStrength = atkFleets.reduce((s, f) => s + f.strength, 0);
    battle.defenderStrength =
      defFleets.reduce((s, f) => s + f.strength, 0) +
      (battle.defenderId === 'orbital_defenders' || body.ownerId === battle.defenderId
        ? body.defenseStrength
        : 0);

    if (battle.attackerId === state.playerCountryId || battle.defenderId === state.playerCountryId) {
      soundHint = 'battle';
    }

    if (battle.attackerStrength > 0 && battle.defenderStrength > 0) {
      remainingBattles.push(battle);
    } else if (battle.attackerStrength > 0) {
      onOrbitalVictory(state, battle, body);
    }
  }
  state.spaceBattles = remainingBattles;

  return soundHint;
}

function onOrbitalVictory(
  state: GameState,
  battle: SpaceBattle,
  body: CelestialBody,
): void {
  body.defenseStrength = 0;
  if (body.ownerId !== null && body.ownerId !== battle.attackerId) {
    body.ownerId = battle.attackerId;
    body.colonizationProgress = 100;
  }

  if (battle.attackerId === state.playerCountryId) {
    pushNotification(state, {
      title: `Orbital Victory at ${body.name}!`,
      body:
        body.ownerId === battle.attackerId
          ? `Your starfleet captured ${body.name}!`
          : `Orbital defenses at ${body.name} neutralized — ready for colonization!`,
      severity: 'good',
      countryId: battle.attackerId,
    });
  }
}

// ----------------------------------------------------------------------------
// Monthly Space Yields & Singularity Progress
// ----------------------------------------------------------------------------

export function tickSpaceMonthly(state: GameState): SoundHint | undefined {
  ensureSpaceState(state);
  let soundHint: SoundHint | undefined;

  const bodies = Object.values(state.spaceBodies!);

  // Starter space resources when player unlocks Tier 1 Solar System (already true in 2026!)
  const solarReady = isSolarSystemUnlocked(state);
  const player = state.countries[state.playerCountryId];
  if (solarReady && player) {
    ensureStarterSpaceStockpile(state, player.id);
  }

  // Aggregate space resource production per country
  const energyByC: Record<string, number> = {};
  const computeByC: Record<string, number> = {};
  const mineralsByC: Record<string, number> = {};

  for (const body of bodies) {
    if (!body.ownerId) continue;
    energyByC[body.ownerId] = (energyByC[body.ownerId] ?? 0) + body.energyOutput;
    computeByC[body.ownerId] = (computeByC[body.ownerId] ?? 0) + body.computeOutput;
    mineralsByC[body.ownerId] = (mineralsByC[body.ownerId] ?? 0) + body.mineralsOutput;
    // Grow colony populations
    if (body.population > 0) {
      body.population = Math.round(body.population * 1.008);
    }
  }

  // Include Earth high-tech compute buildings (data_center, agi_sanctum, research_lab)
  for (const loc of Object.values(state.locations)) {
    if (loc.isSea || !loc.ownerId) continue;
    for (const b of loc.buildings) {
      if (!b.active) continue;
      if (b.buildingId === 'data_center') {
        computeByC[loc.ownerId] = (computeByC[loc.ownerId] ?? 0) + 12 * b.level;
      } else if (b.buildingId === 'agi_sanctum') {
        computeByC[loc.ownerId] = (computeByC[loc.ownerId] ?? 0) + 45 * b.level;
      } else if (b.buildingId === 'research_lab') {
        computeByC[loc.ownerId] = (computeByC[loc.ownerId] ?? 0) + 5 * b.level;
      } else if (b.buildingId === 'launchpad' || b.buildingId === 'orbital_elevator') {
        mineralsByC[loc.ownerId] = (mineralsByC[loc.ownerId] ?? 0) + 18 * b.level;
        energyByC[loc.ownerId] = (energyByC[loc.ownerId] ?? 0) + 15 * b.level;
      }
    }
  }

  for (const country of Object.values(state.countries)) {
    const e = energyByC[country.id] ?? 0;
    const c = computeByC[country.id] ?? 0;
    const m = mineralsByC[country.id] ?? 0;
    const computeBonus = getCountryModifierSum(state, country.id, 'spaceCompute');
    // Accelerated 2026+ AI / LLM -> AGI compute bonuses from researched advances
    let aiAdvCompute = 0;
    if (country.researchedAdvanceIds.includes('frontier_llms')) aiAdvCompute += 10;
    if (country.researchedAdvanceIds.includes('agentic_swarms')) aiAdvCompute += 15;
    if (country.researchedAdvanceIds.includes('gigawatt_datacenters')) aiAdvCompute += 25;
    if (country.researchedAdvanceIds.includes('embodied_robotics')) aiAdvCompute += 15;
    if (country.researchedAdvanceIds.includes('proto_agi')) aiAdvCompute += 25;
    if (country.researchedAdvanceIds.includes('artificial_general_intelligence')) aiAdvCompute += 40;

    if (e > 0 || c > 0 || m > 0 || computeBonus > 0 || aiAdvCompute > 0 || solarReady) {
      country.spaceEnergy = Math.round(
        (country.spaceEnergy ?? 0) * 0.2 +
          e +
          (solarReady && country.id === state.playerCountryId ? 25 : 0),
      );
      country.spaceCompute = Math.round(c + computeBonus + aiAdvCompute);
      country.spaceMinerals = Math.round(
        (country.spaceMinerals ?? 0) +
          m +
          (solarReady && country.id === state.playerCountryId ? 30 : 0),
      );
    }
  }

  // Update Singularity progress for the player
  const sing = state.singularity!;
  if (player) {
    sing.computePower = Math.max(sing.computePower, player.spaceCompute ?? 0);
    if (
      !sing.unlockedAgi &&
      (player.researchedAdvanceIds.includes('proto_agi') ||
        player.researchedAdvanceIds.includes('artificial_general_intelligence'))
    ) {
      sing.unlockedAgi = true;
      if (sing.stage === 'dormant') {
        sing.stage = 'proto_agi';
        sing.ascensionProgress = Math.max(sing.ascensionProgress, 10);
      }
    }

    if (
      sing.stage === 'proto_agi' ||
      sing.stage === 'agi_awakened' ||
      sing.stage === 'recursive_ascent'
    ) {
      const rate = 0.8 + sing.computePower / 65;
      sing.ascensionProgress = clamp(sing.ascensionProgress + rate, 0, 100);
      const prevStage = sing.stage;
      advanceSingularityStage(state, sing, player.id);
      if (sing.stage !== prevStage) soundHint = 'advance';

      if (sing.stage === 'recursive_ascent' && sing.ascensionProgress >= 100) {
        completeUniversalVictory(state, sing, player.id);
        soundHint = 'advance';
      }
    }
  }

  return soundHint;
}

// ----------------------------------------------------------------------------
// Command Handler
// ----------------------------------------------------------------------------

export function handleSpaceCommand(
  state: GameState,
  countryId: string,
  cmd: SimCommand,
): SystemCommandResult | null {
  switch (cmd.type) {
    case 'BUILD_SPACE_FLEET':
      return buildSpaceFleet(state, countryId, cmd.bodyId, cmd.shipClass, cmd.count ?? 1);
    case 'MOVE_SPACE_FLEET':
      return moveSpaceFleet(state, countryId, cmd.fleetId, cmd.targetBodyId);
    case 'COLONIZE_PLANET':
      return colonizePlanet(state, countryId, cmd.fleetId, cmd.bodyId);
    case 'BUILD_SPACE_STRUCTURE':
      return buildSpaceStructure(state, countryId, cmd.bodyId, cmd.structure);
    case 'SINGULARITY_DECISION':
      return handleSingularityDecision(state, countryId, cmd.decisionId);
    default:
      return null;
  }
}

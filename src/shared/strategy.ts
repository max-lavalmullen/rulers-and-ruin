import type { Army, CelestialBody, Country, SingularityState, SpaceStructureType } from './types';
import type { DynamicLocation, SingularityDecisionId, SpaceShipClass } from './protocol';

export const PRIORITIES = {
  balanced: { name: 'Balanced budget', share: 0, effect: 'Keep reserves for construction and emergencies.' },
  science: {
    name: 'Research grants',
    share: 0.08,
    effect: '+35% research. Compete for the first breakthroughs.',
  },
  logistics: {
    name: 'Mobilization',
    share: 0.1,
    effect: '+40% army supply capacity and faster reinforcement.',
  },
  works: {
    name: 'Public works',
    share: 0.06,
    effect: '+50% construction speed and better food distribution.',
  },
};
export type Priority = keyof typeof PRIORITIES;

export const DISTRICTS = {
  irrigation: {
    name: 'Water & irrigation',
    cost: 160,
    days: 150,
    dev: 5,
    effect: 'More food and +35% resource output. Double the output bonus in deserts.',
  },
  campus: {
    name: 'Technical campus',
    cost: 320,
    days: 240,
    dev: 4,
    effect: '+1 lab and +1 power level. Raises local literacy.',
  },
  depot: {
    name: 'Freight terminal',
    cost: 220,
    days: 180,
    dev: 3,
    effect: '+18 supply capacity, +1 road level and +20% local tax efficiency.',
  },
};
export type District = keyof typeof DISTRICTS;

export function districtCost(loc: DynamicLocation, kind: District) {
  return Math.round(DISTRICTS[kind].cost * (1 + loc.development / 50));
}

export function level(loc: DynamicLocation, id: string) {
  return loc.buildings.find((b) => b.active && b.buildingId === id)?.level ?? 0;
}

export function siteCapacity(loc: DynamicLocation) {
  const campus = Number(loc.district === 'campus');
  const grid = level(loc, 'power_plant') + campus;
  const labs = level(loc, 'research_lab') + campus;
  const servers = level(loc, 'data_center');
  return { grid, labs, servers, online: Math.min(grid, servers, labs), pads: level(loc, 'launchpad') };
}

export function nationalCapacity(locations: Record<string, DynamicLocation> | DynamicLocation[], id: string) {
  const result = { labs: 0, servers: 0, online: 0, pads: 0, campuses: 0 };
  for (const loc of Array.isArray(locations) ? locations : Object.values(locations)) {
    if (loc.isSea || loc.ownerId !== id || loc.controllerId !== id) continue;
    const site = siteCapacity(loc);
    result.labs += site.labs;
    result.servers += site.servers;
    result.online += site.online;
    result.pads += site.pads;
    result.campuses += Number(loc.district === 'campus');
  }
  return result;
}
export type Capacity = ReturnType<typeof nationalCapacity>;

export const RACE_MILESTONES = [
  'gigawatt_datacenters',
  'orbital_colonization',
  'proto_agi',
  'ftl_hyperlane_drives',
];
export function researchBarrier(advance: string, capacity: Capacity) {
  const required = (
    {
      frontier_llms: 1,
      agentic_swarms: 1,
      gigawatt_datacenters: 2,
      proto_agi: 3,
      artificial_general_intelligence: 3,
    } as Record<string, number>
  )[advance];
  if (required && capacity.online < required)
    return `Needs ${required} online data center levels (${capacity.online} ready). Match each with local power and labs.`;
  if (['orbital_colonization', 'lunar_bases'].includes(advance) && !capacity.pads)
    return 'Build an Orbital Launchpad first.';
  return '';
}

export const SHIP_TECH: Record<SpaceShipClass, string> = {
  corvette: 'orbital_colonization',
  cruiser: 'plasma_propulsion',
  dreadnought: 'solar_dreadnoughts',
  colony_ship: 'lunar_bases',
};
export const STRUCTURE_TECH: Record<SpaceStructureType, string> = {
  orbital_shipyard: 'orbital_colonization',
  defense_grid: 'orbital_kinetic_shields',
  agi_sanctum: 'artificial_general_intelligence',
  dyson_ring: 'dyson_swarms',
};
export const SHIP_UPKEEP = { corvette: 2, cruiser: 5, dreadnought: 12, colony_ship: 4 };
export const DECISION_COST = {
  initiate_proto_agi: 400,
  align_safety: 350,
  accelerate_compute: 300,
  contain_rogue: 500,
  launch_ascension: 0,
};
export function decisionBarrier(
  c: Country,
  s: SingularityState,
  day: number,
  id: SingularityDecisionId,
  capacity: Capacity,
  bodies: Record<string, CelestialBody> = {},
) {
  if (s.programCountryId && s.programCountryId !== c.id) return 'Another country controls this program.';
  if (s.stage === 'rogue_crisis' && id !== 'contain_rogue') return 'Contain the rogue cluster first.';
  if (id === 'initiate_proto_agi' && !c.researchedAdvanceIds.includes('proto_agi'))
    return 'Research Proto-AGI Awakening first.';
  if (id !== 'contain_rogue' && capacity.online < 3) return 'Requires three online data center levels.';
  if (id === 'launch_ascension') {
    if (!Object.values(bodies).some((b) => b.ownerId === c.id && b.id !== 'sol_earth' && b.hasDysonRing))
      return 'Build a Dyson Collector Ring on a colony beyond Earth orbit.';
    if (!c.researchedAdvanceIds.includes('singularity_core')) return 'Research the Singularity Core.';
    if (
      s.stage !== 'recursive_ascent' ||
      s.ascensionProgress < 100 ||
      s.computePower < 250 ||
      s.alignmentScore < 40
    )
      return 'Reach recursive ascent, 100% progress, 250 compute and 40 alignment.';
  }
  if (id !== 'contain_rogue' && day < (s.nextDecisionDay ?? 0))
    return `Next review in ${s.nextDecisionDay! - day} days.`;
  if (c.treasury < DECISION_COST[id]) return `Needs ${DECISION_COST[id]} ducats.`;
  return '';
}

export function supplyDemand(army: Army) {
  const weight = army.regiments.reduce(
    (sum, r) => sum + (r.strength / 1000) * (['tank', 'mech', 'aircraft'].includes(r.unitType) ? 2 : 1),
    0,
  );
  return weight * (army.order === 'spearhead' ? 1.4 : army.order === 'frontline_attack' ? 1.2 : 1);
}
export function supplyCapacity(loc: DynamicLocation, c: Country) {
  const hubs = (loc.isCapital ? 12 : 0) + (loc.district === 'depot' ? 18 : 0) + level(loc, 'airport') * 4;
  const local = 5 + loc.roadLevel * 5 + loc.development / 4 + hubs;
  return (
    local * reliability(c) *
    (1 - loc.devastation / 150) *
    (c.priority === 'logistics' ? 1.4 : 1) *
    (1 + c.modifiers.reduce((sum, m) => sum + (m.effects.supplyCapacity ?? 0), 0)) *
    (loc.controllerId === c.id ? 1 : 0.55)
  );
}

export function institutionCoverage(owned: DynamicLocation[], institutionId: string) {
  if (owned.length === 0) return 0;
  let totalPop = 0;
  let coveredPop = 0;
  for (const loc of owned) {
    const weight = Math.max(100, loc.totalPopulation);
    totalPop += weight;
    const spread = loc.institutions[institutionId] ?? 0;
    if (spread >= 50) {
      coveredPop += weight;
    } else {
      coveredPop += weight * (spread / 100) * 0.5;
    }
  }
  return totalPop > 0 ? coveredPop / totalPop : 0;
}

export function institutionCost(coverage: number, count: number) {
  const scale = Math.min(3.5, 0.7 + Math.max(1, count) * 0.08);
  return Math.max(35, Math.round((1 - coverage * 0.85) * 180 * scale));
}

export function buildingCost(base: number, c: Country) {
  return Math.max(10, Math.round(base * (1 + (c.constructionCostMod ?? 0)) * (1 + c.inflation * 0.008)));
}

export function modernBuilding(id: string) {
  return ![
    'guild_hall',
    'counting_house',
    'silk_loom',
    'smithy',
    'scriptorium',
    'castle',
    'bastion',
    'bailiff_office',
    'royal_palace',
    'cathedral',
    'weaver_workshop',
  ].includes(id);
}

export const MAINTENANCE = {
  defer: { name: 'Defer repairs', share: 0.4, change: 2 },
  maintain: { name: 'Routine upkeep', share: 1, change: -0.5 },
  renew: { name: 'Overhaul', share: 1.5, change: -4 },
};
export type MaintenancePolicy = keyof typeof MAINTENANCE;

export function reliability(c: Country) {
  return 1 - (c.maintenanceBacklog ?? 0) * 0.005;
}

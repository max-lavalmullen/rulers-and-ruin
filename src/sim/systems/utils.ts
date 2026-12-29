// ============================================================================
// Shared deterministic utilities & modifier aggregation for sim/systems
// ============================================================================

import type {
  Country,
  GameState,
  Location,
  NotificationItem,
  War,
} from '../../shared/types';
import type { WorkerToMainMessage } from '../../shared/protocol';

export type SoundHint = Extract<WorkerToMainMessage, { type: 'TICK_UPDATE' }>['soundHint'];

export interface SystemCommandResult {
  ok: boolean;
  message?: string;
  soundHint?: SoundHint;
}

let activeRngOverride: (() => number) | null = null;

/**
 * Runs a callback with an optional externally provided deterministic RNG.
 * Restores previous RNG override even on throw.
 */
export function withRng<T>(rng: (() => number) | undefined, fn: () => T): T {
  if (!rng) return fn();
  const prev = activeRngOverride;
  activeRngOverride = rng;
  try {
    return fn();
  } finally {
    activeRngOverride = prev;
  }
}

/**
 * Deterministic mulberry32 PRNG step mutating state.rngState in-place,
 * or delegates to activeRngOverride if provided by sim-core.
 * Returns a float in [0, 1).
 */
export function nextRandom(state: GameState): number {
  if (activeRngOverride) {
    return activeRngOverride();
  }
  let t = (state.rngState + 0x6d2b79f5) | 0;
  state.rngState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function randInt(state: GameState, min: number, max: number): number {
  return min + Math.floor(nextRandom(state) * (max - min + 1));
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function makeId(state: GameState, prefix: string): string {
  const r = Math.floor(nextRandom(state) * 1e9).toString(36);
  return `${prefix}_${state.dayCount}_${r}`;
}

export function dateToMonthIndex(year: number, month: number): number {
  return year * 12 + (month - 1);
}

export function pushNotification(
  state: GameState,
  item: Omit<NotificationItem, 'id' | 'date'>,
): void {
  const notif: NotificationItem = {
    id: makeId(state, 'ntf'),
    date: { ...state.date },
    ...item,
  };
  state.notifications.unshift(notif);
  if (state.notifications.length > 60) {
    state.notifications.length = 60;
  }
}

export function getOwnedLocations(state: GameState, countryId: string): Location[] {
  const out: Location[] = [];
  for (const loc of Object.values(state.locations)) {
    if (!loc.isSea && loc.ownerId === countryId) {
      out.push(loc);
    }
  }
  return out;
}

/**
 * Single-pass O(L) index of all land locations grouped by ownerId.
 * Essential for 60 FPS performance with 170+ sovereign nations in 2026.
 */
export function buildLocationsByCountry(state: GameState): Map<string, Location[]> {
  const map = new Map<string, Location[]>();
  for (const loc of Object.values(state.locations)) {
    if (loc.isSea || !loc.ownerId) continue;
    let list = map.get(loc.ownerId);
    if (!list) {
      list = [];
      map.set(loc.ownerId, list);
    }
    list.push(loc);
  }
  return map;
}

export function hashCountryId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getControlledLocations(state: GameState, countryId: string): Location[] {
  const out: Location[] = [];
  for (const loc of Object.values(state.locations)) {
    if (!loc.isSea && loc.controllerId === countryId) {
      out.push(loc);
    }
  }
  return out;
}

export function getCountryWars(state: GameState, countryId: string): War[] {
  const out: War[] = [];
  for (const war of Object.values(state.wars)) {
    if (war.attackers.includes(countryId) || war.defenders.includes(countryId)) {
      out.push(war);
    }
  }
  return out;
}

export function getSharedWar(
  state: GameState,
  countryA: string,
  countryB: string,
): War | null {
  if (countryA === countryB) return null;
  for (const war of Object.values(state.wars)) {
    const aAtk = war.attackers.includes(countryA);
    const aDef = war.defenders.includes(countryA);
    const bAtk = war.attackers.includes(countryB);
    const bDef = war.defenders.includes(countryB);
    if ((aAtk && bDef) || (aDef && bAtk)) {
      return war;
    }
  }
  return null;
}

export function areAtWar(state: GameState, countryA: string, countryB: string): boolean {
  return getSharedWar(state, countryA, countryB) !== null;
}

export function areWarAllies(state: GameState, countryA: string, countryB: string): boolean {
  if (countryA === countryB) return true;
  for (const war of Object.values(state.wars)) {
    if (
      (war.attackers.includes(countryA) && war.attackers.includes(countryB)) ||
      (war.defenders.includes(countryA) && war.defenders.includes(countryB))
    ) {
      return true;
    }
  }
  return false;
}

export function hasMilitaryAccessTo(
  state: GameState,
  moverCountryId: string,
  landOwnerId: string | null,
): boolean {
  if (!landOwnerId) return true; // Unowned / open land
  if (moverCountryId === landOwnerId) return true;
  if (areAtWar(state, moverCountryId, landOwnerId)) return true;
  if (areWarAllies(state, moverCountryId, landOwnerId)) return true;

  const mover = state.countries[moverCountryId];
  const owner = state.countries[landOwnerId];
  if (!mover || !owner) return false;

  if (mover.allies.includes(landOwnerId)) return true;
  if (mover.subjects.includes(landOwnerId) || mover.overlordId === landOwnerId) return true;
  if (mover.militaryAccess.includes(landOwnerId)) return true;

  // HRE members allow imperial movement when at war with outsiders or for the Emperor
  for (const io of Object.values(state.ios)) {
    if (io.type === 'hre' && io.memberIds.includes(landOwnerId)) {
      if (io.leaderId === moverCountryId) return true;
    }
  }
  return false;
}

export function isBorderingCountries(
  state: GameState,
  countryA: string,
  countryB: string,
): boolean {
  for (const loc of Object.values(state.locations)) {
    if (loc.isSea || loc.ownerId !== countryA) continue;
    for (const adjId of loc.adjacentIds) {
      const adj = state.locations[adjId];
      if (adj && !adj.isSea && adj.ownerId === countryB) {
        return true;
      }
    }
  }
  return false;
}

export function getDistanceSq(a: Location, b: Location): number {
  const dx = a.centroid[0] - b.centroid[0];
  const dz = a.centroid[1] - b.centroid[1];
  return dx * dx + dz * dz;
}

/**
 * Aggregates a numeric modifier key across country.modifiers, researched advances,
 * embraced institutions, active laws, granted estate privileges, and societal values.
 */
export function getCountryModifierSum(
  state: GameState,
  countryId: string,
  key: string,
): number {
  const country = state.countries[countryId];
  if (!country) return 0;
  let total = 0;

  // Timed & event country modifiers
  for (const mod of country.modifiers) {
    if (mod.effects[key] !== undefined) {
      total += mod.effects[key];
    }
  }

  // Researched advances
  for (const advId of country.researchedAdvanceIds) {
    const adv = state.advances[advId];
    if (adv && adv.effects[key] !== undefined) {
      total += adv.effects[key];
    }
  }

  // Embraced institutions
  for (const instId of country.embracedInstitutionIds) {
    const inst = state.institutions[instId];
    if (inst && inst.bonuses[key] !== undefined) {
      total += inst.bonuses[key];
    }
  }

  // Enacted laws
  for (const cat of state.lawCategories) {
    const chosenId = country.laws[cat.id];
    if (!chosenId) continue;
    const opt = cat.options.find((o) => o.id === chosenId);
    if (opt && opt.modifiers[key] !== undefined) {
      total += opt.modifiers[key];
    }
  }

  // Estate privileges
  for (const est of Object.values(country.estates)) {
    for (const privId of est.privileges) {
      const priv = state.privileges[privId];
      if (priv && priv.modifiers[key] !== undefined) {
        total += priv.modifiers[key];
      }
    }
  }

  // Bilateral societal value contributions (values in -100..+100)
  total += getSocietalValueBonus(country, key);

  return total;
}

function getSocietalValueBonus(country: Country, key: string): number {
  const sv = country.societalValues;
  if (!sv) return 0;
  const val = (id: keyof Country['societalValues']): number => (sv[id]?.value ?? 0) / 100;

  switch (key) {
    case 'discipline':
      // Quality (left < 0) boosts discipline up to +0.10
      return Math.max(0, -val('quality_quantity')) * 0.1;
    case 'manpowerModifier':
      // Quantity (right > 0) boosts manpower up to +0.25
      return Math.max(0, val('quality_quantity')) * 0.25;
    case 'levySize':
      // Serfdom (left < 0) boosts levies up to +0.20
      return Math.max(0, -val('serfdom_free_subjects')) * 0.2;
    case 'morale':
      // Land (left < 0) + Individualism (left < 0) + Spiritualist (left < 0)
      return (
        Math.max(0, -val('land_naval')) * 0.15 +
        Math.max(0, -val('individualism_communalism')) * 0.1 +
        Math.max(0, -val('spiritualist_humanist')) * 0.08
      );
    case 'cavalryPower':
      return Math.max(0, -val('aristocracy_plutocracy')) * 0.2;
    case 'siegeAbility':
      return Math.max(0, -val('offensive_defensive')) * 0.25;
    case 'fortDefense':
      return Math.max(0, val('offensive_defensive')) * 0.25;
    case 'movementSpeed':
      return Math.max(0, -val('offensive_defensive')) * 0.15;
    case 'maritimePresence':
      return Math.max(0, val('land_naval')) * 0.35;
    case 'navalPower':
      return Math.max(0, val('land_naval')) * 0.25;
    case 'researchSpeed':
      return Math.max(0, val('traditionalist_innovative')) * 0.25;
    case 'antagonismDecay':
      return Math.max(0, val('belligerent_conciliatory')) * 0.4;
    case 'improveRelations':
      return Math.max(0, val('belligerent_conciliatory')) * 0.3;
    case 'warScoreCost':
      // Belligerent (left < 0) reduces war score cost up to -0.15
      return -Math.max(0, -val('belligerent_conciliatory')) * 0.15;
    case 'diplomaticRep':
      return Math.max(0, -val('aristocracy_plutocracy')) * 1.5;
    default:
      return 0;
  }
}

export function getArmyStrength(army: { regiments: { strength: number }[] }): number {
  let sum = 0;
  for (const r of army.regiments) sum += r.strength;
  return Math.round(sum);
}

export function getArmyMaxStrength(army: { regiments: { maxStrength: number }[] }): number {
  let sum = 0;
  for (const r of army.regiments) sum += r.maxStrength;
  return Math.round(sum);
}

export function getNavyShipCount(navy: { ships: { count: number }[] }): number {
  let sum = 0;
  for (const g of navy.ships) sum += g.count;
  return sum;
}

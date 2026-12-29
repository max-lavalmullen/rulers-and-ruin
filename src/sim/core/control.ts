// ============================================================================
// EU5 Proximity, Market Access & Control System
// Dijkstra shortest proximity path from Capital across Roads, Rivers & Sea Lanes
// + Monthly Control convergence toward Target Control
// ============================================================================

import { TERRAIN_COMBAT_MODIFIERS } from '../../shared/constants';
import type { Country, GameState, Location } from '../../shared/types';
import { clamp } from './clock';
import { computeCountryModifiers, type ResolvedCountryModifiers } from './modifiers';

interface HeapNode {
  id: string;
  dist: number;
}

/**
 * Lightweight binary min-heap for fast Dijkstra pathfinding (~350 locations).
 */
class MinHeap {
  private data: HeapNode[] = [];

  get size(): number {
    return this.data.length;
  }

  push(id: string, dist: number): void {
    const arr = this.data;
    arr.push({ id, dist });
    let i = arr.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (arr[parent].dist <= arr[i].dist) break;
      const tmp = arr[parent];
      arr[parent] = arr[i];
      arr[i] = tmp;
      i = parent;
    }
  }

  pop(): HeapNode | undefined {
    const arr = this.data;
    if (arr.length === 0) return undefined;
    const top = arr[0];
    const last = arr.pop()!;
    if (arr.length > 0) {
      arr[0] = last;
      let i = 0;
      const n = arr.length;
      while (true) {
        let smallest = i;
        const left = (i << 1) + 1;
        const right = left + 1;
        if (left < n && arr[left].dist < arr[smallest].dist) smallest = left;
        if (right < n && arr[right].dist < arr[smallest].dist) smallest = right;
        if (smallest === i) break;
        const tmp = arr[i];
        arr[i] = arr[smallest];
        arr[smallest] = tmp;
        i = smallest;
      }
    }
    return top;
  }
}

function getLocationBuildingModifierSum(
  state: GameState,
  loc: Location,
  key: 'controlTarget' | 'proximityCostReduction' | 'maritimePresence',
): number {
  let total = 0;
  for (const inst of loc.buildings) {
    if (!inst.active || inst.level <= 0) continue;
    const def = state.buildings[inst.buildingId];
    if (!def) continue;
    const val = def.modifiers[key];
    if (val) {
      total += val * inst.level * Math.max(0.35, inst.staffing);
    }
  }
  return total;
}

/**
 * Computes Dijkstra proximity (0..100) from a single country's capital across
 * adjacent land locations (with road/river/terrain/building modifiers) and
 * coastal sea lanes (scaled by Maritime Presence and Natural Harbors).
 */
export function recomputeCountryProximity(
  state: GameState,
  country: Country,
  mods?: ResolvedCountryModifiers,
  ownedLocations?: Location[],
): void {
  const owned =
    ownedLocations ??
    Object.values(state.locations).filter((l) => !l.isSea && l.ownerId === country.id);
  if (owned.length === 0) return;

  const capital = state.locations[country.capitalLocationId];

  // Fallback: if capital no longer owned, pick highest-pop owned location as capital
  let capLoc: Location | undefined = capital;
  if (!capLoc || capLoc.ownerId !== country.id) {
    let best: Location | undefined;
    for (const loc of owned) {
      if (!best || loc.totalPopulation > best.totalPopulation) {
        best = loc;
      }
    }
    if (!best) return;
    if (capital) capital.isCapital = false;
    country.capitalLocationId = best.id;
    best.isCapital = true;
    capLoc = best;
  }

  // O(1) fast path for single-location sovereign states (common among 175+ 2026 countries!)
  if (owned.length === 1) {
    owned[0].proximity = 100;
    return;
  }

  const resolvedMods = mods ?? computeCountryModifiers(state, country);

  const dist = new Map<string, number>();
  const heap = new MinHeap();
  const MAX_DIST = 100;

  dist.set(capLoc.id, 0);
  heap.push(capLoc.id, 0);

  const countryCostMult = Math.max(0.35, 1 - resolvedMods.proximityCostReduction);

  while (heap.size > 0) {
    const cur = heap.pop()!;
    if (cur.dist > (dist.get(cur.id) ?? Infinity)) continue;
    if (cur.dist >= MAX_DIST) continue;

    const u = state.locations[cur.id];
    if (!u) continue;

    if (!u.isSea) {
      // 1) Land -> Land neighbors
      for (const nextId of u.adjacentIds) {
        const v = state.locations[nextId];
        if (!v || v.isSea) continue;

        const baseCost = (TERRAIN_COMBAT_MODIFIERS[v.terrain]?.proximityCost ?? 10) * 2.55;
        const isOwned = v.ownerId === country.id;
        const isControlled = v.controllerId === country.id;

        let stepCost: number;
        if (isOwned && isControlled) {
          const avgRoad = (u.roadLevel + v.roadLevel) * 0.5;
          const roadMult = Math.max(0.45, 1 - avgRoad * 0.16);
          const riverMult = u.riverEdges.length > 0 && v.riverEdges.length > 0 ? 0.78 : 1.0;
          const bldgRed = clamp(getLocationBuildingModifierSum(state, v, 'proximityCostReduction'), 0, 0.45);
          const devMult = 1 + (v.devastation / 100) * 0.55 + ((v.radiationLevel ?? 0) / 100) * 0.45;
          stepCost = baseCost * roadMult * riverMult * (1 - bldgRed) * countryCostMult * devMult;
        } else if (isOwned) {
          // Occupied owned territory: severe bottleneck
          stepCost = baseCost * 2.2 + 12;
        } else {
          // Foreign transit (allows distant exclaves to have tiny proximity if close)
          const hasAccess =
            v.ownerId !== null &&
            (country.allies.includes(v.ownerId) ||
              country.subjects.includes(v.ownerId) ||
              country.militaryAccess.includes(v.ownerId));
          stepCost = hasAccess ? baseCost * 1.8 + 8 : baseCost * 3.0 + 18;
        }

        const nd = cur.dist + Math.max(1.5, stepCost);
        if (nd < MAX_DIST && nd < (dist.get(nextId) ?? Infinity)) {
          dist.set(nextId, nd);
          heap.push(nextId, nd);
        }
      }

      // 2) Coastal Land -> Adjacent Sea Zones (Embarkation)
      if ((u.ownerId === country.id && u.controllerId === country.id) && u.seaAdjacentIds.length > 0) {
        const portBonus = Math.min(4, getLocationBuildingModifierSum(state, u, 'maritimePresence') * 0.15);
        const harborDiscount = (u.naturalHarbor / 100) * 7;
        const embarkCost = Math.max(2.0, 11 - harborDiscount - portBonus);

        for (const seaId of u.seaAdjacentIds) {
          const s = state.locations[seaId];
          if (!s || !s.isSea) continue;
          const nd = cur.dist + embarkCost;
          if (nd < MAX_DIST && nd < (dist.get(seaId) ?? Infinity)) {
            dist.set(seaId, nd);
            heap.push(seaId, nd);
          }
        }
      }
    } else {
      // Sea Zone -> Adjacent Sea Zones
      for (const seaId of u.seaAdjacentIds) {
        const s = state.locations[seaId];
        if (!s || !s.isSea) continue;
        const baseSea = (TERRAIN_COMBAT_MODIFIERS[s.terrain]?.proximityCost ?? 6) * 1.45;
        // Maritime Presence dramatically cuts proximity loss across sea lanes!
        const presenceFactor = clamp(1.3 - (s.maritimePresence / 100) * 0.9, 0.35, 1.3);
        const stepCost = baseSea * presenceFactor * countryCostMult;
        const nd = cur.dist + Math.max(1.2, stepCost);
        if (nd < MAX_DIST && nd < (dist.get(seaId) ?? Infinity)) {
          dist.set(seaId, nd);
          heap.push(seaId, nd);
        }
      }

      // Sea Zone -> Coastal Owned Land (Disembarkation)
      for (const landId of u.adjacentIds) {
        const v = state.locations[landId];
        if (!v || v.isSea || v.ownerId !== country.id) continue;
        const portBonus = Math.min(4, getLocationBuildingModifierSum(state, v, 'maritimePresence') * 0.15);
        const harborDiscount = (v.naturalHarbor / 100) * 7;
        const disembarkCost = Math.max(2.0, 11 - harborDiscount - portBonus) + (v.controllerId === country.id ? 0 : 18);
        const nd = cur.dist + disembarkCost;
        if (nd < MAX_DIST && nd < (dist.get(landId) ?? Infinity)) {
          dist.set(landId, nd);
          heap.push(landId, nd);
        }
      }
    }
  }

  // Write proximity onto all owned land locations (O(|owned|) instead of O(|V|))
  for (const loc of owned) {
    const d = dist.get(loc.id);
    loc.proximity = d !== undefined ? clamp(100 - d, 0, 100) : 0;
  }
}

/**
 * Recomputes Market Access (0..100) for every location based on travel distance
 * from its Market's center location (using roads, rivers, sea lanes).
 */
export function recomputeMarketAccess(state: GameState): void {
  for (const market of Object.values(state.markets)) {
    const center = state.locations[market.centerLocationId];
    if (!center) continue;

    const dist = new Map<string, number>();
    const heap = new MinHeap();
    dist.set(center.id, 0);
    heap.push(center.id, 0);

    const MAX_DIST = 110;

    while (heap.size > 0) {
      const cur = heap.pop()!;
      if (cur.dist > (dist.get(cur.id) ?? Infinity)) continue;
      if (cur.dist >= MAX_DIST) continue;

      const u = state.locations[cur.id];
      if (!u) continue;

      if (!u.isSea) {
        for (const nextId of u.adjacentIds) {
          const v = state.locations[nextId];
          if (!v || v.isSea) continue;
          const base = TERRAIN_COMBAT_MODIFIERS[v.terrain]?.proximityCost ?? 9;
          const roadMult = Math.max(0.5, 1 - ((u.roadLevel + v.roadLevel) * 0.5) * 0.15);
          const riverMult = u.riverEdges.length > 0 && v.riverEdges.length > 0 ? 0.8 : 1.0;
          const borderPenalty = u.ownerId !== v.ownerId ? 3.5 : 0;
          const nd = cur.dist + Math.max(2, base * roadMult * riverMult + borderPenalty);
          if (nd < MAX_DIST && nd < (dist.get(nextId) ?? Infinity)) {
            dist.set(nextId, nd);
            heap.push(nextId, nd);
          }
        }
        for (const seaId of u.seaAdjacentIds) {
          const s = state.locations[seaId];
          if (!s || !s.isSea) continue;
          const harborBonus = (u.naturalHarbor / 100) * 5;
          const nd = cur.dist + Math.max(2.5, 9 - harborBonus);
          if (nd < MAX_DIST && nd < (dist.get(seaId) ?? Infinity)) {
            dist.set(seaId, nd);
            heap.push(seaId, nd);
          }
        }
      } else {
        for (const seaId of u.seaAdjacentIds) {
          const s = state.locations[seaId];
          if (!s || !s.isSea) continue;
          const nd = cur.dist + Math.max(2, 6 * (1.2 - (s.maritimePresence / 100) * 0.6));
          if (nd < MAX_DIST && nd < (dist.get(seaId) ?? Infinity)) {
            dist.set(seaId, nd);
            heap.push(seaId, nd);
          }
        }
        for (const landId of u.adjacentIds) {
          const v = state.locations[landId];
          if (!v || v.isSea) continue;
          const harborBonus = (v.naturalHarbor / 100) * 5;
          const nd = cur.dist + Math.max(2.5, 9 - harborBonus);
          if (nd < MAX_DIST && nd < (dist.get(landId) ?? Infinity)) {
            dist.set(landId, nd);
            heap.push(landId, nd);
          }
        }
      }
    }

    for (const locId of market.locationIds) {
      const loc = state.locations[locId];
      if (!loc || loc.isSea) continue;
      if (loc.id === center.id) {
        loc.marketAccess = 100;
        continue;
      }
      const d = dist.get(loc.id);
      let access = d !== undefined ? 100 - d * 0.85 : 15;
      if (loc.controllerId !== loc.ownerId) access -= 20;
      access -= loc.devastation * 0.25;
      loc.marketAccess = clamp(access, 10, 100);
    }
  }
}

/**
 * Recomputes Proximity, Target Control, and converges monthly Control across
 * all countries & locations.
 */
export function tickControlMonthly(state: GameState, snapToTarget = false): void {
  // 1. Update sea-zone baseline maritime presence decay/coastal port support
  for (const loc of Object.values(state.locations)) {
    if (!loc.isSea) continue;
    let coastalSupport = 0;
    for (const adjId of loc.adjacentIds) {
      const coast = state.locations[adjId];
      if (!coast || coast.isSea || !coast.ownerId) continue;
      coastalSupport += coast.naturalHarbor * 0.12 + getLocationBuildingModifierSum(state, coast, 'maritimePresence') * 0.8;
    }
    const targetBaseline = clamp(12 + coastalSupport, 10, 65);
    if (loc.maritimePresence > targetBaseline) {
      // Gentle decay when fleets leave; active patrolling navies boost this in military system
      loc.maritimePresence = Math.max(targetBaseline, loc.maritimePresence - 1.5);
    } else if (loc.maritimePresence < targetBaseline) {
      loc.maritimePresence = Math.min(targetBaseline, loc.maritimePresence + 1.0);
    }
  }

  // 2. Pre-index owned land locations by country once (O(L) for 175+ countries!)
  const locationsByCountry = new Map<string, Location[]>();
  for (const loc of Object.values(state.locations)) {
    if (loc.isSea || !loc.ownerId) continue;
    let list = locationsByCountry.get(loc.ownerId);
    if (!list) {
      list = [];
      locationsByCountry.set(loc.ownerId, list);
    }
    list.push(loc);
  }

  // Cache modifiers & active cabinet Increase Control assignments per country
  const modsByCountry = new Map<string, ResolvedCountryModifiers>();
  const cabinetControlBonus = new Map<string, number>();

  for (const country of Object.values(state.countries)) {
    const owned = locationsByCountry.get(country.id);
    if (!owned || owned.length === 0) continue;

    const mods = computeCountryModifiers(state, country);
    modsByCountry.set(country.id, mods);

    for (const slot of country.cabinet) {
      if (slot.mission === 'increase_control' && slot.targetLocationId) {
        const bonus = 20 + slot.skill * 0.15;
        cabinetControlBonus.set(
          slot.targetLocationId,
          (cabinetControlBonus.get(slot.targetLocationId) ?? 0) + bonus,
        );
      }
    }

    recomputeCountryProximity(state, country, mods, owned);
  }

  // 3. Recompute market access across all markets
  recomputeMarketAccess(state);

  // 4. Compute Target Control and converge Control for every land location
  const controlSumByCountry = new Map<string, { weighted: number; popWeight: number }>();

  for (const loc of Object.values(state.locations)) {
    if (loc.isSea) continue;
    if (!loc.ownerId) {
      loc.proximity = 0;
      loc.targetControl = 0;
      loc.control = 0;
      continue;
    }

    const country = state.countries[loc.ownerId];
    if (!country) continue;
    const mods = modsByCountry.get(country.id) ?? computeCountryModifiers(state, country);

    if (loc.controllerId !== loc.ownerId) {
      // Enemy-occupied land loses control rapidly
      loc.targetControl = 0;
      loc.control = snapToTarget ? 0 : Math.max(0, loc.control - 6.5);
    } else {
      const isCore = loc.coreIds.includes(country.id);
      const isIntegrated = isCore || loc.integratedBy.includes(country.id) || loc.isCapital;
      const bldgControl = getLocationBuildingModifierSum(state, loc, 'controlTarget');
      const crownBonus = (country.crownPower - 25) * 0.28;
      const cabinetBonus = cabinetControlBonus.get(loc.id) ?? 0;

      const acceptedCulture =
        loc.dominantCultureId === country.primaryCultureId ||
        country.acceptedCultureIds.includes(loc.dominantCultureId);
      const cultureBonus = acceptedCulture ? 4 : -6;
      const religionBonus = loc.dominantReligionId === country.religionId ? 3 : -6;

      let target =
        loc.proximity +
        crownBonus +
        bldgControl +
        mods.controlTargetBonus +
        cabinetBonus +
        cultureBonus +
        religionBonus -
        loc.devastation * 0.4 -
        (loc.radiationLevel ?? 0) * 0.45;

      if (isCore) target += 5;
      if (!isIntegrated) {
        target = Math.min(55, target - 22);
      }
      if (loc.isCapital) {
        const radFloorDrop = (loc.radiationLevel ?? 0) * 0.7;
        target = Math.max(Math.max(15, 85 - radFloorDrop), target);
      }

      if ((loc.radiationLevel ?? 0) > 0) {
        target = Math.min(target, 100 - (loc.radiationLevel ?? 0) * 0.65);
      }

      loc.targetControl = clamp(target, 0, 100);

      if (snapToTarget) {
        loc.control = loc.targetControl;
      } else {
        const diff = loc.targetControl - loc.control;
        if (Math.abs(diff) <= 0.35) {
          loc.control = loc.targetControl;
        } else {
          const baseRate = cabinetBonus > 0 ? 0.24 : 0.11;
          const stabMult = clamp(1 + country.stability / 250, 0.65, 1.4);
          const step = diff * baseRate * stabMult;
          const minStep = diff > 0 ? 0.45 : -0.45;
          const applied = Math.abs(step) < Math.abs(minStep) ? minStep : step;
          loc.control = clamp(loc.control + applied, 0, 100);
        }
      }
    }

    const weight = Math.max(100, loc.totalPopulation);
    const acc = controlSumByCountry.get(country.id) ?? { weighted: 0, popWeight: 0 };
    acc.weighted += loc.control * weight;
    acc.popWeight += weight;
    controlSumByCountry.set(country.id, acc);
  }

  // 5. Update Country averageControl summary
  for (const country of Object.values(state.countries)) {
    const acc = controlSumByCountry.get(country.id);
    country.averageControl =
      acc && acc.popWeight > 0 ? clamp(acc.weighted / acc.popWeight, 0, 100) : 0;
  }
}

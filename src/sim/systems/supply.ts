import { SHIP_STATS } from '../../shared/constants';
import { supplyCapacity, supplyDemand } from '../../shared/strategy';
import type { Army, Country, GameState, Location } from '../../shared/types';
import { areAtWar } from './utils';

// Prefer a continuous land corridor to committing transports. A contested
// destination can receive deliveries but can't carry them to the next front.
function corridors(state: GameState, country: Country, destinations: Set<string>, lift: number) {
  const root = country.capitalLocationId;
  const parent = new Map<string, string>();
  if (state.locations[root]?.controllerId !== country.id) return parent;
  parent.set(root, '');
  destinations.delete(root);
  if (!destinations.size) return parent;

  const queue = [root];
  const ports: string[] = [];
  const blockades = new Set<string>();
  if (lift)
    for (const n of Object.values(state.navies)) {
      if (
        n.mission === 'blockade' &&
        n.ships.some((g) => g.count && g.hull > 0) &&
        areAtWar(state, country.id, n.ownerId)
      )
        blockades.add(n.locationId);
    }
  const transit = (l: Location) => {
    const id = l.controllerId;
    return (
      !!id &&
      (country.id === id ||
        country.subjects.includes(id) ||
        country.overlordId === id ||
        ((country.allies.includes(id) || country.militaryAccess.includes(id)) &&
          !areAtWar(state, country.id, id)))
    );
  };
  const visit = (from: string, id: string, sea: boolean) => {
    const l = state.locations[id];
    if (!l || parent.has(id)) return;
    if (l.isSea) {
      if (!sea || !lift || blockades.has(id)) return;
    } else if (!transit(l)) {
      if (l.controllerId && destinations.has(id) && areAtWar(state, country.id, l.controllerId)) {
        destinations.delete(id);
        parent.set(id, from);
      }
      return;
    }
    parent.set(id, from);
    destinations.delete(id);
    queue.push(id);
  };
  let i = 0;
  for (; i < queue.length && destinations.size; i++) {
    const l = state.locations[queue[i]];
    for (const next of l.adjacentIds) visit(l.id, next, false);
    if (lift && l.isCoastal) ports.push(l.id);
  }
  if (lift && destinations.size) {
    for (const id of ports) for (const next of state.locations[id].seaAdjacentIds) visit(id, next, true);
    for (; i < queue.length && destinations.size; i++) {
      const l = state.locations[queue[i]];
      for (const next of l.adjacentIds) visit(l.id, next, l.isSea || l.isCoastal);
      if (l.isSea || l.isCoastal) for (const next of l.seaAdjacentIds) visit(l.id, next, true);
    }
  }
  return parent;
}

export function updateSupply(state: GameState) {
  if (state.date.year < 1995) return;
  const groups = new Map<string, Army[]>();
  const lifts = new Map<string, number>();
  const embarked = new Set<string>();
  for (const n of Object.values(state.navies)) {
    if (n.embarkedArmyId) {
      embarked.add(n.embarkedArmyId);
      continue;
    }
    if (n.mission === 'blockade') continue;
    const lift = n.ships.reduce(
      (sum, g) => sum + (g.count * SHIP_STATS[g.type].transportSlots * g.hull) / 100,
      0,
    );
    if (lift) lifts.set(n.ownerId, (lifts.get(n.ownerId) ?? 0) + lift);
  }
  for (const a of Object.values(state.armies)) {
    a.supplyRatio = 1;
    delete a.supplyRoute;
    delete a.supplyBottleneck;
    if (embarked.has(a.id) || state.locations[a.locationId]?.isSea) continue;
    const list = groups.get(a.ownerId);
    if (list) list.push(a);
    else groups.set(a.ownerId, [a]);
  }
  for (const [id, armies] of groups) {
    const c = state.countries[id];
    if (!c) continue;
    const lift = lifts.get(id) ?? 0;
    const parent = corridors(state, c, new Set(armies.map((a) => a.locationId)), lift);
    const loads = new Map<string, number>();
    const local = new Map<string, number>();
    let convoyDemand = 0;
    for (const a of armies) {
      const demand = supplyDemand(a);
      local.set(a.locationId, (local.get(a.locationId) ?? 0) + demand);
      const route: string[] = [];
      let convoy = false;
      for (let node: string | undefined = a.locationId; node && parent.has(node); node = parent.get(node)) {
        route.push(node);
        if (state.locations[node].isSea) convoy = true;
        else loads.set(node, (loads.get(node) ?? 0) + demand);
      }
      a.supplyRoute = route.reverse();
      if (convoy) convoyDemand += demand;
    }
    // Allocate shared capacity proportionally using pre-movement demand.
    for (const a of armies) {
      const route = a.supplyRoute!;
      const loc = state.locations[a.locationId];
      if (!loc) continue;
      let ratio = Math.min(1, supplyCapacity(loc, c) / Math.max(1, local.get(loc.id)!));
      if (ratio < 1) a.supplyBottleneck = loc.id;
      if (!route.length) ratio = Math.min(ratio, 0.15);
      for (const node of route) {
        const l = state.locations[node];
        const throughput = l.isSea
          ? lift / Math.max(1, convoyDemand)
          : (supplyCapacity(l, c) * (node === c.capitalLocationId ? 5 : 2)) / Math.max(1, loads.get(node)!);
        if (throughput < ratio) {
          ratio = throughput;
          a.supplyBottleneck = l.isSea ? 'convoys' : node;
        }
      }
      a.supplyRatio = Math.max(0, ratio);
    }
  }
}

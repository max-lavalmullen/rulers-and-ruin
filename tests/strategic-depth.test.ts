import { describe, it, expect } from 'vitest';
import { SimulationEngine } from '../src/sim/core/engine';
import { tickEconomyMonthly } from '../src/sim/core/economy';
import { refreshGlobalMetrics } from '../src/sim/core/colonization';
import {
  planSpaceMissions,
  tickSpaceDaily,
  updateSpaceProduction,
  buildSpaceFleet,
  moveSpaceFleet,
} from '../src/sim/systems/space';
import { updateSupply } from '../src/sim/systems/supply';
import { declareWar } from '../src/sim/systems/diplomacy';
import { startingIndicators, modernStart } from '../src/data/modernStarts';
import { reliability } from '../src/shared/strategy';

describe('Modern campaign links', () => {
  it('uses observations where available and keeps missing indicators distinct from zero', () => {
    expect(startingIndicators('niger')).toMatchObject({
      iso: 'NE',
      year: 2022,
      internet: 13,
      electricity: 20.1,
    });
    expect(startingIndicators('usa')?.literacy).toBeUndefined();
    expect(modernStart('taiwan').advanced).toBe(true);
    expect(modernStart('afghanistan').rebuilding).toBe(true);
  });
  it('shares a land bottleneck, cuts a corridor under occupation and reroutes via allied territory', () => {
    const s = new SimulationEngine(2026, 'usa', '2026').state;
    const [a, b] = Object.values(s.armies).filter((a) => a.ownerId === 'usa');
    s.armies = { [a.id]: a, [b.id]: b };
    const root = s.locations[s.countries.usa.capitalLocationId];
    const bridge = s.locations.houston,
      second = s.locations.us_wyoming,
      front = s.locations.san_francisco;
    s.navies = {};
    root.adjacentIds = [bridge.id];
    bridge.adjacentIds = [front.id, second.id];
    bridge.development = 0;
    bridge.roadLevel = 0;
    bridge.buildings = [];
    bridge.isCapital = false;
    for (const l of [front, second]) {
      l.adjacentIds = [bridge.id];
      l.roadLevel = 8;
    }
    a.locationId = front.id;
    b.locationId = second.id;
    updateSupply(s);
    expect(a.supplyRoute).toEqual([root.id, bridge.id, front.id]);
    expect(a.supplyBottleneck).toBe(bridge.id);
    const loaded = a.supplyRatio!;
    expect(loaded).toBeLessThan(1);
    expect(b.supplyRatio).toBe(loaded);
    bridge.district = 'depot';
    updateSupply(s);
    expect(a.supplyRatio!).toBeGreaterThan(loaded);
    bridge.controllerId = 'iran';
    updateSupply(s);
    expect(a.supplyRoute).toEqual([]);
    expect(a.supplyRatio).toBeLessThanOrEqual(0.15);
    const bypass = s.locations[s.countries.canada.capitalLocationId];
    root.adjacentIds.push(bypass.id);
    bypass.adjacentIds = [front.id];
    s.countries.usa.militaryAccess.push('canada');
    updateSupply(s);
    expect(a.supplyRoute).toEqual([root.id, bypass.id, front.id]);
  });
  it('requires spare transports and stops overseas supply across an enemy blockade', () => {
    const s = new SimulationEngine(2026, 'usa', '2026').state;
    const a = Object.values(s.armies).find((a) => a.ownerId === 'usa')!;
    const root = s.locations[s.countries.usa.capitalLocationId],
      port = s.locations.us_hawaii;
    const sea = s.locations.sea_us_east;
    root.isCoastal = port.isCoastal = true;
    root.adjacentIds = [];
    root.seaAdjacentIds = [sea.id];
    sea.adjacentIds = [root.id, port.id];
    sea.seaAdjacentIds = [];
    port.seaAdjacentIds = [sea.id];
    port.adjacentIds = [];
    a.locationId = port.id;
    const navy = s.navies.navy_usa_2nd;
    s.armies = { [a.id]: a };
    s.navies = {};
    updateSupply(s);
    expect(a.supplyRoute).toEqual([]);
    s.navies[navy.id] = navy;
    updateSupply(s);
    expect(a.supplyRoute).toEqual([root.id, sea.id, port.id]);
    const enemy: typeof navy = {
      ...navy,
      id: 'enemy',
      ownerId: 'china',
      mission: 'blockade',
      locationId: sea.id,
    };
    s.navies.enemy = enemy;
    updateSupply(s);
    expect(a.supplyRoute).toContain(sea.id);
    expect(declareWar(s, 'usa', 'china', 'orbital_supremacy', undefined, false, 'cb_2026_orb').ok).toBe(
      true,
    );
    updateSupply(s);
    expect(a.supplyRoute).toEqual([]);
    enemy.mission = 'idle';
    updateSupply(s);
    expect(a.supplyRoute).toContain(sea.id);
  });
  it('charges for aging infrastructure, deferral and offworld support without ticking on previews', () => {
    const e = new SimulationEngine(2026, 'usa', '2026'),
      s = e.state,
      c = s.countries.usa;
    s.date.year = 2037;
    tickEconomyMonthly(s, false);
    const base = c.monthlyBalance.renewalExpense!;
    expect(base).toBeGreaterThan(0);
    s.locations.houston.district = 'depot';
    s.spaceBodies!.sol_luna.ownerId = 'usa';
    tickEconomyMonthly(s, false);
    expect(c.monthlyBalance.renewalExpense!).toBeLessThan(base);
    expect(c.monthlyBalance.colonyExpense).toBe(8);
    e.dispatch({ type: 'SET_MAINTENANCE', policy: 'defer' });
    expect(c.monthlyBalance.renewalExpense!).toBeCloseTo(c.monthlyBalance.renewalNeed! * 0.4, 1);
    e.dispatch({ type: 'SET_MAINTENANCE', policy: 'renew' });
    expect(c.maintenancePolicy).toBe('defer');
    expect(reliability(c)).toBe(1);
    tickEconomyMonthly(s, true);
    expect(reliability(c)).toBe(0.99);
    s.dayCount += 365;
    e.dispatch({ type: 'SET_MAINTENANCE', policy: 'renew' });
    tickEconomyMonthly(s, true);
    expect(reliability(c)).toBe(1);
    e.loadSavePayload(e.createSavePayload());
    expect(e.state.countries.usa.maintenancePolicy).toBe('renew');
  });
  it('lets rivals launch, fly, settle and develop while the player is still on Earth', () => {
    const e = new SimulationEngine(2026, 'niger', '2026'),
      s = e.state,
      c = s.countries.usa;
    c.researchedAdvanceIds.push('orbital_colonization', 'lunar_bases');
    refreshGlobalMetrics(s);
    expect(c.orbitalProgram).toBe(true);
    expect(s.solarSystemUnlocked).toBe(false);
    const minerals = c.spaceMinerals!;
    updateSpaceProduction(s, true);
    expect(c.spaceMinerals!).toBeGreaterThan(minerals);
    const cash = c.treasury;
    c.treasury = 0;
    planSpaceMissions(s);
    expect(Object.keys(s.spaceFleets!)).toHaveLength(0);
    c.treasury = 10000 + cash;
    const before = c.treasury;
    planSpaceMissions(s);
    expect(c.treasury).toBe(before - 300);
    expect(Object.values(s.spaceFleets!)[0].targetPath).toEqual(['sol_luna']);
    expect(s.spaceBodies!.sol_luna.ownerId).toBeNull();
    for (let day = 0; day < 10; day++) tickSpaceDaily(s);
    planSpaceMissions(s);
    expect(s.spaceBodies!.sol_luna.ownerId).toBe('usa');
    planSpaceMissions(s);
    expect(s.spaceBodies!.sol_luna.hasOrbitalShipyard).toBe(true);
    expect(s.spaceBodies!.sol_earth.ownerId).toBeNull();
    expect(s.countries.niger.spaceMinerals).toBe(0);
    expect(s.interstellarUnlocked).toBe(false);
    const paid = c.spaceMinerals;
    refreshGlobalMetrics(s);
    expect(c.spaceMinerals).toBe(paid);
    e.loadSavePayload(e.createSavePayload());
    expect(e.state.countries.usa.nextExpeditionDay).toBeGreaterThan(0);
  });
  it('keeps peaceful rival orbits neutral and FTL access national', () => {
    const s = new SimulationEngine(2026, 'usa', '2026').state;
    const china = s.countries.china;
    s.countries.usa.researchedAdvanceIds.push('orbital_colonization', 'ftl_hyperlane_drives');
    china.researchedAdvanceIds.push('orbital_colonization');
    china.treasury = 2000;
    refreshGlobalMetrics(s);
    expect(s.interstellarUnlocked).toBe(true);
    const moon = s.spaceBodies!.sol_luna;
    moon.ownerId = 'usa';
    moon.hasOrbitalShipyard = true;
    moon.defenseStrength = 35;
    expect(buildSpaceFleet(s, 'usa', moon.id, 'corvette').ok).toBe(true);
    expect(buildSpaceFleet(s, 'china', 'sol_earth', 'corvette').ok).toBe(true);
    const f = Object.values(s.spaceFleets!).find((f) => f.countryId === 'china')!;
    const star = Object.values(s.spaceBodies!).find((b) => b.tier === 'interstellar')!;
    expect(moveSpaceFleet(s, 'china', f.id, star.id).ok).toBe(false);
    moveSpaceFleet(s, 'china', f.id, moon.id);
    for (let day = 0; day < 10; day++) tickSpaceDaily(s);
    expect(s.spaceBattles).toEqual([]);
    expect(moon.defenseStrength).toBe(35);
    expect(moon.ownerId).toBe('usa');
  });
});

import { describe, expect, it } from 'vitest';
import { MAP_BOUNDS, POP_CLASS_LIST, START_DATE } from '../src/shared/constants';
import type { GameState } from '../src/shared/types';
import { SimulationEngine } from '../src/sim/core/engine';
import { computeCountryModifiers } from '../src/sim/core/modifiers';
import {
  areAtWar,
  canResearchAdvance,
  evaluatePeaceTreaty,
  findLandPath,
  getArmyStrength,
  getCountryModifierSum,
} from '../src/sim/systems/index';

function assertFiniteNumber(val: number, label: string): void {
  expect(Number.isFinite(val), `${label} should be finite, got ${val}`).toBe(true);
}

function assertNoNaNOrInfinity(state: GameState, context: string): void {
  for (const [cid, c] of Object.entries(state.countries)) {
    assertFiniteNumber(c.treasury, `${context} country[${cid}].treasury`);
    assertFiniteNumber(c.monthlyBalance.totalIncome, `${context} country[${cid}].totalIncome`);
    assertFiniteNumber(c.monthlyBalance.totalExpense, `${context} country[${cid}].totalExpense`);
    assertFiniteNumber(c.monthlyBalance.netBalance, `${context} country[${cid}].netBalance`);
    assertFiniteNumber(c.stability, `${context} country[${cid}].stability`);
    assertFiniteNumber(c.legitimacy, `${context} country[${cid}].legitimacy`);
    assertFiniteNumber(c.prestige, `${context} country[${cid}].prestige`);
    assertFiniteNumber(c.crownPower, `${context} country[${cid}].crownPower`);
    assertFiniteNumber(c.manpower, `${context} country[${cid}].manpower`);
    assertFiniteNumber(c.availableLevies, `${context} country[${cid}].availableLevies`);
    assertFiniteNumber(c.antagonism, `${context} country[${cid}].antagonism`);
    assertFiniteNumber(c.warExhaustion, `${context} country[${cid}].warExhaustion`);
    assertFiniteNumber(c.totalPopulation, `${context} country[${cid}].totalPopulation`);
    assertFiniteNumber(c.averageControl, `${context} country[${cid}].averageControl`);
    for (const [eid, est] of Object.entries(c.estates)) {
      assertFiniteNumber(est.power, `${context} country[${cid}].estates[${eid}].power`);
      assertFiniteNumber(est.satisfaction, `${context} country[${cid}].estates[${eid}].satisfaction`);
      assertFiniteNumber(est.wealth, `${context} country[${cid}].estates[${eid}].wealth`);
    }
    for (const [svId, sv] of Object.entries(c.societalValues)) {
      assertFiniteNumber(sv.value, `${context} country[${cid}].societal[${svId}].value`);
      assertFiniteNumber(sv.target, `${context} country[${cid}].societal[${svId}].target`);
    }
  }

  for (const [mid, m] of Object.entries(state.markets)) {
    assertFiniteNumber(m.foodPrice, `${context} market[${mid}].foodPrice`);
    assertFiniteNumber(m.foodBalance, `${context} market[${mid}].foodBalance`);
    for (const [gid, price] of Object.entries(m.goodsPrices)) {
      assertFiniteNumber(price, `${context} market[${mid}].goodsPrices[${gid}]`);
      expect(price, `${context} market[${mid}].goodsPrices[${gid}] > 0`).toBeGreaterThan(0);
    }
    for (const [gid, sup] of Object.entries(m.goodsSupply)) {
      assertFiniteNumber(sup, `${context} market[${mid}].goodsSupply[${gid}]`);
    }
    for (const [gid, dem] of Object.entries(m.goodsDemand)) {
      assertFiniteNumber(dem, `${context} market[${mid}].goodsDemand[${gid}]`);
    }
  }

  for (const [lid, loc] of Object.entries(state.locations)) {
    assertFiniteNumber(loc.control, `${context} loc[${lid}].control`);
    assertFiniteNumber(loc.targetControl, `${context} loc[${lid}].targetControl`);
    assertFiniteNumber(loc.proximity, `${context} loc[${lid}].proximity`);
    assertFiniteNumber(loc.development, `${context} loc[${lid}].development`);
    assertFiniteNumber(loc.foodStockpile, `${context} loc[${lid}].foodStockpile`);
    assertFiniteNumber(loc.foodProduction, `${context} loc[${lid}].foodProduction`);
    assertFiniteNumber(loc.foodConsumption, `${context} loc[${lid}].foodConsumption`);
    assertFiniteNumber(loc.diseaseIntensity, `${context} loc[${lid}].diseaseIntensity`);
    assertFiniteNumber(loc.totalPopulation, `${context} loc[${lid}].totalPopulation`);
    for (const pop of loc.pops) {
      assertFiniteNumber(pop.size, `${context} loc[${lid}].pop[${pop.id}].size`);
      assertFiniteNumber(pop.literacy, `${context} loc[${lid}].pop[${pop.id}].literacy`);
      assertFiniteNumber(pop.satisfaction, `${context} loc[${lid}].pop[${pop.id}].satisfaction`);
      assertFiniteNumber(pop.raisedAsLevy, `${context} loc[${lid}].pop[${pop.id}].raisedAsLevy`);
      expect(pop.size).toBeGreaterThanOrEqual(0);
    }
  }

  for (const [aid, army] of Object.entries(state.armies)) {
    assertFiniteNumber(army.morale, `${context} army[${aid}].morale`);
    assertFiniteNumber(army.maxMorale, `${context} army[${aid}].maxMorale`);
    assertFiniteNumber(army.foodSupply, `${context} army[${aid}].foodSupply`);
    for (const reg of army.regiments) {
      assertFiniteNumber(reg.strength, `${context} army[${aid}].reg[${reg.id}].strength`);
      assertFiniteNumber(reg.morale, `${context} army[${aid}].reg[${reg.id}].morale`);
      expect(reg.strength).toBeGreaterThanOrEqual(0);
    }
  }

  for (const [bid, battle] of Object.entries(state.battles)) {
    assertFiniteNumber(battle.attackerStrength, `${context} battle[${bid}].attackerStrength`);
    assertFiniteNumber(battle.defenderStrength, `${context} battle[${bid}].defenderStrength`);
    assertFiniteNumber(battle.attackerMorale, `${context} battle[${bid}].attackerMorale`);
    assertFiniteNumber(battle.defenderMorale, `${context} battle[${bid}].defenderMorale`);
  }
}

describe('EU5 Cute — Headless Simulation Verification Suite', () => {
  it('1. World Integrity: 6-continent global map, valid polygons, strict island separation, sea connectivity, 45+ countries, capitals, markets & pops', () => {
    const engine = new SimulationEngine(1337, 'france');
    const state = engine.state;

    const allLocs = Object.values(state.locations);
    const landLocs = allLocs.filter((l) => !l.isSea);
    const seaLocs = allLocs.filter((l) => l.isSea);

    expect(allLocs.length).toBeGreaterThanOrEqual(550);
    expect(landLocs.length).toBeGreaterThanOrEqual(450);
    expect(seaLocs.length).toBeGreaterThanOrEqual(80);

    // Valid polygon vertices within MAP_BOUNDS and valid symmetric adjacency
    const continentCounts: Record<string, number> = {};
    for (const loc of allLocs) {
      expect(loc.polygon.length, `loc ${loc.id} polygon vertices`).toBeGreaterThanOrEqual(3);
      for (const [vx, vz] of loc.polygon) {
        assertFiniteNumber(vx, `loc[${loc.id}].poly.x`);
        assertFiniteNumber(vz, `loc[${loc.id}].poly.z`);
        expect(vx).toBeGreaterThanOrEqual(MAP_BOUNDS.minX - 2);
        expect(vx).toBeLessThanOrEqual(MAP_BOUNDS.maxX + 2);
        expect(vz).toBeGreaterThanOrEqual(MAP_BOUNDS.minZ - 2);
        expect(vz).toBeLessThanOrEqual(MAP_BOUNDS.maxZ + 2);
      }
      assertFiniteNumber(loc.centroid[0], `loc[${loc.id}].centroid.x`);
      assertFiniteNumber(loc.centroid[1], `loc[${loc.id}].centroid.z`);

      if (!loc.isSea && loc.continent) {
        continentCounts[loc.continent] = (continentCounts[loc.continent] ?? 0) + 1;
      }

      // Adjacency references valid locations
      for (const adjId of loc.adjacentIds) {
        expect(state.locations[adjId], `loc ${loc.id} invalid adj ${adjId}`).toBeDefined();
      }
      for (const seaId of loc.seaAdjacentIds) {
        expect(state.locations[seaId], `loc ${loc.id} invalid seaAdj ${seaId}`).toBeDefined();
      }
    }

    // All 6 inhabited continents must be populated with real locations
    for (const continent of [
      'europe',
      'asia',
      'africa',
      'north_america',
      'south_america',
      'oceania',
    ]) {
      expect(
        continentCounts[continent] ?? 0,
        `Continent ${continent} should have substantial land locations`,
      ).toBeGreaterThanOrEqual(20);
    }

    // Afro-Eurasia is the largest single connected landmass (~50-75% of global land),
    // strictly < 80% because Americas, Oceania, Britain, Ireland, Japan, Madagascar are separate!
    const visitedLand = new Set<string>();
    const startLand = state.locations[state.countries['france'].capitalLocationId] ?? landLocs[0];
    const queue = [startLand.id];
    visitedLand.add(startLand.id);
    while (queue.length > 0) {
      const curr = state.locations[queue.shift()!];
      for (const adjId of curr.adjacentIds) {
        const adj = state.locations[adjId];
        if (adj && !adj.isSea && !visitedLand.has(adjId)) {
          visitedLand.add(adjId);
          queue.push(adjId);
        }
      }
    }
    const afroEurasiaShare = visitedLand.size / landLocs.length;
    expect(afroEurasiaShare).toBeGreaterThan(0.5);
    expect(afroEurasiaShare).toBeLessThan(0.8);

    // Strict island separation: ZERO walkable land paths across channels/oceans
    const forbiddenCrossWaterPairs: Array<[string, string]> = [
      ['paris', 'london'],
      ['london', 'dublin'],
      ['naples', 'palermo'],
      ['kyoto', 'seoul'],
      ['sofala', 'antananarivo'],
      ['paris', 'new_york'],
      ['bangkok', 'darwin'],
    ];
    for (const [a, b] of forbiddenCrossWaterPairs) {
      expect(
        findLandPath(state, a, b, 'france', true),
        `Strict island integrity violated: walkable land path found between ${a} and ${b}`,
      ).toEqual([]);
    }

    // Check sea connectivity: inspect all sea connected components (main world ocean > 85%)
    const seaVisited = new Set<string>();
    const seaComponents: string[][] = [];
    for (const s of seaLocs) {
      if (seaVisited.has(s.id)) continue;
      const q = [s.id];
      seaVisited.add(s.id);
      const comp: string[] = [];
      while (q.length > 0) {
        const curr = state.locations[q.shift()!];
        comp.push(curr.id);
        for (const adjId of [...curr.adjacentIds, ...curr.seaAdjacentIds]) {
          const adj = state.locations[adjId];
          if (adj && adj.isSea && !seaVisited.has(adjId)) {
            seaVisited.add(adjId);
            q.push(adjId);
          }
        }
      }
      seaComponents.push(comp);
    }
    seaComponents.sort((a, b) => b.length - a.length);
    expect(
      seaComponents[0].length / seaLocs.length,
      `Sea components fragmented: ${JSON.stringify(seaComponents.map((c) => ({ len: c.length, sample: c.slice(0, 4) })))}`,
    ).toBeGreaterThan(0.85);

    // 45+ 1337 countries with valid capitals owned by that country
    const countries = Object.values(state.countries);
    expect(countries.length).toBeGreaterThanOrEqual(45);
    for (const c of countries) {
      const cap = state.locations[c.capitalLocationId];
      expect(cap, `Country ${c.id} capital ${c.capitalLocationId} missing`).toBeDefined();
      expect(cap.isSea, `Country ${c.id} capital is sea`).toBe(false);
      expect(cap.ownerId, `Country ${c.id} does not own capital ${cap.id}`).toBe(c.id);
      expect(c.totalPopulation, `Country ${c.id} positive pop`).toBeGreaterThan(0);
    }

    // Valid markets
    const markets = Object.values(state.markets);
    expect(markets.length).toBeGreaterThanOrEqual(10);
    for (const m of markets) {
      const center = state.locations[m.centerLocationId];
      expect(center, `Market ${m.id} center missing`).toBeDefined();
      expect(m.locationIds.length).toBeGreaterThan(0);
      expect(Object.keys(m.goodsPrices).length).toBeGreaterThanOrEqual(15);
    }

    // Positive pops across all 8 EU5 classes, multiple cultures & religions
    const popClassTotals: Record<string, number> = {};
    const seenCultures = new Set<string>();
    const seenReligions = new Set<string>();
    for (const loc of landLocs) {
      expect(loc.pops.length, `land loc ${loc.id} should have pops`).toBeGreaterThan(0);
      expect(loc.totalPopulation).toBeGreaterThan(0);
      for (const pop of loc.pops) {
        popClassTotals[pop.popClass] = (popClassTotals[pop.popClass] ?? 0) + pop.size;
        seenCultures.add(pop.cultureId);
        seenReligions.add(pop.religionId);
      }
    }
    for (const cls of POP_CLASS_LIST) {
      expect(popClassTotals[cls] ?? 0, `PopClass ${cls} should have positive global pops`).toBeGreaterThan(0);
    }
    expect(seenCultures.size).toBeGreaterThanOrEqual(15);
    expect(seenReligions.size).toBeGreaterThanOrEqual(4);

    assertNoNaNOrInfinity(state, 'initial-1337');
  });

  it('2. Multi-Year Stability (10+ years incl. Black Death outbreak) with ZERO NaN/Infinity', () => {
    const engine = new SimulationEngine(1337, 'france');
    const state = engine.state;
    expect(state.date).toEqual(START_DATE);

    // Run 11 game years (~132 monthly ticks, 1337 -> 1348) so Black Death erupts in 1346-1347 and spreads!
    let monthsSeen = 0;
    let lastMonth = state.date.month;
    let peakDiseaseLocations = 0;
    let blackDeathActivated = false;

    const totalDays = 365 * 11 + 15;
    for (let d = 0; d < totalDays; d++) {
      engine.stepDay();
      if (state.date.month !== lastMonth) {
        lastMonth = state.date.month;
        monthsSeen++;

        if (state.situations.black_death.active) {
          blackDeathActivated = true;
          const infected = Object.values(state.locations).filter(
            (l) => !l.isSea && l.diseaseIntensity > 1,
          ).length;
          peakDiseaseLocations = Math.max(peakDiseaseLocations, infected);
        }

        // Check full numerical integrity every 12 months
        if (monthsSeen % 12 === 0) {
          assertNoNaNOrInfinity(state, `month-${monthsSeen} (${state.date.year}-${state.date.month})`);
        }
      }
    }

    expect(monthsSeen).toBeGreaterThanOrEqual(130);
    expect(state.date.year).toBeGreaterThanOrEqual(1348);
    expect(blackDeathActivated, 'Black Death situation should activate by 1348').toBe(true);
    expect(peakDiseaseLocations, 'Black Death should infect multiple locations').toBeGreaterThanOrEqual(3);
    expect(state.situations.black_death.deathsTotal ?? 0).toBeGreaterThan(0);
    assertNoNaNOrInfinity(state, 'final-1348');
  }, 30000);

  it('3. Proximity & Control decays with distance from capital and rises with roads & Cabinet task', () => {
    const engine = new SimulationEngine(1337, 'france');
    const state = engine.state;
    const france = state.countries['france'];
    const cap = state.locations[france.capitalLocationId];
    expect(cap.proximity).toBe(100);

    // Find owned French locations and compare near vs far proximity
    const frenchLocs = Object.values(state.locations).filter(
      (l) => !l.isSea && l.ownerId === 'france' && l.id !== cap.id,
    );
    expect(frenchLocs.length).toBeGreaterThanOrEqual(5);

    const directNeighbors = frenchLocs.filter((l) => cap.adjacentIds.includes(l.id));
    const distantLocs = frenchLocs.filter((l) => !cap.adjacentIds.includes(l.id));
    expect(directNeighbors.length).toBeGreaterThan(0);
    expect(distantLocs.length).toBeGreaterThan(0);

    const avgNearProx =
      directNeighbors.reduce((s, l) => s + l.proximity, 0) / directNeighbors.length;
    const avgFarProx =
      distantLocs.reduce((s, l) => s + l.proximity, 0) / distantLocs.length;
    expect(avgNearProx).toBeLessThan(100);
    expect(avgFarProx).toBeLessThan(avgNearProx);

    // Pick a distant location with control < 80 and roadLevel < 3
    const targetLoc =
      distantLocs.sort((a, b) => a.proximity - b.proximity).find((l) => l.roadLevel < 3) ??
      distantLocs[0];
    const baseProximity = targetLoc.proximity;
    const baseTargetControl = targetLoc.targetControl;

    // Give France enough treasury to build roads along the path from capital -> targetLoc
    france.treasury = 5000;
    const path = findLandPath(state, cap.id, targetLoc.id, 'france', true);
    for (const lid of [cap.id, ...path]) {
      const loc = state.locations[lid];
      if (loc && loc.ownerId === 'france') {
        while (loc.roadLevel < 3) {
          engine.dispatch({ type: 'UPGRADE_ROAD', locationId: lid });
        }
      }
    }

    // Step 1 month to recompute proximity & control
    engine.dispatch({ type: 'STEP_DAYS', days: 35 });
    expect(
      targetLoc.proximity,
      `Upgrading roads should increase proximity for ${targetLoc.id}`,
    ).toBeGreaterThan(baseProximity);

    // Assign Cabinet minister to 'increase_control' on targetLoc
    const targetBeforeCabinet = targetLoc.targetControl;
    const controlBeforeCabinet = targetLoc.control;
    const slot = france.cabinet[0];
    expect(slot).toBeDefined();
    engine.dispatch({
      type: 'ASSIGN_CABINET',
      slotId: slot.id,
      mission: 'increase_control',
      targetLocationId: targetLoc.id,
    });

    // Step 3 months so Cabinet raises targetControl and monthly Control converges upward
    engine.dispatch({ type: 'STEP_DAYS', days: 95 });
    expect(targetLoc.targetControl).toBeGreaterThan(targetBeforeCabinet);
    expect(targetLoc.control).toBeGreaterThan(controlBeforeCabinet);
    expect(targetLoc.targetControl).toBeGreaterThan(baseTargetControl);
  });

  it('4. Dynamic Market Prices & Profitable Trade Routes', () => {
    const engine = new SimulationEngine(1337, 'venice');
    const state = engine.state;

    // Snapshot initial prices across markets
    const initialPrices = new Map<string, number>();
    for (const m of Object.values(state.markets)) {
      for (const [gid, price] of Object.entries(m.goodsPrices)) {
        initialPrices.set(`${m.id}:${gid}`, price);
      }
    }

    // Advance 6 months and verify prices dynamically shift within min/max bounds
    for (let i = 0; i < 6; i++) {
      engine.dispatch({ type: 'STEP_DAYS', days: 31 });
    }

    let changedCount = 0;
    for (const m of Object.values(state.markets)) {
      for (const [gid, price] of Object.entries(m.goodsPrices)) {
        const def = state.goods[gid];
        expect(price).toBeGreaterThanOrEqual(def.minPrice - 0.01);
        expect(price).toBeLessThanOrEqual(def.maxPrice + 0.01);
        if (Math.abs(price - (initialPrices.get(`${m.id}:${gid}`) ?? price)) > 0.001) {
          changedCount++;
        }
      }
    }
    expect(changedCount, 'Market prices should move dynamically with supply/demand').toBeGreaterThan(10);

    // Trigger AUTO_OPTIMIZE_TRADE for Venice and verify profitable trade routes & tradeIncome
    engine.dispatch({ type: 'AUTO_OPTIMIZE_TRADE' });
    engine.dispatch({ type: 'STEP_DAYS', days: 32 });

    const veniceRoutes = state.tradeRoutes.filter(
      (r) => r.ownerCountryId === 'venice' && r.profitPerMonth > 0,
    );
    expect(veniceRoutes.length, 'Venice should establish profitable trade routes').toBeGreaterThan(0);
    expect(state.countries['venice'].monthlyBalance.tradeIncome).toBeGreaterThan(0);
  });

  it('5. Raising Levies reduces Pop availability, casualties reduce Pop count, Disband returns survivors', () => {
    const engine = new SimulationEngine(1337, 'france');
    const state = engine.state;

    const frenchLocs = Object.values(state.locations).filter(
      (l) => !l.isSea && l.ownerId === 'france',
    );
    const totalPopBefore = frenchLocs.reduce((s, l) => s + l.totalPopulation, 0);
    const availableBefore = state.countries['france'].availableLevies;
    expect(availableBefore).toBeGreaterThan(0);

    // Raise levies
    engine.dispatch({ type: 'RAISE_LEVIES' });

    const raisedArmies = Object.values(state.armies).filter(
      (a) => a.ownerId === 'france' && a.isRaisedLevy,
    );
    expect(raisedArmies.length).toBeGreaterThan(0);

    const totalRaisedOnPops = frenchLocs.reduce(
      (sum, loc) => sum + loc.pops.reduce((ps, p) => ps + p.raisedAsLevy, 0),
      0,
    );
    expect(totalRaisedOnPops, 'Pops should record raisedAsLevy > 0').toBeGreaterThan(0);
    expect(state.countries['france'].availableLevies).toBeLessThan(availableBefore);

    // Simulate levy casualties by reducing levy regiment strength and verifying pop casualties on disband/battle
    // Also test real combat casualty path by starting a war and running a battle with raised levies!
    const levyArmy = raisedArmies[0];
    const levyReg = levyArmy.regiments.find((r) => r.category === 'levy' && r.sourceLocationId);
    expect(levyReg).toBeDefined();

    // Put England and France at war and clash the raised levy army against an enemy army in the same tile
    engine.dispatch({
      type: 'DECLARE_WAR',
      targetCountryId: 'england',
      cbType: 'conquest',
    });
    expect(areAtWar(state, 'france', 'england')).toBe(true);

    // Move an English army into the levy army's location so a real battle inflicts levy casualties
    const engArmy = Object.values(state.armies).find((a) => a.ownerId === 'england');
    expect(engArmy).toBeDefined();
    engArmy!.locationId = levyArmy.locationId;
    engArmy!.targetPath = [];
    levyArmy.targetPath = [];

    // Step days until battle completes (or up to 60 days)
    let sawBattle = false;
    for (let d = 0; d < 60; d++) {
      engine.stepDay();
      if (Object.keys(state.battles).length > 0) sawBattle = true;
      if (sawBattle && Object.keys(state.battles).length === 0) break;
    }
    expect(sawBattle, 'A battle should occur between opposing armies').toBe(true);

    // Disband levies and verify raisedAsLevy returns to 0 and pop count reflects real casualties
    engine.dispatch({ type: 'DISBAND_LEVIES' });
    const raisedAfterDisband = frenchLocs.reduce(
      (sum, loc) => sum + loc.pops.reduce((ps, p) => ps + p.raisedAsLevy, 0),
      0,
    );
    expect(raisedAfterDisband).toBe(0);

    const totalPopAfter = frenchLocs.reduce((s, l) => s + l.totalPopulation, 0);
    // Battle casualties reduced total pop count in source locations (allowing tiny monthly growth if <1 month elapsed)
    const war = Object.values(state.wars).find(
      (w) => w.attackers.includes('france') && w.defenders.includes('england'),
    );
    expect(war).toBeDefined();
    expect(war!.attackerCasualties + war!.defenderCasualties).toBeGreaterThan(0);
    // At least one source location lost pops if France took levy casualties
    if (war!.attackerCasualties > 0) {
      expect(totalPopAfter).toBeLessThan(totalPopBefore + 200);
    }
  });

  it('6. Battle Resolution (Flanks/Morale) & Siege Fort Capture', () => {
    const engine = new SimulationEngine(1337, 'ottomans');
    const state = engine.state;

    // Declare war on Byzantium
    engine.dispatch({
      type: 'DECLARE_WAR',
      targetCountryId: 'byzantium',
      cbType: 'conquest',
    });
    expect(areAtWar(state, 'ottomans', 'byzantium')).toBe(true);

    const ottoArmy = Object.values(state.armies).find((a) => a.ownerId === 'ottomans')!;
    const byzArmy = Object.values(state.armies).find((a) => a.ownerId === 'byzantium')!;
    expect(ottoArmy).toBeDefined();
    expect(byzArmy).toBeDefined();

    // Place both armies on a Byzantine tile to verify tactical battle phases & flanks
    const battleLocId = byzArmy.locationId;
    ottoArmy.locationId = battleLocId;
    ottoArmy.targetPath = [];
    byzArmy.targetPath = [];

    // Step 1 day to initiate battle
    engine.stepDay();
    const battles = Object.values(state.battles);
    expect(battles.length).toBeGreaterThan(0);
    const battle = battles[0];
    expect(['bombardment', 'engagement']).toContain(battle.phase);
    expect(battle.flanks.left).toBeDefined();
    expect(battle.flanks.center).toBeDefined();
    expect(battle.flanks.right).toBeDefined();
    expect(battle.flanks.reserve).toBeDefined();
    expect(battle.attackerStrength).toBeGreaterThan(0);
    expect(battle.defenderStrength).toBeGreaterThan(0);

    // Run until battle finishes cleanly
    for (let d = 0; d < 90 && Object.keys(state.battles).length > 0; d++) {
      engine.stepDay();
    }
    expect(Object.keys(state.battles).length, 'Battle should resolve cleanly').toBe(0);
    assertNoNaNOrInfinity(state, 'post-battle');

    // Now test Siege on a Byzantine fortified location with a fresh strong Ottoman siege force
    const siegeEngine = new SimulationEngine(1337, 'ottomans');
    const sState = siegeEngine.state;
    siegeEngine.dispatch({
      type: 'DECLARE_WAR',
      targetCountryId: 'byzantium',
      cbType: 'conquest',
    });
    const byzFort = Object.values(sState.locations).find(
      (l) => !l.isSea && l.ownerId === 'byzantium' && l.fortLevel > 0,
    );
    expect(byzFort, 'Byzantium should have at least one fortified location').toBeDefined();

    // Remove Byzantine armies & disable Byzantine AI raising relief levies during deterministic siege test
    for (const a of Object.values(sState.armies)) {
      if (a.ownerId === 'byzantium') delete sState.armies[a.id];
    }
    sState.countries['byzantium'].availableLevies = 0;
    sState.countries['byzantium'].treasury = 0;

    const siegeArmy = Object.values(sState.armies).find((a) => a.ownerId === 'ottomans')!;
    expect(siegeArmy).toBeDefined();
    siegeArmy.locationId = byzFort!.id;
    siegeArmy.targetPath = [];
    siegeArmy.isRetreating = false;
    siegeArmy.inBattleId = null;
    siegeArmy.foodSupply = siegeArmy.maxFood;
    for (const r of siegeArmy.regiments) {
      r.strength = r.maxStrength;
      r.morale = r.maxMorale;
    }
    const minNeeded = Math.max(4000, byzFort!.fortLevel * 1000 + 3000);
    while (getArmyStrength(siegeArmy) < minNeeded) {
      siegeArmy.regiments.push({
        id: `test_siege_inf_${siegeArmy.regiments.length}`,
        name: 'Janissary Siege Guard',
        category: 'regular',
        unitType: 'infantry',
        strength: 1000,
        maxStrength: 1000,
        morale: 3,
        maxMorale: 3,
        experience: 20,
      });
    }
    siegeArmy.regiments.push({
      id: 'test_art_1',
      name: 'Great Bombard',
      category: 'regular',
      unitType: 'artillery',
      strength: 800,
      maxStrength: 800,
      morale: 3,
      maxMorale: 3,
      experience: 20,
    });
    siegeArmy.regiments.push({
      id: 'test_art_2',
      name: 'Siege Battery',
      category: 'regular',
      unitType: 'artillery',
      strength: 800,
      maxStrength: 800,
      morale: 3,
      maxMorale: 3,
      experience: 20,
    });

    let sawSiege = false;
    for (let d = 0; d < 450; d++) {
      siegeArmy.foodSupply = siegeArmy.maxFood;
      // Prevent Byzantine AI from breaking siege with newly raised relief armies
      for (const a of Object.values(sState.armies)) {
        if (a.ownerId === 'byzantium') delete sState.armies[a.id];
      }
      siegeEngine.stepDay();
      if (Object.values(sState.sieges).some((s) => s.locationId === byzFort!.id)) {
        sawSiege = true;
      }
      if (byzFort!.controllerId === 'ottomans') break;
    }
    expect(sawSiege, 'Siege should start on fortified enemy location').toBe(true);
    expect(
      byzFort!.controllerId,
      `Siege should capture fort ${byzFort!.id} (fortLvl=${byzFort!.fortLevel}, armyLoc=${siegeArmy.locationId}, armyStr=${getArmyStrength(siegeArmy)}, sieges=${JSON.stringify(Object.values(sState.sieges).map((s) => ({ loc: s.locationId, prog: s.progress, gar: s.garrison })))})`,
    ).toBe('ottomans');
  });

  it('7. Diplomacy: War -> Occupation -> Peace Treaty transfers ownership & adds Antagonism', () => {
    const engine = new SimulationEngine(1337, 'castile');
    const state = engine.state;

    // Pick a neighboring country to Castile (e.g. Granada or Aragon or Portugal)
    const castileLocs = Object.values(state.locations).filter(
      (l) => !l.isSea && l.ownerId === 'castile',
    );
    let targetCountryId: string | null = null;
    let targetLocId: string | null = null;
    for (const loc of castileLocs) {
      for (const adjId of loc.adjacentIds) {
        const adj = state.locations[adjId];
        if (adj && !adj.isSea && adj.ownerId && adj.ownerId !== 'castile') {
          const ownerLocCount = Object.values(state.locations).filter(
            (l) => l.ownerId === adj.ownerId,
          ).length;
          if (ownerLocCount >= 2) {
            targetCountryId = adj.ownerId;
            targetLocId = adj.id;
            break;
          }
        }
      }
      if (targetCountryId) break;
    }
    expect(targetCountryId).not.toBeNull();
    expect(targetLocId).not.toBeNull();

    const antagonismBefore = state.countries['castile'].antagonism;

    // Declare war
    engine.dispatch({
      type: 'DECLARE_WAR',
      targetCountryId: targetCountryId!,
      cbType: 'conquest',
      warGoalLocationId: targetLocId!,
    });
    const war = Object.values(state.wars).find(
      (w) => w.attackerLeaderId === 'castile' && w.defenderLeaderId === targetCountryId,
    );
    expect(war, 'War should be created').toBeDefined();

    // Occupy target locations to build decisive war score
    const enemyLocs = Object.values(state.locations).filter(
      (l) => !l.isSea && l.ownerId === targetCountryId,
    );
    for (const loc of enemyLocs) {
      loc.controllerId = 'castile';
    }
    war!.occupationScore = 80;
    war!.warScore = 85;

    const proposal = {
      warId: war!.id,
      proposerId: 'castile',
      targetId: targetCountryId!,
      cedeLocationIds: [targetLocId!],
      ducats: 0,
      warReparations: false,
      humiliate: false,
      forceVassalize: false,
      releaseCountryIds: [],
    };
    const evalRes = evaluatePeaceTreaty(state, proposal);
    expect(evalRes.willAccept, `Peace should be accepted: ${evalRes.acceptanceReasons.join('; ')}`).toBe(true);
    expect(evalRes.antagonismAdded).toBeGreaterThan(0);

    // Execute peace treaty
    engine.dispatch({ type: 'PROPOSE_PEACE', proposal });

    expect(state.wars[war!.id], 'War should end after peace').toBeUndefined();
    expect(state.locations[targetLocId!].ownerId, 'Ceded location ownership should transfer').toBe('castile');
    expect(state.locations[targetLocId!].controllerId).toBe('castile');
    expect(state.countries['castile'].antagonism).toBeGreaterThan(antagonismBefore);
    expect(state.countries['castile'].truces[targetCountryId!]).toBeGreaterThan(0);
  });

  it('8. Advances/Institutions research unlocks modifiers & Save/Load round-trip preserves exact state', () => {
    const engine = new SimulationEngine(1337, 'france');
    const state = engine.state;
    const france = state.countries['france'];

    // Pick a researchable advance that grants at least one numeric effect
    const researchable = Object.values(state.advances).find(
      (adv) =>
        canResearchAdvance(state, 'france', adv).ok &&
        Object.keys(adv.effects).length > 0,
    );
    expect(researchable, 'Should find a researchable Age 1 advance with effects').toBeDefined();

    const effectKey = Object.keys(researchable!.effects)[0];
    const effectVal = researchable!.effects[effectKey];
    const beforeModSum = getCountryModifierSum(state, 'france', effectKey);

    engine.dispatch({ type: 'SELECT_RESEARCH', advanceId: researchable!.id });
    expect(france.activeResearchId).toBe(researchable!.id);

    // Step months until the advance completes (up to 48 months)
    for (let m = 0; m < 48; m++) {
      if (france.researchedAdvanceIds.includes(researchable!.id)) break;
      engine.dispatch({ type: 'STEP_DAYS', days: 31 });
    }

    expect(france.researchedAdvanceIds).toContain(researchable!.id);
    const afterModSum = getCountryModifierSum(state, 'france', effectKey);
    expect(afterModSum).toBeCloseTo(beforeModSum + effectVal, 4);

    // Also verify computeCountryModifiers runs cleanly with no NaN
    const resolvedMods = computeCountryModifiers(state, france);
    assertFiniteNumber(resolvedMods.taxEfficiency, 'resolvedMods.taxEfficiency');
    assertFiniteNumber(resolvedMods.researchSpeed, 'resolvedMods.researchSpeed');

    // Save/Load round-trip preserves exact state
    const savePayload = engine.createSavePayload();
    const expectedJson = JSON.stringify({
      date: state.date,
      dayCount: state.dayCount,
      treasury: france.treasury,
      researched: france.researchedAdvanceIds,
      locationCount: Object.keys(state.locations).length,
      parisPop: state.locations[france.capitalLocationId].totalPopulation,
      markets: Object.fromEntries(
        Object.entries(state.markets).map(([id, m]) => [id, m.goodsPrices]),
      ),
    });

    // Mutate engine to a completely different state, then restore save
    const engine2 = new SimulationEngine(9999, 'england');
    engine2.dispatch({ type: 'LOAD_SAVE', payload: savePayload });

    const restored = engine2.state;
    const restoredFrance = restored.countries['france'];
    const actualJson = JSON.stringify({
      date: restored.date,
      dayCount: restored.dayCount,
      treasury: restoredFrance.treasury,
      researched: restoredFrance.researchedAdvanceIds,
      locationCount: Object.keys(restored.locations).length,
      parisPop: restored.locations[restoredFrance.capitalLocationId].totalPopulation,
      markets: Object.fromEntries(
        Object.entries(restored.markets).map(([id, m]) => [id, m.goodsPrices]),
      ),
    });

    expect(actualJson).toBe(expectedJson);
    expect(restored.playerCountryId).toBe('france');
    expect(restored.paused).toBe(true);
  });
});

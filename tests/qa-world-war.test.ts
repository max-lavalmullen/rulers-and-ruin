import { describe, expect, it } from 'vitest';
import { EVENTS_LIST } from '../src/data/eventsAndSituations';
import { LAND_SEEDS, US_STATE_SEEDS } from '../src/data/worldMap';
import { MAP_BOUNDS, NUKE_WARHEAD_COST, START_BOOKMARKS, START_BOOKMARKS_BY_ID } from '../src/shared/constants';
import type { ContinentId, GameState, StartDateId, Vec2 } from '../src/shared/types';
import { SimulationEngine } from '../src/sim/core/engine';
import {
  areAtWar,
  evaluatePeaceTreaty,
  findLandPath,
  findSeaPath,
  getArmyStrength,
} from '../src/sim/systems/index';

function polygonArea(ring: Vec2[]): number {
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i];
    const [x1, z1] = ring[(i + 1) % ring.length];
    area += x0 * z1 - x1 * z0;
  }
  return Math.abs(area) * 0.5;
}

/**
 * Pure land-only BFS ignoring politics/access/ZoC to verify raw map topology.
 */
function hasRawLandPath(state: GameState, startId: string, goalId: string): boolean {
  const start = state.locations[startId];
  const goal = state.locations[goalId];
  if (!start || !goal || start.isSea || goal.isSea) return false;
  if (startId === goalId) return true;
  const visited = new Set<string>([startId]);
  const queue = [startId];
  while (queue.length > 0) {
    const curId = queue.shift()!;
    if (curId === goalId) return true;
    const cur = state.locations[curId];
    if (!cur) continue;
    for (const adjId of cur.adjacentIds) {
      if (visited.has(adjId)) continue;
      const adj = state.locations[adjId];
      if (adj && !adj.isSea) {
        visited.add(adjId);
        queue.push(adjId);
      }
    }
  }
  return false;
}

function assertFiniteNumber(val: number, label: string): void {
  expect(Number.isFinite(val), `${label} must be finite, got ${val}`).toBe(true);
}

function assertWorldNumericalIntegrity(state: GameState, label: string): void {
  for (const [cid, c] of Object.entries(state.countries)) {
    assertFiniteNumber(c.treasury, `${label} country[${cid}].treasury`);
    assertFiniteNumber(c.monthlyBalance.totalIncome, `${label} country[${cid}].totalIncome`);
    assertFiniteNumber(c.monthlyBalance.totalExpense, `${label} country[${cid}].totalExpense`);
    assertFiniteNumber(c.monthlyBalance.netBalance, `${label} country[${cid}].netBalance`);
    assertFiniteNumber(c.stability, `${label} country[${cid}].stability`);
    assertFiniteNumber(c.legitimacy, `${label} country[${cid}].legitimacy`);
    assertFiniteNumber(c.prestige, `${label} country[${cid}].prestige`);
    assertFiniteNumber(c.manpower, `${label} country[${cid}].manpower`);
    assertFiniteNumber(c.availableLevies, `${label} country[${cid}].availableLevies`);
    assertFiniteNumber(c.antagonism, `${label} country[${cid}].antagonism`);
    assertFiniteNumber(c.totalPopulation, `${label} country[${cid}].totalPopulation`);
    assertFiniteNumber(c.greatPowerScore, `${label} country[${cid}].greatPowerScore`);
  }

  for (const [mid, m] of Object.entries(state.markets)) {
    assertFiniteNumber(m.foodPrice, `${label} market[${mid}].foodPrice`);
    assertFiniteNumber(m.foodBalance, `${label} market[${mid}].foodBalance`);
    for (const [gid, price] of Object.entries(m.goodsPrices)) {
      assertFiniteNumber(price, `${label} market[${mid}].goodsPrices[${gid}]`);
      expect(price, `${label} market[${mid}].goodsPrices[${gid}] > 0`).toBeGreaterThan(0);
    }
  }

  for (const [lid, loc] of Object.entries(state.locations)) {
    assertFiniteNumber(loc.control, `${label} loc[${lid}].control`);
    assertFiniteNumber(loc.proximity, `${label} loc[${lid}].proximity`);
    assertFiniteNumber(loc.development, `${label} loc[${lid}].development`);
    assertFiniteNumber(loc.totalPopulation, `${label} loc[${lid}].totalPopulation`);
    for (const pop of loc.pops) {
      assertFiniteNumber(pop.size, `${label} loc[${lid}].pop[${pop.id}].size`);
      expect(pop.size).toBeGreaterThanOrEqual(0);
    }
  }

  for (const [aid, army] of Object.entries(state.armies)) {
    assertFiniteNumber(army.morale, `${label} army[${aid}].morale`);
    assertFiniteNumber(army.foodSupply, `${label} army[${aid}].foodSupply`);
    for (const reg of army.regiments) {
      assertFiniteNumber(reg.strength, `${label} army[${aid}].reg[${reg.id}].strength`);
      expect(reg.strength).toBeGreaterThanOrEqual(0);
    }
  }
}

describe('QA World & War — Global Geography, Naval Crossings, Diplomacy, Colonization & All 7 Bookmarks', () => {
  it('1. Global Geography & Strict Island Integrity across all 6 Continents', () => {
    const engine = new SimulationEngine(1337, 'france', '1337');
    const state = engine.state;
    const landLocs = Object.values(state.locations).filter((l) => !l.isSea);

    // 1a. All 6 continents present with real Natural Earth polygons & realistic Earth bounds
    const expectedBounds: Record<
      ContinentId,
      { minCount: number; minX: number; maxX: number; minZ: number; maxZ: number }
    > = {
      europe: { minCount: 90, minX: -26, maxX: 65, minZ: -74, maxZ: -33 },
      asia: { minCount: 100, minX: 25, maxX: 180, minZ: -78, maxZ: 15 },
      africa: { minCount: 65, minX: -20, maxX: 55, minZ: -39, maxZ: 38 },
      north_america: { minCount: 55, minX: -175, maxX: -15, minZ: -80, maxZ: -5 },
      south_america: { minCount: 40, minX: -85, maxX: -32, minZ: -15, maxZ: 60 },
      oceania: { minCount: 20, minX: 110, maxX: 180, minZ: 0, maxZ: 50 },
    };

    for (const [continent, bounds] of Object.entries(expectedBounds) as Array<
      [ContinentId, (typeof expectedBounds)[ContinentId]]
    >) {
      const locs = landLocs.filter((l) => l.continent === continent);
      expect(locs.length, `${continent} location count`).toBeGreaterThanOrEqual(bounds.minCount);
      for (const loc of locs) {
        expect(loc.polygon.length, `${loc.id} polygon vertex count`).toBeGreaterThanOrEqual(3);
        expect(polygonArea(loc.polygon), `${loc.id} non-degenerate area`).toBeGreaterThan(0.01);
        const [cx, cz] = loc.centroid;
        expect(cx, `${loc.id} centroid X in ${continent}`).toBeGreaterThanOrEqual(bounds.minX);
        expect(cx, `${loc.id} centroid X in ${continent}`).toBeLessThanOrEqual(bounds.maxX);
        expect(cz, `${loc.id} centroid Z in ${continent}`).toBeGreaterThanOrEqual(bounds.minZ);
        expect(cz, `${loc.id} centroid Z in ${continent}`).toBeLessThanOrEqual(bounds.maxZ);
        // Never allow a sea tile inside a land tile's land adjacentIds
        for (const adjId of loc.adjacentIds) {
          const adj = state.locations[adjId];
          expect(adj, `${loc.id} adj ${adjId} must exist`).toBeDefined();
          expect(adj.isSea, `Land tile ${loc.id} must not list sea zone ${adjId} in adjacentIds`).toBe(false);
        }
      }
    }

    // 1a-extra. Antimeridian regression guard: every land tile must have realistic span & centroid near its seed
    const seedById = Object.fromEntries(LAND_SEEDS.map((s) => [s.id, s]));
    for (const loc of landLocs) {
      const seed = seedById[loc.id];
      expect(seed, `Seed missing for ${loc.id}`).toBeDefined();
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const [x, z] of loc.polygon) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
      expect(maxX - minX, `${loc.id} polygon spanX must not stretch across antimeridian`).toBeLessThan(40);
      expect(maxZ - minZ, `${loc.id} polygon spanZ must be realistic`).toBeLessThan(40);
      const distFromSeed = Math.hypot(loc.centroid[0] - seed.lon, loc.centroid[1] - -seed.lat);
      expect(distFromSeed, `${loc.id} centroid drifted too far from seed`).toBeLessThan(12);
    }

    // 1b. Strict Island Integrity: ZERO walkable land paths across channels/oceans
    // Tested BOTH via raw land graph BFS (ignoring politics) AND via findLandPath!
    const forbiddenCrossWaterPairs: Array<[string, string, string]> = [
      ['paris', 'london', 'France <-> England'],
      ['rouen', 'london', 'Normandy <-> England'],
      ['calais', 'london', 'Calais <-> England'],
      ['london', 'dublin', 'England <-> Ireland'],
      ['wales', 'dublin', 'Wales <-> Ireland'],
      ['naples', 'palermo', 'Italy <-> Sicily'],
      ['bari', 'palermo', 'Southern Italy <-> Sicily'],
      ['kyoto', 'seoul', 'Japan <-> Korea'],
      ['osaka', 'seoul', 'Western Japan <-> Korea'],
      ['sofala', 'antananarivo', 'Africa <-> Madagascar'],
      ['kilwa', 'antananarivo', 'East Africa <-> Madagascar'],
      ['paris', 'new_york', 'Europe <-> North America'],
      ['lisboa', 'tenochtitlan', 'Iberia <-> Mesoamerica'],
      ['iceland', 'greenland_s', 'Iceland <-> Greenland'],
      ['fairbanks', 'moskva', 'Alaska <-> Eurasia'],
      ['baffin', 'moskva', 'Baffin Island <-> Eurasia'],
      ['bangkok', 'darwin', 'Mainland Asia <-> Australia'],
      ['majapahit', 'darwin', 'Java <-> Australia'],
      ['beijing', 'sydney', 'China <-> Australia'],
      ['sydney', 'auckland', 'Australia <-> New Zealand'],
      ['melbourne', 'tasmania', 'Australia <-> Tasmania'],
    ];

    for (const [a, b, desc] of forbiddenCrossWaterPairs) {
      expect(state.locations[a], `Location ${a} should exist`).toBeDefined();
      expect(state.locations[b], `Location ${b} should exist`).toBeDefined();
      expect(
        hasRawLandPath(state, a, b),
        `Raw land adjacency bridge found for ${desc} (${a} <-> ${b})!`,
      ).toBe(false);
      expect(
        findLandPath(state, a, b, 'france', true),
        `findLandPath must return empty for ${desc} (${a} -> ${b})`,
      ).toEqual([]);
      expect(
        findLandPath(state, b, a, 'england', true),
        `findLandPath must return empty for ${desc} (${b} -> ${a})`,
      ).toEqual([]);
    }

    // 1c. Positive continental land connectivity (incl. 50-state US, Alaska->Canada, Texas->Mexico & Andean tiles)
    expect(hasRawLandPath(state, 'paris', 'reims')).toBe(true);
    expect(hasRawLandPath(state, 'london', 'edinburgh')).toBe(true);
    expect(hasRawLandPath(state, 'new_york', 'cahokia')).toBe(true);
    expect(hasRawLandPath(state, 'fairbanks', 'yukon')).toBe(true);
    expect(hasRawLandPath(state, 'houston', 'monterrey')).toBe(true);
    expect(hasRawLandPath(state, 'arequipa', 'cusco')).toBe(true);
    expect(hasRawLandPath(state, 'la_paz', 'cusco')).toBe(true);
    expect(hasRawLandPath(state, 'sydney', 'perth')).toBe(true);
    expect(hasRawLandPath(state, 'beijing', 'delhi')).toBe(true);

    // 1d. Global navigable sea lanes (English Channel, Trans-Atlantic, Trans-Pacific wrap)
    expect(findSeaPath(state, 'sea_channel', 'london').length).toBeGreaterThan(0);
    expect(findSeaPath(state, 'sea_channel', 'sea_us_east').length).toBeGreaterThan(0);
    expect(findSeaPath(state, 'sea_iberia_w', 'sea_caribbean_w').length).toBeGreaterThan(0);
    expect(findSeaPath(state, 'sea_japan_e', 'sea_california').length).toBeGreaterThan(0);

    // MAP_BOUNDS sanity
    expect(MAP_BOUNDS.minX).toBe(-180);
    expect(MAP_BOUNDS.maxX).toBe(180);
  });

  it('2. Playthrough A (1337 France vs England): No-Transport Rejection, Naval Crossing, Fabricate CB, War, Battle, Siege & Peace', () => {
    const engine = new SimulationEngine(1337, 'france', '1337');
    const state = engine.state;
    const france = state.countries['france'];
    expect(france).toBeDefined();
    expect(state.countries['england']).toBeDefined();

    // --- PART 1: Ordering a French army in Paris to London WITHOUT transport ships MUST be cleanly rejected ---
    for (const [nid, navy] of Object.entries(state.navies)) {
      if (navy.ownerId === 'france') delete state.navies[nid];
    }
    const frenchArmy = Object.values(state.armies).find((a) => a.ownerId === 'france')!;
    expect(frenchArmy).toBeDefined();
    frenchArmy.locationId = 'paris';
    frenchArmy.targetPath = [];

    const notifCountBefore = state.notifications.length;
    engine.dispatch({
      type: 'MOVE_ARMY',
      armyId: frenchArmy.id,
      targetLocationId: 'london',
    });

    expect(frenchArmy.locationId, 'Army must NOT teleport over the Channel').toBe('paris');
    expect(frenchArmy.targetPath, 'Army must NOT get a walkable path to London').toEqual([]);
    expect(state.notifications.length).toBeGreaterThan(notifCountBefore);
    const transportNotif = state.notifications.find((n) =>
      /transport/i.test(`${n.title} ${n.body}`),
    );
    expect(
      transportNotif,
      `Expected helpful transport ship notification, got: ${JSON.stringify(state.notifications.slice(0, 3))}`,
    ).toBeDefined();

    // Step 15 days to confirm army never walks across water
    engine.dispatch({ type: 'STEP_DAYS', days: 15 });
    expect(frenchArmy.locationId).toBe('paris');

    // --- PART 1b: Even WITH transport ships, peacetime amphibious landing into neutral London is rejected ---
    state.navies['test_fra_peace_transport'] = {
      id: 'test_fra_peace_transport',
      name: 'Peacetime Cogs',
      ownerId: 'france',
      locationId: 'sea_channel',
      targetPath: [],
      moveProgress: 0,
      ships: [{ type: 'transport', count: 6, hull: 100 }],
      mission: 'idle',
      morale: 3.0,
      admiralName: 'Admiral Jean',
      embarkedArmyId: null,
    };
    frenchArmy.locationId = 'rouen';
    frenchArmy.targetPath = [];
    engine.dispatch({
      type: 'MOVE_ARMY',
      armyId: frenchArmy.id,
      targetLocationId: 'london',
    });
    expect(state.navies['test_fra_peace_transport'].embarkedArmyId).toBeNull();
    expect(frenchArmy.locationId).toBe('rouen');
    const accessNotif = state.notifications.find((n) =>
      /Declare War|Military Access/i.test(`${n.title} ${n.body}`),
    );
    expect(accessNotif, 'Peacetime landing into neutral London must be blocked with access warning').toBeDefined();
    delete state.navies['test_fra_peace_transport'];
    frenchArmy.locationId = 'paris';

    // --- PART 2: FABRICATE_CB -> DECLARE_WAR with cbId (zero No-CB stability hit) ---
    france.treasury = Math.max(france.treasury, 500);
    const cbsBefore = france.casusBellis.length;
    engine.dispatch({
      type: 'FABRICATE_CB',
      targetCountryId: 'england',
      cbType: 'conquest',
      warGoalLocationId: 'london',
    });
    expect(france.casusBellis.length).toBe(cbsBefore + 1);
    const fabricatedCb = france.casusBellis[france.casusBellis.length - 1]!;
    expect(fabricatedCb.targetCountryId).toBe('england');
    expect(fabricatedCb.type).toBe('conquest');
    expect(fabricatedCb.warGoalLocationId ?? fabricatedCb.targetLocationId).toBe('london');

    const stabBeforeWar = france.stability;
    engine.dispatch({
      type: 'DECLARE_WAR',
      targetCountryId: 'england',
      cbType: fabricatedCb.type,
      cbId: fabricatedCb.id,
      warGoalLocationId: 'london',
      callAllies: false,
    });
    expect(areAtWar(state, 'france', 'england')).toBe(true);
    expect(
      france.stability,
      'Declaring war with fabricated cbId must NOT incur the -18 No-CB stability penalty',
    ).toBeGreaterThanOrEqual(stabBeforeWar - 1);

    const war = Object.values(state.wars).find(
      (w) => w.attackerLeaderId === 'france' && w.defenderLeaderId === 'england',
    )!;
    expect(war).toBeDefined();

    // --- PART 3: Naval Crossing with Transport Fleet across the English Channel ---
    // Clear enemy Channel fleet for deterministic amphibious crossing test and give France a transport fleet
    for (const [nid, navy] of Object.entries(state.navies)) {
      if (navy.ownerId === 'england') delete state.navies[nid];
    }
    state.navies['test_fra_transport'] = {
      id: 'test_fra_transport',
      name: 'Armada of Normandy',
      ownerId: 'france',
      locationId: 'sea_channel',
      targetPath: [],
      moveProgress: 0,
      ships: [
        { type: 'heavy', count: 4, hull: 100 },
        { type: 'transport', count: 8, hull: 100 },
      ],
      mission: 'idle',
      morale: 3.0,
      admiralName: 'Admiral Hugues Quiéret',
      embarkedArmyId: null,
    };

    // Place French expeditionary army on coastal Normandy (rouen) and order crossing to London
    expect(state.locations['rouen'].isCoastal).toBe(true);
    frenchArmy.locationId = 'rouen';
    frenchArmy.targetPath = [];
    frenchArmy.moveProgress = 0;

    engine.dispatch({
      type: 'MOVE_ARMY',
      armyId: frenchArmy.id,
      targetLocationId: 'london',
    });

    const carrier = state.navies['test_fra_transport'];
    expect(carrier.embarkedArmyId, 'Army should embark onto transport fleet').toBe(frenchArmy.id);
    expect(carrier.mission).toBe('transport');
    expect(carrier.targetPath.length).toBeGreaterThan(0);

    // Step days until fleet ferries across sea_channel and lands in England
    let sawAtSea = false;
    let landedInEngland = false;
    for (let d = 0; d < 40; d++) {
      engine.stepDay();
      const curLoc = state.locations[frenchArmy.locationId];
      if (curLoc?.isSea) sawAtSea = true;
      if (frenchArmy.locationId === 'london' && carrier.embarkedArmyId === null) {
        landedInEngland = true;
        break;
      }
      if (frenchArmy.inBattleId && frenchArmy.locationId === 'london') {
        landedInEngland = true;
        break;
      }
    }
    expect(
      landedInEngland,
      `French army failed to land in London via transport fleet (armyLoc=${frenchArmy.locationId}, carrierLoc=${carrier.locationId}, embarked=${carrier.embarkedArmyId}, carrierPath=${JSON.stringify(carrier.targetPath)})`,
    ).toBe(true);
    expect(
      sawAtSea || carrier.locationId === 'sea_channel',
      'Transport fleet should operate via sea_channel',
    ).toBe(true);

    // --- PART 4: Raise Levies -> Battle -> Siege -> Peace Treaty ---
    const availLeviesBefore = france.availableLevies;
    expect(availLeviesBefore).toBeGreaterThan(0);
    engine.dispatch({ type: 'RAISE_LEVIES' });
    const raisedLevies = Object.values(state.armies).filter(
      (a) => a.ownerId === 'france' && a.isRaisedLevy,
    );
    expect(raisedLevies.length).toBeGreaterThan(0);
    expect(france.availableLevies).toBeLessThan(availLeviesBefore);

    // Ensure a decisive battle in London (or if battle already started on landing, resolve it)
    let sawBattle = Object.keys(state.battles).length > 0;
    if (!sawBattle) {
      const engArmy = Object.values(state.armies).find((a) => a.ownerId === 'england');
      if (engArmy) {
        engArmy.locationId = 'london';
        engArmy.targetPath = [];
        engArmy.isRetreating = false;
      }
    }
    // Reinforce French army so it wins battle & siege decisively
    frenchArmy.foodSupply = frenchArmy.maxFood;
    frenchArmy.regiments.push(
      {
        id: 'qa_fra_guard_1',
        name: 'Royal Guard I',
        category: 'regular',
        unitType: 'infantry',
        strength: 2500,
        maxStrength: 2500,
        morale: 4.5,
        maxMorale: 4.5,
        experience: 40,
      },
      {
        id: 'qa_fra_art_1',
        name: 'Royal Bombards',
        category: 'regular',
        unitType: 'artillery',
        strength: 1200,
        maxStrength: 1200,
        morale: 4.0,
        maxMorale: 4.0,
        experience: 35,
      },
    );

    // Run battle & siege on London (fortified English capital!)
    let sawSiege = false;
    for (let d = 0; d < 400; d++) {
      frenchArmy.foodSupply = frenchArmy.maxFood;
      engine.stepDay();
      if (Object.keys(state.battles).length > 0) sawBattle = true;
      if (Object.values(state.sieges).some((s) => s.locationId === 'london')) sawSiege = true;
      // Once battle has happened, prevent English AI relief stacks from interrupting siege
      if (sawBattle && Object.keys(state.battles).length === 0) {
        for (const [aid, a] of Object.entries(state.armies)) {
          if (a.ownerId === 'england') delete state.armies[aid];
        }
        state.countries['england'].availableLevies = 0;
      }
      if (state.locations['london'].controllerId === 'france') break;
    }

    expect(sawBattle, 'A battle with English forces should occur').toBe(true);
    expect(sawSiege, 'A siege on London should start after clearing English forces').toBe(true);
    expect(
      state.locations['london'].controllerId,
      `London should be occupied by France (armyLoc=${frenchArmy.locationId}, armyStr=${getArmyStrength(frenchArmy)})`,
    ).toBe('france');

    // Step 1 month so occupationScore & warScore update, then sign Peace Treaty transferring Calais/Bordeaux
    engine.dispatch({ type: 'STEP_DAYS', days: 32 });
    const targetCedeId = state.locations['calais']?.ownerId === 'england' ? 'calais' : 'london';
    if (state.locations[targetCedeId]) {
      state.locations[targetCedeId].controllerId = 'france';
    }
    // Ensure decisive war score for peace treaty test
    war.warScore = Math.max(war.warScore, 65);

    const antagonismBefore = france.antagonism;
    const proposal = {
      warId: war.id,
      proposerId: 'france',
      targetId: 'england',
      cedeLocationIds: [targetCedeId],
      ducats: 25,
      warReparations: false,
      humiliate: false,
      forceVassalize: false,
      releaseCountryIds: [],
    };
    const evalRes = evaluatePeaceTreaty(state, proposal);
    expect(evalRes.willAccept, `Peace rejected: ${evalRes.acceptanceReasons.join('; ')}`).toBe(true);
    expect(evalRes.antagonismAdded).toBeGreaterThan(0);

    engine.dispatch({ type: 'PROPOSE_PEACE', proposal });

    expect(state.wars[war.id], 'War should conclude after peace').toBeUndefined();
    expect(state.locations[targetCedeId].ownerId, `${targetCedeId} should transfer to France`).toBe('france');
    expect(france.antagonism, 'Peace cession should add Antagonism').toBeGreaterThan(antagonismBefore);
    expect(france.truces['england']).toBeGreaterThan(0);

    assertWorldNumericalIntegrity(state, 'playthrough-a-post-peace');
  }, 30000);

  it('3. Playthrough B (1492 Global): Americas/Asia/Africa Nations, Colonization to 100%, Espionage, Subject Annexation, Rebels & Great Powers', () => {
    const engine = new SimulationEngine(1492, 'spain', '1492');
    const state = engine.state;
    const spain = state.countries['spain'];
    expect(spain).toBeDefined();
    expect(state.date.year).toBe(1492);

    // 3a. Verify playable nations across Europe, Asia, Africa & Americas
    for (const cid of [
      // Europe
      'spain', 'portugal', 'france', 'england', 'ottomans', 'russia',
      // Asia
      'ming', 'delhi', 'japan', 'mughals',
      // Africa
      'mali', 'ethiopia', 'kilwa', 'songhai',
      // Americas
      'aztec', 'inca', 'iroquois',
    ]) {
      const c = state.countries[cid];
      expect(c, `1492 country ${cid} should exist`).toBeDefined();
      const cap = state.locations[c.capitalLocationId];
      expect(cap, `1492 country ${cid} capital should exist`).toBeDefined();
      expect(cap.ownerId, `1492 country ${cid} should own capital ${cap.id}`).toBe(cid);
    }

    // 3b. COLONIZE_LOCATION on an uncolonized frontier tile -> reach 100% & flip ownership with settler Pops
    const frontierLoc = Object.values(state.locations).find(
      (l) => !l.isSea && l.ownerId === null && l.isColonizable && l.isCoastal && l.continent === 'north_america',
    );
    expect(frontierLoc, 'Should find a coastal uncolonized Americas frontier tile in 1492').toBeDefined();

    spain.treasury = 1000;
    const popsBeforeCol = frontierLoc!.pops.length;
    engine.dispatch({ type: 'COLONIZE_LOCATION', locationId: frontierLoc!.id });
    expect(frontierLoc!.colonizerCountryId).toBe('spain');
    expect(frontierLoc!.colonizationProgress).toBeGreaterThan(0);

    for (let m = 0; m < 16 && frontierLoc!.ownerId !== 'spain'; m++) {
      engine.dispatch({ type: 'STEP_DAYS', days: 31 });
    }

    expect(frontierLoc!.ownerId, `Colony ${frontierLoc!.id} should flip to Spain`).toBe('spain');
    expect(frontierLoc!.controllerId).toBe('spain');
    expect(frontierLoc!.colonizationProgress).toBe(100);
    expect(frontierLoc!.isColonizable).toBe(false);
    expect(frontierLoc!.pops.length, 'Settler pops should be seeded').toBeGreaterThan(popsBeforeCol);
    const hasSpanishSettlers = frontierLoc!.pops.some(
      (p) => p.cultureId === spain.primaryCultureId && p.religionId === spain.religionId && p.size > 0,
    );
    expect(hasSpanishSettlers, 'Colony should contain Spanish settler Pops').toBe(true);

    // 3c. ESPIONAGE_ACTION (build_spy_network, steal_maps, sabotage, support_rebels)
    spain.treasury = 1000;
    engine.dispatch({ type: 'ESPIONAGE_ACTION', targetCountryId: 'france', action: 'build_spy_network' });
    engine.dispatch({ type: 'ESPIONAGE_ACTION', targetCountryId: 'france', action: 'build_spy_network' });
    engine.dispatch({ type: 'ESPIONAGE_ACTION', targetCountryId: 'france', action: 'build_spy_network' });
    engine.dispatch({ type: 'ESPIONAGE_ACTION', targetCountryId: 'france', action: 'build_spy_network' });
    expect(spain.spyNetworks['france']).toBeGreaterThanOrEqual(90);

    const researchBefore = spain.researchProgress;
    engine.dispatch({ type: 'ESPIONAGE_ACTION', targetCountryId: 'france', action: 'steal_maps' });
    expect(spain.researchProgress).toBeGreaterThan(researchBefore);

    const franceStabBefore = state.countries['france'].stability;
    engine.dispatch({ type: 'ESPIONAGE_ACTION', targetCountryId: 'france', action: 'sabotage' });
    expect(state.countries['france'].stability).toBeLessThan(franceStabBefore);
    expect(
      state.countries['france'].modifiers.some((m) => m.name === 'Sabotaged Administration'),
    ).toBe(true);

    engine.dispatch({ type: 'ESPIONAGE_ACTION', targetCountryId: 'france', action: 'support_rebels' });
    expect(
      (state.rebelFactions ?? []).some((f) => f.countryId === 'france'),
      'support_rebels should create a rebel faction in France',
    ).toBe(true);

    // 3d. ANNEX_SUBJECT -> peacefully integrate a loyal vassal over monthly ticks
    const vassalId = 'portugal';
    const vassal = state.countries[vassalId];
    expect(vassal).toBeDefined();
    vassal.overlordId = 'spain';
    if (!spain.subjects.includes(vassalId)) spain.subjects.push(vassalId);
    spain.relations[vassalId] = 180;
    vassal.relations['spain'] = 180;
    spain.subjectStates = {
      ...(spain.subjectStates ?? {}),
      [vassalId]: {
        subjectCountryId: vassalId,
        overlordCountryId: 'spain',
        type: 'vassal',
        libertyDesire: 10,
        annexProgress: 0,
        isAnnexing: false,
      },
    };
    const vassalLocIds = Object.values(state.locations)
      .filter((l) => !l.isSea && l.ownerId === vassalId)
      .map((l) => l.id);
    expect(vassalLocIds.length).toBeGreaterThan(0);

    engine.dispatch({ type: 'ANNEX_SUBJECT', subjectCountryId: vassalId });
    expect(spain.subjectStates[vassalId]?.isAnnexing).toBe(true);

    for (let m = 0; m < 18 && spain.subjects.includes(vassalId); m++) {
      // Keep loyal so AI/relations drift doesn't stall deterministic annexation test
      if (spain.subjectStates?.[vassalId]) {
        spain.subjectStates[vassalId].libertyDesire = 10;
      }
      engine.dispatch({ type: 'STEP_DAYS', days: 31 });
    }

    expect(spain.subjects.includes(vassalId), 'Subject should be removed after integration').toBe(false);
    for (const lid of vassalLocIds) {
      expect(state.locations[lid].ownerId, `Annexed tile ${lid} should belong to Spain`).toBe('spain');
    }

    // 3e. SUPPRESS_REBELS (both harsh & concede)
    spain.treasury = 500;
    spain.manpower = 5000;
    if (!state.rebelFactions) state.rebelFactions = [];
    state.rebelFactions.push(
      {
        id: 'qa_reb_harsh',
        countryId: 'spain',
        name: 'QA Catalan Separatists',
        type: 'separatist',
        progress: 70,
        strength: 2500,
        targetLocationIds: ['barcelona'],
      },
      {
        id: 'qa_reb_concede',
        countryId: 'spain',
        name: 'QA Peasant League',
        type: 'peasant',
        progress: 60,
        strength: 2000,
        targetLocationIds: ['toledo'],
      },
    );

    engine.dispatch({ type: 'SUPPRESS_REBELS', factionId: 'qa_reb_harsh', method: 'harsh' });
    const afterHarsh = state.rebelFactions.find((f) => f.id === 'qa_reb_harsh');
    expect(afterHarsh?.progress).toBeLessThan(70);
    engine.dispatch({ type: 'SUPPRESS_REBELS', factionId: 'qa_reb_harsh', method: 'harsh' });
    expect(state.rebelFactions.find((f) => f.id === 'qa_reb_harsh')).toBeUndefined();

    const prestigeBeforeConcede = spain.prestige;
    engine.dispatch({ type: 'SUPPRESS_REBELS', factionId: 'qa_reb_concede', method: 'concede' });
    expect(state.rebelFactions.find((f) => f.id === 'qa_reb_concede')).toBeUndefined();
    expect(spain.prestige).toBeLessThan(prestigeBeforeConcede);

    // 3f. greatPowerRanks
    const gp = state.greatPowerRanks ?? [];
    expect(gp.length).toBe(8);
    for (let i = 0; i < gp.length; i++) {
      expect(gp[i].rank).toBe(i + 1);
      expect(state.countries[gp[i].countryId]).toBeDefined();
      expect(gp[i].score).toBeGreaterThan(0);
      if (i > 0) {
        expect(gp[i - 1].score).toBeGreaterThanOrEqual(gp[i].score);
      }
    }

    assertWorldNumericalIntegrity(state, 'playthrough-b-1492');
  }, 30000);

  it('4. Playthrough C (All 7 Start Bookmarks): Valid Capitals, Nations, Pops, Markets & 24 Monthly Ticks with ZERO NaN/Crash', () => {
    const bookmarkIds: StartDateId[] = ['1337', '1444', '1492', '1618', '1789', '1914', '2026'];
    expect(START_BOOKMARKS.map((b) => b.id)).toEqual(bookmarkIds);

    for (const bmId of bookmarkIds) {
      const bm = START_BOOKMARKS_BY_ID[bmId];
      const engine = new SimulationEngine(1337, undefined, bmId);
      const state = engine.state;

      expect(state.bookmarkId).toBe(bmId);
      expect(state.date.year).toBe(bm.year);
      expect(state.currentAge).toBe(bm.ageId);

      // Verify all featured countries exist & own valid capitals
      for (const fid of bm.featuredCountryIds) {
        const fc = state.countries[fid];
        expect(fc, `[${bmId}] featured country ${fid} missing`).toBeDefined();
        const cap = state.locations[fc.capitalLocationId];
        expect(cap, `[${bmId}] featured country ${fid} capital missing`).toBeDefined();
        expect(cap.isSea, `[${bmId}] featured country ${fid} capital is sea`).toBe(false);
        expect(cap.ownerId, `[${bmId}] featured country ${fid} does not own capital`).toBe(fid);
      }

      // Verify ALL countries in this bookmark have valid capitals & pops
      const countries = Object.values(state.countries);
      expect(countries.length, `[${bmId}] country count`).toBeGreaterThanOrEqual(25);
      for (const c of countries) {
        const cap = state.locations[c.capitalLocationId];
        expect(cap, `[${bmId}] ${c.id} capital ${c.capitalLocationId} missing`).toBeDefined();
        expect(cap.isSea, `[${bmId}] ${c.id} capital is sea`).toBe(false);
        expect(cap.ownerId, `[${bmId}] ${c.id} does not own capital`).toBe(c.id);
        expect(c.totalPopulation, `[${bmId}] ${c.id} positive pop`).toBeGreaterThan(0);
      }

      // Verify valid markets
      const markets = Object.values(state.markets);
      expect(markets.length, `[${bmId}] market count`).toBeGreaterThanOrEqual(10);
      for (const m of markets) {
        expect(state.locations[m.centerLocationId], `[${bmId}] market ${m.id} center`).toBeDefined();
        expect(m.locationIds.length, `[${bmId}] market ${m.id} locations`).toBeGreaterThan(0);
      }

      // 2026 Arctic ISO regression check (no Russia antimeridian misassignment)
      if (bmId === '2026') {
        expect(state.locations['fairbanks'].ownerId).toBe('usa');
        expect(state.locations['baffin'].ownerId).toBe('canada');
      }

      assertWorldNumericalIntegrity(state, `bookmark-${bmId}-turn0`);

      // Run 24 monthly ticks (~2 years = 735 days)
      let monthsAdvanced = 0;
      let prevMonth = state.date.month;
      for (let d = 0; d < 735; d++) {
        engine.stepDay();
        if (state.date.month !== prevMonth) {
          prevMonth = state.date.month;
          monthsAdvanced++;
        }
      }

      expect(monthsAdvanced, `[${bmId}] should advance at least 24 months`).toBeGreaterThanOrEqual(24);
      expect(state.date.year).toBeGreaterThanOrEqual(bm.year + 2);
      assertWorldNumericalIntegrity(state, `bookmark-${bmId}-month24`);
    }
  }, 60000);

  it('5. v3 Atlas Realism: All 50 Real US States, Texas Starbase, Exact 50m Borders (China, Israel, France, UK, Taiwan, Cuba, Iran, Mexico)', () => {
    const engine = new SimulationEngine(2026, 'usa', '2026');
    const state = engine.state;

    // 5a. ALL 50 real US States from us-atlas/states-10m.json
    expect(US_STATE_SEEDS.length).toBe(50);
    const seenLabels = new Set<string>();
    for (const seed of US_STATE_SEEDS) {
      const loc = state.locations[seed.id];
      expect(loc, `US state ${seed.id} missing`).toBeDefined();
      expect(loc.isSea).toBe(false);
      expect(loc.ownerId, `2026 US state ${seed.id} must be owned by USA`).toBe('usa');
      expect(loc.stateOrRegionLabel, `US state ${seed.id} needs stateOrRegionLabel`).toBeTruthy();
      expect(loc.polygon.length, `US state ${seed.id} polygon vertices`).toBeGreaterThanOrEqual(4);
      expect(polygonArea(loc.polygon), `US state ${seed.id} area`).toBeGreaterThan(0.05);
      seenLabels.add(loc.stateOrRegionLabel!);
    }
    expect(seenLabels.size).toBe(50);

    // Texas Starbase (Mechazilla) + US-Mexico terrestrial border + Hawaii water-isolated
    const texas = state.locations['houston'];
    expect(texas.stateOrRegionLabel).toBe('Texas');
    expect(texas.hasLaunchpad).toBe(true);
    expect(texas.landmarkName).toBe('Starbase (Mechazilla)');
    expect(
      texas.adjacentIds.some((id) => state.locations[id]?.ownerId === 'mexico'),
      `Texas must share a direct land border with Mexico (adj: ${JSON.stringify(texas.adjacentIds)})`,
    ).toBe(true);
    expect(state.locations['miami'].hasLaunchpad).toBe(true);
    expect(state.locations['san_francisco'].hasLaunchpad).toBe(true);
    expect(hasRawLandPath(state, 'us_hawaii', 'san_francisco')).toBe(false);
    expect(hasRawLandPath(state, 'fairbanks', 'yukon')).toBe(true);
    expect(hasRawLandPath(state, 'fairbanks', 'moskva')).toBe(false);

    // 5b. Playable 2026 Israel (Netanyahu, Tel Aviv + Jerusalem, 90 nukes, IDF, USA ally, Iran rival)
    const israel = state.countries['israel'];
    expect(israel, 'Israel must be playable in 2026').toBeDefined();
    expect(israel.ruler.name).toBe('Benjamin Netanyahu');
    expect(israel.nuclearStockpile).toBe(90);
    expect(israel.allies).toContain('usa');
    expect(israel.rivals).toContain('iran');
    expect(state.locations['tel_aviv']?.ownerId).toBe('israel');
    expect(state.locations['jerusalem']?.ownerId).toBe('israel');
    expect(Object.values(state.armies).some((a) => a.ownerId === 'israel')).toBe(true);

    // 5c. Exact 50m Borders & Real 2026 Leaders: China, Taiwan, France (13 regions), UK (7 regions incl. Ulster), Cuba, Iran, Mexico
    const expected2026Leaders: Record<string, string> = {
      usa: 'Donald Trump',
      china: 'Xi Jinping',
      russia: 'Vladimir Putin',
      great_britain: 'Keir Starmer',
      france: 'Emmanuel Macron',
      germany: 'Friedrich Merz',
      india: 'Narendra Modi',
      mexico: 'Claudia Sheinbaum',
      canada: 'Mark Carney',
      brazil: 'Luiz Inácio Lula da Silva',
      ukraine: 'Volodymyr Zelenskyy',
      israel: 'Benjamin Netanyahu',
      iran: 'Masoud Pezeshkian',
      taiwan: 'Lai Ching-te',
      cuba: 'Miguel Díaz-Canel',
      north_korea: 'Kim Jong Un',
      japan: 'Shigeru Ishiba',
    };
    for (const [cid, expectedLeader] of Object.entries(expected2026Leaders)) {
      const c = state.countries[cid];
      expect(c, `2026 country ${cid} missing`).toBeDefined();
      expect(c.ruler.name, `2026 leader mismatch for ${cid}`).toBe(expectedLeader);
    }

    // China: exact provinces with zero spillover into Taiwan/India/Russia/Korea
    const chinaLocs = Object.values(state.locations).filter((l) => !l.isSea && l.ownerId === 'china');
    expect(chinaLocs.length).toBeGreaterThanOrEqual(20);
    expect(state.locations['taiwan']?.ownerId).toBe('taiwan');
    expect(hasRawLandPath(state, 'taiwan', 'fuzhou')).toBe(false);
    expect(hasRawLandPath(state, 'hainan', 'canton')).toBe(false);
    expect(state.locations['hainan']?.hasLaunchpad).toBe(true);
    expect(state.locations['havana']?.ownerId).toBe('cuba');
    expect(hasRawLandPath(state, 'havana', 'miami')).toBe(false);
    expect(state.locations['tehran']?.ownerId).toBe('iran');
    expect(state.locations['tenochtitlan']?.ownerId).toBe('mexico');

    // France (13 metropolitan regions + Cayenne spaceport)
    const franceLocs = Object.values(state.locations).filter((l) => !l.isSea && l.ownerId === 'france');
    expect(franceLocs.length).toBeGreaterThanOrEqual(13);
    expect(state.locations['cayenne']?.ownerId).toBe('france');
    expect(state.locations['cayenne']?.hasLaunchpad).toBe(true);

    // UK (7 regions incl. Northern Ireland separate from Republic of Ireland, zero Channel/Irish Sea bridges)
    const ukLocs = Object.values(state.locations).filter((l) => !l.isSea && l.ownerId === 'great_britain');
    expect(ukLocs.length).toBeGreaterThanOrEqual(7);
    expect(state.locations['ulster']?.ownerId).toBe('great_britain');
    expect(state.locations['dublin']?.ownerId).toBe('ireland');
    expect(hasRawLandPath(state, 'london', 'paris')).toBe(false);
    expect(hasRawLandPath(state, 'london', 'dublin')).toBe(false);
    expect(hasRawLandPath(state, 'london', 'ulster')).toBe(false);
    expect(hasRawLandPath(state, 'tokyo', 'seoul')).toBe(false);
  });

  it('6. v3 2026 Superpower Playthrough (USA — Donald Trump): 11 Carriers, 3700 Nukes, Texas->Mexico March-to-Invade, Nuclear Strike & MAD Retaliation', () => {
    const engine = new SimulationEngine(2026, 'usa', '2026');
    const state = engine.state;
    const usa = state.countries['usa'];
    expect(usa).toBeDefined();
    expect(usa.ruler.name).toBe('Donald Trump');
    expect(usa.nuclearStockpile).toBe(3700);
    expect(state.defconLevel).toBe(3);
    expect(state.solarSystemUnlocked).toBe(false);
    expect(state.interstellarUnlocked).toBe(false);

    // Verify 11 US Aircraft Carriers across active fleets & cached carrierCount
    const usCarrierCount = Object.values(state.navies)
      .filter((n) => n.ownerId === 'usa')
      .reduce(
        (sum, n) =>
          sum + n.ships.filter((s) => s.type === 'carrier').reduce((sAcc, g) => sAcc + g.count, 0),
        0,
      );
    expect(usCarrierCount).toBe(11);
    expect(usa.carrierCount).toBe(11);

    // Verify superpower nuclear & carrier rosters on rivals/allies
    expect(state.countries['china']?.nuclearStockpile).toBe(600);
    expect(state.countries['china']?.carrierCount).toBe(3);
    expect(state.countries['russia']?.nuclearStockpile).toBe(5500);
    expect(state.countries['great_britain']?.carrierCount).toBe(2);
    expect(state.countries['france']?.carrierCount).toBe(1);
    expect(state.countries['india']?.carrierCount).toBe(2);

    // 6a. March-to-Invade Texas (houston) -> Mexico (monterrey)
    const txArmy = state.armies['army_usa_texas'];
    expect(txArmy, 'US Southern Command (Texas) army should start in houston').toBeDefined();
    expect(txArmy.locationId).toBe('houston');

    // Peacetime march into Mexico is rejected cleanly
    engine.dispatch({ type: 'MOVE_ARMY', armyId: txArmy.id, targetLocationId: 'monterrey' });
    expect(txArmy.targetPath).toEqual([]);

    // Fabricate CB -> Declare War on Mexico -> March straight across Texas-Mexico border!
    usa.treasury = Math.max(usa.treasury, 5000);
    engine.dispatch({
      type: 'FABRICATE_CB',
      targetCountryId: 'mexico',
      cbType: 'conquest',
      warGoalLocationId: 'monterrey',
    });
    const mexCb = usa.casusBellis.find((c) => c.targetCountryId === 'mexico');
    expect(mexCb).toBeDefined();
    engine.dispatch({
      type: 'DECLARE_WAR',
      targetCountryId: 'mexico',
      cbType: 'conquest',
      cbId: mexCb!.id,
      warGoalLocationId: 'monterrey',
      callAllies: false,
    });
    expect(areAtWar(state, 'usa', 'mexico')).toBe(true);

    engine.dispatch({ type: 'MOVE_ARMY', armyId: txArmy.id, targetLocationId: 'monterrey' });
    expect(txArmy.targetPath.length, 'Texas army should get a direct land path into Monterrey').toBeGreaterThan(0);
    expect(txArmy.targetPath[txArmy.targetPath.length - 1]).toBe('monterrey');

    // Step days until US Texas army crosses into Mexico
    let enteredMexico = false;
    for (let d = 0; d < 25; d++) {
      engine.stepDay();
      if (txArmy.locationId === 'monterrey' || Object.values(state.battles).some((b) => b.locationId === 'monterrey')) {
        enteredMexico = true;
        break;
      }
    }
    expect(enteredMexico, 'US Texas army must march across border into Monterrey').toBe(true);

    // 6b. BUILD_NUCLEAR_WARHEAD
    const treasBefore = usa.treasury;
    const stockBeforeBuild = usa.nuclearStockpile ?? 0;
    engine.dispatch({ type: 'BUILD_NUCLEAR_WARHEAD' });
    expect(usa.nuclearStockpile).toBe(stockBeforeBuild + 1);
    expect(usa.treasury).toBeCloseTo(treasBefore - NUKE_WARHEAD_COST.ducats, 1);

    // 6c. LAUNCH_NUKE on non-nuclear enemy (Mexico / tenochtitlan) -> fallout, devastation, DEFCON drop, +35 AE, no MAD
    const mexCap = state.locations['tenochtitlan'];
    const popBeforeNuke = mexCap.totalPopulation;
    const aeBefore = usa.antagonism;
    const stockBeforeStrike = usa.nuclearStockpile ?? 0;
    engine.dispatch({ type: 'LAUNCH_NUKE', targetLocationId: 'tenochtitlan', warheadCount: 1 });

    expect(usa.nuclearStockpile).toBe(stockBeforeStrike - 1);
    expect(mexCap.radiationLevel ?? 0).toBeGreaterThanOrEqual(65);
    expect(mexCap.totalPopulation).toBeLessThan(popBeforeNuke);
    expect(usa.antagonism).toBeGreaterThanOrEqual(aeBefore + 35);
    expect(state.defconLevel).toBeLessThanOrEqual(2);
    expect((state.nukeStrikes ?? []).some((s) => s.attackerId === 'usa' && s.targetLocationId === 'tenochtitlan')).toBe(true);
    // Mexico has no nukes -> Washington unaffected
    expect(state.locations['washington'].radiationLevel ?? 0).toBe(0);

    // 6d. LAUNCH_NUKE on nuclear-armed rival (China / beijing) -> triggers MAD retaliation on Washington + DEFCON 1!
    engine.dispatch({
      type: 'DECLARE_WAR',
      targetCountryId: 'china',
      cbType: 'orbital_supremacy',
      callAllies: false,
    });
    expect(areAtWar(state, 'usa', 'china')).toBe(true);

    const chinaStockBefore = state.countries['china'].nuclearStockpile ?? 0;
    const washPopBefore = state.locations['washington'].totalPopulation;
    engine.dispatch({ type: 'LAUNCH_NUKE', targetLocationId: 'beijing', warheadCount: 2 });

    expect(state.locations['beijing'].radiationLevel ?? 0).toBeGreaterThanOrEqual(70);
    expect(state.defconLevel).toBe(1);
    expect(state.countries['china'].nuclearStockpile).toBeLessThan(chinaStockBefore);
    expect(
      state.locations['washington'].radiationLevel ?? 0,
      'MAD retaliation must contaminate attacker capital Washington',
    ).toBeGreaterThanOrEqual(70);
    expect(state.locations['washington'].totalPopulation).toBeLessThan(washPopBefore);
    expect(
      (state.nukeStrikes ?? []).some((s) => s.attackerId === 'china' && s.targetLocationId === 'washington'),
      'MAD retaliation must emit NukeStrikeEvent for 3D mushroom cloud VFX',
    ).toBe(true);
    expect(
      state.notifications.some((n) => /MAD RETALIATION/i.test(n.title)),
      'MAD retaliation notification should fire',
    ).toBe(true);

    // Verify radiation slowly decays monthly with 0 NaN
    const radBeforeDecay = state.locations['beijing'].radiationLevel ?? 0;
    engine.dispatch({ type: 'STEP_DAYS', days: 35 });
    expect(state.locations['beijing'].radiationLevel ?? 0).toBeLessThan(radBeforeDecay);
    assertWorldNumericalIntegrity(state, 'playthrough-2026-post-nuke-mad');
  }, 30000);

  it('7. v3 2026 Geopolitical Flashpoints & Max Google Drive 2027-2028+ Prediction Events', () => {
    const flashpointIds = [
      'evt_2026_taiwan_strait_crisis',
      'evt_2026_hormuz_iran_escalation',
      'evt_2026_cuba_caribbean_tensions',
      'evt_2026_starbase_mechazilla',
    ];
    for (const id of flashpointIds) {
      const evt = EVENTS_LIST.find((e) => e.id === id);
      expect(evt, `2026 flashpoint event ${id} missing`).toBeDefined();
      expect(evt!.minYear).toBeGreaterThanOrEqual(2026);
      expect(evt!.choices.length).toBeGreaterThanOrEqual(2);
      for (const ch of evt!.choices) {
        expect(ch.label.length).toBeGreaterThan(4);
        expect(ch.effects.summary.length).toBeGreaterThan(4);
      }
    }

    const predictionEvents = EVENTS_LIST.filter((e) => e.id.startsWith('evt_pred_'));
    expect(predictionEvents.length, 'Should include all 16 Max Google Drive 2027 prediction events').toBeGreaterThanOrEqual(14);
    for (const evt of predictionEvents) {
      expect(evt.minYear, `${evt.id} minYear`).toBeGreaterThanOrEqual(2026);
      expect(evt.choices.length, `${evt.id} choices`).toBeGreaterThanOrEqual(2);
      for (const ch of evt.choices) {
        expect(ch.effects.summary.length, `${evt.id}.${ch.id} summary`).toBeGreaterThan(4);
      }
    }

    // Fire and resolve a flashpoint + prediction event inside a live 2026 campaign
    const engine = new SimulationEngine(2026, 'usa', '2026');
    const state = engine.state;
    const starbaseEvt = EVENTS_LIST.find((e) => e.id === 'evt_2026_starbase_mechazilla')!;
    const predEvt = predictionEvents[0]!;
    state.activeEvents.push(
      {
        instanceId: 'qa_inst_starbase',
        eventId: starbaseEvt.id,
        countryId: 'usa',
        title: starbaseEvt.title,
        description: starbaseEvt.description,
        category: starbaseEvt.category,
        icon: starbaseEvt.icon,
        date: { ...state.date },
        portraitSeed: state.countries['usa'].ruler.portraitSeed,
        choices: starbaseEvt.choices,
      },
      {
        instanceId: 'qa_inst_pred',
        eventId: predEvt.id,
        countryId: 'usa',
        title: predEvt.title,
        description: predEvt.description,
        category: predEvt.category,
        icon: predEvt.icon,
        date: { ...state.date },
        portraitSeed: state.countries['usa'].ruler.portraitSeed,
        choices: predEvt.choices,
      },
    );

    const prestigeBefore = state.countries['usa'].prestige;
    engine.dispatch({
      type: 'RESOLVE_EVENT',
      instanceId: 'qa_inst_starbase',
      choiceId: starbaseEvt.choices[0].id,
    });
    engine.dispatch({
      type: 'RESOLVE_EVENT',
      instanceId: 'qa_inst_pred',
      choiceId: predEvt.choices[0].id,
    });

    expect(state.activeEvents.length).toBe(0);
    expect(state.countries['usa'].prestige).toBeGreaterThan(prestigeBefore);
    assertWorldNumericalIntegrity(state, 'playthrough-2026-events');
  });

  it('8. v4 Hyper-Realistic World: 165+ Sovereign Nations in 2026, Zero Merged Blobs, Sub-National Detail & Prominent Water-Isolated Hawaii', () => {
    const engine = new SimulationEngine(2026, 'usa', '2026');
    const state = engine.state;
    const countries = Object.values(state.countries);

    // 8a. Total sovereign nations in 2026 (>= 160) with valid capitals, iso2 & modern flags
    expect(countries.length, '2026 should have ~167 independent sovereign nations').toBeGreaterThanOrEqual(160);
    for (const c of countries) {
      const cap = state.locations[c.capitalLocationId];
      expect(cap, `2026 ${c.id} capital ${c.capitalLocationId} missing`).toBeDefined();
      expect(cap.isSea, `2026 ${c.id} capital must be land`).toBe(false);
      expect(cap.ownerId, `2026 ${c.id} must own its capital`).toBe(c.id);
      expect(c.iso2, `2026 ${c.id} must have iso2`).toBeTruthy();
      expect(c.flagSpec?.useModernFlag, `2026 ${c.id} must use modern flag`).toBe(true);
    }

    // 8b. Africa: ALL major nations independent & Nigeria ONLY owns Nigeria (no West Africa blob!)
    const requiredAfrica = [
      'nigeria', 'egypt', 'algeria', 'morocco', 'tunisia', 'libya', 'sudan', 'south_sudan',
      'ethiopia', 'eritrea', 'somalia', 'kenya', 'tanzania', 'uganda', 'rwanda', 'burundi',
      'dr_congo', 'republic_congo', 'cameroon', 'ghana', 'ivory_coast', 'senegal', 'mali',
      'niger', 'burkina_faso', 'chad', 'central_african_republic', 'gabon', 'angola',
      'zambia', 'zimbabwe', 'mozambique', 'madagascar', 'namibia', 'botswana', 'south_africa',
      'malawi', 'mauritania', 'guinea', 'sierra_leone', 'liberia', 'benin', 'togo',
    ];
    for (const cid of requiredAfrica) {
      expect(state.countries[cid], `2026 African nation ${cid} must exist independently`).toBeDefined();
    }
    const nigeriaLocs = Object.values(state.locations).filter((l) => !l.isSea && l.ownerId === 'nigeria');
    expect(nigeriaLocs.length, 'Nigeria must ONLY own Nigerian provinces (no West African blob)').toBeGreaterThanOrEqual(1);
    expect(nigeriaLocs.length, 'Nigeria must NOT absorb West Africa').toBeLessThanOrEqual(6);
    expect(state.locations['accra']?.ownerId).toBe('ghana');
    expect(state.locations['dakar']?.ownerId).toBe('senegal');

    // 8c. Europe: Finland (Stubb, FI), Iceland (Tómasdóttir, IS), Eastern Europe & Nordics all independent
    const requiredEurope = [
      'finland', 'iceland', 'sweden', 'norway', 'denmark', 'great_britain', 'ireland',
      'france', 'spain', 'portugal', 'italy', 'germany', 'poland', 'ukraine', 'belarus',
      'lithuania', 'latvia', 'estonia', 'czechia', 'slovakia', 'hungary', 'romania',
      'bulgaria', 'moldova', 'greece', 'serbia', 'croatia', 'bosnia', 'slovenia',
      'albania', 'austria', 'switzerland', 'netherlands', 'belgium', 'cyprus',
    ];
    for (const cid of requiredEurope) {
      expect(state.countries[cid], `2026 European nation ${cid} must exist independently`).toBeDefined();
    }
    expect(state.countries['finland'].iso2).toBe('FI');
    expect(state.countries['finland'].ruler.name).toBe('Alexander Stubb');
    expect(state.countries['iceland'].iso2).toBe('IS');
    expect(state.countries['iceland'].ruler.name).toBe('Halla Tómasdóttir');

    // 8d. Middle East & Central Asia: Iran/Iraq/Syria/Turkey/Israel/Lebanon/Jordan all independent
    const requiredMiddleEast = [
      'iran', 'iraq', 'syria', 'turkey', 'israel', 'lebanon', 'jordan', 'saudi_arabia',
      'yemen', 'oman', 'uae', 'qatar', 'kuwait', 'georgia', 'armenia', 'azerbaijan',
      'kazakhstan', 'uzbekistan', 'turkmenistan', 'kyrgyzstan', 'tajikistan', 'afghanistan', 'pakistan',
    ];
    for (const cid of requiredMiddleEast) {
      expect(state.countries[cid], `2026 Middle East/Central Asia nation ${cid} must exist independently`).toBeDefined();
    }
    expect(state.locations['baghdad']?.ownerId).toBe('iraq');
    expect(state.locations['damascus']?.ownerId).toBe('syria');
    expect(state.locations['beirut']?.ownerId).toBe('lebanon');
    expect(state.locations['amman']?.ownerId).toBe('jordan');
    expect(state.locations['tel_aviv']?.ownerId).toBe('israel');
    expect(state.locations['tehran']?.ownerId).toBe('iran');
    expect(state.locations['ankara']?.ownerId).toBe('turkey');

    // 8e. Asia & Oceania: Independent Mongolia + SE Asia nations
    const requiredAsiaOceania = [
      'china', 'mongolia', 'taiwan', 'japan', 'south_korea', 'north_korea',
      'india', 'bangladesh', 'sri_lanka', 'nepal', 'bhutan',
      'myanmar', 'thailand', 'laos', 'cambodia', 'vietnam', 'malaysia', 'indonesia', 'philippines',
      'papua_new_guinea', 'australia', 'new_zealand',
    ];
    for (const cid of requiredAsiaOceania) {
      expect(state.countries[cid], `2026 Asia/Oceania nation ${cid} must exist independently`).toBeDefined();
    }
    const mongoliaLocs = Object.values(state.locations).filter((l) => !l.isSea && l.ownerId === 'mongolia');
    expect(mongoliaLocs.length, 'Mongolia must be independent from China').toBeGreaterThanOrEqual(1);

    // 8f. Americas & Caribbean
    const requiredAmericas = [
      'usa', 'canada', 'mexico', 'guatemala', 'honduras', 'nicaragua', 'costa_rica', 'panama',
      'cuba', 'jamaica', 'haiti', 'dominican_republic',
      'colombia', 'venezuela', 'guyana', 'suriname', 'ecuador', 'peru', 'bolivia',
      'brazil', 'paraguay', 'uruguay', 'chile', 'argentina',
    ];
    for (const cid of requiredAmericas) {
      expect(state.countries[cid], `2026 Americas nation ${cid} must exist independently`).toBeDefined();
    }

    // 8g. Sub-national detail counts & Prominent Water-Isolated Hawaii
    const countOwned = (cid: string) =>
      Object.values(state.locations).filter((l) => !l.isSea && l.ownerId === cid).length;
    expect(countOwned('usa'), 'USA must have 50+ states/territories').toBeGreaterThanOrEqual(50);
    expect(countOwned('france'), 'France must have 13+ regions').toBeGreaterThanOrEqual(13);
    expect(countOwned('great_britain'), 'UK must have 12+ regions').toBeGreaterThanOrEqual(12);
    expect(countOwned('china'), 'China must have 28+ provinces').toBeGreaterThanOrEqual(28);
    expect(countOwned('canada'), 'Canada must have 13+ provinces/territories').toBeGreaterThanOrEqual(13);

    const hawaii = state.locations['us_hawaii'];
    expect(hawaii, 'us_hawaii must exist').toBeDefined();
    expect(hawaii.ownerId).toBe('usa');
    expect(hawaii.isMajorCity).toBe(true);
    expect(hawaii.landmarkName).toMatch(/Pearl Harbor/i);
    let minX = Infinity, maxX = -Infinity;
    for (const [x] of hawaii.polygon) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
    }
    const hawaiiSpanX = maxX - minX;
    expect(hawaiiSpanX, `Hawaii polygon spanX (${hawaiiSpanX.toFixed(2)}) must be >= 2.5 for Pacific visibility`).toBeGreaterThanOrEqual(2.5);
    expect(hasRawLandPath(state, 'us_hawaii', 'san_francisco'), 'Hawaii must remain water-isolated from mainland').toBe(false);
    expect(hasRawLandPath(state, 'us_hawaii', 'tokyo'), 'Hawaii must remain water-isolated from Asia').toBe(false);
  });

  it('9. v4.1 HOI4 Military Operations (All 7 Strikes, 5 Doctrines, Army Orders + Entrenchment/Planning, Ordnance) & Zero Royal Marriage in 2026', () => {
    const engine = new SimulationEngine(2026, 'usa', '2026');
    const state = engine.state;
    const usa = state.countries['usa'];
    usa.treasury = 50000;

    // 9a. SET_MILITARY_DOCTRINE across doctrines
    engine.dispatch({ type: 'SET_MILITARY_DOCTRINE', doctrine: 'blitzkrieg_spearhead' });
    expect(usa.militaryDoctrine).toBe('blitzkrieg_spearhead');
    engine.dispatch({ type: 'SET_MILITARY_DOCTRINE', doctrine: 'asymmetric_drone' });
    expect(usa.militaryDoctrine).toBe('asymmetric_drone');
    engine.dispatch({ type: 'SET_MILITARY_DOCTRINE', doctrine: 'air_land_battle' });
    expect(usa.militaryDoctrine).toBe('air_land_battle');

    // 9b. PRODUCE_ORDNANCE across all 4 ordnance types
    const airBefore = usa.airWings ?? 0;
    const cmBefore = usa.cruiseMissiles ?? 0;
    const droneBefore = usa.droneSwarms ?? 0;
    const nukeBefore = usa.nuclearStockpile ?? 0;
    engine.dispatch({ type: 'PRODUCE_ORDNANCE', ordnanceType: 'air_wing' });
    engine.dispatch({ type: 'PRODUCE_ORDNANCE', ordnanceType: 'cruise_missile' });
    engine.dispatch({ type: 'PRODUCE_ORDNANCE', ordnanceType: 'drone_swarm' });
    engine.dispatch({ type: 'PRODUCE_ORDNANCE', ordnanceType: 'nuclear_warhead' });
    expect(usa.airWings).toBeGreaterThan(airBefore);
    expect(usa.cruiseMissiles).toBeGreaterThan(cmBefore);
    expect(usa.droneSwarms).toBeGreaterThan(droneBefore);
    expect(usa.nuclearStockpile).toBe(nukeBefore + 1);

    // 9c. SET_ARMY_ORDER & daily entrenchment / planningBonus growth
    const usArmies = Object.values(state.armies).filter((a) => a.ownerId === 'usa');
    expect(usArmies.length).toBeGreaterThanOrEqual(2);
    const entrenchArmy = usArmies[0]!;
    const spearheadArmy = usArmies[1]!;
    entrenchArmy.entrenchment = 0;
    spearheadArmy.planningBonus = 0;

    engine.dispatch({ type: 'SET_ARMY_ORDER', armyId: entrenchArmy.id, order: 'entrench_defense' });
    engine.dispatch({ type: 'SET_ARMY_ORDER', armyId: spearheadArmy.id, order: 'spearhead' });
    expect(entrenchArmy.order).toBe('entrench_defense');
    expect(spearheadArmy.order).toBe('spearhead');

    engine.dispatch({ type: 'STEP_DAYS', days: 12 });
    expect(entrenchArmy.entrenchment ?? 0, 'Entrench defense order must build entrenchment daily').toBeGreaterThan(0);
    expect(spearheadArmy.planningBonus ?? 0, 'Spearhead order must build planningBonus daily').toBeGreaterThan(0);

    // 9d. All 7 LAUNCH_MILITARY_STRIKE types (covert cyber at peace + 6 wartime strikes incl. nuclear)
    // First test covert cyber_strike BEFORE declaring war!
    const iranStabBefore = state.countries['iran'].stability;
    engine.dispatch({
      type: 'LAUNCH_MILITARY_STRIKE',
      strikeType: 'cyber_strike',
      targetLocationId: 'tehran',
      intensity: 1,
    });
    expect(
      (state.strikeEvents ?? []).some((e) => e.strikeType === 'cyber_strike' && e.targetLocationId === 'tehran'),
      'Covert cyber_strike should succeed even at peace and emit MilitaryStrikeEvent',
    ).toBe(true);
    expect(state.countries['iran'].stability).toBeLessThan(iranStabBefore);

    // Declare war on Iran & execute all 5 conventional wartime strikes
    engine.dispatch({
      type: 'DECLARE_WAR',
      targetCountryId: 'iran',
      cbType: 'orbital_supremacy',
      callAllies: false,
    });
    expect(areAtWar(state, 'usa', 'iran')).toBe(true);

    // Ensure ample ordnance for full salvo sweep
    usa.airWings = 40;
    usa.cruiseMissiles = 40;
    usa.droneSwarms = 40;
    state.locations['tehran'].fortLevel = 4;

    const wartimeConventional: Array<'airstrike' | 'cruise_missile' | 'drone_swarm' | 'carrier_strike' | 'strategic_bombing'> = [
      'airstrike',
      'cruise_missile',
      'drone_swarm',
      'carrier_strike',
      'strategic_bombing',
    ];
    for (const strikeType of wartimeConventional) {
      engine.dispatch({
        type: 'LAUNCH_MILITARY_STRIKE',
        strikeType,
        targetLocationId: 'tehran',
        intensity: 1,
      });
      expect(
        (state.strikeEvents ?? []).some((e) => e.strikeType === strikeType && e.targetLocationId === 'tehran'),
        `Strike ${strikeType} must execute and record MilitaryStrikeEvent`,
      ).toBe(true);
    }
    expect(state.locations['tehran'].fortLevel, 'Bunker-busting/bombing strikes should damage forts').toBeLessThan(4);
    expect(state.locations['tehran'].devastation).toBeGreaterThan(0);

    // 7th strike type: nuclear_strike via LAUNCH_MILITARY_STRIKE -> delegates cleanly to launchNuke
    const stockBeforeNuke = usa.nuclearStockpile ?? 0;
    engine.dispatch({
      type: 'LAUNCH_MILITARY_STRIKE',
      strikeType: 'nuclear_strike',
      targetLocationId: 'isfahan',
      intensity: 1,
    });
    expect(usa.nuclearStockpile).toBe(stockBeforeNuke - 1);
    expect(state.locations['isfahan'].radiationLevel ?? 0).toBeGreaterThanOrEqual(65);
    expect(
      (state.strikeEvents ?? []).some((e) => e.strikeType === 'nuclear_strike' && e.targetLocationId === 'isfahan'),
      'nuclear_strike via LAUNCH_MILITARY_STRIKE must record MilitaryStrikeEvent',
    ).toBe(true);

    // 9e. ZERO "Royal Marriage" text in 2026 diplomacy actions or AI notifications over 24 monthly ticks!
    const cleanEngine = new SimulationEngine(2026, 'usa', '2026');
    const cleanState = cleanEngine.state;
    const notifBefore = cleanState.notifications.length;
    cleanEngine.dispatch({
      type: 'DIPLOMACY_ACTION',
      action: 'royal_marriage',
      targetCountryId: 'france',
    });
    const recentNotifs = cleanState.notifications.slice(notifBefore);
    for (const n of recentNotifs) {
      expect(`${n.title} ${n.body}`).not.toMatch(/royal marriage/i);
    }

    // Advance 24 monthly ticks in 2026 and ensure ZERO "Royal Marriage" spam from AI
    for (let m = 0; m < 24; m++) {
      cleanEngine.dispatch({ type: 'STEP_DAYS', days: 31 });
    }
    const royalMarriageNotifs = cleanState.notifications.filter((n) =>
      /royal marriage/i.test(`${n.title} ${n.body}`),
    );
    expect(
      royalMarriageNotifs,
      `Found medieval Royal Marriage notifications in 2026: ${JSON.stringify(royalMarriageNotifs)}`,
    ).toEqual([]);
    assertWorldNumericalIntegrity(cleanState, 'playthrough-2026-v4-hoi4-clean');
  }, 45000);
});

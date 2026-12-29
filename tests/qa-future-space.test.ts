import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  AGES,
  SPACE_SHIP_STATS,
  SPACE_STRUCTURE_COSTS,
  UNIT_STATS,
} from '../src/shared/constants';
import type { AgeId, GameState } from '../src/shared/types';
import { SimulationEngine, buildRenderFrame, buildSimSnapshot } from '../src/sim/core/engine';
import { refreshGlobalMetrics } from '../src/sim/core/colonization';
import {
  canResearchAdvance,
  computeSpaceFleetStrength,
  findSpacePath,
} from '../src/sim/systems/index';

// Fixtures for isolated endgame tests. Campaign progression without grants
// is exercised separately in modern-strategy.test.ts.
function expandCompute(s: GameState) {
  for (const b of s.locations.washington.buildings) {
    if (['data_center', 'power_plant', 'research_lab'].includes(b.buildingId)) b.level = 3;
  }
}

function assertFinite(val: number, label: string): void {
  expect(Number.isFinite(val), `${label} must be finite, got ${val}`).toBe(true);
}

function assertCleanState(state: GameState, context: string): void {
  assertFinite(state.date.year, `${context} date.year`);
  assertFinite(state.date.month, `${context} date.month`);
  assertFinite(state.date.day, `${context} date.day`);
  assertFinite(state.dayCount, `${context} dayCount`);
  assertFinite(state.earthUnificationPct ?? 0, `${context} earthUnificationPct`);

  for (const [cid, c] of Object.entries(state.countries)) {
    assertFinite(c.treasury, `${context} country[${cid}].treasury`);
    assertFinite(c.monthlyBalance.totalIncome, `${context} country[${cid}].totalIncome`);
    assertFinite(c.monthlyBalance.totalExpense, `${context} country[${cid}].totalExpense`);
    assertFinite(c.monthlyBalance.netBalance, `${context} country[${cid}].netBalance`);
    assertFinite(c.stability, `${context} country[${cid}].stability`);
    assertFinite(c.legitimacy, `${context} country[${cid}].legitimacy`);
    assertFinite(c.prestige, `${context} country[${cid}].prestige`);
    assertFinite(c.manpower, `${context} country[${cid}].manpower`);
    assertFinite(c.totalPopulation, `${context} country[${cid}].totalPopulation`);
    assertFinite(c.averageControl, `${context} country[${cid}].averageControl`);
    assertFinite(c.averageLiteracy, `${context} country[${cid}].averageLiteracy`);
    assertFinite(c.monthlyResearchRate, `${context} country[${cid}].monthlyResearchRate`);
    assertFinite(c.researchProgress, `${context} country[${cid}].researchProgress`);
    if (c.spaceEnergy !== undefined) assertFinite(c.spaceEnergy, `${context} country[${cid}].spaceEnergy`);
    if (c.spaceCompute !== undefined) assertFinite(c.spaceCompute, `${context} country[${cid}].spaceCompute`);
    if (c.spaceMinerals !== undefined) assertFinite(c.spaceMinerals, `${context} country[${cid}].spaceMinerals`);
  }

  for (const [mid, m] of Object.entries(state.markets)) {
    assertFinite(m.foodPrice, `${context} market[${mid}].foodPrice`);
    assertFinite(m.foodBalance, `${context} market[${mid}].foodBalance`);
    for (const [gid, price] of Object.entries(m.goodsPrices)) {
      assertFinite(price, `${context} market[${mid}].goodsPrices[${gid}]`);
      expect(price, `${context} market[${mid}].goodsPrices[${gid}] > 0`).toBeGreaterThan(0);
    }
    for (const [gid, sup] of Object.entries(m.goodsSupply)) {
      assertFinite(sup, `${context} market[${mid}].goodsSupply[${gid}]`);
    }
    for (const [gid, dem] of Object.entries(m.goodsDemand)) {
      assertFinite(dem, `${context} market[${mid}].goodsDemand[${gid}]`);
    }
  }

  for (const [lid, loc] of Object.entries(state.locations)) {
    assertFinite(loc.control, `${context} loc[${lid}].control`);
    assertFinite(loc.proximity, `${context} loc[${lid}].proximity`);
    assertFinite(loc.development, `${context} loc[${lid}].development`);
    assertFinite(loc.totalPopulation, `${context} loc[${lid}].totalPopulation`);
    for (const pop of loc.pops) {
      assertFinite(pop.size, `${context} loc[${lid}].pop[${pop.id}].size`);
      expect(pop.size).toBeGreaterThanOrEqual(0);
    }
  }

  for (const [aid, army] of Object.entries(state.armies)) {
    assertFinite(army.morale, `${context} army[${aid}].morale`);
    assertFinite(army.maxMorale, `${context} army[${aid}].maxMorale`);
    for (const reg of army.regiments) {
      assertFinite(reg.strength, `${context} army[${aid}].reg[${reg.id}].strength`);
      assertFinite(reg.morale, `${context} army[${aid}].reg[${reg.id}].morale`);
      expect(reg.strength).toBeGreaterThanOrEqual(0);
    }
  }

  for (const [bid, body] of Object.entries(state.spaceBodies ?? {})) {
    assertFinite(body.population, `${context} spaceBody[${bid}].population`);
    assertFinite(body.energyOutput, `${context} spaceBody[${bid}].energyOutput`);
    assertFinite(body.computeOutput, `${context} spaceBody[${bid}].computeOutput`);
    assertFinite(body.mineralsOutput, `${context} spaceBody[${bid}].mineralsOutput`);
    assertFinite(body.defenseStrength, `${context} spaceBody[${bid}].defenseStrength`);
    assertFinite(body.colonizationProgress, `${context} spaceBody[${bid}].colonizationProgress`);
  }

  for (const [fid, fleet] of Object.entries(state.spaceFleets ?? {})) {
    assertFinite(fleet.strength, `${context} spaceFleet[${fid}].strength`);
    assertFinite(fleet.morale, `${context} spaceFleet[${fid}].morale`);
    assertFinite(fleet.moveProgress, `${context} spaceFleet[${fid}].moveProgress`);
  }

  if (state.singularity) {
    assertFinite(state.singularity.alignmentScore, `${context} singularity.alignmentScore`);
    assertFinite(state.singularity.computePower, `${context} singularity.computePower`);
    assertFinite(state.singularity.ascensionProgress, `${context} singularity.ascensionProgress`);
  }
}

describe('QA Future & Space Playthrough Suite v3 (Playthroughs D, E, F)', () => {
  // ==========================================================================
  // PLAYTHROUGH D: 1789 -> 1860+ Past-1837 Timeline Crossing
  // ==========================================================================
  describe('Playthrough D: 1789 -> 1860+ Past-1837 Timeline Crossing & Industrial Age', () => {
    it('D1. Starts in 1789 Revolutions, crosses 1837 into 1838+ and activates Industrial Age in 1850+ without stopping', () => {
      const engine = new SimulationEngine(1789, 'france', '1789');
      const state = engine.state;

      expect(state.date.year).toBe(1789);
      expect(state.currentAge).toBe('revolutions');
      expect(state.countries['france']).toBeDefined();
      expect(state.countries['great_britain']).toBeDefined();
      expect(state.countries['usa']).toBeDefined();

      // Verify modern Industrial goods exist in catalog & markets from start
      for (const goodId of ['coal', 'steel', 'oil', 'uranium', 'electronics', 'fusion_fuel', 'quantum_cores']) {
        expect(state.goods[goodId], `good ${goodId} defined`).toBeDefined();
      }
      for (const market of Object.values(state.markets)) {
        expect(market.goodsPrices['coal']).toBeGreaterThan(0);
        expect(market.goodsPrices['steel']).toBeGreaterThan(0);
      }

      // Verify modern units are gated in 1789 Revolutions Age
      const player = state.countries['france']!;
      player.treasury = 5000;
      player.manpower = 50000;
      const capId = player.capitalLocationId;

      const beforeRegs = Object.values(state.armies)
        .filter((a) => a.ownerId === 'france')
        .reduce((s, a) => s + a.regiments.length, 0);

      engine.dispatch({ type: 'RECRUIT_REGULAR', locationId: capId, unitType: 'tank' });
      engine.dispatch({ type: 'RECRUIT_REGULAR', locationId: capId, unitType: 'aircraft' });
      engine.dispatch({ type: 'RECRUIT_REGULAR', locationId: capId, unitType: 'mech' });

      const afterBlockedRegs = Object.values(state.armies)
        .filter((a) => a.ownerId === 'france')
        .reduce((s, a) => s + a.regiments.length, 0);
      expect(afterBlockedRegs).toBe(beforeRegs);

      // Cross 1837 -> 1838 -> 1839 cleanly
      state.date = { year: 1836, month: 11, day: 15 };
      let saw1837 = false;
      let saw1838 = false;
      let saw1839 = false;
      for (let i = 0; i < 820; i++) {
        engine.stepDay();
        if (state.date.year === 1837) saw1837 = true;
        if (state.date.year === 1838) saw1838 = true;
        if (state.date.year === 1839) saw1839 = true;
      }
      expect(saw1837).toBe(true);
      expect(saw1838).toBe(true);
      expect(saw1839).toBe(true);
      expect(state.date.year).toBeGreaterThanOrEqual(1839);
      expect(state.currentAge).toBe('revolutions');
      assertCleanState(state, '1839 crossing');

      // Advance across 1849 -> 1850+ to activate Industrial Age
      state.date = { year: 1849, month: 11, day: 15 };
      for (let i = 0; i < 400; i++) {
        engine.stepDay();
      }
      expect(state.date.year).toBeGreaterThanOrEqual(1850);
      expect(state.currentAge).toBe('industrial');
      expect(state.spawnedInstitutionIds).toContain('steam_power');

      // Verify crossing into 1860+ smoothly
      state.date = { year: 1859, month: 11, day: 1 };
      for (let i = 0; i < 450; i++) {
        engine.stepDay();
      }
      expect(state.date.year).toBeGreaterThanOrEqual(1861);
      expect(state.currentAge).toBe('industrial');
      assertCleanState(state, '1861 industrial');
    }, 30000);

    it('D2. Industrial factories, coal/steel economy, and tank/aircraft/mech units work cleanly when unlocked', () => {
      const engine = new SimulationEngine(1852, 'france', '1789');
      const state = engine.state;
      const player = state.countries['france']!;
      const capId = player.capitalLocationId;

      state.date = { year: 1851, month: 12, day: 28 };
      for (let i = 0; i < 10; i++) engine.stepDay();
      expect(state.currentAge).toBe('industrial');

      if (!player.embracedInstitutionIds.includes('steam_power')) {
        player.embracedInstitutionIds.push('steam_power');
      }
      if (!player.researchedAdvanceIds.includes('constitutional_code')) {
        player.researchedAdvanceIds.push('constitutional_code');
      }
      const canBessemer = canResearchAdvance(state, 'france', state.advances['bessemer_steel']!);
      expect(canBessemer.ok, `bessemer_steel should be researchable: ${canBessemer.reason}`).toBe(true);

      player.researchedAdvanceIds.push('bessemer_steel');
      player.treasury = 5000;
      player.manpower = 50000;

      engine.dispatch({
        type: 'BUILD_BUILDING',
        locationId: capId,
        buildingId: 'factory',
      });
      const capLoc = state.locations[capId]!;
      expect(capLoc.constructionQueue.some((q) => q.buildingId === 'factory')).toBe(true);

      for (let i = 0; i < 250; i++) engine.stepDay();
      const factoryInst = capLoc.buildings.find((b) => b.buildingId === 'factory');
      expect(factoryInst, 'Industrial Factory should finish construction').toBeDefined();
      expect(factoryInst!.level).toBeGreaterThanOrEqual(1);

      const capMarket = state.markets[capLoc.marketId]!;
      expect(Number.isFinite(capMarket.goodsPrices['coal'])).toBe(true);
      expect(Number.isFinite(capMarket.goodsPrices['steel'])).toBe(true);
      expect(capMarket.goodsSupply['steel']).toBeGreaterThan(0);

      engine.dispatch({ type: 'RECRUIT_REGULAR', locationId: capId, unitType: 'tank' });
      engine.dispatch({ type: 'RECRUIT_REGULAR', locationId: capId, unitType: 'aircraft' });

      const regsAfterIndustrial = Object.values(state.armies)
        .filter((a) => a.ownerId === 'france')
        .flatMap((a) => a.regiments);
      expect(regsAfterIndustrial.some((r) => r.unitType === 'tank')).toBe(true);
      expect(regsAfterIndustrial.some((r) => r.unitType === 'aircraft')).toBe(true);

      // Mech still locked in Industrial Age without robotics/autonomous advance
      engine.dispatch({ type: 'RECRUIT_REGULAR', locationId: capId, unitType: 'mech' });
      const regsBeforeMechUnlock = Object.values(state.armies)
        .filter((a) => a.ownerId === 'france')
        .flatMap((a) => a.regiments);
      expect(regsBeforeMechUnlock.some((r) => r.unitType === 'mech')).toBe(false);

      player.researchedAdvanceIds.push('autonomous_drones');
      engine.dispatch({ type: 'RECRUIT_REGULAR', locationId: capId, unitType: 'mech' });

      const allPlayerRegs = Object.values(state.armies)
        .filter((a) => a.ownerId === 'france')
        .flatMap((a) => a.regiments);
      expect(allPlayerRegs.some((r) => r.unitType === 'tank')).toBe(true);
      expect(allPlayerRegs.some((r) => r.unitType === 'aircraft')).toBe(true);
      expect(allPlayerRegs.some((r) => r.unitType === 'mech')).toBe(true);

      expect(UNIT_STATS.tank.attack).toBeGreaterThan(UNIT_STATS.infantry.attack);
      expect(UNIT_STATS.aircraft.speed).toBeGreaterThan(UNIT_STATS.tank.speed);
      expect(UNIT_STATS.mech.attack).toBeGreaterThan(UNIT_STATS.tank.attack);

      for (let i = 0; i < 60; i++) engine.stepDay();
      assertCleanState(state, '1853 industrial modern units');
    }, 30000);
  });

  // ==========================================================================
  // PLAYTHROUGH E: 2026 Earth -> Accelerated AI Tech -> 2-Tier Solaris Space
  // ==========================================================================
  describe('Playthrough E: 2026 Modern Earth, 83-Tech Accelerated AI/Space Tree & 2-Tier Solaris Conquest', () => {
    it('E1. 2026 bookmark loads real powers, leaders, launch capability and a clean lobby selection', () => {
      const engine = new SimulationEngine(2026, 'usa', '2026');
      const state = engine.state;

      expect(state.date.year).toBe(2026);
      expect(state.currentAge).toBe('information');
      expect(state.bookmarkId).toBe('2026');

      const expectedPowers = [
        'usa',
        'china',
        'france',
        'great_britain',
        'india',
        'brazil',
        'germany',
        'japan',
        'russia',
        'israel',
        'taiwan',
        'cuba',
        'iran',
        'mexico',
        'ukraine',
        'nigeria',
        'south_korea',
        'australia',
      ];
      for (const cid of expectedPowers) {
        const c = state.countries[cid];
        expect(c, `2026 country ${cid} should exist`).toBeDefined();
        const owned = Object.values(state.locations).filter((l) => !l.isSea && l.ownerId === cid);
        expect(owned.length, `2026 country ${cid} should own land`).toBeGreaterThanOrEqual(1);
        expect(state.locations[c!.capitalLocationId]?.ownerId, `${cid} owns its capital`).toBe(cid);
      }

      // Real 2026 leaders check
      expect(state.countries['usa']!.ruler.name).toBe('Donald Trump');
      expect(state.countries['china']!.ruler.name).toBe('Xi Jinping');
      expect(state.countries['israel']!.ruler.name).toBe('Benjamin Netanyahu');
      expect(state.countries['france']!.ruler.name).toBe('Emmanuel Macron');
      expect(state.countries['great_britain']!.ruler.name).toBe('Keir Starmer');

      // Realistic border spot-checks + Starbase Mechazilla landmark on Texas (houston)
      expect(state.locations['washington']?.ownerId).toBe('usa');
      expect(state.locations['houston']?.ownerId).toBe('usa');
      expect(state.locations['houston']?.hasLaunchpad).toBe(true);
      expect(state.locations['houston']?.landmarkName).toContain('Starbase');
      expect(state.locations['beijing']?.ownerId).toBe('china');
      expect(state.locations['paris']?.ownerId).toBe('france');
      expect(state.locations['london']?.ownerId).toBe('great_britain');
      expect(state.locations['delhi']?.ownerId).toBe('india');
      expect(state.locations['tel_aviv']?.ownerId).toBe('israel');

      // 2026 institutions (incl. 2024 Orbital Industry) & starter AI/Space tech
      const usa = state.countries['usa']!;
      for (const instId of ['steam_power', 'electrification', 'nuclear_fission', 'computing', 'global_internet', 'orbital_industry']) {
        expect(state.spawnedInstitutionIds).toContain(instId);
        expect(usa.embracedInstitutionIds).toContain(instId);
      }
      for (const advId of ['bessemer_steel', 'semiconductor_fabs', 'orbital_rocketry', 'global_fiber_net', 'automated_logistics', 'autonomous_drones', 'frontier_llms', 'reusable_rockets']) {
        expect(usa.researchedAdvanceIds).toContain(advId);
      }

      // Ensure 2026 starting advances have NO orphaned prerequisites!
      for (const advId of usa.researchedAdvanceIds) {
        const adv = state.advances[advId];
        expect(adv, `Starting advance ${advId} must exist`).toBeDefined();
        for (const pre of adv!.prerequisites) {
          expect(
            usa.researchedAdvanceIds,
            `2026 starting advance '${advId}' should not be unlocked without its prerequisite '${pre}'`,
          ).toContain(pre);
        }
      }

      // Reusable rockets alone do not establish an orbital industry.
      expect(state.earthUnificationPct ?? 0).toBeGreaterThan(0);
      expect(state.earthUnificationPct ?? 0).toBeLessThan(50);
      expect(state.solarSystemUnlocked).toBe(false);
      expect(state.spaceUnlocked).toBe(false);
      expect(state.interstellarUnlocked, 'Tier 2 Interstellar must remain locked at 2026 Turn 0').toBe(false);

      // No country inherits someone else's colony or fleet in the lobby.
      engine.dispatch({ type: 'SELECT_PLAYER_COUNTRY', countryId: 'china', startPlaying: false });
      expect(state.playerCountryId).toBe('china');
      const chinaSpaceBodies = Object.values(state.spaceBodies ?? {}).filter((b) => b.ownerId === 'china');
      const chinaSpaceFleets = Object.values(state.spaceFleets ?? {}).filter((f) => f.countryId === 'china');
      expect(chinaSpaceBodies).toHaveLength(0);
      expect(chinaSpaceFleets).toHaveLength(0);

      assertCleanState(state, '2026 fresh v3');
    });

    it('E2. Entire 10-Age (83 Advances, 20 Institutions) Accelerated 2026->2035 AI & Space DAG has zero broken/circular prereqs and all endgame techs are reachable', () => {
      const engine = new SimulationEngine(2026, 'usa', '2026');
      const state = engine.state;
      const ageOrder: AgeId[] = AGES.map((a) => a.id);
      const ageIdxOf = (id: AgeId) => ageOrder.indexOf(id);

      // Verify accelerated Age timeline: Information 1995-2029, Stellar 2030+
      const infoAge = AGES.find((a) => a.id === 'information')!;
      const stellarAge = AGES.find((a) => a.id === 'stellar')!;
      expect(infoAge.startYear).toBe(1995);
      expect(stellarAge.startYear).toBe(2030);

      const allAdvances = Object.values(state.advances);
      expect(allAdvances.length).toBe(83);
      expect(Object.keys(state.institutions).length).toBe(20);

      // 1. Every institution originLocationId exists in state.locations
      for (const inst of Object.values(state.institutions)) {
        if (inst.originLocationId) {
          expect(
            state.locations[inst.originLocationId],
            `Institution ${inst.id} originLocationId '${inst.originLocationId}' must exist`,
          ).toBeDefined();
        }
      }

      // 2. Validate prerequisites, institutions, unlock buildings, and age ordering
      for (const adv of allAdvances) {
        expect(ageIdxOf(adv.ageId)).toBeGreaterThanOrEqual(0);
        for (const preId of adv.prerequisites) {
          const pre = state.advances[preId];
          expect(pre, `Advance ${adv.id} missing prerequisite ${preId}`).toBeDefined();
          expect(
            ageIdxOf(pre!.ageId),
            `Advance ${adv.id} (${adv.ageId}) depends on later-age prereq ${preId} (${pre!.ageId})`,
          ).toBeLessThanOrEqual(ageIdxOf(adv.ageId));
        }
        if (adv.requiredInstitutionId) {
          const inst = state.institutions[adv.requiredInstitutionId];
          expect(inst, `Advance ${adv.id} missing requiredInstitutionId ${adv.requiredInstitutionId}`).toBeDefined();
          expect(ageIdxOf(inst!.ageId)).toBeLessThanOrEqual(ageIdxOf(adv.ageId));
        }
        if (adv.unlocksBuildingId) {
          expect(state.buildings[adv.unlocksBuildingId]).toBeDefined();
        }
      }

      // 3. Cycle detection via Kahn's topological sort across all 83 advances
      const inDegree = new Map<string, number>();
      const dependents = new Map<string, string[]>();
      for (const adv of allAdvances) {
        inDegree.set(adv.id, adv.prerequisites.length);
        for (const pre of adv.prerequisites) {
          const list = dependents.get(pre) ?? [];
          list.push(adv.id);
          dependents.set(pre, list);
        }
      }
      const queue = allAdvances.filter((a) => (inDegree.get(a.id) ?? 0) === 0).map((a) => a.id);
      const topoOrder: string[] = [];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        topoOrder.push(cur);
        for (const dep of dependents.get(cur) ?? []) {
          const nextDeg = (inDegree.get(dep) ?? 1) - 1;
          inDegree.set(dep, nextDeg);
          if (nextDeg === 0) queue.push(dep);
        }
      }
      expect(topoOrder.length, 'Zero circular prerequisites allowed in 83-advance tree').toBe(83);

      // 4. Walk entire topoOrder with canResearchAdvance in 2040 Stellar Age
      const usa = state.countries['usa']!;
      state.date = { year: 2040, month: 1, day: 1 };
      state.currentAge = 'stellar';
      for (const inst of Object.values(state.institutions)) {
        if (!state.spawnedInstitutionIds.includes(inst.id)) state.spawnedInstitutionIds.push(inst.id);
        if (!usa.embracedInstitutionIds.includes(inst.id)) usa.embracedInstitutionIds.push(inst.id);
      }

      expandCompute(state);
      usa.researchedAdvanceIds = [];
      for (const advId of topoOrder) {
        const adv = state.advances[advId]!;
        const check = canResearchAdvance(state, 'usa', adv);
        expect(check.ok, `Advance ${advId} should be researchable in order: ${check.reason}`).toBe(true);
        usa.researchedAdvanceIds.push(advId);
      }

      for (const keyTech of [
        'frontier_llms',
        'agentic_swarms',
        'gigawatt_datacenters',
        'embodied_robotics',
        'reusable_rockets',
        'lunar_bases',
        'orbital_colonization',
        'mars_starship',
        'fusion_drives',
        'ftl_hyperlane_drives',
        'dyson_swarms',
        'proto_agi',
        'artificial_general_intelligence',
        'recursive_self_improvement',
        'singularity_core',
      ]) {
        expect(usa.researchedAdvanceIds).toContain(keyTech);
      }
    });

    it('E3. 2-Tier Space Unlocks: 1914 stays locked; 2026 Tier 1 requires orbital industry; Tier 2 Interstellar locked until FTL or Fusion + Dominance', () => {
      // Pre-space era (1914) -> both tiers locked
      const eng1914 = new SimulationEngine(1914, 'usa', '1914');
      expect(eng1914.state.solarSystemUnlocked).toBe(false);
      expect(eng1914.state.interstellarUnlocked).toBe(false);
      expect(eng1914.state.spaceUnlocked).toBe(false);

      // Completing the orbital program unlocks only Tier 1.
      const engine = new SimulationEngine(2026, 'usa', '2026');
      const state = engine.state;
      const usa = state.countries['usa']!;
      expect(state.solarSystemUnlocked).toBe(false);
      usa.researchedAdvanceIds.push('orbital_colonization');
      refreshGlobalMetrics(state);
      expect(state.solarSystemUnlocked).toBe(true);
      expect(state.interstellarUnlocked).toBe(false);

      // Even at 75% Earth unification with fusion_drives (and <4 non-Earth Sol bodies), Tier 2 stays locked
      const landLocs = Object.values(state.locations).filter(
        (l) => !l.isSea && (l.ownerId !== null || l.isColonizable),
      );
      const target75 = Math.floor(landLocs.length * 0.75);
      for (let i = 0; i < landLocs.length; i++) {
        landLocs[i]!.ownerId = i < target75 ? 'usa' : 'china';
        landLocs[i]!.controllerId = landLocs[i]!.ownerId;
      }
      usa.researchedAdvanceIds.push('fusion_drives');
      refreshGlobalMetrics(state);
      expect(state.earthUnificationPct).toBeGreaterThanOrEqual(73);
      expect(state.earthUnificationPct).toBeLessThan(80);
      expect(state.interstellarUnlocked, 'Tier 2 stays locked at 75% Earth + <4 Sol colonies').toBe(false);

      // Claiming 4 non-Earth Sol bodies (Luna + Mars + Ceres + Europa) with fusion_drives unlocks Tier 2!
      state.spaceBodies!.sol_luna.ownerId = 'usa';
      state.spaceBodies!['sol_mars']!.ownerId = 'usa';
      state.spaceBodies!['sol_ceres']!.ownerId = 'usa';
      state.spaceBodies!['sol_europa']!.ownerId = 'usa';
      refreshGlobalMetrics(state);
      expect(state.interstellarUnlocked, 'Tier 2 unlocks with fusion_drives + 4 Sol colonies').toBe(true);

      // Also verify FTL Hyperlane Drives alone unlocks Tier 2 on a fresh 2026 state
      const engFtl = new SimulationEngine(2026, 'usa', '2026');
      expect(engFtl.state.interstellarUnlocked).toBe(false);
      engFtl.state.countries['usa']!.researchedAdvanceIds.push('orbital_colonization', 'ftl_hyperlane_drives');
      refreshGlobalMetrics(engFtl.state);
      expect(engFtl.state.interstellarUnlocked, 'Tier 2 unlocks cleanly upon researching ftl_hyperlane_drives').toBe(true);
    });

    it('E4. 22-Body 2-Tier Graph Integrity, Strict Tier 2 Lock Enforcement & Tier 1 Sol Conquest (NO Earth conquest required)', () => {
      const engine = new SimulationEngine(2026, 'usa', '2026');
      const state = engine.state;
      const usa = state.countries['usa']!;

      // 1. Verify 22 celestial bodies: 14 real Sol bodies + 8 fictional nearby star systems
      const bodies = Object.values(state.spaceBodies ?? {});
      expect(bodies.length).toBe(22);
      const solarBodies = bodies.filter((b) => b.tier === 'solar');
      const exoBodies = bodies.filter((b) => b.tier === 'interstellar');
      expect(solarBodies.length).toBe(14);
      expect(exoBodies.length).toBe(8);

      // Real Solar System bodies & moon parentBodyId links
      for (const solId of [
        'sol_sun', 'sol_mercury', 'sol_venus', 'sol_earth', 'sol_luna', 'sol_mars',
        'sol_ceres', 'sol_jupiter', 'sol_europa', 'sol_saturn', 'sol_titan',
        'sol_uranus', 'sol_neptune', 'sol_pluto',
      ]) {
        const b = state.spaceBodies![solId];
        expect(b, `Real Sol body ${solId} exists`).toBeDefined();
        expect(b!.isRealSolarSystem).toBe(true);
      }
      expect(state.spaceBodies!['sol_luna']!.parentBodyId).toBe('sol_earth');
      expect(state.spaceBodies!['sol_europa']!.parentBodyId).toBe('sol_jupiter');
      expect(state.spaceBodies!['sol_titan']!.parentBodyId).toBe('sol_saturn');

      for (const sysId of [
        'sys_aurelia', 'sys_vespera', 'sys_kaelen', 'sys_nyx',
        'sys_thalassa', 'sys_elysium', 'sys_cinder', 'sys_crown',
      ]) {
        const b = state.spaceBodies![sysId];
        expect(b, `Fictional star system ${sysId} exists`).toBeDefined();
        expect(b!.isRealSolarSystem).toBe(false);
        expect(b!.tier).toBe('interstellar');
      }

      // Hyperlane symmetry across all 22 bodies
      for (const b of bodies) {
        expect(b.adjacentIds.length).toBeGreaterThanOrEqual(1);
        for (const adjId of b.adjacentIds) {
          const adj = state.spaceBodies![adjId];
          expect(adj, `hyperlane target ${adjId} exists`).toBeDefined();
          expect(adj!.adjacentIds, `hyperlane ${b.id} <-> ${adjId} must be symmetric`).toContain(b.id);
        }
      }

      // Found a lunar colony from Earth before attempting interstellar expansion.
      usa.researchedAdvanceIds.push('orbital_colonization', 'lunar_bases');
      refreshGlobalMetrics(state);
      engine.dispatch({ type: 'BUILD_SPACE_FLEET', bodyId: 'sol_earth', shipClass: 'colony_ship', count: 2 });
      expect(state.solarSystemUnlocked).toBe(true);
      expect(state.interstellarUnlocked).toBe(false);
      expect(findSpacePath(state, 'sol_luna', 'sys_aurelia')).toEqual([]);

      const starterFleet = Object.values(state.spaceFleets!).find((f) => f.countryId === 'usa')!;
      expect(starterFleet).toBeDefined();

      // Move to fictional star system while locked -> MUST be rejected
      engine.dispatch({
        type: 'MOVE_SPACE_FLEET',
        fleetId: starterFleet.id,
        targetBodyId: 'sys_aurelia',
      });
      expect(starterFleet.targetPath, 'Fleet must not plot route into locked Tier 2 system').toEqual([]);

      // Build at fictional star system while locked -> MUST be rejected
      usa.treasury = 50000;
      const fleetCountBefore = Object.keys(state.spaceFleets!).length;
      engine.dispatch({
        type: 'BUILD_SPACE_FLEET',
        bodyId: 'sys_aurelia',
        shipClass: 'corvette',
        count: 1,
      });
      expect(Object.keys(state.spaceFleets!).length).toBe(fleetCountBefore);

      engine.dispatch({ type: 'MOVE_SPACE_FLEET', fleetId: starterFleet.id, targetBodyId: 'sol_luna' });
      for (let day = 0; day < 8; day++) engine.stepDay();
      engine.dispatch({ type: 'COLONIZE_PLANET', fleetId: starterFleet.id, bodyId: 'sol_luna' });
      expect(state.spaceBodies!.sol_luna.ownerId).toBe('usa');
      engine.dispatch({ type: 'BUILD_SPACE_STRUCTURE', bodyId: 'sol_luna', structure: 'dyson_ring' });
      expect(state.spaceBodies!.sol_luna.hasDysonRing).toBe(false);
      usa.researchedAdvanceIds.push('dyson_swarms', 'plasma_propulsion', 'mars_starship', 'solar_dreadnoughts',
        'orbital_kinetic_shields', 'artificial_general_intelligence');
      usa.spaceMinerals = 5000;
      engine.dispatch({ type: 'BUILD_SPACE_STRUCTURE', bodyId: 'sol_luna', structure: 'orbital_shipyard' });
      const lunaBeforeEnergy = state.spaceBodies!['sol_luna']!.energyOutput;
      const lunaBeforeCompute = state.spaceBodies!['sol_luna']!.computeOutput;
      engine.dispatch({
        type: 'BUILD_SPACE_STRUCTURE',
        bodyId: 'sol_luna',
        structure: 'dyson_ring',
      });
      expect(state.spaceBodies!['sol_luna']!.hasDysonRing).toBe(true);
      expect(state.spaceBodies!['sol_luna']!.energyOutput).toBe(
        lunaBeforeEnergy + SPACE_STRUCTURE_COSTS.dyson_ring.energyBonus,
      );
      expect(state.spaceBodies!['sol_luna']!.computeOutput).toBe(
        lunaBeforeCompute + SPACE_STRUCTURE_COSTS.dyson_ring.computeBonus,
      );

      // Give minerals & build all 4 ship classes at sol_luna
      usa.spaceMinerals = 10000;
      for (const shipClass of ['corvette', 'cruiser', 'dreadnought', 'colony_ship'] as const) {
        const prevTreasury = usa.treasury;
        const prevMinerals = usa.spaceMinerals!;
        engine.dispatch({
          type: 'BUILD_SPACE_FLEET',
          bodyId: 'sol_luna',
          shipClass,
          count: 2,
        });
        expect(usa.treasury).toBeCloseTo(prevTreasury - SPACE_SHIP_STATS[shipClass].costDucats * 2, 2);
        expect(usa.spaceMinerals).toBeCloseTo(prevMinerals - SPACE_SHIP_STATS[shipClass].costMinerals * 2, 2);
      }

      const armada = Object.values(state.spaceFleets!).find((f) => f.countryId === 'usa')!;
      expect(armada.strength).toBe(computeSpaceFleetStrength(armada));

      // Fly Luna -> Mars, defeat Mars orbital defenders, colonize Mars (without conquering Earth!)
      expect(state.spaceBodies!['sol_mars']!.ownerId).toBeNull();
      expect(state.spaceBodies!['sol_mars']!.defenseStrength).toBeGreaterThan(0);

      engine.dispatch({
        type: 'MOVE_SPACE_FLEET',
        fleetId: armada.id,
        targetBodyId: 'sol_mars',
      });
      expect(armada.targetPath).toEqual(['sol_mars']);

      let sawBattle = false;
      for (let d = 0; d < 40; d++) {
        const hint = engine.stepDay();
        if (hint === 'battle' || (state.spaceBattles ?? []).length > 0) sawBattle = true;
        if (armada.bodyId === 'sol_mars' && state.spaceBodies!['sol_mars']!.defenseStrength === 0) break;
      }
      expect(sawBattle).toBe(true);
      expect(armada.bodyId).toBe('sol_mars');
      expect(state.spaceBodies!['sol_mars']!.defenseStrength).toBe(0);

      engine.dispatch({
        type: 'COLONIZE_PLANET',
        fleetId: armada.id,
        bodyId: 'sol_mars',
      });
      expect(state.spaceBodies!['sol_mars']!.ownerId).toBe('usa');
      expect(state.spaceBodies!['sol_mars']!.population).toBeGreaterThanOrEqual(120_000);
      expect(state.recentAchievementIds).toContain('mars_colony');
      expect(state.recentAchievementIds).toContain('dyson_architect');

      // Build all 4 megastructures on Mars
      for (const structure of ['dyson_ring', 'orbital_shipyard', 'agi_sanctum', 'defense_grid'] as const) {
        engine.dispatch({
          type: 'BUILD_SPACE_STRUCTURE',
          bodyId: 'sol_mars',
          structure,
        });
      }
      expect(state.spaceBodies!['sol_mars']!.hasDysonRing).toBe(true);
      expect(state.spaceBodies!['sol_mars']!.hasOrbitalShipyard).toBe(true);
      expect(state.spaceBodies!['sol_mars']!.hasAgiSanctum).toBe(true);

      // Multi-hop Sol flight: Mars -> Ceres -> Jupiter -> Europa!
      const solPath = findSpacePath(state, 'sol_mars', 'sol_europa');
      expect(solPath).toEqual(['sol_ceres', 'sol_jupiter', 'sol_europa']);

      engine.dispatch({ type: 'BUILD_SPACE_FLEET', bodyId: 'sol_mars', shipClass: 'dreadnought', count: 4 });
      engine.dispatch({ type: 'BUILD_SPACE_FLEET', bodyId: 'sol_mars', shipClass: 'colony_ship', count: 2 });
      engine.dispatch({ type: 'MOVE_SPACE_FLEET', fleetId: armada.id, targetBodyId: 'sol_europa' });

      for (let d = 0; d < 120; d++) {
        engine.stepDay();
        if (armada.bodyId === 'sol_europa' && state.spaceBodies!['sol_europa']!.defenseStrength === 0) break;
      }
      expect(armada.bodyId).toBe('sol_europa');
      expect(state.spaceBodies!['sol_europa']!.defenseStrength).toBe(0);

      engine.dispatch({ type: 'COLONIZE_PLANET', fleetId: armada.id, bodyId: 'sol_europa' });
      expect(state.spaceBodies!['sol_europa']!.ownerId).toBe('usa');

      assertCleanState(state, 'Tier 1 Sol conquest 2026');
    }, 30000);

    it('E5. Tier 2 Interstellar Unlock -> Kuiper Gate Transit -> Fictional Star System Conquest (Aurelia Prime) & Monthly Aggregation', () => {
      const engine = new SimulationEngine(2026, 'usa', '2026');
      const state = engine.state;
      const usa = state.countries['usa']!;
      usa.treasury = 100000;
      usa.spaceMinerals = 20000;

      // Unlock Tier 2 via FTL Hyperlane Drives
      usa.researchedAdvanceIds.push('orbital_colonization', 'ftl_hyperlane_drives', 'solar_dreadnoughts', 'lunar_bases');
      state.spaceBodies!.sol_pluto.ownerId = 'usa';
      state.spaceBodies!.sol_pluto.hasOrbitalShipyard = true;
      refreshGlobalMetrics(state);
      expect(state.interstellarUnlocked).toBe(true);

      // Verify full 22/22 BFS reachability from sol_earth now that Tier 2 is unlocked
      const visited = new Set<string>(['sol_earth']);
      const q = ['sol_earth'];
      while (q.length > 0) {
        const cur = q.shift()!;
        for (const n of state.spaceBodies![cur]!.adjacentIds) {
          if (!visited.has(n)) {
            visited.add(n);
            q.push(n);
          }
        }
      }
      expect(visited.size).toBe(22);

      // Route from Pluto (Kuiper Gate) -> Aurelia Prime -> Crown of Ash
      const gatePath = findSpacePath(state, 'sol_pluto', 'sys_crown');
      expect(gatePath.length).toBeGreaterThanOrEqual(2);
      expect(gatePath[gatePath.length - 1]).toBe('sys_crown');

      // Stage a heavy dreadnought + colony armada at Pluto and jump through Kuiper Gate to Aurelia Prime
      engine.dispatch({ type: 'BUILD_SPACE_FLEET', bodyId: 'sol_pluto', shipClass: 'dreadnought', count: 8 });
      engine.dispatch({ type: 'BUILD_SPACE_FLEET', bodyId: 'sol_pluto', shipClass: 'colony_ship', count: 2 });
      const plutoArmada = Object.values(state.spaceFleets!).find(
        (f) => f.countryId === 'usa' && f.bodyId === 'sol_pluto',
      )!;
      expect(plutoArmada).toBeDefined();

      engine.dispatch({
        type: 'MOVE_SPACE_FLEET',
        fleetId: plutoArmada.id,
        targetBodyId: 'sys_aurelia',
      });
      expect(plutoArmada.targetPath).toEqual(['sys_aurelia']);

      for (let d = 0; d < 60; d++) {
        engine.stepDay();
        if (plutoArmada.bodyId === 'sys_aurelia' && state.spaceBodies!['sys_aurelia']!.defenseStrength === 0) {
          break;
        }
      }
      expect(plutoArmada.bodyId).toBe('sys_aurelia');
      expect(state.spaceBodies!['sys_aurelia']!.defenseStrength).toBe(0);

      // Colonize Aurelia Prime -> interstellar_leap achievement unlocks!
      engine.dispatch({
        type: 'COLONIZE_PLANET',
        fleetId: plutoArmada.id,
        bodyId: 'sys_aurelia',
      });
      expect(state.spaceBodies!['sys_aurelia']!.ownerId).toBe('usa');
      expect(state.recentAchievementIds).toContain('interstellar_leap');

      // Run 35 days so monthly yields aggregate from Earth Orbit + Luna + Aurelia Prime
      for (let d = 0; d < 35; d++) engine.stepDay();
      expect(usa.spaceCompute).toBeGreaterThan(150);
      expect(usa.spaceEnergy).toBeGreaterThan(120);
      expect(state.singularity!.computePower).toBeGreaterThan(150);

      // Verify SimSnapshot & RenderFrame serialize all 22 bodies & 2-tier flags cleanly
      const snap = buildSimSnapshot(state);
      const frame = buildRenderFrame(state);
      expect(Object.keys(snap.spaceBodies ?? {}).length).toBe(22);
      expect(Object.keys(frame.spaceBodies ?? {}).length).toBe(22);
      expect(snap.solarSystemUnlocked).toBe(true);
      expect(snap.interstellarUnlocked).toBe(true);
      expect(frame.solarSystemUnlocked).toBe(true);
      expect(frame.interstellarUnlocked).toBe(true);

      assertCleanState(state, 'Tier 2 interstellar conquest');
    }, 30000);
  });

  // ==========================================================================
  // PLAYTHROUGH F: AI Unlock -> The Singularity -> Rogue Crisis -> Total Victory
  // ==========================================================================
  describe('Playthrough F: Accelerated AI Singularity Progression, Rogue AI Crisis & Total Universal Victory', () => {
    it('F1. Full Singularity chain: dormant -> proto_agi -> rogue_crisis -> contain_rogue -> agi_awakened -> recursive_ascent -> universal_victory', () => {
      const engine = new SimulationEngine(2026, 'usa', '2026');
      const state = engine.state;
      const usa = state.countries['usa']!;
      usa.treasury = 50000;

      expect(state.singularity).toBeDefined();
      expect(state.singularity!.stage).toBe('dormant');

      expandCompute(state);
      usa.researchedAdvanceIds.push('proto_agi', 'artificial_general_intelligence', 'recursive_self_improvement', 'singularity_core');
      // 1. Initiate Proto-AGI
      const initRes = engine.dispatch({
        type: 'SINGULARITY_DECISION',
        decisionId: 'initiate_proto_agi',
      });
      expect(initRes.soundHint).toBe('advance');
      expect(state.singularity!.unlockedAgi).toBe(true);
      expect(state.singularity!.stage).toBe('proto_agi');
      expect(state.singularity!.ascensionProgress).toBeGreaterThanOrEqual(15);

      const beforeRepeat = usa.treasury;
      engine.dispatch({ type: 'SINGULARITY_DECISION', decisionId: 'accelerate_compute' });
      expect(usa.treasury).toBe(beforeRepeat);
      expect(state.singularity!.ascensionProgress).toBe(15);

      // 2. Trigger Rogue AI Crisis by overclocking compute until alignment <= -40
      let safetyLimit = 0;
      while (state.singularity!.stage !== 'rogue_crisis' && safetyLimit < 10) {
        state.dayCount += 90;
        engine.dispatch({ type: 'SINGULARITY_DECISION', decisionId: 'accelerate_compute' });
        safetyLimit += 1;
      }
      expect(state.singularity!.stage).toBe('rogue_crisis');
      expect(state.singularity!.alignmentScore).toBeLessThanOrEqual(-40);
      expect(
        (state.rebelFactions ?? []).some((r) => r.type === 'rogue_ai' && r.countryId === 'usa'),
      ).toBe(true);

      // Launching Ascension MUST be blocked during Rogue AI Crisis
      const blockedLaunch = engine.dispatch({
        type: 'SINGULARITY_DECISION',
        decisionId: 'launch_ascension',
      });
      expect(blockedLaunch.soundHint).toBeUndefined();
      expect(state.singularity!.stage).toBe('rogue_crisis');

      // 3. Contain Rogue AI Crisis via contain_rogue
      const containRes = engine.dispatch({
        type: 'SINGULARITY_DECISION',
        decisionId: 'contain_rogue',
      });
      expect(containRes.soundHint).toBe('peace');
      expect(state.singularity!.stage).toBe('agi_awakened');
      expect(state.singularity!.alignmentScore).toBeGreaterThanOrEqual(20);
      expect((state.rebelFactions ?? []).some((r) => r.type === 'rogue_ai')).toBe(false);

      // 4. Advance safely agi_awakened -> recursive_ascent using align_safety
      state.singularity!.ascensionProgress = 45;
      for (let round = 0; round < 5 && state.singularity!.ascensionProgress < 100; round++) {
        state.dayCount += 90;
        const res = engine.dispatch({ type: 'SINGULARITY_DECISION', decisionId: 'align_safety' });
        expect(res.soundHint).toBe('advance');
      }
      expect(state.singularity!.stage).toBe('recursive_ascent');
      expect(state.singularity!.ascensionProgress).toBeGreaterThanOrEqual(70);

      expect(state.singularity!.ascensionProgress).toBe(100);
      state.dayCount += 90;
      state.singularity!.computePower = 250;

      // 5. Even a complete AI program still needs an off-world power source.
      engine.dispatch({ type: 'SINGULARITY_DECISION', decisionId: 'launch_ascension' });
      expect(state.singularity!.victorCountryId).toBeNull();
      state.spaceBodies!.sol_luna.ownerId = 'usa';
      state.spaceBodies!.sol_luna.hasDysonRing = true;
      const victoryRes = engine.dispatch({
        type: 'SINGULARITY_DECISION',
        decisionId: 'launch_ascension',
      });
      expect(victoryRes.soundHint).toBe('advance');
      expect(state.singularity!.stage).toBe('universal_victory');
      expect(state.singularity!.victorCountryId).toBe('usa');
      expect(state.singularity!.ascensionProgress).toBe(100);
      expect(state.singularity!.victoryDate).toEqual(state.date);

      const singAch = ACHIEVEMENTS.find(
        (a) => a.id === 'benevolent_singularity' || a.id === 'universal_singularity',
      );
      expect(singAch).toBeDefined();
      expect(state.recentAchievementIds).toContain(singAch!.id);

      // 6. Post-victory decisions cleanly rejected & sandbox stepping remains NaN-free
      const postRes = engine.dispatch({
        type: 'SINGULARITY_DECISION',
        decisionId: 'align_safety',
      });
      expect(postRes.soundHint).toBeUndefined();
      for (let d = 0; d < 40; d++) engine.stepDay();
      expect(state.singularity!.stage).toBe('universal_victory');
      assertCleanState(state, 'Post universal victory sandbox');
    });

    it('F2. Accelerated 2026+ AI techs & accelerate_compute boost computePower persistently across monthly ticks', () => {
      const engine = new SimulationEngine(2026, 'usa', '2026');
      const state = engine.state;
      const usa = state.countries['usa']!;
      usa.treasury = 50000;

      for (let d = 0; d < 35; d++) engine.stepDay();
      const baseCompute = state.singularity!.computePower;
      expect(baseCompute).toBeGreaterThan(0);

      // Researching Agentic Swarms + Gigawatt Datacenters + Embodied Robotics boosts monthly compute
      usa.researchedAdvanceIds.push('agentic_swarms', 'gigawatt_datacenters', 'embodied_robotics');
      for (let d = 0; d < 35; d++) engine.stepDay();
      const aiTechCompute = state.singularity!.computePower;
      expect(aiTechCompute).toBeGreaterThan(baseCompute);

      expandCompute(state);
      usa.researchedAdvanceIds.push('proto_agi');
      // Overclocking via accelerate_compute adds +45 and persists across next month
      engine.dispatch({ type: 'SINGULARITY_DECISION', decisionId: 'initiate_proto_agi' });
      state.dayCount += 90;
      engine.dispatch({ type: 'SINGULARITY_DECISION', decisionId: 'accelerate_compute' });
      expect(state.singularity!.computePower).toBe(aiTechCompute + 45);

      for (let d = 0; d < 35; d++) engine.stepDay();
      expect(state.singularity!.computePower).toBeGreaterThanOrEqual(aiTechCompute + 45);
    });
  });

  // ==========================================================================
  // PLAYTHROUGH G (v4): 1337 -> Modern Democracy -> AI Technocracy Evolution,
  // Democratic Elections & 167-Nation 2026 Performance / Stability
  // ==========================================================================
  describe('Playthrough G (v4): 1337 -> Democracy -> AI Technocracy Evolution, Elections & 167-Nation Performance', () => {
    it('G1. Transitions step-by-step from 1337 Feudal Monarchy -> Absolute -> Constitutional -> Presidential Republic -> AI Technocracy', () => {
      const engine = new SimulationEngine(1337, 'france', '1337');
      const state = engine.state;
      const france = state.countries['france']!;

      expect(france.governmentType).toBe('feudal_monarchy');
      france.stability = 80;

      // Guard: cannot jump straight from 1337 feudal_monarchy to technocracy (both transition path & year/tech locked)
      engine.dispatch({ type: 'TRANSITION_GOVERNMENT', targetGovernment: 'technocracy' });
      expect(france.governmentType).toBe('feudal_monarchy');

      // Step 1: feudal_monarchy -> absolute_monarchy (minYear 1600)
      // Locked in 1337:
      engine.dispatch({ type: 'TRANSITION_GOVERNMENT', targetGovernment: 'absolute_monarchy' });
      expect(france.governmentType).toBe('feudal_monarchy');

      state.date = { year: 1620, month: 5, day: 1 };
      engine.dispatch({ type: 'TRANSITION_GOVERNMENT', targetGovernment: 'absolute_monarchy' });
      expect(france.governmentType).toBe('absolute_monarchy');
      expect(france.ruler.title).toBe('Sovereign');

      // Step 2: absolute_monarchy -> constitutional_monarchy (minYear 1688, democratic!)
      state.date = { year: 1700, month: 5, day: 1 };
      france.stability = 70;
      engine.dispatch({ type: 'TRANSITION_GOVERNMENT', targetGovernment: 'constitutional_monarchy' });
      expect(france.governmentType).toBe('constitutional_monarchy');
      expect(france.ruler.title).toBe('Prime Minister');
      expect(france.nextElectionYear).toBe(1705);
      expect(france.approvalRating).toBeGreaterThanOrEqual(30);
      expect(france.parliamentSeats).toBeDefined();

      // Step 3: constitutional_monarchy -> presidential_republic (minYear 1776)
      state.date = { year: 1792, month: 9, day: 21 };
      france.stability = 70;
      engine.dispatch({ type: 'TRANSITION_GOVERNMENT', targetGovernment: 'presidential_republic' });
      expect(france.governmentType).toBe('presidential_republic');
      expect(france.ruler.title).toBe('President');
      expect(france.nextElectionYear).toBe(1796);
      expect(france.rulingPartyName).toBeTruthy();

      // Step 4: presidential_republic -> parliamentary_republic -> technocracy (minYear 2026 or agentic_swarms)
      france.stability = 70;
      engine.dispatch({ type: 'TRANSITION_GOVERNMENT', targetGovernment: 'parliamentary_republic' });
      expect(france.governmentType).toBe('parliamentary_republic');
      expect(france.ruler.title).toBe('Prime Minister');

      // Locked before 2026 without agentic_swarms
      engine.dispatch({ type: 'TRANSITION_GOVERNMENT', targetGovernment: 'technocracy' });
      expect(france.governmentType).toBe('parliamentary_republic');

      // Unlock via agentic_swarms or year 2026+
      france.researchedAdvanceIds.push('agentic_swarms');
      france.stability = 70;
      engine.dispatch({ type: 'TRANSITION_GOVERNMENT', targetGovernment: 'technocracy' });
      expect(france.governmentType).toBe('technocracy');
      expect(france.ruler.title).toBe('Chief Architect');
      expect(france.nextElectionYear).toBeUndefined();
      expect(france.parliamentSeats?.ruling).toBe(82);
      expect(france.rulingPartyName).toContain('Alignment');

      assertCleanState(state, 'Government evolution chain');
    });

    it('G2. Democratic Elections: CALL_ELECTION & periodic elections update rulingPartyName, parliamentSeats, approvalRating & rotate leader on low approval', () => {
      const engine = new SimulationEngine(2026, 'usa', '2026');
      const state = engine.state;
      const usa = state.countries['usa']!;

      expect(usa.governmentType).toBe('presidential_republic');
      const initialLeader = usa.ruler.name;
      const initialParty = usa.rulingPartyName;
      expect(initialLeader).toBe('Donald Trump');
      expect(usa.nextElectionYear).toBeDefined();

      // 1. Call Snap Election with HIGH approval -> incumbent wins & extends mandate
      usa.nextElectionYear = 2028; // ensure snap election not on same-year cooldown
      usa.approvalRating = 88;
      usa.stability = 65;
      for (const est of Object.values(usa.estates)) {
        est.satisfaction = 82;
      }
      engine.dispatch({ type: 'CALL_ELECTION' });
      expect(usa.nextElectionYear).toBe(2030);
      expect(usa.parliamentSeats).toBeDefined();
      expect(usa.parliamentSeats!.ruling + usa.parliamentSeats!.opposition).toBe(100);
      expect(usa.parliamentSeats!.ruling).toBeGreaterThanOrEqual(50);
      expect(usa.ruler.name).toBe(initialLeader);

      // Cooldown guard: calling another snap election in the same year is blocked
      const prevStab = usa.stability;
      engine.dispatch({ type: 'CALL_ELECTION' });
      expect(usa.stability).toBe(prevStab);

      // 2. Trigger Automatic Periodic Election with VERY LOW approval -> opposition wins & rotates leader/party!
      usa.approvalRating = 18;
      usa.stability = -60;
      usa.warExhaustion = 12;
      for (const est of Object.values(usa.estates)) {
        est.satisfaction = 20;
      }
      state.date = { year: 2029, month: 12, day: 28 };
      usa.nextElectionYear = 2030;

      // Step into Jan 2030 so monthly tick fires periodic democratic election
      for (let d = 0; d < 8; d++) engine.stepDay();
      expect(state.date.year).toBe(2030);
      expect(usa.nextElectionYear).toBe(2034);
      expect(usa.ruler.name, 'Low approval periodic election should rotate leader').not.toBe(initialLeader);
      expect(usa.rulingPartyName, 'Low approval periodic election should rotate ruling party').not.toBe(initialParty);
      expect(usa.approvalRating).toBeGreaterThanOrEqual(45);
      expect(usa.parliamentSeats!.ruling + usa.parliamentSeats!.opposition).toBe(100);

      assertCleanState(state, 'Democratic elections');
    });

    it('G3. 167-Nation 2026 World Performance & Stability: runs 24 monthly ticks cleanly with 0 NaNs and fast tick latency', () => {
      const tBootStart = performance.now();
      const engine = new SimulationEngine(2026, 'usa', '2026');
      const bootMs = performance.now() - tBootStart;
      const state = engine.state;

      const countryCount = Object.keys(state.countries).length;
      expect(countryCount, '2026 should have ~167 independent sovereign nations').toBeGreaterThanOrEqual(155);
      expect(bootMs, `2026 167-nation boot should complete quickly (took ${Math.round(bootMs)}ms)`).toBeLessThan(15000);

      // Simulate 24 full months (730 days) on the 167-nation world and measure speed
      const tSimStart = performance.now();
      for (let d = 0; d < 730; d++) {
        engine.stepDay();
      }
      const simMs = performance.now() - tSimStart;

      expect(state.date.year).toBeGreaterThanOrEqual(2028);
      expect(simMs, `24 monthly ticks on ${countryCount} nations took ${Math.round(simMs)}ms`).toBeLessThan(20000);
      assertCleanState(state, '167-nation 2028 after 24 months');
    }, 30000);
  });
});

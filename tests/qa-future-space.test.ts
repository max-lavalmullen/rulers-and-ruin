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

describe('QA Future & Space Playthrough Suite (Playthroughs D, E, F)', () => {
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

      // Jump close to the old 1837 boundary (1836-11-15) and simulate day-by-day across 1837 -> 1839!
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

      // Advance across 1849 -> 1850 -> 1860+ to activate Industrial Age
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

      // Transition to 1852 Industrial Age
      state.date = { year: 1851, month: 12, day: 28 };
      for (let i = 0; i < 10; i++) engine.stepDay();
      expect(state.currentAge).toBe('industrial');

      // Unlock Bessemer Steel (Industrial factory prerequisite)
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

      // Build Industrial Factory in capital
      engine.dispatch({
        type: 'BUILD_BUILDING',
        locationId: capId,
        buildingId: 'factory',
      });
      const capLoc = state.locations[capId]!;
      expect(capLoc.constructionQueue.some((q) => q.buildingId === 'factory')).toBe(true);

      // Step enough days for factory construction (210 buildDays) + 2 monthly ticks
      for (let i = 0; i < 250; i++) engine.stepDay();
      const factoryInst = capLoc.buildings.find((b) => b.buildingId === 'factory');
      expect(factoryInst, 'Industrial Factory should finish construction').toBeDefined();
      expect(factoryInst!.level).toBeGreaterThanOrEqual(1);

      // Check market coal/steel prices remain finite and positive
      const capMarket = state.markets[capLoc.marketId]!;
      expect(Number.isFinite(capMarket.goodsPrices['coal'])).toBe(true);
      expect(Number.isFinite(capMarket.goodsPrices['steel'])).toBe(true);
      expect(capMarket.goodsSupply['steel']).toBeGreaterThan(0);

      // Recruit Tank & Aircraft in Industrial Age (ageIdx === 6)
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

      // Unlock autonomous_drones and recruit Mech
      player.researchedAdvanceIds.push('autonomous_drones');
      engine.dispatch({ type: 'RECRUIT_REGULAR', locationId: capId, unitType: 'mech' });

      const allPlayerRegs = Object.values(state.armies)
        .filter((a) => a.ownerId === 'france')
        .flatMap((a) => a.regiments);
      expect(allPlayerRegs.some((r) => r.unitType === 'tank')).toBe(true);
      expect(allPlayerRegs.some((r) => r.unitType === 'aircraft')).toBe(true);
      expect(allPlayerRegs.some((r) => r.unitType === 'mech')).toBe(true);

      // Verify UNIT_STATS for modern units are sane
      expect(UNIT_STATS.tank.attack).toBeGreaterThan(UNIT_STATS.infantry.attack);
      expect(UNIT_STATS.aircraft.speed).toBeGreaterThan(UNIT_STATS.tank.speed);
      expect(UNIT_STATS.mech.attack).toBeGreaterThan(UNIT_STATS.tank.attack);

      // Run 60 more days with modern units & factory active
      for (let i = 0; i < 60; i++) engine.stepDay();
      assertCleanState(state, '1853 industrial modern units');
    }, 30000);
  });

  // ==========================================================================
  // PLAYTHROUGH E: 2026 Modern Earth -> Tech Tree -> Earth Unification -> Space
  // ==========================================================================
  describe('Playthrough E: 2026 Modern Earth, Ages 7-10 Tech Tree, Unification & Solaris Space Loop', () => {
    it('E1. 2026 bookmark loads modern powers on realistic Natural Earth borders with 2026 institutions & tech', () => {
      const engine = new SimulationEngine(2026, 'usa', '2026');
      const state = engine.state;

      expect(state.date.year).toBe(2026);
      expect(state.currentAge).toBe('information');
      expect(state.bookmarkId).toBe('2026');

      // Verify key modern powers exist and own territory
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

      // Realistic border spot-checks
      expect(state.locations['washington']?.ownerId).toBe('usa');
      expect(state.locations['beijing']?.ownerId).toBe('china');
      expect(state.locations['paris']?.ownerId).toBe('france');
      expect(state.locations['london']?.ownerId).toBe('great_britain');
      expect(state.locations['delhi']?.ownerId).toBe('india');

      // 2026 institutions & modern tech
      const usa = state.countries['usa']!;
      for (const instId of ['steam_power', 'electrification', 'nuclear_fission', 'computing', 'global_internet']) {
        expect(state.spawnedInstitutionIds).toContain(instId);
        expect(usa.embracedInstitutionIds).toContain(instId);
      }
      for (const advId of ['bessemer_steel', 'semiconductor_fabs', 'orbital_rocketry', 'global_fiber_net', 'automated_logistics', 'autonomous_drones', 'renewable_fusion_grid']) {
        expect(usa.researchedAdvanceIds).toContain(advId);
      }

      // Modern starting armies include tanks & aircraft
      const usaRegs = Object.values(state.armies)
        .filter((a) => a.ownerId === 'usa')
        .flatMap((a) => a.regiments);
      expect(usaRegs.some((r) => r.unitType === 'tank')).toBe(true);
      expect(usaRegs.some((r) => r.unitType === 'aircraft')).toBe(true);

      // Earth unification starts well below 95% and space is locked
      expect(state.earthUnificationPct ?? 0).toBeGreaterThan(0);
      expect(state.earthUnificationPct ?? 0).toBeLessThan(50);
      expect(state.spaceUnlocked).toBe(false);

      // Switching player country in lobby (SELECT_PLAYER_COUNTRY) should also transfer starter space ownership/fleet!
      engine.dispatch({ type: 'SELECT_PLAYER_COUNTRY', countryId: 'china', startPlaying: false });
      expect(state.playerCountryId).toBe('china');
      const chinaSpaceBodies = Object.values(state.spaceBodies ?? {}).filter((b) => b.ownerId === 'china');
      const chinaSpaceFleets = Object.values(state.spaceFleets ?? {}).filter((f) => f.countryId === 'china');
      expect(
        chinaSpaceBodies.length,
        'Switching player to China in lobby should grant starter Luna ownership to China',
      ).toBeGreaterThanOrEqual(1);
      expect(
        chinaSpaceFleets.length,
        'Switching player to China in lobby should assign starter space fleet to China',
      ).toBeGreaterThanOrEqual(1);

      assertCleanState(state, '2026 fresh');
    });

    it('E2. Entire 10-Age (especially Ages 7-10) Advance tech tree has zero broken/circular prerequisites & every endgame advance is reachable', () => {
      const engine = new SimulationEngine(2026, 'usa', '2026');
      const state = engine.state;
      const ageOrder: AgeId[] = AGES.map((a) => a.id);
      const ageIdxOf = (id: AgeId) => ageOrder.indexOf(id);

      const allAdvances = Object.values(state.advances);
      expect(allAdvances.length).toBeGreaterThanOrEqual(70);

      // 1. Validate every institution originLocationId exists in world locations
      for (const inst of Object.values(state.institutions)) {
        if (inst.originLocationId) {
          expect(
            state.locations[inst.originLocationId],
            `Institution ${inst.id} originLocationId '${inst.originLocationId}' must exist in state.locations`,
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
          expect(
            inst,
            `Advance ${adv.id} missing requiredInstitutionId ${adv.requiredInstitutionId}`,
          ).toBeDefined();
          expect(
            ageIdxOf(inst!.ageId),
            `Advance ${adv.id} (${adv.ageId}) requires later-age institution ${inst!.id} (${inst!.ageId})`,
          ).toBeLessThanOrEqual(ageIdxOf(adv.ageId));
        }
        if (adv.unlocksBuildingId) {
          expect(
            state.buildings[adv.unlocksBuildingId],
            `Advance ${adv.id} unlocks nonexistent building ${adv.unlocksBuildingId}`,
          ).toBeDefined();
        }
      }

      // 3. Cycle detection via Kahn's topological sort across all 74 advances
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
      expect(topoOrder.length, 'No circular prerequisites allowed in Advance tree').toBe(allAdvances.length);

      // 4. Simulate actually unlocking every advance in Ages 7-10 in topological order using canResearchAdvance
      const usa = state.countries['usa']!;
      // Advance year to 2090 so all institutions can spawn & Stellar age is active
      state.date = { year: 2090, month: 1, day: 1 };
      state.currentAge = 'stellar';
      for (const inst of Object.values(state.institutions)) {
        if (!state.spawnedInstitutionIds.includes(inst.id)) {
          state.spawnedInstitutionIds.push(inst.id);
        }
        if (!usa.embracedInstitutionIds.includes(inst.id)) {
          usa.embracedInstitutionIds.push(inst.id);
        }
      }

      // Reset usa advances to empty and walk entire topoOrder verifying EVERY advance becomes researchable
      usa.researchedAdvanceIds = [];
      for (const advId of topoOrder) {
        const adv = state.advances[advId]!;
        const check = canResearchAdvance(state, 'usa', adv);
        expect(check.ok, `Advance ${advId} should be researchable in order: ${check.reason}`).toBe(true);
        usa.researchedAdvanceIds.push(advId);
      }

      for (const keyTech of [
        'orbital_colonization',
        'dyson_swarms',
        'proto_agi',
        'artificial_general_intelligence',
        'recursive_self_improvement',
        'singularity_core',
      ]) {
        expect(usa.researchedAdvanceIds).toContain(keyTech);
      }
    });

    it('E3. earthUnificationPct computes accurately and spaceUnlocked respects <95% lock & >=95% + orbital_colonization unlock', () => {
      const engine = new SimulationEngine(2026, 'usa', '2026');
      const state = engine.state;
      const usa = state.countries['usa']!;

      const landLocs = Object.values(state.locations).filter(
        (l) => !l.isSea && (l.ownerId !== null || l.isColonizable),
      );
      expect(landLocs.length).toBeGreaterThan(200);

      // Give USA orbital_colonization, but keep Earth unification at ~80% (<95%)
      if (!usa.researchedAdvanceIds.includes('orbital_colonization')) {
        usa.researchedAdvanceIds.push('orbital_colonization');
      }
      const target80 = Math.floor(landLocs.length * 0.8);
      for (let i = 0; i < landLocs.length; i++) {
        const loc = landLocs[i]!;
        if (i < target80) {
          loc.ownerId = 'usa';
          loc.controllerId = 'usa';
        } else {
          loc.ownerId = 'china';
          loc.controllerId = 'china';
        }
      }
      refreshGlobalMetrics(state);
      expect(state.earthUnificationPct).toBeGreaterThanOrEqual(78);
      expect(state.earthUnificationPct).toBeLessThan(95);
      expect(state.spaceUnlocked, 'Space must remain locked at ~80% Earth unification').toBe(false);

      // Push to ~96% WITHOUT orbital_colonization (with China still owning ~4%) -> must remain locked
      usa.researchedAdvanceIds = usa.researchedAdvanceIds.filter((id) => id !== 'orbital_colonization');
      const target96 = Math.ceil(landLocs.length * 0.96);
      for (let i = 0; i < target96; i++) {
        landLocs[i]!.ownerId = 'usa';
        landLocs[i]!.controllerId = 'usa';
      }
      refreshGlobalMetrics(state);
      expect(state.earthUnificationPct).toBeGreaterThanOrEqual(95);
      expect(state.earthUnificationPct).toBeLessThan(100);
      expect(state.spaceUnlocked, 'Space must remain locked at 96% without orbital_colonization').toBe(false);

      // Now grant orbital_colonization at >=95% -> Space unlocks cleanly!
      usa.researchedAdvanceIds.push('orbital_colonization');
      refreshGlobalMetrics(state);
      expect(state.spaceUnlocked, 'Space must unlock once orbital_colonization + >=95% Earth unification').toBe(true);
    });

    it('E4. Full Solaris Space Loop: 18 bodies, hyperlanes, fleet build/move, orbital battles, colonization, megastructures & compute/energy boost', () => {
      const engine = new SimulationEngine(2026, 'usa', '2026');
      const state = engine.state;
      const usa = state.countries['usa']!;

      // Validate 18 celestial bodies & hyperlane graph symmetry + full connectivity
      const bodies = Object.values(state.spaceBodies ?? {});
      expect(bodies.length).toBe(18);
      const solarBodies = bodies.filter((b) => b.tier === 'solar');
      const exoBodies = bodies.filter((b) => b.tier === 'interstellar');
      expect(solarBodies.length).toBe(7);
      expect(exoBodies.length).toBe(11);

      for (const b of bodies) {
        expect(b.adjacentIds.length, `body ${b.id} has hyperlanes`).toBeGreaterThanOrEqual(1);
        for (const adjId of b.adjacentIds) {
          const adj = state.spaceBodies![adjId];
          expect(adj, `hyperlane target ${adjId} exists`).toBeDefined();
          expect(
            adj!.adjacentIds,
            `hyperlane ${b.id} <-> ${adjId} should be symmetric`,
          ).toContain(b.id);
        }
      }

      // BFS reachability from sol_luna to all 18 bodies
      const visited = new Set<string>(['sol_luna']);
      const q = ['sol_luna'];
      while (q.length > 0) {
        const cur = q.shift()!;
        for (const n of state.spaceBodies![cur]!.adjacentIds) {
          if (!visited.has(n)) {
            visited.add(n);
            q.push(n);
          }
        }
      }
      expect(visited.size).toBe(18);

      // Unlock space via orbital_colonization + Earth unification
      usa.researchedAdvanceIds.push('orbital_colonization');
      for (const loc of Object.values(state.locations)) {
        if (!loc.isSea) {
          loc.ownerId = 'usa';
          loc.controllerId = 'usa';
        }
      }
      refreshGlobalMetrics(state);
      expect(state.spaceUnlocked).toBe(true);

      // Test building a megastructure BEFORE any monthly tick (tests starter minerals init)
      usa.treasury = 50000;
      const lunaBeforeEnergy = state.spaceBodies!['sol_luna']!.energyOutput;
      const lunaBeforeCompute = state.spaceBodies!['sol_luna']!.computeOutput;
      engine.dispatch({
        type: 'BUILD_SPACE_STRUCTURE',
        bodyId: 'sol_luna',
        structure: 'dyson_ring',
      });
      expect(
        state.spaceBodies!['sol_luna']!.hasDysonRing,
        'Should be able to build Dyson Ring on Luna immediately after space unlock using starter minerals',
      ).toBe(true);
      expect(state.spaceBodies!['sol_luna']!.energyOutput).toBe(
        lunaBeforeEnergy + SPACE_STRUCTURE_COSTS.dyson_ring.energyBonus,
      );
      expect(state.spaceBodies!['sol_luna']!.computeOutput).toBe(
        lunaBeforeCompute + SPACE_STRUCTURE_COSTS.dyson_ring.computeBonus,
      );
    });

    it('E5. Full Solaris Fleet/Battle/Colonization/Megastructure/Monthly loop across Sol & Interstellar hyperlanes', () => {
      const engine = new SimulationEngine(2026, 'usa', '2026');
      const state = engine.state;
      const usa = state.countries['usa']!;

      usa.researchedAdvanceIds.push('orbital_colonization');
      for (const loc of Object.values(state.locations)) {
        if (!loc.isSea) {
          loc.ownerId = 'usa';
          loc.controllerId = 'usa';
        }
      }
      refreshGlobalMetrics(state);
      expect(state.spaceUnlocked).toBe(true);

      // Give abundant treasury & minerals for full fleet + megastructure QA
      usa.treasury = 50000;
      usa.spaceMinerals = 10000;

      // Test BUILD_SPACE_FLEET for all 4 ship classes at sol_luna
      const classes = ['corvette', 'cruiser', 'dreadnought', 'colony_ship'] as const;
      for (const shipClass of classes) {
        const prevTreasury = usa.treasury;
        const prevMinerals = usa.spaceMinerals!;
        const res = engine.dispatch({
          type: 'BUILD_SPACE_FLEET',
          bodyId: 'sol_luna',
          shipClass,
          count: 2,
        });
        expect(['build', 'advance'], `BUILD_SPACE_FLEET ${shipClass} succeeded`).toContain(res.soundHint);
        expect(usa.treasury).toBeCloseTo(prevTreasury - SPACE_SHIP_STATS[shipClass].costDucats * 2, 2);
        expect(usa.spaceMinerals).toBeCloseTo(prevMinerals - SPACE_SHIP_STATS[shipClass].costMinerals * 2, 2);
      }

      const playerFleets = Object.values(state.spaceFleets!).filter((f) => f.countryId === 'usa');
      expect(playerFleets.length).toBeGreaterThanOrEqual(1);
      const armada = playerFleets[0]!;
      expect(armada.corvettes).toBeGreaterThanOrEqual(2);
      expect(armada.cruisers).toBeGreaterThanOrEqual(2);
      expect(armada.dreadnoughts).toBeGreaterThanOrEqual(2);
      expect(armada.colonyShips).toBeGreaterThanOrEqual(2);
      expect(armada.strength).toBe(computeSpaceFleetStrength(armada));

      // Move fleet to Mars (sol_mars, defenseStrength: 30) -> orbital battle -> neutralize defenders -> colonize Mars!
      expect(state.spaceBodies!['sol_mars']!.ownerId).toBeNull();
      expect(state.spaceBodies!['sol_mars']!.defenseStrength).toBeGreaterThan(0);

      const moveMars = engine.dispatch({
        type: 'MOVE_SPACE_FLEET',
        fleetId: armada.id,
        targetBodyId: 'sol_mars',
      });
      expect(moveMars.soundHint).toBe('march');
      expect(armada.targetPath).toEqual(['sol_mars']);

      // Step days until fleet arrives and defeats Mars orbital defenders
      let sawSpaceBattle = false;
      for (let d = 0; d < 40; d++) {
        const hint = engine.stepDay();
        if (hint === 'battle' || (state.spaceBattles ?? []).length > 0) sawSpaceBattle = true;
        if (armada.bodyId === 'sol_mars' && state.spaceBodies!['sol_mars']!.defenseStrength === 0) break;
      }
      expect(sawSpaceBattle, 'Orbital battle should trigger against Mars defenders').toBe(true);
      expect(armada.bodyId).toBe('sol_mars');
      expect(state.spaceBodies!['sol_mars']!.defenseStrength).toBe(0);
      expect(
        state.notifications.some((n) => n.title.includes('Orbital Victory at Mars')),
        'Orbital Victory notification should fire for Mars',
      ).toBe(true);

      // Colonize Mars
      const colMars = engine.dispatch({
        type: 'COLONIZE_PLANET',
        fleetId: armada.id,
        bodyId: 'sol_mars',
      });
      expect(colMars.soundHint).toBe('advance');
      expect(state.spaceBodies!['sol_mars']!.ownerId).toBe('usa');
      expect(state.spaceBodies!['sol_mars']!.colonizationProgress).toBe(100);
      expect(state.spaceBodies!['sol_mars']!.population).toBeGreaterThanOrEqual(120_000);

      // Build all 4 megastructure types on Mars (dyson_ring, orbital_shipyard, agi_sanctum, defense_grid)
      const marsBefore = {
        energy: state.spaceBodies!['sol_mars']!.energyOutput,
        compute: state.spaceBodies!['sol_mars']!.computeOutput,
        defense: state.spaceBodies!['sol_mars']!.defenseStrength,
      };
      for (const structure of ['dyson_ring', 'orbital_shipyard', 'agi_sanctum', 'defense_grid'] as const) {
        const sRes = engine.dispatch({
          type: 'BUILD_SPACE_STRUCTURE',
          bodyId: 'sol_mars',
          structure,
        });
        expect(['build', 'advance'], `BUILD_SPACE_STRUCTURE ${structure} on Mars`).toContain(sRes.soundHint);
      }
      const mars = state.spaceBodies!['sol_mars']!;
      expect(mars.hasDysonRing).toBe(true);
      expect(mars.hasOrbitalShipyard).toBe(true);
      expect(mars.hasAgiSanctum).toBe(true);
      expect(mars.computeOutput).toBe(
        marsBefore.compute +
          SPACE_STRUCTURE_COSTS.dyson_ring.computeBonus +
          SPACE_STRUCTURE_COSTS.orbital_shipyard.computeBonus +
          SPACE_STRUCTURE_COSTS.agi_sanctum.computeBonus,
      );
      expect(mars.energyOutput).toBe(
        marsBefore.energy +
          SPACE_STRUCTURE_COSTS.dyson_ring.energyBonus +
          SPACE_STRUCTURE_COSTS.agi_sanctum.energyBonus +
          SPACE_STRUCTURE_COSTS.defense_grid.energyBonus,
      );
      expect(mars.defenseStrength).toBeGreaterThan(marsBefore.defense);

      // Multi-hop hyperlane flight from Mars -> Europa -> Alpha Centauri (exoplanet/star)
      const pathToExo = findSpacePath(state, 'sol_mars', 'exo_alpha_centauri');
      expect(pathToExo.length).toBeGreaterThanOrEqual(2);
      expect(pathToExo[pathToExo.length - 1]).toBe('exo_alpha_centauri');

      // Reinforce armada with extra dreadnoughts & colony ship at Mars so it easily clears Europa + Alpha Centauri
      engine.dispatch({ type: 'BUILD_SPACE_FLEET', bodyId: 'sol_mars', shipClass: 'dreadnought', count: 5 });
      engine.dispatch({ type: 'BUILD_SPACE_FLEET', bodyId: 'sol_mars', shipClass: 'colony_ship', count: 2 });

      const moveExo = engine.dispatch({
        type: 'MOVE_SPACE_FLEET',
        fleetId: armada.id,
        targetBodyId: 'exo_alpha_centauri',
      });
      expect(moveExo.soundHint).toBe('march');
      expect(armada.targetPath.length).toBeGreaterThanOrEqual(2);

      for (let d = 0; d < 120; d++) {
        engine.stepDay();
        if (
          armada.bodyId === 'exo_alpha_centauri' &&
          state.spaceBodies!['exo_alpha_centauri']!.defenseStrength === 0
        ) {
          break;
        }
      }
      expect(armada.bodyId).toBe('exo_alpha_centauri');
      expect(state.spaceBodies!['exo_alpha_centauri']!.defenseStrength).toBe(0);

      // Colonize Alpha Centauri (interstellar!)
      const colExo = engine.dispatch({
        type: 'COLONIZE_PLANET',
        fleetId: armada.id,
        bodyId: 'exo_alpha_centauri',
      });
      expect(colExo.soundHint).toBe('advance');
      expect(state.spaceBodies!['exo_alpha_centauri']!.ownerId).toBe('usa');

      // Run a full month so tickSpaceMonthly aggregates compute & energy from Luna + Mars + Alpha Centauri
      for (let d = 0; d < 35; d++) engine.stepDay();
      expect(usa.spaceCompute).toBeGreaterThan(200);
      expect(usa.spaceEnergy).toBeGreaterThan(150);
      expect(state.singularity!.computePower).toBeGreaterThan(200);

      // Verify space achievements unlocked
      expect(state.recentAchievementIds).toContain('orbital_launch');
      expect(state.recentAchievementIds).toContain('mars_colony');
      expect(state.recentAchievementIds).toContain('dyson_architect');
      expect(state.recentAchievementIds).toContain('interstellar_leap');

      // Verify RenderFrame & SimSnapshot serialize cleanly with space objects
      const snap = buildSimSnapshot(state);
      const frame = buildRenderFrame(state);
      expect(Object.keys(snap.spaceBodies ?? {}).length).toBe(18);
      expect(Object.keys(frame.spaceBodies ?? {}).length).toBe(18);
      expect(frame.spaceUnlocked).toBe(true);

      assertCleanState(state, 'Solaris space full loop');
    }, 30000);
  });

  // ==========================================================================
  // PLAYTHROUGH F: AI Unlock -> The Singularity -> Rogue Crisis -> Total Victory
  // ==========================================================================
  describe('Playthrough F: AI Singularity Progression, Rogue AI Crisis & Total Universal Victory', () => {
    it('F1. Full Singularity chain: dormant -> proto_agi -> rogue_crisis -> contain_rogue -> agi_awakened -> recursive_ascent -> universal_victory', () => {
      const engine = new SimulationEngine(2026, 'usa', '2026');
      const state = engine.state;
      const usa = state.countries['usa']!;
      usa.treasury = 50000;

      expect(state.singularity).toBeDefined();
      expect(state.singularity!.stage).toBe('dormant');

      // 1. Initiate Proto-AGI
      const initRes = engine.dispatch({
        type: 'SINGULARITY_DECISION',
        decisionId: 'initiate_proto_agi',
      });
      expect(initRes.soundHint).toBe('advance');
      expect(state.singularity!.unlockedAgi).toBe(true);
      expect(state.singularity!.stage).toBe('proto_agi');
      expect(state.singularity!.ascensionProgress).toBeGreaterThanOrEqual(15);

      // 2. Test Rogue AI Crisis trigger by overclocking compute until alignment <= -40
      let safetyLimit = 0;
      while (state.singularity!.stage !== 'rogue_crisis' && safetyLimit < 10) {
        engine.dispatch({ type: 'SINGULARITY_DECISION', decisionId: 'accelerate_compute' });
        safetyLimit += 1;
      }
      expect(state.singularity!.stage, 'Low alignment must trigger Rogue AI Crisis').toBe('rogue_crisis');
      expect(state.singularity!.alignmentScore).toBeLessThanOrEqual(-40);
      expect(
        (state.rebelFactions ?? []).some((r) => r.type === 'rogue_ai' && r.countryId === 'usa'),
        'Rogue AI crisis should spawn a rogue_ai rebel faction',
      ).toBe(true);

      // Launching Ascension MUST be blocked while Rogue Crisis is active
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
      expect(
        (state.rebelFactions ?? []).some((r) => r.type === 'rogue_ai'),
        'contain_rogue should clear rogue_ai rebel factions',
      ).toBe(false);

      // 4. Advance safely through agi_awakened -> recursive_ascent using align_safety
      // Reset progress to 45% to explicitly test transition agi_awakened -> recursive_ascent
      state.singularity!.ascensionProgress = 45;
      while (state.singularity!.stage !== 'recursive_ascent') {
        const res = engine.dispatch({ type: 'SINGULARITY_DECISION', decisionId: 'align_safety' });
        expect(res.soundHint).toBe('advance');
      }
      expect(state.singularity!.stage).toBe('recursive_ascent');
      expect(state.singularity!.ascensionProgress).toBeGreaterThanOrEqual(70);

      // Ensure >= 75% ascension progress so launch_ascension is eligible
      if (state.singularity!.ascensionProgress < 75) {
        engine.dispatch({ type: 'SINGULARITY_DECISION', decisionId: 'align_safety' });
      }
      expect(state.singularity!.ascensionProgress).toBeGreaterThanOrEqual(75);

      // 5. Launch Total Universal Victory!
      const victoryRes = engine.dispatch({
        type: 'SINGULARITY_DECISION',
        decisionId: 'launch_ascension',
      });
      expect(victoryRes.soundHint).toBe('advance');
      expect(state.singularity!.stage).toBe('universal_victory');
      expect(state.singularity!.victorCountryId).toBe('usa');
      expect(state.singularity!.ascensionProgress).toBe(100);
      expect(state.singularity!.victoryDate).toEqual(state.date);

      // Verify Universal Singularity achievement unlocked
      const singAch = ACHIEVEMENTS.find(
        (a) => a.id === 'benevolent_singularity' || a.id === 'universal_singularity',
      );
      expect(singAch).toBeDefined();
      expect(state.recentAchievementIds).toContain(singAch!.id);

      // 6. Verify further singularity decisions are cleanly rejected & post-victory sandbox stepping works
      const postRes = engine.dispatch({
        type: 'SINGULARITY_DECISION',
        decisionId: 'align_safety',
      });
      expect(postRes.soundHint).toBeUndefined();
      for (let d = 0; d < 40; d++) engine.stepDay();
      expect(state.singularity!.stage).toBe('universal_victory');
      assertCleanState(state, 'Post universal victory sandbox');
    });

    it('F2. Compute boost from accelerate_compute persists across monthly ticks', () => {
      const engine = new SimulationEngine(2026, 'usa', '2026');
      const state = engine.state;
      const usa = state.countries['usa']!;
      usa.treasury = 50000;

      // Run 1 month to establish baseline computePower
      for (let d = 0; d < 35; d++) engine.stepDay();
      const baseCompute = state.singularity!.computePower;

      engine.dispatch({ type: 'SINGULARITY_DECISION', decisionId: 'initiate_proto_agi' });
      engine.dispatch({ type: 'SINGULARITY_DECISION', decisionId: 'accelerate_compute' });
      expect(state.singularity!.computePower).toBe(baseCompute + 45);

      // Step across the next month boundary — accelerated compute should NOT be wiped back to 0/base!
      for (let d = 0; d < 35; d++) engine.stepDay();
      expect(
        state.singularity!.computePower,
        'Monthly tickSpaceMonthly should preserve compute gained from accelerate_compute instead of overwriting it',
      ).toBeGreaterThanOrEqual(baseCompute + 45);
    });
  });
});

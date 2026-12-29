import { describe, expect, it } from 'vitest';
import { SimulationEngine } from '../src/sim/core/engine';
import { domesticEventFilter, budgetHearing, regionalEvents } from '../src/sim/systems/modernEvents';
import { nationalCapacity, supplyDemand } from '../src/shared/strategy';
import { tickAIMonthly } from '../src/sim/systems/ai';
import { canResearchAdvance } from '../src/sim/systems/advances';

describe('2026 national strategy', () => {
  it('starts every country with a coherent research tree and no free space assets', () => {
    const e = new SimulationEngine(2026, 'usa', '2026');
    const s = e.state;
    for (const c of Object.values(s.countries)) {
      for (const id of c.researchedAdvanceIds) {
        if (!s.advances[id].prerequisites.every((p) => c.researchedAdvanceIds.includes(p))) {
          throw Error(c.id + ' missing prerequisite for ' + id);
        }
      }
    }
    expect(nationalCapacity(s.locations, 'usa').online).toBe(2);
    expect(s.countries.usa.averageLiteracy).toBeGreaterThan(s.countries.niger.averageLiteracy);
    e.dispatch({ type: 'SELECT_PLAYER_COUNTRY', countryId: 'niger', startPlaying: true });
    const c = s.countries.niger;
    expect(c.researchedAdvanceIds).not.toContain('frontier_llms');
    expect(c.researchedAdvanceIds).not.toContain('orbital_rocketry');
    expect(c.researchedAdvanceIds).not.toContain('aircraft_carriers');
    expect(s.countries.usa.researchedAdvanceIds).toContain('aircraft_carriers');
    const cash = c.treasury;
    e.dispatch({ type: 'SINGULARITY_DECISION', decisionId: 'initiate_proto_agi' });
    e.dispatch({ type: 'BUILD_SPACE_FLEET', bodyId: 'sol_earth', shipClass: 'corvette' });
    e.dispatch({ type: 'TRANSITION_GOVERNMENT', targetGovernment: 'technocracy' });
    expect(c.governmentType).not.toBe('technocracy');
    expect(c.treasury).toBe(cash);
    expect(s.singularity!.stage).toBe('dormant');
    expect(Object.values(s.spaceBodies!).every((b) => !b.ownerId && !b.population)).toBe(true);
    expect(Object.keys(s.spaceFleets!)).toHaveLength(0);
    e.dispatch({ type: 'STEP_DAYS', days: 31 });
    expect(s.activeEvents[0].description).toContain('Niamey');
    expect(c.spaceCompute).toBe(0);
    expect(c.spaceMinerals).toBe(0);
    expect(c.monthlyResearchRate).toBeLessThan(s.countries.usa.monthlyResearchRate);
  });

  it('requires hostility to fabricate a modern claim against a neighbor', () => {
    const s = new SimulationEngine(2026, 'niger', '2026').state;
    const neighbor = s.countries.nigeria;
    neighbor.allies = ['mali', 'chad'];
    neighbor.casusBellis = [];
    neighbor.diplomats = 5;
    neighbor.treasury = 2000;
    const hasClaim = () => neighbor.casusBellis.some((cb) => cb.targetCountryId === 'niger');
    for (let month = 1; month <= 3; month++) {
      s.date.month = month;
      tickAIMonthly(s);
    }
    expect(hasClaim()).toBe(false);
    neighbor.rivals.push('niger');
    for (let month = 4; month <= 6; month++) {
      s.date.month = month;
      tickAIMonthly(s);
    }
    expect(hasClaim()).toBe(true);
  });

  it('filters national discoveries by capability and ownership even after their dates', () => {
    const s = new SimulationEngine(2026, 'niger', '2026').state;
    s.date.year = 2050;
    const filter = domesticEventFilter(s);
    for (const ev of s.events.filter((e) => /^evt_(space|pred)_/.test(e.id)))
      expect(filter(ev.id), ev.id).toBe(false);
    expect(filter('evo_ai_technocratic_charter')).toBe(false);
    s.spaceBodies!.sol_mars.ownerId = 'china';
    expect(filter('evt_space_mars_domes')).toBe(false);
    s.spaceBodies!.sol_mars.ownerId = 'niger';
    expect(filter('evt_space_mars_domes')).toBe(true);
    s.countries.niger.researchedAdvanceIds.push('frontier_llms');
    expect(domesticEventFilter(s)('evt_pred_ai_theoretical_breakthrough')).toBe(false);
    s.locations.niamey.district = 'campus';
    s.locations.niamey.buildings.push({
      buildingId: 'data_center',
      level: 1,
      active: true,
      staffing: 1,
      profitability: 1,
    });
    expect(domesticEventFilter(s)('evt_pred_ai_theoretical_breakthrough')).toBe(true);
    expect(domesticEventFilter(s)('evt_space_proto_agi_spark')).toBe(false);
  });

  it('targets local needs and applies the choice to the affected region', () => {
    const e = new SimulationEngine(2026, 'niger', '2026');
    const s = e.state;
    const options = regionalEvents(s);
    const school = options.find((ev) => ev.id === 'regional_teachers')!;
    expect(options.some((ev) => ev.id === 'regional_peak')).toBe(false);
    const loc = s.locations[school.choices[0].effects.investment!.locationId];
    const before = loc.literacy;
    const treasury = s.countries.niger.treasury;
    s.activeEvents.push({
      ...school,
      instanceId: 'test',
      eventId: school.id,
      countryId: 'niger',
      date: s.date,
      portraitSeed: 1,
    });
    e.dispatch({ type: 'RESOLVE_EVENT', instanceId: 'test', choiceId: 'school' });
    expect(loc.literacy).toBeGreaterThan(before);
    expect(s.countries.niger.treasury).toBeLessThan(treasury);
    expect(s.activeEvents).toHaveLength(0);
  });

  it('saves commitments, pauses construction under occupation and reviews delivered projects', () => {
    const e = new SimulationEngine(2026, 'niger', '2026');
    const c = e.state.countries.niger;
    const before = c.monthlyBalance.netBalance;
    e.dispatch({ type: 'SET_PRIORITY', priority: 'works' });
    expect(c.monthlyBalance.netBalance).toBeLessThan(before);
    e.dispatch({ type: 'SET_PRIORITY', priority: 'science' });
    expect(c.priority).toBe('works');
    e.dispatch({ type: 'DEVELOP_DISTRICT', locationId: 'agadez', district: 'irrigation' });
    const cash = c.treasury;
    e.dispatch({ type: 'DEVELOP_DISTRICT', locationId: 'agadez', district: 'depot' });
    e.dispatch({ type: 'DEVELOP_DISTRICT', locationId: 'washington', district: 'depot' });
    expect(c.treasury).toBe(cash);
    e.loadSavePayload(e.createSavePayload());
    const s = e.state;
    const loc = s.locations.agadez;
    expect(s.countries.niger.priorityUntil).toBe(365);
    loc.controllerId = 'mali';
    e.stepDay();
    expect(loc.districtProject?.daysLeft).toBe(150);
    loc.controllerId = 'niger';
    const dev = loc.development;
    e.dispatch({ type: 'STEP_DAYS', days: 100 });
    expect(loc.district).toBe('irrigation');
    expect(loc.development).toBe(dev + 5);
    expect(loc.districtProject).toBeUndefined();
    s.dayCount = 730;
    expect(budgetHearing(s)?.choices[0].effects.stability).toBe(8);
    delete loc.district;
    expect(budgetHearing(s)?.choices[1].effects.stability).toBe(-9);
  });

  it('requires operational sites and pauses research when a cluster goes offline', () => {
    const e = new SimulationEngine(2026, 'usa', '2026');
    const s = e.state;
    const c = s.countries.usa;
    c.researchedAdvanceIds.push('agentic_swarms');
    e.dispatch({ type: 'SELECT_RESEARCH', advanceId: 'gigawatt_datacenters' });
    const power = s.locations.washington.buildings.find((b) => b.buildingId === 'power_plant')!;
    power.active = false;
    power.repairDay = 50;
    e.dispatch({ type: 'STEP_DAYS', days: 31 });
    expect(c.activeResearchId).toBe('gigawatt_datacenters');
    expect(c.researchProgress).toBe(0);
    expect(power.active).toBe(false);
    e.dispatch({ type: 'STEP_DAYS', days: 28 });
    expect(power.active).toBe(true);
    expect(c.researchProgress).toBeGreaterThan(0);
    expect(domesticEventFilter(s)('evt_space_proto_agi_spark')).toBe(false);
    e.dispatch({ type: 'SINGULARITY_DECISION', decisionId: 'initiate_proto_agi' });
    expect(s.singularity!.stage).toBe('dormant');
  });

  it('makes heavy concentrations share supply and rewards local freight investment', () => {
    const e = new SimulationEngine(2026, 'usa', '2026');
    const s = e.state;
    const a = Object.values(s.armies)
      .filter((a) => a.ownerId === 'usa')
      .sort((a, b) => supplyDemand(b) - supplyDemand(a))[0];
    const loc = s.locations.us_wyoming;
    a.locationId = loc.id;
    a.order = 'spearhead';
    s.armies.copy = structuredClone({ ...a, id: 'copy' });
    e.stepDay();
    const strained = a.supplyRatio!;
    expect(strained).toBeLessThan(1);
    expect(s.armies.copy.supplyRatio).toBe(strained);
    loc.district = 'depot';
    e.stepDay();
    expect(a.supplyRatio).toBeGreaterThan(strained);
  });

  it('earns orbit and a lunar settlement through normal commands without grants', () => {
    const e = new SimulationEngine(2026, 'usa', '2026');
    const s = e.state;
    const c = s.countries.usa;
    const population = c.totalPopulation;
    e.dispatch({ type: 'SET_PRIORITY', priority: 'science' });
    for (const id of ['orbital_colonization', 'lunar_bases']) {
      expect(canResearchAdvance(s, c.id, s.advances[id]).ok).toBe(true);
      e.dispatch({ type: 'SELECT_RESEARCH', advanceId: id });
      for (let d = 0; d < 365 && c.activeResearchId; d++) e.stepDay();
      expect(c.researchedAdvanceIds).toContain(id);
    }
    expect(c.totalPopulation).toBeGreaterThan(population * 0.98);
    expect(s.spaceBodies!.sol_earth.ownerId).toBe('usa');
    expect(s.spaceBodies!.sol_luna.ownerId).toBeNull();
    expect(s.interstellarUnlocked).toBe(false);
    const cash = c.treasury;
    e.dispatch({ type: 'BUILD_SPACE_FLEET', bodyId: 'sol_pluto', shipClass: 'corvette' });
    e.dispatch({ type: 'BUILD_SPACE_FLEET', bodyId: 'sol_earth', shipClass: 'dreadnought' });
    expect(c.treasury).toBe(cash);
    e.dispatch({ type: 'BUILD_SPACE_FLEET', bodyId: 'sol_earth', shipClass: 'colony_ship' });
    const fleet = Object.values(s.spaceFleets!)[0];
    expect(fleet).toBeDefined();
    e.dispatch({ type: 'MOVE_SPACE_FLEET', fleetId: fleet.id, targetBodyId: 'sol_luna' });
    e.dispatch({ type: 'STEP_DAYS', days: 10 });
    e.dispatch({ type: 'COLONIZE_PLANET', fleetId: fleet.id, bodyId: 'sol_luna' });
    expect(s.spaceBodies!.sol_luna.ownerId).toBe('usa');
    expect(c.monthlyBalance.programExpense).toBeGreaterThan(0);
    expect(
      Object.values(s.countries).filter((x) => x.firstAdvances?.includes('orbital_colonization')),
    ).toHaveLength(1);
  }, 30000);
});

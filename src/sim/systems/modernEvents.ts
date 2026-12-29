import { level, nationalCapacity } from '../../shared/strategy';
import type { EventDef, GameState } from '../../shared/types';

// World news and domestic milestones are different. A year window only sets
// the earliest opportunity for a discovery, never proof of local capability.
const discoveryTech: Record<string, string> = {
  evt_pred_recursive_chip_design: 'agentic_swarms',
  evt_pred_stranded_power_company_town: 'gigawatt_datacenters',
  evt_pred_replicability_crisis_ended: 'agentic_swarms',
  evt_pred_lights_out_humanoid_factory: 'embodied_robotics',
  evt_pred_home_humanoids_opensource: 'embodied_robotics',
  evt_pred_urban_microfactories: 'embodied_robotics',
  evt_pred_ai_fusion_net_gain: 'renewable_fusion_grid',
  evt_pred_superconductor_solidstate: 'gigawatt_datacenters',
  evt_pred_cancer_cure_insilico: 'biotech_longevity',
  evt_pred_human_connectome_mapped: 'biotech_longevity',
  evt_pred_millennium_collatz_solved: 'agentic_swarms',
  evt_pred_ai_schisms_proof_of_human: 'agentic_swarms',
};

export function domesticEventFilter(state: GameState) {
  const id = state.playerCountryId;
  const c = state.countries[id];
  const tech = (key: string) => c.researchedAdvanceIds.includes(key);
  const cap = nationalCapacity(state.locations, id);
  const owns = (body: string) => state.spaceBodies?.[body]?.ownerId === id;
  const frontier = cap.online > 0 && tech('frontier_llms');
  const program = state.singularity;
  const active =
    program && (!program.programCountryId || program.programCountryId === id) && program.stage !== 'dormant';
  return (key: string): boolean => {
    if (key.startsWith('evt_pred_')) {
      if (key === 'evt_pred_extraterrestrial_life') return owns('sol_mars') || owns('sol_europa');
      return frontier && tech(discoveryTech[key] ?? 'frontier_llms');
    }
    switch (key) {
      case 'evt_info_earth_summit':
        return tech('planetary_governance');
      case 'evt_info_silicon_valley':
        return cap.online > 0;
      case 'evt_2026_starbase_mechazilla':
        return (
          state.locations.houston?.controllerId === id &&
          level(state.locations.houston, 'launchpad') > 0 &&
          tech('reusable_rockets')
        );
      case 'evt_info_reusable_boosters':
        return cap.pads > 0 && tech('reusable_rockets');
      case 'evt_atom_moon_landing':
        return owns('sol_luna');
      case 'evt_space_mars_domes':
        return owns('sol_mars');
      case 'evt_space_ceres_bonanza':
        return owns('sol_ceres');
      case 'evt_space_europa_ocean':
        return owns('sol_europa');
      case 'evt_space_dyson_alignment':
        return Object.values(state.spaceBodies ?? {}).some((b) => b.ownerId === id && b.hasDysonRing);
      case 'evt_space_hyperlane_beacon':
        return !!state.interstellarUnlocked;
      case 'evt_space_orbital_elevator_ribbon':
        return Object.values(state.locations).some(
          (l) => l.ownerId === id && l.controllerId === id && level(l, 'orbital_elevator') > 0,
        );
      case 'evt_space_autonomous_mech_parade':
        return (
          tech('autonomous_drones') &&
          Object.values(state.armies).some(
            (a) => a.ownerId === id && a.regiments.some((r) => r.unitType === 'mech'),
          )
        );
      case 'evt_space_singularity_symphony':
        return program?.victorCountryId === id;
      case 'evt_space_proto_agi_spark':
        return !!active && program.stage === 'proto_agi' && cap.online >= 3 && tech('proto_agi');
      case 'evt_space_rogue_paperclip':
        return !!active && program.alignmentScore < 20;
      case 'evo_ai_technocratic_charter':
        return frontier && tech('agentic_swarms');
      default:
        return !key.startsWith('evt_space_');
    }
  };
}

// The opening budget hearing is followed two years later by a review of actual
// investment. Both are generated from the current campaign, including saves.
export function budgetHearing(state: GameState): EventDef | undefined {
  if (state.bookmarkId !== '2026') return;
  const c = state.countries[state.playerCountryId];
  const review = state.dayCount >= 730;
  const id = review ? 'modern_review' : 'modern_budget';
  if (state.firedEventIds.includes(id)) return;
  const sites = Object.values(state.locations).filter(
    (l) => !l.isSea && l.ownerId === c.id && l.controllerId === c.id,
  );
  if (!sites.length) return;
  const cost = Math.max(90, Math.round(c.monthlyBalance.totalIncome * 0.7));
  const districts = sites.filter((l) => l.district).length;
  const target = Math.max(1, Math.ceil(sites.length / 10));
  const met = districts >= target;
  const frontier = c.researchedAdvanceIds.includes('frontier_llms');
  const local =
    c.id === 'niger'
      ? 'In Niamey, growers want reliable irrigation. In Agadez, traders want a freight terminal. A technical campus would train engineers for a national fiber network.'
      : c.id === 'usa'
        ? 'Governors are competing for federal investment. The Pentagon wants freight terminals for heavy formations. Researchers want powered campuses, while launch crews in Texas need orbital industry.'
        : frontier
          ? 'Research institutes want dedicated generating capacity. Regional councils say freight links and food security must come first.'
          : 'Local employers need technicians. Farmers want reliable water and exporters want faster freight connections to the capital.';
  const goal = target + (target === 1 ? ' district' : ' districts');
  return {
    id,
    minYear: 2026,
    weight: 1,
    oncePerGame: true,
    icon: 'landmark',
    category: 'economy',
    title: review
      ? met
        ? 'The investment dividend'
        : 'Unfinished promises'
      : c.name + ' · The first budget',
    description: review
      ? 'The two-year review counts ' +
        districts +
        ' completed districts against a target of ' +
        target +
        '. ' +
        (met
          ? 'Local governments are ready to expand the program.'
          : 'Regional leaders are demanding compensation.')
      : local + ' Complete ' + goal + ' by January 2028 in Economy to secure a political dividend.',
    choices: review
      ? [
          {
            id: 'reinvest',
            label: met ? 'Fund the next generation of researchers' : 'Pay compensation',
            tooltip: met
              ? 'Gain 10 prestige and 8 stability.'
              : 'Spend ' + cost + ' ducats and lose 3 prestige.',
            effects: met
              ? { prestige: 10, stability: 8, summary: 'Regional confidence rises.' }
              : { treasury: -cost, prestige: -3, summary: 'Compensation settles the dispute.' },
          },
          {
            id: 'reserve',
            label: met ? 'Bank the tax dividend' : 'Reject the claims',
            tooltip: met ? 'Gain ' + cost + ' ducats.' : 'Lose 9 stability and 6 legitimacy.',
            effects: met
              ? { treasury: cost, summary: 'Regional tax receipts rise.' }
              : { stability: -9, legitimacy: -6, summary: 'Regional protests spread.' },
          },
        ]
      : [
          {
            id: 'bonds',
            label: 'Issue development bonds',
            tooltip: 'Gain ' + cost + ' ducats. Lose 5 stability.',
            effects: { treasury: cost, stability: -5, summary: 'Debt financing divides the legislature.' },
          },
          {
            id: 'partnership',
            label: 'Pool regional research funds',
            tooltip: 'Spend ' + cost + ' ducats. Add 150% of base research output through 2027.',
            effects: {
              treasury: -cost,
              modifier: {
                id,
                name: 'Regional research grants',
                source: 'First budget',
                expiresYear: 2028,
                effects: { researchSpeed: 1.5 },
              },
              summary: 'Research grants approved.',
            },
          },
          {
            id: 'compact',
            label: 'Protect local services',
            tooltip: 'Gain 5 stability and 4 legitimacy.',
            effects: { stability: 5, legitimacy: 4, summary: 'Local councils back the budget.' },
          },
        ],
  };
}

// Recurrent choices are priced against the local budget. They compete in the
// normal event draw only while their cause is present.
export function regionalEvents(state: GameState): EventDef[] {
  if (state.date.year < 1995) return [];
  const c = state.countries[state.playerCountryId];
  const sites = Object.values(state.locations).filter(
    (l) => !l.isSea && l.ownerId === c.id && l.controllerId === c.id,
  );
  if (!sites.length) return [];
  const events: EventDef[] = [];
  const cost = Math.max(45, Math.round(c.monthlyBalance.totalIncome * 0.45));
  const add = (id: string, title: string, description: string, choices: EventDef['choices']) => {
    events.push({
      id,
      title,
      description,
      choices,
      category: 'economy',
      icon: 'landmark',
      minYear: 1995,
      weight: 18,
    });
  };
  const remote = sites.reduce((a, b) => (a.development < b.development ? a : b));
  if (remote.development < 35) {
    add(
      'regional_access',
      'The last mile',
      'Contractors in ' +
        remote.name +
        ' want to pave the last stretch of road to the regional market. Residents want the money spent on local services instead.',
      [
        {
          id: 'roads',
          label: 'Finance the market link',
          tooltip: 'Spend ' + cost + ' ducats for 3 development and one road level, up to level 3.',
          effects: {
            treasury: -cost,
            investment: { locationId: remote.id, development: 3, road: 1 },
            summary: 'The market road opens.',
          },
        },
        {
          id: 'services',
          label: 'Redirect the contract to services',
          tooltip: 'Gain 5 stability but lose 4 prestige.',
          effects: { stability: 5, prestige: -4, summary: 'Residents welcome the decision.' },
        },
      ],
    );
  }
  const school = sites.reduce((a, b) => (a.literacy < b.literacy ? a : b));
  if (school.literacy < 80) {
    add(
      'regional_teachers',
      'Teachers for ' + school.name,
      'The school board has enough applicants to open evening classes. Employers are reluctant to release workers during the harvest.',
      [
        {
          id: 'school',
          label: 'Subsidize evening classes',
          tooltip: 'Spend ' + cost + ' ducats to raise literacy by 6 points here.',
          effects: {
            treasury: -cost,
            investment: { locationId: school.id, literacy: 6 },
            summary: 'Enrollment rises.',
          },
        },
        {
          id: 'harvest',
          label: 'Protect the harvest',
          tooltip: 'Gain ' + cost + ' ducats and lose 4 legitimacy.',
          effects: { treasury: cost, legitimacy: -4, summary: 'The harvest comes in on time.' },
        },
      ],
    );
  }
  const build = sites.find((l) => l.districtProject);
  if (build) {
    add(
      'regional_contracts',
      'A shortage of crews',
      'The contractor in ' +
        build.name +
        ' has lost workers to other projects. The ministry can hire an extra shift or ask residents to accept delays.',
      [
        {
          id: 'overtime',
          label: 'Pay for overtime',
          tooltip: 'Spend ' + cost + ' ducats to save up to 60 workdays on this district.',
          effects: {
            treasury: -cost,
            investment: { locationId: build.id, workdays: 60 },
            summary: 'An extra crew arrives.',
          },
        },
        {
          id: 'delay',
          label: 'Renegotiate the timetable',
          tooltip: 'Add 45 workdays and lose 2 stability.',
          effects: {
            stability: -2,
            investment: { locationId: build.id, workdays: -45 },
            summary: 'The opening is delayed.',
          },
        },
      ],
    );
  }
  const strained = Object.values(state.armies).find((a) => a.ownerId === c.id && (a.supplyRatio ?? 1) < 0.8);
  if (strained) {
    add(
      'regional_supply',
      'A bottleneck at the front',
      strained.name +
        ' is drawing more supplies than local roads can deliver. Civilian haulers offer to take over the final stretch.',
      [
        {
          id: 'charter',
          label: 'Charter civilian trucks',
          tooltip: 'Spend ' + cost + ' ducats for 25% more army supply capacity through next year.',
          effects: {
            treasury: -cost,
            modifier: {
              id: 'convoys',
              name: 'Chartered convoys',
              source: 'Transport',
              expiresYear: state.date.year + 2,
              effects: { supplyCapacity: 0.25 },
            },
            summary: 'Civilian convoys mobilize.',
          },
        },
        {
          id: 'withdraw',
          label: 'Keep the civilian network open',
          tooltip: 'Gain 3 stability and lose 5 prestige. Supply limits remain in place.',
          effects: { stability: 3, prestige: -5, summary: 'Civilian deliveries continue.' },
        },
      ],
    );
  }
  if (nationalCapacity(sites, c.id).online >= 2) {
    add(
      'regional_peak',
      'Peak electricity demand',
      'Data centers are bidding against households for power during the evening peak. Utilities are asking for a priority schedule.',
      [
        {
          id: 'fund',
          label: 'Purchase reserve power',
          tooltip: 'Spend ' + cost + ' ducats and gain 4 stability.',
          effects: { treasury: -cost, stability: 4, summary: 'Reserve generators cover the shortfall.' },
        },
        {
          id: 'ration',
          label: 'Ration industrial power',
          tooltip: 'Lose 20 compute and 100% of base research output through next year.',
          effects: {
            modifier: {
              id: 'ration',
              name: 'Peak rationing',
              source: 'Utilities',
              expiresYear: state.date.year + 2,
              effects: { researchSpeed: -1, spaceCompute: -20 },
            },
            summary: 'Labs move training runs to off-peak hours.',
          },
        },
        {
          id: 'blackout',
          label: 'Give industry priority',
          tooltip: 'Lose 8 stability and 5 legitimacy.',
          effects: { stability: -8, legitimacy: -5, summary: 'Household outages provoke protests.' },
        },
      ],
    );
  }
  return events;
}

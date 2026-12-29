// ============================================================================
// EU5 Dynamic Situations & Historical/Flavor Events Engine
// - Black Death (1346–1356 dynamic sea/road/market contagion, real Pop mortality,
//   Quarantine / Close Ports / Hospitals / Flagellants actions, immunity fade)
// - Hundred Years' War, Rise of the Turks, Western Schism, Italian Wars, Reformation
// - Event Trigger Engine & Full Choice Effect Resolver
// ============================================================================

import { refreshLocationPopSummaries } from '../core/pops';
import { recomputeCountryProximity } from '../core/control';
import { budgetHearing, domesticEventFilter, regionalEvents } from './modernEvents';
import { getGovernmentDef } from '../../shared/constants';
import type {
  ActiveEvent,
  EstateId,
  EventChoiceEffect,
  EventDef,
  GameState,
  GovernmentType,
  Location,
  SituationId,
  SituationState,
  SocietalValueId,
} from '../../shared/types';
import type { SimCommand } from '../../shared/protocol';
import {
  clamp,
  getOwnedLocations,
  makeId,
  nextRandom,
  pushNotification,
  randInt,
  type SoundHint,
  type SystemCommandResult,
} from './utils';

// ----------------------------------------------------------------------------
// 1. Black Death Dynamic Pandemic Simulation
// ----------------------------------------------------------------------------

function findBlackDeathOriginLocations(state: GameState): Location[] {
  const land = Object.values(state.locations).filter((l) => !l.isSea);
  const keywords = ['caffa', 'crimea', 'kaffa', 'konstantin', 'constantin', 'genoa', 'messina', 'sicily', 'venice', 'alexandria'];
  const matches = land.filter((l) => {
    const key = `${l.id} ${l.name}`.toLowerCase();
    return keywords.some((kw) => key.includes(kw));
  });
  if (matches.length >= 2) return matches.slice(0, 3);

  // Fallback: southeasternmost coastal land tiles (Black Sea / Eastern Med)
  const coastal = land.filter((l) => l.isCoastal);
  coastal.sort((a, b) => (b.centroid[0] + b.centroid[1]) - (a.centroid[0] + a.centroid[1]));
  return coastal.slice(0, 3);
}

function getLocationDiseaseResistance(state: GameState, loc: Location): number {
  let res = 0;
  for (const b of loc.buildings) {
    if (!b.active) continue;
    const def = state.buildings[b.buildingId];
    if (def?.modifiers.diseaseResistance) {
      res += def.modifiers.diseaseResistance * b.level;
    }
  }
  const owner = loc.ownerId ? state.countries[loc.ownerId] : null;
  if (owner?.quarantineActive) res += 0.35;
  return clamp(res, 0, 0.78);
}

function tickBlackDeath(state: GameState, sit: SituationState): SoundHint | undefined {
  let soundHint: SoundHint | undefined;

  // Trigger eruption around 1346–1360 only (don't trigger medieval plague in later start bookmarks!)
  if (
    !sit.active &&
    !sit.resolved &&
    state.date.year >= sit.startYear &&
    state.date.year <= 1360 &&
    state.date.month >= 6
  ) {
    sit.active = true;
    sit.intensity = 25;
    sit.deathsTotal = sit.deathsTotal ?? 0;
    const origins = findBlackDeathOriginLocations(state);
    for (const loc of origins) {
      loc.diseaseIntensity = 65;
      if (!sit.affectedLocationIds.includes(loc.id)) {
        sit.affectedLocationIds.push(loc.id);
      }
    }
    const originNames = origins.map((l) => l.name).join(', ');
    sit.log.unshift(`${state.date.year}: Pestilence arrives via trading ships at ${originNames}!`);

    pushNotification(state, {
      title: 'The Black Death Has Arrived!',
      body: `A terrible pestilence has broken out in ${originNames} and is spreading along trade routes!`,
      severity: 'danger',
      locationId: origins[0]?.id,
    });
    soundHint = 'event';
  }

  if (!sit.active || sit.resolved) return soundHint;

  const newlyInfected: string[] = [];
  const affected: string[] = [];
  let totalIntensity = 0;
  let monthDeaths = 0;

  // Precompute infected markets for trade-route spread
  const infectedMarkets = new Set<string>();
  for (const loc of Object.values(state.locations)) {
    if (!loc.isSea && loc.diseaseIntensity >= 30) {
      infectedMarkets.add(loc.marketId);
    }
  }

  for (const loc of Object.values(state.locations)) {
    if (loc.isSea) continue;
    const resistance = getLocationDiseaseResistance(state, loc);

    if (loc.diseaseIntensity > 1) {
      // Real Pop mortality
      const mortalityRate = (loc.diseaseIntensity / 100) * 0.042 * (1 - resistance);
      let locDeaths = 0;
      for (const pop of loc.pops) {
        const loss = Math.floor(pop.size * mortalityRate);
        if (loss > 0) {
          pop.size = Math.max(10, pop.size - loss);
          pop.employed = Math.min(pop.employed, pop.size);
          pop.raisedAsLevy = Math.min(pop.raisedAsLevy, pop.size);
          locDeaths += loss;
        }
      }
      loc.totalPopulation = Math.max(50, loc.totalPopulation - locDeaths);
      monthDeaths += locDeaths;

      // Immunity rises as plague sweeps through; once immunity >= 60, intensity collapses
      loc.diseaseImmunity = clamp(loc.diseaseImmunity + 5.5 + (loc.diseaseIntensity / 25), 0, 100);
      if (loc.diseaseImmunity < 55) {
        const growth = (10 - resistance * 7) * (1 - loc.diseaseImmunity / 70);
        loc.diseaseIntensity = clamp(loc.diseaseIntensity + growth, 0, 100);
      } else {
        loc.diseaseIntensity = Math.max(0, loc.diseaseIntensity - 11);
      }

      // Spread to bordering land tiles
      if (loc.diseaseIntensity >= 20) {
        for (const adjId of loc.adjacentIds) {
          const adj = state.locations[adjId];
          if (!adj || adj.isSea || adj.diseaseIntensity > 5 || adj.diseaseImmunity > 65) continue;
          const adjRes = getLocationDiseaseResistance(state, adj);
          const roadFactor = 1 + adj.roadLevel * 0.25;
          const chance = 0.28 * roadFactor * (1 - adjRes);
          if (nextRandom(state) < chance) {
            newlyInfected.push(adj.id);
          }
        }
      }

      // Spread along sea lanes (Mediterranean/Atlantic/Baltic ports!)
      if (loc.isCoastal && loc.diseaseIntensity >= 25) {
        for (const seaId of loc.seaAdjacentIds) {
          const sea = state.locations[seaId];
          if (!sea) continue;
          for (const portId of sea.adjacentIds) {
            const port = state.locations[portId];
            if (!port || port.isSea || !port.isCoastal || port.diseaseIntensity > 5 || port.diseaseImmunity > 65) {
              continue;
            }
            const portRes = getLocationDiseaseResistance(state, port);
            if (nextRandom(state) < 0.22 * (1 - portRes)) {
              newlyInfected.push(port.id);
            }
          }
        }
      }

      if (loc.diseaseIntensity > 2) {
        affected.push(loc.id);
        totalIntensity += loc.diseaseIntensity;
      }
    } else if (infectedMarkets.has(loc.marketId) && loc.diseaseImmunity < 55) {
      // Market trade contagion
      const chance = 0.09 * (loc.marketAccess / 100) * (1 - resistance);
      if (nextRandom(state) < chance) {
        newlyInfected.push(loc.id);
      }
    }
  }

  for (const id of newlyInfected) {
    const loc = state.locations[id];
    if (loc && loc.diseaseIntensity < 10) {
      loc.diseaseIntensity = randInt(state, 22, 42);
      if (!affected.includes(id)) affected.push(id);
    }
  }

  sit.deathsTotal = (sit.deathsTotal ?? 0) + monthDeaths;
  sit.affectedLocationIds = affected;
  sit.intensity = affected.length > 0 ? clamp(Math.round(totalIntensity / Math.max(1, affected.length)), 1, 100) : 0;

  // Fade out when wave ends or after 12 years
  const yearsRunning = state.date.year - sit.startYear;
  if ((affected.length === 0 && yearsRunning >= 2) || yearsRunning >= 12) {
    sit.active = false;
    sit.resolved = true;
    sit.endYear = state.date.year;
    sit.intensity = 0;
    for (const loc of Object.values(state.locations)) {
      loc.diseaseIntensity = 0;
    }
    for (const c of Object.values(state.countries)) {
      c.quarantineActive = false;
    }
    sit.log.unshift(
      `${state.date.year}: The Black Death finally recedes. Estimated toll: ${(sit.deathsTotal ?? 0).toLocaleString()} souls.`,
    );
    pushNotification(state, {
      title: 'The Black Death Has Subsided',
      body: `The great pestilence has faded across the Old World after claiming ${(sit.deathsTotal ?? 0).toLocaleString()} lives.`,
      severity: 'good',
    });
  }

  return soundHint;
}

// ----------------------------------------------------------------------------
// 2. Historical & Geopolitical Situations
// ----------------------------------------------------------------------------

function tickHundredYearsWar(state: GameState, sit: SituationState): void {
  const eng = state.countries['england'];
  const fra = state.countries['france'];
  if (!eng || !fra || sit.resolved) return;

  if (!sit.active && state.date.year >= sit.startYear && state.date.year < 1465) {
    sit.active = true;
  }
  if (!sit.active) return;

  // Count locations in France region held by England vs France
  let engFrenchLocs = 0;
  let fraFrenchLocs = 0;
  for (const loc of Object.values(state.locations)) {
    if (loc.isSea) continue;
    const inFrance =
      loc.regionId.toLowerCase().includes('fran') ||
      loc.areaId.toLowerCase().includes('fran') ||
      loc.areaId.toLowerCase().includes('aquit') ||
      loc.areaId.toLowerCase().includes('norman');
    if (!inFrance) continue;
    if (loc.ownerId === 'england' || eng.subjects.includes(loc.ownerId ?? '')) engFrenchLocs++;
    if (loc.ownerId === 'france' || fra.subjects.includes(loc.ownerId ?? '')) fraFrenchLocs++;
  }

  sit.scoreByCountry = { england: engFrenchLocs * 10, france: fraFrenchLocs * 10 };
  sit.intensity = clamp(Math.round(50 + (engFrenchLocs > 0 ? 25 : -30)), 0, 100);

  // Periodically renew Claim Throne / Reconquest CBs between England & France
  if (state.date.month === 1 && state.date.year % 5 === 0) {
    if (!eng.casusBellis.some((cb) => cb.targetCountryId === 'france')) {
      eng.casusBellis.push({
        id: makeId(state, 'cb'),
        type: 'claim_throne',
        targetCountryId: 'france',
        label: 'Claim to the French Crown',
        expiresYear: state.date.year + 10,
        antagonismFactor: 0.6,
      });
    }
    if (!fra.casusBellis.some((cb) => cb.targetCountryId === 'england') && engFrenchLocs > 0) {
      fra.casusBellis.push({
        id: makeId(state, 'cb'),
        type: 'reconquest',
        targetCountryId: 'england',
        label: 'Expel the English from France',
        expiresYear: state.date.year + 10,
        antagonismFactor: 0.25,
      });
    }
  }

  if (engFrenchLocs === 0 || fraFrenchLocs === 0 || state.date.year >= 1465) {
    sit.active = false;
    sit.resolved = true;
    sit.endYear = state.date.year;
    const victor = engFrenchLocs === 0 ? 'France' : fraFrenchLocs === 0 ? 'England' : 'A tenuous peace';
    sit.log.unshift(`${state.date.year}: The Hundred Years' War concludes (${victor} prevails).`);
    pushNotification(state, {
      title: "Hundred Years' War Concluded",
      body: `${victor} emerged dominant in the long struggle for France.`,
      severity: 'info',
    });
  }
}

function tickRiseOfTurks(state: GameState, sit: SituationState): void {
  const ott = state.countries['ottomans'];
  if (!ott || sit.resolved) return;

  if (!sit.active && state.date.year >= sit.startYear && state.date.year < 1520) {
    sit.active = true;
    if (!ott.modifiers.some((m) => m.id === 'sit_ghazi_momentum')) {
      ott.modifiers.push({
        id: 'sit_ghazi_momentum',
        name: 'Ghazi Expansion',
        source: 'Rise of the Turks',
        expiresYear: 1520,
        effects: { manpowerModifier: 0.2, siegeAbility: 0.2, morale: 0.1 },
      });
    }
  }
  if (!sit.active) return;

  const ottLocs = getOwnedLocations(state, 'ottomans');
  sit.scoreByCountry = { ottomans: ottLocs.length * 5 };
  sit.intensity = clamp(ottLocs.length * 4, 15, 100);

  if (ottLocs.length >= 22 || ottLocs.length === 0 || state.date.year >= 1520) {
    sit.active = false;
    sit.resolved = true;
    sit.endYear = state.date.year;
    sit.log.unshift(`${state.date.year}: Rise of the Turks concludes with Ottoman holdings at ${ottLocs.length} locations.`);
  }
}

function tickTimedGeopoliticalSituation(
  state: GameState,
  sit: SituationState,
  endYear: number,
  onActivate?: () => void,
): void {
  if (sit.resolved) return;
  if (!sit.active && state.date.year >= sit.startYear && state.date.year < endYear) {
    sit.active = true;
    sit.intensity = 65;
    onActivate?.();
    pushNotification(state, {
      title: `Situation Begun: ${sit.name}`,
      body: sit.description,
      severity: 'warning',
    });
  }
  if (sit.active && state.date.year >= endYear) {
    sit.active = false;
    sit.resolved = true;
    sit.endYear = state.date.year;
    sit.intensity = 0;
  }
}

// ----------------------------------------------------------------------------
// 3. Situation Actions
// ----------------------------------------------------------------------------

export function performSituationAction(
  state: GameState,
  countryId: string,
  situationId: SituationId,
  actionId: string,
): SystemCommandResult {
  const country = state.countries[countryId];
  const sit = state.situations[situationId];
  if (!country || !sit) return { ok: false, message: 'Situation not found.' };
  if (!sit.active) return { ok: false, message: `${sit.name} is not currently active.` };

  const actionDef = sit.availableActions.find((a) => a.id === actionId);
  const costDucats = actionDef?.costDucats ?? 40;
  const stabilityCost = actionDef?.stabilityCost ?? 0;

  if (country.treasury < costDucats) {
    return { ok: false, message: `Need ${costDucats} ducats for this action.` };
  }
  country.treasury -= costDucats;
  if (stabilityCost) {
    country.stability = clamp(country.stability - stabilityCost, -100, 100);
  }

  const key = actionId.toLowerCase();
  if (situationId === 'black_death') {
    if (key.includes('quarantine') || key.includes('isolate')) {
      country.quarantineActive = !country.quarantineActive;
      for (const loc of getOwnedLocations(state, countryId)) {
        if (country.quarantineActive) loc.diseaseIntensity = Math.max(0, loc.diseaseIntensity - 12);
      }
      sit.log.unshift(
        `${state.date.year}: ${country.name} ${country.quarantineActive ? 'enacted strict Quarantine' : 'lifted Quarantine'}.`,
      );
      return {
        ok: true,
        message: country.quarantineActive
          ? 'Enacted Royal Quarantine (cuts plague spread & mortality by 35%+).'
          : 'Lifted Royal Quarantine.',
        soundHint: 'event',
      };
    }
    if (key.includes('port') || key.includes('border')) {
      for (const loc of getOwnedLocations(state, countryId)) {
        if (loc.isCoastal) loc.diseaseIntensity = Math.max(0, loc.diseaseIntensity - 20);
      }
      country.modifiers.push({
        id: makeId(state, 'mod'),
        name: 'Closed Ports',
        source: 'Black Death',
        expiresYear: state.date.year + 3,
        effects: { tradeEfficiency: -0.15 },
      });
      return { ok: true, message: 'Closed coastal ports against infected ships!', soundHint: 'click' };
    }
    if (key.includes('hospital') || key.includes('lazaretto') || key.includes('doctor')) {
      const owned = getOwnedLocations(state, countryId);
      for (const loc of owned) {
        loc.diseaseIntensity = Math.max(0, loc.diseaseIntensity - 15);
        loc.diseaseImmunity = clamp(loc.diseaseImmunity + 12, 0, 100);
      }
      return { ok: true, message: 'Funded Lazaretto hospitals across the realm (+Immunity, -Plague)!', soundHint: 'build' };
    }
    if (key.includes('flagellant') || key.includes('pray') || key.includes('clergy')) {
      country.stability = clamp(country.stability + 10, -100, 100);
      country.estates.clergy.satisfaction = clamp(country.estates.clergy.satisfaction + 12, 0, 100);
      return { ok: true, message: 'Sanctioned penitent processions (+10 Stability, +12 Clergy).', soundHint: 'event' };
    }
  }

  // General situation actions (HYW, Turks, Schism, Italian Wars, Reformation)
  if (key.includes('council') || key.includes('heal') || key.includes('reconcil')) {
    sit.intensity = Math.max(0, sit.intensity - 25);
    country.prestige = clamp(country.prestige + 10, -100, 100);
    if (sit.intensity <= 10) {
      sit.active = false;
      sit.resolved = true;
      sit.endYear = state.date.year;
    }
  } else if (key.includes('reformation') || key.includes('protestant') || key.includes('convert')) {
    if (state.religions['protestant']) {
      country.religionId = 'protestant';
    }
    country.prestige = clamp(country.prestige + 8, -100, 100);
  } else {
    // War/realm rallying action
    country.manpower = Math.min(country.maxManpower, country.manpower + 1200);
    country.modifiers.push({
      id: makeId(state, 'mod'),
      name: actionDef?.label ?? `${sit.name} Decree`,
      source: sit.name,
      expiresYear: state.date.year + 5,
      effects: { morale: 0.08, siegeAbility: 0.1 },
    });
  }

  sit.log.unshift(`${state.date.year}: ${country.name} enacted "${actionDef?.label ?? actionId}".`);
  return {
    ok: true,
    message: `Enacted ${actionDef?.label ?? actionId}!`,
    soundHint: 'event',
  };
}

// ----------------------------------------------------------------------------
// 4. Era-Bridging Constitutional Evolution Events (1337 -> Modern Democracy -> AI)
// ----------------------------------------------------------------------------

export const CONSTITUTIONAL_EVOLUTION_EVENTS: EventDef[] = [
  {
    id: 'evo_magna_carta',
    title: 'The Great Charter of Liberties',
    description:
      'Barons, guild masters, and jurists gather at court, petitioning the Crown to seal a Great Charter limiting arbitrary levies and summoning a standing Parliament.',
    category: 'historical',
    minYear: 1360,
    maxYear: 1580,
    weight: 18,
    oncePerGame: true,
    icon: 'scroll',
    choices: [
      {
        id: 'seal_charter',
        label: 'Seal the Charter of Liberties',
        tooltip: 'Strengthens parliamentary traditions, pleases estates, and stabilizes the realm.',
        effects: {
          stability: 10,
          crownPower: -5,
          estateSatisfaction: { nobles: 12, burghers: 14, commoners: 8 },
          societalShift: { serfdom_free_subjects: 12, centralization_decentralization: 8 },
          summary: '+10 Stability, +Estate Loyalty, shifts toward Constitutional traditions.',
        },
      },
      {
        id: 'assert_crown',
        label: 'Assert Royal Prerogative',
        tooltip: 'Centralizes authority around the throne, paving the way for Absolute Monarchy.',
        effects: {
          crownPower: 10,
          legitimacy: 8,
          estateSatisfaction: { nobles: -10, burghers: -8 },
          societalShift: { centralization_decentralization: -15 },
          summary: '+10 Crown Power, +8 Legitimacy, -Noble & Burgher satisfaction.',
        },
      },
    ],
  },
  {
    id: 'evo_enlightenment_constitution',
    title: 'The Enlightenment Constitution',
    description:
      'Philosophers and constitutional delegates present a written framework for separation of powers, ministerial accountability, and citizen rights.',
    category: 'historical',
    minYear: 1700,
    maxYear: 1860,
    weight: 22,
    oncePerGame: true,
    icon: 'book',
    choices: [
      {
        id: 'adopt_constitutional_monarchy',
        label: 'Adopt a Constitutional Monarchy',
        tooltip: 'Transitions government to Constitutional Monarchy with parliamentary elections.',
        effects: {
          stability: 8,
          prestige: 10,
          estateSatisfaction: { burghers: 15, commoners: 12, nobles: 5 },
          societalShift: { traditionalist_innovative: 15, serfdom_free_subjects: 15 },
          summary: 'Transitions regime to Constitutional Monarchy with regular elections!',
        },
      },
      {
        id: 'proclaim_republic',
        label: 'Proclaim a Presidential Republic',
        tooltip: 'Abolishes hereditary rule and establishes a modern Presidential Democracy!',
        effects: {
          stability: -8,
          prestige: 15,
          estateSatisfaction: { burghers: 18, commoners: 18, nobles: -18 },
          societalShift: { aristocracy_plutocracy: 20, serfdom_free_subjects: 20 },
          summary: 'Transitions regime to Presidential Republic with 4-year elections!',
        },
      },
      {
        id: 'defend_throne',
        label: 'Defend the Ancient Crown',
        tooltip: 'Preserves royal authority and consolidates Absolute Monarchy.',
        effects: {
          legitimacy: 12,
          crownPower: 8,
          estateSatisfaction: { nobles: 10, clergy: 10, commoners: -10 },
          summary: '+12 Legitimacy, +8 Crown Power, preserves monarchical rule.',
        },
      },
    ],
  },
  {
    id: 'evo_industrial_suffrage',
    title: 'The Great Suffrage & Reform Act',
    description:
      'Industrial towns, unions, and civic newspapers rally for universal suffrage, modern ministries, and parliamentary representation.',
    category: 'historical',
    minYear: 1848,
    maxYear: 1945,
    weight: 20,
    oncePerGame: true,
    icon: 'users',
    choices: [
      {
        id: 'enact_universal_suffrage',
        label: 'Enact Universal Suffrage',
        tooltip: 'Modernizes representation, lifts approval rating, and reforms absolutist rule.',
        effects: {
          stability: 12,
          prestige: 10,
          estateSatisfaction: { commoners: 18, burghers: 14 },
          societalShift: { serfdom_free_subjects: 18, individualism_communalism: 10 },
          summary: 'Universal Suffrage enacted (+12 Stability, modernizes government)!',
        },
      },
      {
        id: 'limited_franchise',
        label: 'Pass a Moderate Property Franchise',
        tooltip: 'Balances industrialists and parliament with steady stability.',
        effects: {
          stability: 8,
          treasury: 120,
          estateSatisfaction: { burghers: 10, nobles: 6 },
          summary: '+8 Stability, +120 Ducats, keeps steady coalition.',
        },
      },
    ],
  },
  {
    id: 'evo_democratic_transition',
    title: 'Winds of Democratic Transition',
    description:
      'Civic coalitions across major cities call for free multiparty elections, independent courts, and a modern constitutional government.',
    category: 'historical',
    minYear: 1945,
    maxYear: 2060,
    weight: 18,
    oncePerGame: true,
    icon: 'flag',
    choices: [
      {
        id: 'transition_presidential',
        label: 'Establish Presidential Democracy',
        tooltip: 'Transitions to a Presidential Republic with 4-year national elections.',
        effects: {
          stability: 10,
          prestige: 15,
          estateSatisfaction: { burghers: 15, commoners: 18 },
          summary: 'Transitions to Presidential Democracy with regular elections!',
        },
      },
      {
        id: 'transition_parliamentary',
        label: 'Establish Parliamentary Democracy',
        tooltip: 'Transitions to a Parliamentary Republic governed by an elected Prime Minister.',
        effects: {
          stability: 12,
          prestige: 12,
          estateSatisfaction: { burghers: 16, clergy: 12, commoners: 15 },
          summary: 'Transitions to Parliamentary Democracy!',
        },
      },
      {
        id: 'preserve_state_control',
        label: 'Preserve Centralized State Control',
        tooltip: 'Maintains firm executive authority at the cost of civic satisfaction.',
        effects: {
          crownPower: 12,
          stability: -6,
          estateSatisfaction: { commoners: -12, burghers: -10 },
          summary: '+12 Executive Control, -6 Stability, maintains current regime.',
        },
      },
    ],
  },
  {
    id: 'evo_ai_technocratic_charter',
    title: 'The Algorithmic Governance Charter',
    description:
      'Frontier AI researchers and national compute directors propose integrating verifiable AI policy modeling directly into cabinet decisions.',
    category: 'historical',
    minYear: 2028,
    maxYear: 2500,
    weight: 18,
    oncePerGame: true,
    icon: 'cpu',
    choices: [
      {
        id: 'adopt_technocracy',
        label: 'Adopt Algorithmic Technocracy',
        tooltip: 'Transitions government to an AI-assisted Technocracy (+30 Compute, +12% Research).',
        effects: {
          prestige: 12,
          modifier: {
            id: 'mod_algo_charter',
            name: 'Algorithmic Policy Engine',
            source: 'Technocratic Charter',
            effects: { researchSpeed: 0.12, spaceCompute: 30 },
          },
          summary: 'Transitions to Technocracy (+30 Compute, +12% Research Speed)!',
        },
      },
      {
        id: 'human_oversight',
        label: 'Preserve Human Democratic Oversight',
        tooltip: 'Keeps elected leaders in charge while boosting public approval and AGI alignment.',
        effects: {
          stability: 12,
          prestige: 8,
          estateSatisfaction: { commoners: 12, clergy: 14 },
          summary: '+12 Stability, +15 AGI Alignment, preserves democratic oversight!',
        },
      },
    ],
  },
];

function applyGovernmentEvolutionChoice(
  state: GameState,
  countryId: string,
  eventId: string,
  choiceId: string,
): void {
  const country = state.countries[countryId];
  if (!country) return;

  const setGov = (target: GovernmentType) => {
    const def = getGovernmentDef(target);
    country.governmentType = target;
    country.ruler.title = def.rulerTitle;
    if (def.isDemocratic) {
      country.nextElectionYear = state.date.year + Math.max(4, def.electionCycleYears || 4);
      country.approvalRating = clamp((country.approvalRating ?? 55) + 10, 0, 100);
      country.parliamentSeats = country.parliamentSeats ?? { ruling: 54, opposition: 46 };
      if (!country.rulingPartyName) country.rulingPartyName = 'Constitutional Reform Coalition';
    } else if (target === 'technocracy') {
      country.approvalRating = clamp((country.approvalRating ?? 60) + 6, 0, 100);
      country.rulingPartyName = 'National Compute Directorate';
    }
    pushNotification(state, {
      title: `Constitutional Evolution: ${def.name}`,
      body: `${country.name} has evolved into a ${def.name}!`,
      severity: 'good',
      countryId,
    });
  };

  if (eventId === 'evo_enlightenment_constitution') {
    if (choiceId === 'adopt_constitutional_monarchy') setGov('constitutional_monarchy');
    else if (choiceId === 'proclaim_republic') setGov('presidential_republic');
  } else if (eventId === 'evo_industrial_suffrage') {
    if (choiceId === 'enact_universal_suffrage') {
      const cur = country.governmentType ?? 'feudal_monarchy';
      if (cur === 'feudal_monarchy' || cur === 'absolute_monarchy') {
        setGov('constitutional_monarchy');
      } else {
        country.approvalRating = clamp((country.approvalRating ?? 55) + 15, 0, 100);
      }
    }
  } else if (eventId === 'evo_democratic_transition') {
    if (choiceId === 'transition_presidential') setGov('presidential_republic');
    else if (choiceId === 'transition_parliamentary') setGov('parliamentary_republic');
  } else if (eventId === 'evo_ai_technocratic_charter') {
    if (choiceId === 'adopt_technocracy') {
      setGov('technocracy');
      country.spaceCompute = (country.spaceCompute ?? 0) + 30;
    } else if (choiceId === 'human_oversight') {
      country.approvalRating = clamp((country.approvalRating ?? 55) + 12, 0, 100);
      if (state.singularity) {
        state.singularity.alignmentScore = clamp(state.singularity.alignmentScore + 15, -100, 100);
      }
    }
  }
}

// ----------------------------------------------------------------------------
// 5. Event Trigger Engine & Choice Resolver
// ----------------------------------------------------------------------------

function applyEventEffect(
  state: GameState,
  countryId: string,
  effect: EventChoiceEffect,
): void {
  const country = state.countries[countryId];
  if (!country) return;

  const investment = effect.investment;
  if (investment) {
    const loc = state.locations[investment.locationId];
    if (!loc || loc.ownerId !== countryId || loc.controllerId !== countryId) return;
    if (investment.workdays) {
      if (!loc.districtProject) return;
      loc.districtProject.daysLeft = Math.max(1, loc.districtProject.daysLeft - investment.workdays);
    }
    if (investment.development) loc.development = Math.min(100, loc.development + investment.development);
    if (investment.road) {
      loc.roadLevel = Math.min(3, loc.roadLevel + investment.road);
      recomputeCountryProximity(state, country);
    }
    if (investment.literacy) {
      for (const p of loc.pops) p.literacy = Math.min(100, p.literacy + investment.literacy);
      refreshLocationPopSummaries(loc);
    }
  }
  if (effect.treasury) country.treasury += effect.treasury;
  if (effect.stability) country.stability = clamp(country.stability + effect.stability, -100, 100);
  if (effect.legitimacy) country.legitimacy = clamp(country.legitimacy + effect.legitimacy, 0, 100);
  if (effect.prestige) country.prestige = clamp(country.prestige + effect.prestige, -100, 100);
  if (effect.manpower) country.manpower = clamp(country.manpower + effect.manpower, 0, country.maxManpower);
  if (effect.crownPower) country.crownPower = clamp(country.crownPower + effect.crownPower, 0, 100);

  if (effect.estateSatisfaction) {
    for (const [estId, delta] of Object.entries(effect.estateSatisfaction)) {
      const est = country.estates[estId as EstateId];
      if (est && typeof delta === 'number') {
        est.satisfaction = clamp(est.satisfaction + delta, 0, 100);
      }
    }
  }

  if (effect.societalShift) {
    for (const [svId, delta] of Object.entries(effect.societalShift)) {
      const sv = country.societalValues[svId as SocietalValueId];
      if (sv && typeof delta === 'number') {
        sv.value = clamp(sv.value + delta, -100, 100);
        sv.target = clamp(sv.target + delta * 0.5, -100, 100);
      }
    }
  }

  if (effect.relationChange) {
    const targetId = effect.relationChange.countryId;
    if (targetId && state.countries[targetId]) {
      country.relations[targetId] = clamp((country.relations[targetId] ?? 0) + effect.relationChange.delta, -200, 200);
      state.countries[targetId]!.relations[countryId] = clamp(
        (state.countries[targetId]!.relations[countryId] ?? 0) + effect.relationChange.delta,
        -200,
        200,
      );
    } else {
      // Shift relations with all neighbors
      for (const other of Object.values(state.countries)) {
        if (other.id !== countryId) {
          other.relations[countryId] = clamp(
            (other.relations[countryId] ?? 0) + Math.round(effect.relationChange.delta * 0.5),
            -200,
            200,
          );
        }
      }
    }
  }

  if (effect.popGrowthDelta) {
    const cap = state.locations[country.capitalLocationId];
    if (cap) {
      for (const pop of cap.pops) {
        const change = Math.round(pop.size * effect.popGrowthDelta);
        pop.size = Math.max(20, pop.size + change);
      }
      cap.totalPopulation = cap.pops.reduce((s, p) => s + p.size, 0);
    }
  }

  if (effect.diseaseDelta) {
    for (const loc of getOwnedLocations(state, countryId)) {
      if (loc.diseaseIntensity > 0 || effect.diseaseDelta > 0) {
        loc.diseaseIntensity = clamp(loc.diseaseIntensity + effect.diseaseDelta, 0, 100);
      }
    }
  }

  if (effect.modifier) {
    country.modifiers.push({
      ...effect.modifier,
      id: makeId(state, 'emod'),
    });
  }
}

export function resolveEvent(
  state: GameState,
  countryId: string,
  instanceId: string,
  choiceId: string,
): SystemCommandResult {
  const idx = state.activeEvents.findIndex(
    (e) => e.instanceId === instanceId && e.countryId === countryId,
  );
  if (idx === -1) return { ok: false, message: 'Active event not found.' };

  const active = state.activeEvents[idx]!;
  const choice = active.choices.find((c) => c.id === choiceId) ?? active.choices[0];
  if (!choice) {
    state.activeEvents.splice(idx, 1);
    return { ok: true, message: 'Event dismissed.' };
  }

  applyEventEffect(state, countryId, choice.effects);
  applyGovernmentEvolutionChoice(state, countryId, active.eventId, choice.id);
  state.activeEvents.splice(idx, 1);

  return {
    ok: true,
    message: `${active.title}: ${choice.effects.summary}`,
    soundHint: 'click',
  };
}

function tryTriggerPlayerEvent(state: GameState): SoundHint | undefined {
  const playerId = state.playerCountryId;
  const player = state.countries[playerId];
  if (!player) return undefined;

  const pendingForPlayer = state.activeEvents.filter((e) => e.countryId === playerId).length;
  if (pendingForPlayer >= 2) return undefined;

  // ~13% chance per month (~1.5 charming events per year)
  const hearing = budgetHearing(state);
  if (!hearing && nextRandom(state) > 0.13) return undefined;
  const relevant = domesticEventFilter(state);

  const playerGov = player.governmentType ?? 'feudal_monarchy';
  const playerGovDef = getGovernmentDef(playerGov);
  const allEvents: EventDef[] = hearing ? [hearing] : [...state.events, ...CONSTITUTIONAL_EVOLUTION_EVENTS, ...regionalEvents(state)];

  const MEDIEVAL_EVENT_RE =
    /\b(feudal|knight|guild|monastery|baron|serf|crusade|joust|alchemist|inquisit|heretic|tournament|royal marriage|vassalage|plague doctor|flagellant)\b/i;

  const eligible: EventDef[] = allEvents.filter((ev) => {
    if (state.date.year >= 1995 && (ev.minYear ?? 0) < 1990 && !ev.id.startsWith('evo_') &&
        ev.id !== 'evt_atom_moon_landing') return false;
    if (!relevant(ev.id) || state.activeEvents.some(e => e.eventId === ev.id && e.countryId === playerId)) return false;
    if ((player.eventReadyDay?.[ev.id] ?? 0) > state.dayCount) return false;
    if (ev.oncePerGame && state.firedEventIds.includes(ev.id)) return false;
    if (ev.minYear !== undefined && state.date.year < ev.minYear) return false;
    if (ev.maxYear !== undefined && state.date.year > ev.maxYear) return false;
    if (ev.countryIds && ev.countryIds.length > 0 && !ev.countryIds.includes(playerId)) return false;
    if (ev.situationId && !state.situations[ev.situationId]?.active) return false;
    // Prevent medieval flavor events without maxYear from firing in modern 1900+ eras
    if (
      state.date.year >= 1900 &&
      (ev.minYear === undefined || ev.minYear < 1850) &&
      ev.maxYear === undefined &&
      MEDIEVAL_EVENT_RE.test(`${ev.title} ${ev.description}`)
    ) {
      return false;
    }
    // Contextual regime guards for Constitutional Evolution events
    if (ev.id === 'evo_magna_carta' && playerGov !== 'feudal_monarchy') return false;
    if (
      ev.id === 'evo_enlightenment_constitution' &&
      playerGov !== 'feudal_monarchy' &&
      playerGov !== 'absolute_monarchy'
    ) {
      return false;
    }
    if (ev.id === 'evo_democratic_transition' && playerGovDef.isDemocratic) return false;
    if (ev.id === 'evo_ai_technocratic_charter' && playerGov === 'technocracy') return false;
    return true;
  });

  if (eligible.length === 0) return undefined;

  const totalWeight = eligible.reduce((s, e) => s + Math.max(1, e.weight), 0);
  let roll = nextRandom(state) * totalWeight;
  let picked = eligible[0]!;
  for (const ev of eligible) {
    roll -= Math.max(1, ev.weight);
    if (roll <= 0) {
      picked = ev;
      break;
    }
  }

  if (picked.oncePerGame) {
    state.firedEventIds.push(picked.id);
  } else if (state.date.year >= 1995) {
    (player.eventReadyDay ??= {})[picked.id] = state.dayCount + 3 * 365;
  }

  const active: ActiveEvent = {
    instanceId: makeId(state, 'evt'),
    eventId: picked.id,
    countryId: playerId,
    title: picked.title,
    description: picked.description,
    category: picked.category,
    icon: picked.icon,
    date: { ...state.date },
    portraitSeed: player.ruler.portraitSeed,
    choices: picked.choices,
  };
  state.activeEvents.push(active);
  return 'event';
}

// ----------------------------------------------------------------------------
// Public Tick & Command Handler
// ----------------------------------------------------------------------------

export function tickSituationsMonthly(state: GameState): SoundHint | undefined {
  let soundHint: SoundHint | undefined;

  if (state.situations.black_death) {
    const bdSound = tickBlackDeath(state, state.situations.black_death);
    if (bdSound) soundHint = bdSound;
  }
  if (state.situations.hundred_years_war) {
    tickHundredYearsWar(state, state.situations.hundred_years_war);
  }
  if (state.situations.rise_of_turks) {
    tickRiseOfTurks(state, state.situations.rise_of_turks);
  }
  if (state.situations.western_schism) {
    tickTimedGeopoliticalSituation(state, state.situations.western_schism, 1418);
  }
  if (state.situations.italian_wars) {
    tickTimedGeopoliticalSituation(state, state.situations.italian_wars, 1559);
  }
  if (state.situations.reformation) {
    tickTimedGeopoliticalSituation(state, state.situations.reformation, 1648, () => {
      // Seed Protestant fervor in a few Central European locations if Protestant religion exists
      if (state.religions['protestant']) {
        const hre = Object.values(state.ios).find((io) => io.type === 'hre');
        const candidates = (hre?.memberIds ?? []).slice(0, 4);
        for (const cId of candidates) {
          const cap = state.locations[state.countries[cId]?.capitalLocationId ?? ''];
          if (cap) {
            for (const pop of cap.pops) {
              if (nextRandom(state) < 0.6) pop.religionId = 'protestant';
            }
            cap.dominantReligionId = 'protestant';
          }
        }
      }
    });
  }

  const evtSound = tryTriggerPlayerEvent(state);
  if (evtSound) soundHint = evtSound;

  return soundHint;
}

export function handleSituationsCommand(
  state: GameState,
  countryId: string,
  cmd: SimCommand,
): SystemCommandResult | null {
  switch (cmd.type) {
    case 'SITUATION_ACTION':
      return performSituationAction(state, countryId, cmd.situationId, cmd.actionId);
    case 'RESOLVE_EVENT':
      return resolveEvent(state, countryId, cmd.instanceId, cmd.choiceId);
    default:
      return null;
  }
}

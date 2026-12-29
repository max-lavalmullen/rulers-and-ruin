// ============================================================================
// EU5 Institutions, Age Progression & Advance Research Trees
// ============================================================================

import { reliability, type Capacity, institutionCoverage, institutionCost, nationalCapacity, RACE_MILESTONES, researchBarrier, siteCapacity } from '../../shared/strategy';
import { AGES } from '../../shared/constants';
import type {
  AdvanceDef,
  AgeFocus,
  AgeId,
  GameState,
  InstitutionDef,
  Location,
} from '../../shared/types';
import type { SimCommand } from '../../shared/protocol';
import {
  buildLocationsByCountry,
  clamp,
  getCountryModifierSum,
  getOwnedLocations,
  pushNotification,
  type SoundHint,
  type SystemCommandResult,
} from './utils';

const AGE_ORDER: AgeId[] = AGES.map((a) => a.id);

export function getAgeIndex(ageId: AgeId): number {
  const idx = AGE_ORDER.indexOf(ageId);
  return idx >= 0 ? idx : 0;
}

// ----------------------------------------------------------------------------
// Age Progression
// ----------------------------------------------------------------------------

function checkAgeProgression(state: GameState): SoundHint | undefined {
  const curIdx = getAgeIndex(state.currentAge);
  const nextAge = AGES[curIdx + 1];
  if (nextAge && state.date.year >= nextAge.startYear) {
    state.currentAge = nextAge.id;
    pushNotification(state, {
      title: `A New Era Dawns: ${nextAge.name}`,
      body: nextAge.description,
      severity: 'good',
    });
    return 'advance';
  }
  return undefined;
}

// ----------------------------------------------------------------------------
// Dynamic Institution Spawning & Geographic Spread
// ----------------------------------------------------------------------------

function pickInstitutionOrigin(state: GameState, inst: InstitutionDef): Location | null {
  if (inst.originLocationId && state.locations[inst.originLocationId]) {
    return state.locations[inst.originLocationId]!;
  }

  const landLocs = Object.values(state.locations).filter((l) => !l.isSea && l.ownerId);
  if (landLocs.length === 0) return null;

  // Heuristic regional match by institution id
  const id = inst.id.toLowerCase();
  const scored = landLocs.map((loc) => {
    let score = loc.development * 2 + loc.literacy * 1.5 + loc.prosperity * 0.4;
    if (loc.isMarketCenter) score += 25;
    if (loc.isCapital) score += 12;

    const name = `${loc.id} ${loc.name} ${loc.regionId} ${loc.areaId}`.toLowerCase();
    if ((id.includes('renaissance') || id.includes('banking')) && (name.includes('ital') || name.includes('floren') || name.includes('venic') || name.includes('genoa') || name.includes('milan'))) {
      score += 80;
    } else if (id.includes('printing') && (name.includes('germ') || name.includes('hre') || name.includes('rhin') || name.includes('mainz') || name.includes('prague'))) {
      score += 80;
    } else if ((id.includes('new_world') || id.includes('discovery')) && loc.isCoastal && (name.includes('iber') || name.includes('lisbo') || name.includes('sevil') || name.includes('eng') || name.includes('fran'))) {
      score += 75;
    } else if (id.includes('global_trade') && loc.isCoastal && loc.isMarketCenter) {
      score += 75;
    } else if (id.includes('enlightenment') && loc.literacy >= 25) {
      score += 50;
    }
    return { loc, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.loc ?? null;
}

function tickInstitutionsMonthly(state: GameState): SoundHint | undefined {
  let soundHint: SoundHint | undefined;

  // 1. Spawn newly eligible institutions
  for (const inst of Object.values(state.institutions)) {
    if (state.spawnedInstitutionIds.includes(inst.id)) continue;
    if (state.date.year < inst.spawnYear) continue;

    const origin = pickInstitutionOrigin(state, inst);
    if (!origin) continue;

    origin.institutions[inst.id] = 100;
    // Also seed immediate neighbors lightly
    for (const adjId of origin.adjacentIds) {
      const adj = state.locations[adjId];
      if (adj && !adj.isSea) {
        adj.institutions[inst.id] = Math.max(adj.institutions[inst.id] ?? 0, 25);
      }
    }
    state.spawnedInstitutionIds.push(inst.id);

    pushNotification(state, {
      title: `Institution Spawned: ${inst.name}`,
      body: `${inst.name} has emerged in ${origin.name} and begun spreading along trade routes!`,
      severity: 'good',
      locationId: origin.id,
      countryId: origin.ownerId ?? undefined,
    });
    soundHint = 'advance';
  }

  if (state.spawnedInstitutionIds.length === 0) return soundHint;

  // 2. Geographic spread across bordering locations, shared Markets, and sea lanes
  // Precompute market center institution presence for O(1) lookup
  const marketPresence: Record<string, Record<string, number>> = {};
  for (const m of Object.values(state.markets)) {
    const center = state.locations[m.centerLocationId];
    if (center) {
      marketPresence[m.id] = center.institutions;
    }
  }

  for (const loc of Object.values(state.locations)) {
    if (loc.isSea || !loc.ownerId) continue;

    for (const instId of state.spawnedInstitutionIds) {
      const cur = loc.institutions[instId] ?? 0;
      if (cur >= 100) continue;

      let growth = 0;

      // Connected labs can adopt new knowledge without a land border to the origin.
      if (state.date.year >= 1995 && loc.controllerId === loc.ownerId &&
          state.countries[loc.ownerId]?.researchedAdvanceIds.includes('global_fiber_net')) {
        growth += Math.min(2, siteCapacity(loc).labs * 0.8);
      }

      // Neighboring land locations with >= 50 presence
      let presentNeighbors = 0;
      for (const adjId of loc.adjacentIds) {
        const adj = state.locations[adjId];
        if (adj && !adj.isSea && (adj.institutions[instId] ?? 0) >= 50) {
          presentNeighbors++;
        }
      }
      if (presentNeighbors > 0) {
        growth += Math.min(4.5, 1.8 + presentNeighbors * 0.85);
      }

      // Market hub spread via trade
      const mInst = marketPresence[loc.marketId]?.[instId] ?? 0;
      if (mInst >= 50) {
        growth += (1.2 + (loc.marketAccess / 100) * 1.8);
      }

      // Maritime spread across coastal hubs
      if (loc.isCoastal && growth < 1.5) {
        for (const seaId of loc.seaAdjacentIds) {
          const sea = state.locations[seaId];
          if (!sea) continue;
          const coastalPresent = sea.adjacentIds.some(
            (id) => (state.locations[id]?.institutions[instId] ?? 0) >= 60,
          );
          if (coastalPresent) {
            growth += 1.4;
            break;
          }
        }
      }

      // Local literacy & prosperity boost
      if (growth > 0) {
        growth *= 1 + loc.literacy / 120 + loc.development / 150;
        loc.institutions[instId] = clamp(cur + growth, 0, 100);
      }
    }
  }

  return soundHint;
}

export function getInstitutionCoverage(
  state: GameState,
  countryId: string,
  institutionId: string,
): number {
  const owned = getOwnedLocations(state, countryId);
  return institutionCoverage(owned, institutionId);
}

export function getInstitutionEmbraceCost(
  state: GameState,
  countryId: string,
  institutionId: string,
): number {
  const coverage = getInstitutionCoverage(state, countryId, institutionId);
  const ownedCount = Math.max(1, getOwnedLocations(state, countryId).length);
  return institutionCost(coverage, ownedCount);
}

export function embraceInstitution(
  state: GameState,
  countryId: string,
  institutionId: string,
): SystemCommandResult {
  const country = state.countries[countryId];
  const inst = state.institutions[institutionId];
  if (!country || !inst) return { ok: false, message: 'Institution not found.' };
  if (!state.spawnedInstitutionIds.includes(institutionId)) {
    return { ok: false, message: `${inst.name} has not spawned yet.` };
  }
  if (country.embracedInstitutionIds.includes(institutionId)) {
    return { ok: false, message: `Already embraced ${inst.name}.` };
  }

  const coverage = getInstitutionCoverage(state, countryId, institutionId);
  if (coverage < 0.2) {
    return {
      ok: false,
      message: `${inst.name} must spread to at least 20% of your population (currently ${Math.round(coverage * 100)}%).`,
    };
  }

  const cost = getInstitutionEmbraceCost(state, countryId, institutionId);
  if (country.treasury < cost) {
    return { ok: false, message: `Need ${cost} ducats to embrace ${inst.name}.` };
  }

  country.treasury -= cost;
  country.embracedInstitutionIds.push(institutionId);
  country.prestige = clamp(country.prestige + 10, -100, 100);

  if (countryId === state.playerCountryId) {
    pushNotification(state, {
      title: `Embraced ${inst.name}!`,
      body: `${country.name} has adopted the practices of ${inst.name}, unlocking new Advances.`,
      severity: 'good',
      countryId,
    });
  }

  return { ok: true, message: `Embraced ${inst.name} for ${cost} ducats!`, soundHint: 'advance' };
}

// ----------------------------------------------------------------------------
// Advances Research & Age Focus
// ----------------------------------------------------------------------------

export function canResearchAdvance(
  state: GameState,
  countryId: string,
  adv: AdvanceDef,
  capacity?: Capacity,
): { ok: boolean; reason?: string } {
  const country = state.countries[countryId];
  if (!country) return { ok: false, reason: 'Country not found.' };
  if (country.researchedAdvanceIds.includes(adv.id)) {
    return { ok: false, reason: 'Already researched.' };
  }
  if (getAgeIndex(adv.ageId) > getAgeIndex(state.currentAge)) {
    return { ok: false, reason: `Requires the ${adv.ageId} age.` };
  }
  for (const pre of adv.prerequisites) {
    if (!country.researchedAdvanceIds.includes(pre)) {
      const preName = state.advances[pre]?.name ?? pre;
      return { ok: false, reason: `Requires prerequisite: ${preName}.` };
    }
  }
  if (adv.requiredInstitutionId && !country.embracedInstitutionIds.includes(adv.requiredInstitutionId)) {
    const instName = state.institutions[adv.requiredInstitutionId]?.name ?? adv.requiredInstitutionId;
    return { ok: false, reason: `Requires embracing ${instName}.` };
  }
  if (adv.ageId === 'information' || adv.ageId === 'stellar') {
    const reason = researchBarrier(adv.id, capacity ?? nationalCapacity(state.locations, countryId));
    if (reason) return { ok: false, reason };
  }
  return { ok: true };
}

export function setAgeFocus(
  state: GameState,
  countryId: string,
  focus: AgeFocus,
): SystemCommandResult {
  const country = state.countries[countryId];
  if (!country) return { ok: false, message: 'Country not found.' };
  country.ageFocus = focus;
  return { ok: true, message: `Age Focus set to ${focus.toUpperCase()}.`, soundHint: 'click' };
}

export function selectResearch(
  state: GameState,
  countryId: string,
  advanceId: string,
): SystemCommandResult {
  const country = state.countries[countryId];
  const adv = state.advances[advanceId];
  if (!country || !adv) return { ok: false, message: 'Advance not found.' };

  const check = canResearchAdvance(state, countryId, adv);
  if (!check.ok) return { ok: false, message: check.reason };

  if (country.activeResearchId !== advanceId) {
    country.activeResearchId = advanceId;
    // Preserve partial progress proportionally if switching mid-stream
    country.researchProgress = Math.min(country.researchProgress, 20);
  }
  return { ok: true, message: `Now researching ${adv.name}.`, soundHint: 'click' };
}

export function tickAdvancesMonthly(state: GameState): SoundHint | undefined {
  let soundHint = checkAgeProgression(state);
  const instSound = tickInstitutionsMonthly(state);
  if (instSound) soundHint = instSound;

  return progressResearch(state, true) ?? soundHint;
}

// Recalculate projections on the opening day and when the player changes focus.
// Only the monthly tick may award points or complete advances.
export function progressResearch(state: GameState, advance = false): SoundHint | undefined {
  let soundHint: SoundHint | undefined;
  const sites = state.date.year >= 1995 ? buildLocationsByCountry(state) : null;
  for (const country of Object.values(state.countries)) {
    const adv = country.activeResearchId ? state.advances[country.activeResearchId] : null;

    // Calculate literacy-powered monthly research points
    const unembraced = state.spawnedInstitutionIds.filter(
      (id) => !country.embracedInstitutionIds.includes(id),
    ).length;
    const instPenalty = Math.max(0.45, 1 - unembraced * 0.14);
    const speedMod = 1 + getCountryModifierSum(state, country.id, 'researchSpeed');

    const trackSkill = adv
      ? adv.track === 'admin'
        ? country.ruler.admin
        : adv.track === 'diplo'
          ? country.ruler.diplo
          : country.ruler.mil
      : (country.ruler.admin + country.ruler.diplo + country.ruler.mil) / 3;

    const focusBonus = adv && adv.track === country.ageFocus ? 1.25 : 1.0;

    // Diminishing returns on multiple sites. A single region can still compete.
    const cap = sites ? nationalCapacity(sites.get(country.id) ?? [], country.id) : undefined;
    const points = cap ? cap.labs + cap.online * 2 + cap.campuses * 2 : 0;
    const network = state.date.year < 1995 ? 1 :
      (0.46 + Math.min(0.54, Math.sqrt(points) * 0.13)) *
      (country.priority === 'science' ? 1.35 : 1) * reliability(country);
    const rawRate =
      (2.2 + country.averageLiteracy * 0.12 + trackSkill * 0.03) *
      speedMod *
      focusBonus *
      instPenalty * network;
    country.monthlyResearchRate = Number(rawRate.toFixed(2));

    if (!adv) continue;
    if (!canResearchAdvance(state, country.id, adv, cap).ok) {
      country.monthlyResearchRate = 0;
      continue;
    }

    if (!advance) continue;
    const progressGain = (rawRate / Math.max(60, adv.cost)) * 100;
    country.researchProgress = clamp(country.researchProgress + progressGain, 0, 100);

    if (country.researchProgress >= 100) {
      if (RACE_MILESTONES.includes(adv.id) &&
          !Object.values(state.countries).some(c => c.researchedAdvanceIds.includes(adv.id))) {
        (country.firstAdvances ??= []).push(adv.id);
        country.prestige = clamp(country.prestige + 12, -100, 100);
        country.stability = clamp(country.stability + 6, -100, 100);
        pushNotification(state, {
          title: 'World first · ' + adv.name,
          body: country.name + ' leads the field, gaining 12 prestige and 6 stability.',
          severity: country.id === state.playerCountryId ? 'good' : 'info',
        });
      }
      country.researchedAdvanceIds.push(adv.id);
      country.activeResearchId = null;
      country.researchProgress = 0;
      country.prestige = clamp(country.prestige + 4, -100, 100);

      if (country.id === state.playerCountryId) {
        pushNotification(state, {
          title: `Advance Unlocked: ${adv.name}`,
          body: adv.description,
          severity: 'good',
          countryId: country.id,
        });
        soundHint = 'advance';
      }
    }
  }
  return soundHint;
}

export function handleAdvancesCommand(
  state: GameState,
  countryId: string,
  cmd: SimCommand,
): SystemCommandResult | null {
  switch (cmd.type) {
    case 'SET_AGE_FOCUS':
      return setAgeFocus(state, countryId, cmd.focus);
    case 'SELECT_RESEARCH':
      return selectResearch(state, countryId, cmd.advanceId);
    case 'EMBRACE_INSTITUTION':
      return embraceInstitution(state, countryId, cmd.institutionId);
    default:
      return null;
  }
}

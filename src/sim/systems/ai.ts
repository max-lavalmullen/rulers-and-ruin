// ============================================================================
// EU5 Lightweight Grand Strategy AI (45+ nations)
// Monthly decision cycle covering:
// - Research selection & Institution embracement
// - Estate tax balancing & Economic construction
// - Diplomacy (Allies, Relations, CB Fabrication)
// - Opportunistic War Declarations
// - Wartime Levy Raising, Regular Recruitment, Army Marching/Sieging & Naval Patrols
// - Sensible Peace Treaties
// ============================================================================

import type { Country, GameState, Location, PeaceTreatyProposal } from '../../shared/types';
import {
  canResearchAdvance,
  embraceInstitution,
  getInstitutionCoverage,
  getInstitutionEmbraceCost,
  selectResearch,
} from './advances';
import {
  calculateOpinion,
  declareWar,
  evaluatePeaceTreaty,
  hasActiveTruce,
  performDiplomacyAction,
  proposePeace,
} from './diplomacy';
import {
  disbandLevies,
  mergeArmiesAtLocation,
  orderMoveArmy,
  raiseLevies,
  recruitRegular,
} from './military';
import {
  areAtWar,
  clamp,
  dateToMonthIndex,
  getArmyStrength,
  getCountryWars,
  getDistanceSq,
  getOwnedLocations,
  makeId,
  nextRandom,
} from './utils';

function getCountryFieldStrength(state: GameState, countryId: string): number {
  let str = 0;
  for (const a of Object.values(state.armies)) {
    if (a.ownerId === countryId) str += getArmyStrength(a);
  }
  return str;
}

function getCountryPotentialStrength(state: GameState, countryId: string): number {
  const c = state.countries[countryId];
  if (!c) return 0;
  return getCountryFieldStrength(state, countryId) + c.availableLevies * 0.85;
}

// ----------------------------------------------------------------------------
// 1. Research & Institutions
// ----------------------------------------------------------------------------

function aiManageResearch(state: GameState, country: Country): void {
  // Embrace ready institutions
  for (const instId of state.spawnedInstitutionIds) {
    if (country.embracedInstitutionIds.includes(instId)) continue;
    if (getInstitutionCoverage(state, country.id, instId) >= 0.25) {
      const cost = getInstitutionEmbraceCost(state, country.id, instId);
      if (country.treasury >= cost + 35) {
        embraceInstitution(state, country.id, instId);
        break;
      }
    }
  }

  // Pick next advance if idle
  if (!country.activeResearchId) {
    const available = Object.values(state.advances).filter(
      (adv) => canResearchAdvance(state, country.id, adv).ok,
    );
    if (available.length > 0) {
      // Prefer advances matching country.ageFocus
      const focused = available.filter((a) => a.track === country.ageFocus);
      const pool = focused.length > 0 ? focused : available;
      pool.sort((a, b) => a.cost - b.cost);
      selectResearch(state, country.id, pool[0]!.id);
    }
  }
}

// ----------------------------------------------------------------------------
// 2. Economy, Estate Tax Balancing & Construction
// ----------------------------------------------------------------------------

function aiManageEconomy(state: GameState, country: Country, owned: Location[]): void {
  // Balance estate taxes to keep satisfaction healthy (45..70)
  for (const est of Object.values(country.estates)) {
    if (est.id === 'crown') continue;
    if (est.satisfaction < 40 && est.taxRate > 0.1) {
      est.taxRate = clamp(Number((est.taxRate - 0.05).toFixed(2)), 0.05, 0.5);
    } else if (est.satisfaction > 72 && country.monthlyBalance.netBalance < 2 && est.taxRate < 0.4) {
      est.taxRate = clamp(Number((est.taxRate + 0.05).toFixed(2)), 0.05, 0.5);
    }
  }

  // Build economy / granaries when treasury is comfortable
  if (country.treasury < 150 || owned.length === 0) return;

  const targetLoc =
    owned.find((l) => l.isCapital && l.constructionQueue.length === 0) ??
    owned.find((l) => l.constructionQueue.length === 0);
  if (!targetLoc) return;

  const buildingDefs = Object.values(state.buildings).filter((b) => {
    if (b.coastalOnly && !targetLoc.isCoastal) return false;
    if (b.requiredAdvanceId && !country.researchedAdvanceIds.includes(b.requiredAdvanceId)) {
      return false;
    }
    const existing = targetLoc.buildings.find((inst) => inst.buildingId === b.id);
    if (existing && existing.level >= b.maxLevel) return false;
    return b.cost <= country.treasury - 65;
  });

  if (buildingDefs.length === 0) return;

  // Prefer granary if food is low, else marketplace/guild/workshop/university
  const needFood = targetLoc.foodProduction < targetLoc.foodConsumption;
  const preferred =
    (needFood ? buildingDefs.find((b) => b.modifiers.foodCapacity || b.modifiers.foodProduction) : null) ??
    buildingDefs.find((b) => b.category === 'economy' || b.category === 'production') ??
    buildingDefs[0]!;

  country.treasury -= preferred.cost;
  targetLoc.constructionQueue.push({
    id: makeId(state, 'con'),
    buildingId: preferred.id,
    locationId: targetLoc.id,
    daysRemaining: preferred.buildDays,
    totalDays: preferred.buildDays,
    costPaid: preferred.cost,
  });
}

// ----------------------------------------------------------------------------
// 3. Diplomacy & Opportunistic War Declarations
// ----------------------------------------------------------------------------

function aiManageDiplomacy(state: GameState, country: Country, owned: Location[]): void {
  if (country.diplomats < 1 || owned.length === 0) return;

  // Collect bordering neighbors
  const neighborIds = new Set<string>();
  for (const loc of owned) {
    for (const adjId of loc.adjacentIds) {
      const adj = state.locations[adjId];
      if (adj && !adj.isSea && adj.ownerId && adj.ownerId !== country.id) {
        neighborIds.add(adj.ownerId);
      }
    }
  }

  // Seek alliances if under 2 allies
  if (country.allies.length < 2) {
    for (const other of Object.values(state.countries)) {
      if (
        other.id === country.id ||
        other.id === state.playerCountryId ||
        country.allies.includes(other.id) ||
        country.rivals.includes(other.id) ||
        areAtWar(state, country.id, other.id)
      ) {
        continue;
      }
      if (other.religionId !== country.religionId) continue;
      const op = calculateOpinion(state, other.id, country.id);
      if (op >= 25 && other.allies.length < 4) {
        const res = performDiplomacyAction(state, country.id, other.id, 'ally');
        if (res.ok) return;
      } else if (op >= 5 && op < 25 && nextRandom(state) < 0.2) {
        performDiplomacyAction(state, country.id, other.id, 'improve_relations');
        return;
      }
    }
  }

  // Fabricate CB on a bordering non-ally neighbor if we have none
  if (country.casusBellis.length === 0 && neighborIds.size > 0 && country.treasury >= 80) {
    const candidate = Array.from(neighborIds).find(
      (id) =>
        !country.allies.includes(id) &&
        !country.subjects.includes(id) &&
        country.overlordId !== id &&
        !areAtWar(state, country.id, id),
    );
    if (candidate) {
      performDiplomacyAction(state, country.id, candidate, 'fabricate_cb');
      return;
    }
  }

  // Opportunistic War Declaration (keep global war count lively but reasonable)
  const activeWars = getCountryWars(state, country.id);
  const totalGlobalWars = Object.keys(state.wars).length;
  if (
    activeWars.length === 0 &&
    totalGlobalWars < 7 &&
    country.stability >= -10 &&
    country.warExhaustion < 4 &&
    !country.overlordId &&
    nextRandom(state) < 0.14
  ) {
    const myPower = getCountryPotentialStrength(state, country.id);
    if (myPower < 1500) return;

    for (const cb of country.casusBellis) {
      const targetId = cb.targetCountryId;
      const target = state.countries[targetId];
      if (!target || target.overlordId === country.id) continue;
      if (country.allies.includes(targetId) || hasActiveTruce(state, country.id, targetId)) continue;
      if (!neighborIds.has(targetId)) continue;

      let enemyPower = getCountryPotentialStrength(state, targetId);
      for (const aId of target.allies) {
        enemyPower += getCountryPotentialStrength(state, aId) * 0.65;
      }

      if (myPower >= enemyPower * 1.3) {
        declareWar(state, country.id, targetId, cb.type, cb.targetLocationId, true);
        return;
      }
    }
  }
}

// ----------------------------------------------------------------------------
// 4. Wartime Military Execution & Peace Treaties
// ----------------------------------------------------------------------------

function aiManageMilitary(state: GameState, country: Country, owned: Location[]): void {
  const wars = getCountryWars(state, country.id);

  // At peace: disband levies & maintain modest standing core
  if (wars.length === 0) {
    const hasLevies = Object.values(state.armies).some(
      (a) => a.ownerId === country.id && a.regiments.some((r) => r.category === 'levy'),
    );
    if (hasLevies) {
      disbandLevies(state, country.id);
    }

    // Recruit a standing regular if rich & low standing force
    if (
      country.treasury > 140 &&
      country.manpower >= 600 &&
      getCountryFieldStrength(state, country.id) < Math.min(4000, owned.length * 450)
    ) {
      const cap = state.locations[country.capitalLocationId];
      if (cap && cap.controllerId === country.id) {
        recruitRegular(state, country.id, cap.id, 'infantry');
      }
    }
    return;
  }

  // At war: raise levies if available
  if (country.availableLevies >= 600) {
    raiseLevies(state, country.id);
  }

  // Recruit reinforcements if treasury/manpower allow
  if (country.treasury > 90 && country.manpower >= 500) {
    const cap = state.locations[country.capitalLocationId];
    if (cap && cap.controllerId === country.id) {
      recruitRegular(state, country.id, cap.id, 'infantry');
    }
  }

  // Gather hostile countries
  const enemies = new Set<string>();
  const warGoals: string[] = [];
  for (const w of wars) {
    const isAtk = w.attackers.includes(country.id);
    for (const e of isAtk ? w.defenders : w.attackers) enemies.add(e);
    if (w.warGoalLocationId) warGoals.push(w.warGoalLocationId);
  }

  // Merge armies stacked in same location first
  const myArmies = Object.values(state.armies).filter(
    (a) => a.ownerId === country.id && !a.inBattleId && !a.isRetreating,
  );
  const byLoc = new Map<string, number>();
  for (const a of myArmies) {
    byLoc.set(a.locationId, (byLoc.get(a.locationId) ?? 0) + 1);
  }
  for (const [locId, count] of byLoc.entries()) {
    if (count > 1) mergeArmiesAtLocation(state, country.id, locId);
  }

  // Direct idle armies toward war goal, occupied home land, or nearest enemy location
  const activeArmies = Object.values(state.armies).filter(
    (a) =>
      a.ownerId === country.id &&
      !a.inBattleId &&
      !a.isRetreating &&
      !a.siegingLocationId &&
      a.targetPath.length === 0,
  );

  for (const army of activeArmies) {
    const curLoc = state.locations[army.locationId];
    if (!curLoc) continue;

    // 1. Liberate own occupied territory first
    const occupiedHome = owned.find((l) => l.controllerId && enemies.has(l.controllerId));
    if (occupiedHome) {
      orderMoveArmy(state, country.id, army.id, occupiedHome.id);
      continue;
    }

    // 2. Capture war goal if still enemy-controlled
    const targetGoalId = warGoals.find((id) => {
      const l = state.locations[id];
      return l && l.controllerId && enemies.has(l.controllerId);
    });
    if (targetGoalId) {
      const res = orderMoveArmy(state, country.id, army.id, targetGoalId);
      if (res.ok) continue;
    }

    // 3. Nearest enemy-controlled land location
    let bestLoc: Location | null = null;
    let bestDist = Infinity;
    for (const loc of Object.values(state.locations)) {
      if (loc.isSea || !loc.controllerId || !enemies.has(loc.controllerId)) continue;
      const d = getDistanceSq(curLoc, loc);
      if (d < bestDist) {
        bestDist = d;
        bestLoc = loc;
      }
    }
    if (bestLoc) {
      orderMoveArmy(state, country.id, army.id, bestLoc.id);
    }
  }
}

function aiManagePeace(state: GameState, country: Country): void {
  const wars = Object.values(state.wars).filter(
    (w) => w.attackerLeaderId === country.id || w.defenderLeaderId === country.id,
  );

  for (const war of wars) {
    const isAtk = war.attackerLeaderId === country.id;
    const enemyLeaderId = isAtk ? war.defenderLeaderId : war.attackerLeaderId;

    // Let human player negotiate their own peace unless total collapse (-95)
    if (enemyLeaderId === state.playerCountryId && (isAtk ? war.warScore : -war.warScore) < 95) {
      continue;
    }

    const myScore = isAtk ? war.warScore : -war.warScore;
    const monthsAtWar =
      dateToMonthIndex(state.date.year, state.date.month) -
      dateToMonthIndex(war.startDate.year, war.startDate.month);

    if (myScore < 22 && !(monthsAtWar >= 36 && myScore >= 0)) continue;

    // Pick occupied enemy locations to demand
    const occupiedEnemy = Object.values(state.locations).filter(
      (l) => !l.isSea && l.ownerId === enemyLeaderId && l.controllerId === country.id,
    );

    const cede: string[] = [];
    for (const loc of occupiedEnemy.slice(0, 3)) {
      const testProp: PeaceTreatyProposal = {
        warId: war.id,
        proposerId: country.id,
        targetId: enemyLeaderId,
        cedeLocationIds: [...cede, loc.id],
        ducats: 0,
        warReparations: false,
        humiliate: false,
        forceVassalize: false,
        releaseCountryIds: [],
      };
      const evalRes = evaluatePeaceTreaty(state, testProp);
      if (evalRes.willAccept && evalRes.warScoreCost <= 90) {
        cede.push(loc.id);
      }
    }

    const proposal: PeaceTreatyProposal = {
      warId: war.id,
      proposerId: country.id,
      targetId: enemyLeaderId,
      cedeLocationIds: cede,
      ducats: myScore >= 25 ? Math.min(120, Math.round(myScore * 2)) : 0,
      warReparations: myScore >= 40 && cede.length === 0,
      humiliate: false,
      forceVassalize: false,
      releaseCountryIds: [],
    };

    if (evaluatePeaceTreaty(state, proposal).willAccept) {
      proposePeace(state, country.id, proposal);
    }
  }
}

// ----------------------------------------------------------------------------
// Monthly AI Tick
// ----------------------------------------------------------------------------

export function tickAIMonthly(state: GameState): void {
  const countries = Object.values(state.countries);
  const monthIdx = state.date.month;

  for (let i = 0; i < countries.length; i++) {
    const country = countries[i]!;
    if (!country.isAI || country.id === state.playerCountryId) continue;

    const owned = getOwnedLocations(state, country.id);
    if (owned.length === 0) continue;

    // Military & peace run every month for responsive warfare
    aiManageMilitary(state, country, owned);
    aiManagePeace(state, country);

    // Economy, research & diplomacy staggered across a 3-month cadence for snappy speed
    if ((i + monthIdx) % 3 === 0) {
      aiManageResearch(state, country);
      aiManageEconomy(state, country, owned);
      aiManageDiplomacy(state, country, owned);
    }
  }
}

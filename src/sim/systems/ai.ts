// ============================================================================
// Rulers & Ruin — Lightweight Grand Strategy AI (scales smoothly to 175+ nations)
// Monthly decision cycle with O(L + A + W) pre-indexing & smart staggering:
// - Top-20 Great Powers & all warring nations act every month
// - Minor peacetime nations stagger cleanly across a 3-month hash cadence
// - Research, Institutions, Estate Taxes, Construction, Diplomacy, Warfare & Peace
// ============================================================================

import type { Army, Country, GameState, Location, PeaceTreatyProposal, War } from '../../shared/types';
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
  buildLocationsByCountry,
  clamp,
  dateToMonthIndex,
  getArmyStrength,
  getDistanceSq,
  hashCountryId,
  makeId,
  nextRandom,
} from './utils';

import { buildingCost, modernBuilding, DISTRICTS, districtCost, nationalCapacity, siteCapacity } from '../../shared/strategy';

interface AIMonthlyIndex {
  locsByCountry: Map<string, Location[]>;
  warsByCountry: Map<string, War[]>;
  armiesByCountry: Map<string, Army[]>;
  fieldStrengthByCountry: Map<string, number>;
  topPowerIds: Set<string>;
}

function buildAIMonthlyIndex(state: GameState): AIMonthlyIndex {
  const locsByCountry = buildLocationsByCountry(state);

  const warsByCountry = new Map<string, War[]>();
  for (const w of Object.values(state.wars)) {
    for (const id of [...w.attackers, ...w.defenders]) {
      let list = warsByCountry.get(id);
      if (!list) {
        list = [];
        warsByCountry.set(id, list);
      }
      list.push(w);
    }
  }

  const armiesByCountry = new Map<string, Army[]>();
  const fieldStrengthByCountry = new Map<string, number>();
  for (const a of Object.values(state.armies)) {
    let list = armiesByCountry.get(a.ownerId);
    if (!list) {
      list = [];
      armiesByCountry.set(a.ownerId, list);
    }
    list.push(a);
    fieldStrengthByCountry.set(
      a.ownerId,
      (fieldStrengthByCountry.get(a.ownerId) ?? 0) + getArmyStrength(a),
    );
  }

  // Top-20 Great Powers act every month for lively global geopolitics
  const ranked = Object.values(state.countries)
    .filter((c) => (locsByCountry.get(c.id)?.length ?? 0) > 0)
    .sort((a, b) => b.greatPowerScore - a.greatPowerScore)
    .slice(0, 20);
  const topPowerIds = new Set<string>(ranked.map((c) => c.id));
  if (state.greatPowerRanks) {
    for (const r of state.greatPowerRanks) topPowerIds.add(r.countryId);
  }

  return {
    locsByCountry,
    warsByCountry,
    armiesByCountry,
    fieldStrengthByCountry,
    topPowerIds,
  };
}

function getCountryPotentialStrength(
  state: GameState,
  index: AIMonthlyIndex,
  countryId: string,
): number {
  const c = state.countries[countryId];
  if (!c) return 0;
  return (index.fieldStrengthByCountry.get(countryId) ?? 0) + c.availableLevies * 0.85;
}

// ----------------------------------------------------------------------------
// 1. Research & Institutions
// ----------------------------------------------------------------------------

function aiManageResearch(state: GameState, country: Country, owned: Location[]): void {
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
    const capacity = nationalCapacity(owned, country.id);
    const available = Object.values(state.advances).filter(
      (adv) => canResearchAdvance(state, country.id, adv, capacity).ok,
    );
    if (available.length > 0) {
      if (state.date.year >= 1995) {
        const orbit = ['orbital_rocketry','reusable_rockets','automated_logistics', 'orbital_colonization', 'lunar_bases', 'mars_starship', 'fusion_drives', 'ftl_hyperlane_drives'];
        const ai = ['global_fiber_net', 'frontier_llms', 'agentic_swarms', 'gigawatt_datacenters',
          'autonomous_drones', 'embodied_robotics', 'proto_agi', 'renewable_fusion_grid'];
        const priority = country.ageFocus === 'diplo' ? [...orbit, ...ai] : [...ai, ...orbit];
        const next = priority.find(id => available.some(a => a.id === id));
        if (next) {
          selectResearch(state, country.id, next);
          return;
        }
      }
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
  for (const est of Object.values(country.estates)) {
    if (est.id === 'crown') continue;
    if (est.satisfaction < 40 && est.taxRate > 0.1) {
      est.taxRate = clamp(Number((est.taxRate - 0.05).toFixed(2)), 0.05, 0.5);
    } else if (est.satisfaction > 72 && country.monthlyBalance.netBalance < 2 && est.taxRate < 0.4) {
      est.taxRate = clamp(Number((est.taxRate + 0.05).toFixed(2)), 0.05, 0.5);
    }
  }

  if ((country.monthlyBalance.renewalNeed??0)>0 && (country.maintenanceUntil??0)<=state.dayCount) {
    const stressed=country.monthlyBalance.netBalance<0 && country.treasury<country.monthlyBalance.totalExpense*3;
    const backlog=country.maintenanceBacklog??0;
    const policy=stressed&&backlog<48?'defer':backlog>15&&country.treasury>country.monthlyBalance.totalExpense*6?'renew':'maintain';
    if(policy!==(country.maintenancePolicy??'maintain')){
      country.maintenancePolicy=policy;
      country.maintenanceUntil=state.dayCount+365;
    }
  }
  if (country.treasury < 150 || owned.length === 0) return;

  const developing = state.date.year >= 2028 && country.monthlyBalance.netBalance > 0 &&
    country.treasury > country.monthlyBalance.totalExpense * 4;
  const targetLoc =
    (developing ? owned.find(l=>l.controllerId===country.id && !l.constructionQueue.length &&
      !l.district && !l.districtProject) : null) ??
    owned.find((l) => l.controllerId === country.id && l.isCapital && !l.constructionQueue.length) ??
    owned.find((l) => l.controllerId === country.id && !l.constructionQueue.length);
  if (!targetLoc) return;

  const modern = state.date.year >= 1995;
  if (modern && !targetLoc.district && !targetLoc.districtProject) {
    const kind = country.averageLiteracy < 60 ? 'irrigation' : country.ageFocus === 'mil' ? 'depot' : 'campus';
    const cost = districtCost(targetLoc, kind);
    if (country.treasury > cost + 150) {
      targetLoc.districtProject = { kind, cost, daysLeft: DISTRICTS[kind].days };
      country.treasury -= cost;
    }
  }
  const buildingDefs = Object.values(state.buildings).filter((b) => {
    if (modern && !modernBuilding(b.id)) return false;
    if (b.coastalOnly && !targetLoc.isCoastal) return false;
    if (b.requiredAdvanceId && !country.researchedAdvanceIds.includes(b.requiredAdvanceId)) {
      return false;
    }
    const existing = targetLoc.buildings.find((inst) => inst.buildingId === b.id);
    if (existing && existing.level >= b.maxLevel) return false;
    return buildingCost(b.cost, country) <= country.treasury - 65;
  });

  if (buildingDefs.length === 0) return;

  const needFood = targetLoc.foodProduction < targetLoc.foodConsumption;
  let priority: string | undefined;
  if (modern) {
    const cap = nationalCapacity(owned, country.id);
    const site = siteCapacity(targetLoc);
    if (!cap.pads && country.researchedAdvanceIds.includes('reusable_rockets')) priority = 'launchpad';
    else if (cap.online < 3) {
      priority = site.labs <= site.online ? 'research_lab' : site.grid <= site.online ? 'power_plant' : 'data_center';
    }
    if (priority && !buildingDefs.some(b => b.id === priority)) return;
  }
  const preferred =
    buildingDefs.find(b => b.id === priority) ??
    (needFood ? buildingDefs.find((b) => b.modifiers.foodCapacity || b.modifiers.foodProduction) : null) ??
    buildingDefs.find((b) => b.category === 'economy' || b.category === 'production') ??
    buildingDefs[0]!;

  const cost = buildingCost(preferred.cost, country);
  country.treasury -= cost;
  targetLoc.constructionQueue.push({
    id: makeId(state, 'con'),
    buildingId: preferred.id,
    locationId: targetLoc.id,
    daysRemaining: preferred.buildDays,
    totalDays: preferred.buildDays,
    costPaid: cost,
  });
}

// ----------------------------------------------------------------------------
// 3. Diplomacy & Opportunistic War Declarations
// ----------------------------------------------------------------------------

function aiManageDiplomacy(
  state: GameState,
  index: AIMonthlyIndex,
  country: Country,
  owned: Location[],
): void {
  if (country.diplomats < 1 || owned.length === 0) return;

  // Collect bordering neighbors from pre-indexed owned locations
  const neighborIds = new Set<string>();
  for (const loc of owned) {
    for (const adjId of loc.adjacentIds) {
      const adj = state.locations[adjId];
      if (adj && !adj.isSea && adj.ownerId && adj.ownerId !== country.id) {
        neighborIds.add(adj.ownerId);
      }
    }
  }

  // Seek alliances if under 2 allies — bounded to neighbors + top powers (O(1) per country, never O(175^2)!)
  if (country.allies.length < 2) {
    const candidates = new Set<string>([...neighborIds, ...index.topPowerIds]);
    let checked = 0;
    for (const otherId of candidates) {
      if (checked >= 14) break;
      const other = state.countries[otherId];
      if (
        !other ||
        other.id === country.id ||
        other.id === state.playerCountryId ||
        country.allies.includes(other.id) ||
        country.rivals.includes(other.id) ||
        areAtWar(state, country.id, other.id)
      ) {
        continue;
      }
      if (other.religionId !== country.religionId) continue;
      checked++;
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
        !areAtWar(state, country.id, id) &&
        // In modern campaigns a shared border alone is no cause for annexation.
        // Scripted flashpoints already have claims and skip this fabrication step.
        (state.date.year < 1995 || country.rivals.includes(id) ||
          calculateOpinion(state, country.id, id) <= -60),
    );
    if (candidate) {
      performDiplomacyAction(state, country.id, candidate, 'fabricate_cb');
      return;
    }
  }

  // Opportunistic War Declaration (keep global war count lively but reasonable)
  const activeWars = index.warsByCountry.get(country.id) ?? [];
  const totalGlobalWars = Object.keys(state.wars).length;
  if (
    activeWars.length === 0 &&
    totalGlobalWars < 8 &&
    country.stability >= -10 &&
    country.warExhaustion < 4 &&
    !country.overlordId &&
    nextRandom(state) < 0.14
  ) {
    const myPower = getCountryPotentialStrength(state, index, country.id);
    if (myPower < 1500) return;

    for (const cb of country.casusBellis) {
      const targetId = cb.targetCountryId;
      const target = state.countries[targetId];
      if (!target || target.overlordId === country.id) continue;
      if (country.allies.includes(targetId) || hasActiveTruce(state, country.id, targetId)) continue;
      if (!neighborIds.has(targetId)) continue;

      let enemyPower = getCountryPotentialStrength(state, index, targetId);
      for (const aId of target.allies) {
        enemyPower += getCountryPotentialStrength(state, index, aId) * 0.65;
      }

      if (myPower >= enemyPower * 1.3) {
        declareWar(state, country.id, targetId, cb.type, cb.targetLocationId, true, cb.id);
        return;
      }
    }
  }
}

// ----------------------------------------------------------------------------
// 4. Wartime Military Execution & Peace Treaties
// ----------------------------------------------------------------------------

function aiManageMilitary(
  state: GameState,
  index: AIMonthlyIndex,
  country: Country,
  owned: Location[],
): void {
  const wars = index.warsByCountry.get(country.id) ?? [];
  const myArmies = index.armiesByCountry.get(country.id) ?? [];

  // At peace: disband levies & maintain modest standing core
  if (wars.length === 0) {
    const hasLevies = myArmies.some((a) => a.regiments.some((r) => r.category === 'levy'));
    if (hasLevies) {
      disbandLevies(state, country.id);
    }

    if (
      country.treasury > 140 &&
      country.manpower >= 600 &&
      (index.fieldStrengthByCountry.get(country.id) ?? 0) < Math.min(4000, owned.length * 450)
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
  const currentArmies = Object.values(state.armies).filter(
    (a) => a.ownerId === country.id && !a.inBattleId && !a.isRetreating,
  );
  const byLoc = new Map<string, number>();
  for (const a of currentArmies) {
    byLoc.set(a.locationId, (byLoc.get(a.locationId) ?? 0) + 1);
  }
  for (const [locId, count] of byLoc.entries()) {
    if (count > 1) mergeArmiesAtLocation(state, country.id, locId);
  }

  // Gather enemy-owned locations from pre-indexed map instead of scanning the entire globe
  const enemyLocs: Location[] = [];
  for (const eId of enemies) {
    const list = index.locsByCountry.get(eId);
    if (list) enemyLocs.push(...list);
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
    for (const loc of enemyLocs) {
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

function aiManagePeace(state: GameState, index: AIMonthlyIndex, country: Country): void {
  const wars = (index.warsByCountry.get(country.id) ?? []).filter(
    (w) => w.attackerLeaderId === country.id || w.defenderLeaderId === country.id,
  );

  for (const war of wars) {
    if (!state.wars[war.id]) continue;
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

    // Pick occupied enemy locations to demand from pre-indexed enemy locations
    const enemyLocs = index.locsByCountry.get(enemyLeaderId) ?? [];
    const occupiedEnemy = enemyLocs.filter((l) => l.controllerId === country.id);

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
// Monthly AI Tick (O(L + A + W) indexed + Great Power & Wartime Priority)
// ----------------------------------------------------------------------------

export function tickAIMonthly(state: GameState): void {
  const index = buildAIMonthlyIndex(state);
  const countries = Object.values(state.countries);
  const monthMod = state.date.month % 3;

  for (let i = 0; i < countries.length; i++) {
    const country = countries[i]!;
    if (!country.isAI || country.id === state.playerCountryId) continue;

    const owned = index.locsByCountry.get(country.id);
    if (!owned || owned.length === 0) continue;

    const isWarring = (index.warsByCountry.get(country.id)?.length ?? 0) > 0;
    const isMajor = index.topPowerIds.has(country.id);
    const onCadence = hashCountryId(country.id) % 3 === monthMod;

    // Minor non-warring AI nations skip off-cadence months for 60 FPS with 175+ nations
    if (!isWarring && !isMajor && !onCadence) continue;

    // Military & peace run every active tick (every month for Top-20 & warring nations)
    aiManageMilitary(state, index, country, owned);
    if (isWarring) {
      aiManagePeace(state, index, country);
    }

    // Economy, research & diplomacy staggered cleanly across 3-month cadence
    if (onCadence) {
      aiManageResearch(state, country, owned);
      aiManageEconomy(state, country, owned);
      aiManageDiplomacy(state, index, country, owned);
    }
  }
}

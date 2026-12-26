// ============================================================================
// Rulers & Ruin Colonization, Global Earth Unification & Space Layer Unlock
// Handles frontier colonization (COLONIZE_LOCATION + monthly growth),
// Earth unification %, Space Layer unlock, and Great Power ranking fallback.
// ============================================================================

import type {
  GameState,
  GreatPowerRank,
  Location,
  Pop,
} from '../../shared/types';
import { addNotification, clamp } from './clock';
import { recomputeCountryProximity } from './control';
import { refreshLocationPopSummaries } from './pops';

export const COLONIZE_COST_DUCATS = 50;

function findNearestMarketId(state: GameState, loc: Location): string {
  if (loc.marketId && state.markets[loc.marketId]) return loc.marketId;
  let bestId = Object.keys(state.markets)[0] ?? '';
  let bestDist = Infinity;
  for (const market of Object.values(state.markets)) {
    const center = state.locations[market.centerLocationId];
    if (!center) continue;
    const d = Math.hypot(
      center.centroid[0] - loc.centroid[0],
      center.centroid[1] - loc.centroid[1],
    );
    if (d < bestDist) {
      bestDist = d;
      bestId = market.id;
    }
  }
  return bestId;
}

function hasCoastalAccess(state: GameState, countryId: string): boolean {
  for (const loc of Object.values(state.locations)) {
    if (!loc.isSea && loc.ownerId === countryId && (loc.isCoastal || loc.seaAdjacentIds.length > 0)) {
      return true;
    }
  }
  for (const navy of Object.values(state.navies)) {
    if (navy.ownerId === countryId) return true;
  }
  return false;
}

/**
 * Initiates a colonial expedition to an unclaimed land location.
 */
export function handleColonizeLocation(
  state: GameState,
  locationId: string,
  actorCountryId?: string,
): { ok: boolean; soundHint?: 'build' } {
  const countryId = actorCountryId ?? state.playerCountryId;
  const country = state.countries[countryId];
  const loc = state.locations[locationId];
  if (!country || !loc || loc.isSea) {
    return { ok: false };
  }

  const notifyPlayer = countryId === state.playerCountryId;

  if (loc.ownerId !== null) {
    if (notifyPlayer) {
      addNotification(state, {
        title: 'Already Settled',
        body: `${loc.name} is already owned by ${state.countries[loc.ownerId]?.name ?? loc.ownerId}.`,
        severity: 'warning',
        locationId: loc.id,
        countryId,
      });
    }
    return { ok: false };
  }

  if (loc.isColonizable === false) {
    if (notifyPlayer) {
      addNotification(state, {
        title: 'Uninhabitable Frontier',
        body: `${loc.name} cannot be colonized at this time.`,
        severity: 'warning',
        locationId: loc.id,
        countryId,
      });
    }
    return { ok: false };
  }

  if (loc.colonizerCountryId && loc.colonizerCountryId !== countryId) {
    if (notifyPlayer) {
      const rivalName = state.countries[loc.colonizerCountryId]?.name ?? loc.colonizerCountryId;
      addNotification(state, {
        title: 'Rival Expedition Active',
        body: `${rivalName} is already establishing a colony in ${loc.name}.`,
        severity: 'warning',
        locationId: loc.id,
        countryId,
      });
    }
    return { ok: false };
  }

  if (loc.colonizerCountryId === countryId) {
    return { ok: true };
  }

  // Reachability: adjacent to an owned land tile OR overseas coastal colony from a coastal realm
  const adjacentOwned = loc.adjacentIds.some(
    (adjId) => state.locations[adjId]?.ownerId === countryId,
  );
  const overseasReachable = loc.isCoastal && hasCoastalAccess(state, countryId);

  if (!adjacentOwned && !overseasReachable) {
    if (notifyPlayer) {
      addNotification(state, {
        title: 'Out of Colonial Reach',
        body: `Colonize a bordering frontier or coastal shore first to reach ${loc.name}.`,
        severity: 'warning',
        locationId: loc.id,
        countryId,
      });
    }
    return { ok: false };
  }

  if (country.treasury < COLONIZE_COST_DUCATS) {
    if (notifyPlayer) {
      addNotification(state, {
        title: 'Insufficient Treasury',
        body: `Funding a colonial charter for ${loc.name} requires ${COLONIZE_COST_DUCATS} ducats.`,
        severity: 'warning',
        locationId: loc.id,
        countryId,
      });
    }
    return { ok: false };
  }

  country.treasury = Number((country.treasury - COLONIZE_COST_DUCATS).toFixed(2));
  loc.colonizerCountryId = countryId;
  loc.colonizationProgress = Math.max(loc.colonizationProgress ?? 0, 8);
  loc.isTerraIncognita = false;

  if (notifyPlayer) {
    addNotification(state, {
      title: `Expedition Sent to ${loc.name}`,
      body: `Settlers have broken ground in ${loc.name}. Monthly growth will integrate it into your realm.`,
      severity: 'good',
      locationId: loc.id,
      countryId,
    });
  }

  return { ok: true, soundHint: 'build' };
}

/**
 * Advances active frontier colonies each month and flips completed colonies
 * to their colonizing country with fresh settler Pops and Market linkage.
 * Returns IDs of countries that completed a colony this month.
 */
export function tickColonizationMonthly(
  state: GameState,
  rng: () => number,
): { completedByCountryIds: string[]; soundHint?: 'build' } {
  const completedByCountryIds: string[] = [];
  let playerCompleted = false;

  for (const loc of Object.values(state.locations)) {
    if (loc.isSea || loc.ownerId !== null || !loc.colonizerCountryId) continue;

    const country = state.countries[loc.colonizerCountryId];
    if (!country) {
      loc.colonizerCountryId = null;
      loc.colonizationProgress = 0;
      continue;
    }

    // Small colonial charter upkeep
    if (country.treasury > 5) {
      country.treasury = Number(Math.max(0, country.treasury - 1.2).toFixed(2));
    }

    const adjacentOwned = loc.adjacentIds.some(
      (adjId) => state.locations[adjId]?.ownerId === country.id,
    );
    const hasGlobalInst =
      country.embracedInstitutionIds.includes('new_world') ||
      country.embracedInstitutionIds.includes('global_trade');
    const ageBonus =
      state.currentAge === 'discovery' ||
      state.currentAge === 'reformation' ||
      state.currentAge === 'absolutism' ||
      state.currentAge === 'revolutions' ||
      state.currentAge === 'industrial' ||
      state.currentAge === 'atomic' ||
      state.currentAge === 'information' ||
      state.currentAge === 'stellar'
        ? 3.5
        : 0;

    const monthlyGain =
      9.5 +
      (adjacentOwned ? 3.5 : 0) +
      (loc.isCoastal ? 2.0 : 0) +
      (hasGlobalInst ? 3.0 : 0) +
      ageBonus +
      rng() * 2.5;

    loc.colonizationProgress = Number(
      clamp((loc.colonizationProgress ?? 0) + monthlyGain, 0, 100).toFixed(1),
    );
    loc.isTerraIncognita = false;

    if (loc.colonizationProgress >= 100) {
      loc.ownerId = country.id;
      loc.controllerId = country.id;
      loc.colonizerCountryId = null;
      loc.colonizationProgress = 100;
      loc.isColonizable = false;
      loc.control = Math.max(loc.control, 40);
      loc.prosperity = Math.max(loc.prosperity, 35);

      if (!loc.integratedBy.includes(country.id)) loc.integratedBy.push(country.id);
      if (!loc.coreIds.includes(country.id)) loc.coreIds.push(country.id);

      // Link to nearest market
      const marketId = findNearestMarketId(state, loc);
      if (marketId) {
        loc.marketId = marketId;
        const m = state.markets[marketId];
        if (m && !m.locationIds.includes(loc.id)) {
          m.locationIds.push(loc.id);
        }
      }

      // Seed settler Pops alongside existing native pops
      const settlerPops: Pop[] = [
        {
          id: `pop_${loc.id}_peasants_${country.primaryCultureId}_${country.religionId}`,
          popClass: 'peasants',
          cultureId: country.primaryCultureId,
          religionId: country.religionId,
          size: 1200,
          literacy: Math.max(10, country.averageLiteracy * 0.7),
          satisfaction: 68,
          employed: 600,
          raisedAsLevy: 0,
        },
        {
          id: `pop_${loc.id}_burghers_${country.primaryCultureId}_${country.religionId}`,
          popClass: 'burghers',
          cultureId: country.primaryCultureId,
          religionId: country.religionId,
          size: 240,
          literacy: Math.max(25, country.averageLiteracy),
          satisfaction: 72,
          employed: 180,
          raisedAsLevy: 0,
        },
        {
          id: `pop_${loc.id}_laborers_${country.primaryCultureId}_${country.religionId}`,
          popClass: 'laborers',
          cultureId: country.primaryCultureId,
          religionId: country.religionId,
          size: 320,
          literacy: Math.max(12, country.averageLiteracy * 0.8),
          satisfaction: 65,
          employed: 260,
          raisedAsLevy: 0,
        },
      ];
      loc.pops.push(...settlerPops);
      refreshLocationPopSummaries(loc);
      recomputeCountryProximity(state, country);

      completedByCountryIds.push(country.id);
      if (country.id === state.playerCountryId) {
        playerCompleted = true;
        addNotification(state, {
          title: `Colony Established: ${loc.name}`,
          body: `${loc.name} is now a thriving province of ${country.name}!`,
          severity: 'good',
          locationId: loc.id,
          countryId: country.id,
        });
      }
    }
  }

  return {
    completedByCountryIds,
    soundHint: playerCompleted ? 'build' : undefined,
  };
}

/**
 * Recomputes Earth Unification %, Space Layer Unlock condition,
 * Singularity container defaults, and Top 8 Great Power Rankings.
 */
export function refreshGlobalMetrics(state: GameState): void {
  const player = state.countries[state.playerCountryId];
  const playerCoalition = new Set<string>();
  if (player) {
    playerCoalition.add(player.id);
    for (const subId of player.subjects) {
      playerCoalition.add(subId);
    }
  }

  let eligibleLand = 0;
  let allLand = 0;
  let heldEligible = 0;
  let heldAll = 0;
  const countriesWithLand = new Set<string>();

  for (const loc of Object.values(state.locations)) {
    if (loc.isSea) continue;
    allLand += 1;
    if (loc.ownerId) {
      countriesWithLand.add(loc.ownerId);
    }
    const isHeld = loc.ownerId !== null && playerCoalition.has(loc.ownerId);
    if (isHeld) heldAll += 1;

    if (loc.ownerId !== null || loc.isColonizable) {
      eligibleLand += 1;
      if (isHeld) heldEligible += 1;
    }
  }

  const denom = eligibleLand > 0 ? eligibleLand : Math.max(1, allLand);
  const numer = eligibleLand > 0 ? heldEligible : heldAll;
  const unificationPct = Number(clamp((numer / denom) * 100, 0, 100).toFixed(1));
  state.earthUnificationPct = unificationPct;

  let rivalCountriesAlive = 0;
  for (const cid of countriesWithLand) {
    if (!playerCoalition.has(cid)) {
      rivalCountriesAlive += 1;
    }
  }

  const hasOrbitalAdvance = Boolean(
    player?.researchedAdvanceIds.includes('orbital_colonization'),
  );
  const shouldUnlockSpace = Boolean(
    state.spaceUnlocked ||
      (hasOrbitalAdvance && unificationPct >= 95) ||
      (player && countriesWithLand.size > 0 && rivalCountriesAlive === 0),
  );

  if (shouldUnlockSpace && !state.spaceUnlocked) {
    state.spaceUnlocked = true;
    addNotification(state, {
      title: 'Ad Astra! Space Layer Unlocked!',
      body: 'Earth stands united under your banner. Open the Space & Singularity drawer to launch fleets across the Solaris Galaxy!',
      severity: 'good',
      countryId: state.playerCountryId,
    });
  } else {
    state.spaceUnlocked = shouldUnlockSpace;
  }

  // Ensure space / singularity containers exist so UI & render frames always receive clean objects
  if (!state.spaceBodies) state.spaceBodies = {};
  if (!state.spaceFleets) state.spaceFleets = {};
  if (!state.spaceBattles) state.spaceBattles = [];
  if (!state.rebelFactions) state.rebelFactions = [];
  if (!state.singularity) {
    state.singularity = {
      unlockedAgi: Boolean(
        player?.researchedAdvanceIds.includes('proto_agi') ||
          player?.researchedAdvanceIds.includes('artificial_general_intelligence'),
      ),
      stage: 'dormant',
      alignmentScore: 25,
      computePower: 0,
      ascensionProgress: 0,
      victorCountryId: null,
    };
  }

  // Compute Top 8 Great Power Rankings across living countries
  const scored: Array<{ countryId: string; score: number }> = [];
  for (const c of Object.values(state.countries)) {
    if (!countriesWithLand.has(c.id)) continue;
    scored.push({ countryId: c.id, score: Math.max(1, Math.round(c.greatPowerScore)) });
  }
  scored.sort((a, b) => b.score - a.score);

  const top8 = scored.slice(0, 8);
  const secondScore = top8[1]?.score ?? 0;
  const ranks: GreatPowerRank[] = top8.map((entry, idx) => ({
    countryId: entry.countryId,
    rank: idx + 1,
    score: entry.score,
    isHegemon: idx === 0 && entry.score >= 250 && entry.score >= secondScore * 1.35,
  }));
  state.greatPowerRanks = ranks;
}

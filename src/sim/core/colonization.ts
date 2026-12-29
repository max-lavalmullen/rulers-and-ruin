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
 * Recomputes Earth Unification %, 2-Tier Space Layer Unlocks (Tier 1: Solar System,
 * Tier 2: Interstellar), Carrier & Nuclear Arsenal summaries, DEFCON/NukeStrike
 * containers, Singularity defaults, and Top 8 Great Power Rankings.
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

  // Ensure space / singularity / nuclear containers exist
  if (!state.spaceBodies) state.spaceBodies = {};
  if (!state.spaceFleets) state.spaceFleets = {};
  if (!state.spaceBattles) state.spaceBattles = [];
  if (!state.rebelFactions) state.rebelFactions = [];
  if (!state.defconLevel) state.defconLevel = 5;
  if (!state.nukeStrikes) state.nukeStrikes = [];
  if (!state.strikeEvents) state.strikeEvents = [];

  // Keep recent nuclear strike & HOI4 military strike VFX events cleanly bounded
  if (state.nukeStrikes.length > 20) {
    const cutoff = state.dayCount - 120;
    const recent = state.nukeStrikes.filter((ev) => ev.dayCount >= cutoff);
    state.nukeStrikes = recent.length >= 20 ? recent : state.nukeStrikes.slice(-20);
  }
  if (state.strikeEvents.length > 25) {
    const cutoff = state.dayCount - 60;
    const recent = state.strikeEvents.filter((ev) => ev.dayCount >= cutoff);
    state.strikeEvents = recent.length >= 25 ? recent : state.strikeEvents.slice(-25);
  }

  // Count active Aircraft Carriers per country & sync nuclear readiness / DEFCON
  const carriersByCountry = new Map<string, number>();
  for (const navy of Object.values(state.navies)) {
    for (const sg of navy.ships) {
      if (sg.type === 'carrier' && sg.count > 0) {
        carriersByCountry.set(
          navy.ownerId,
          (carriersByCountry.get(navy.ownerId) ?? 0) + sg.count,
        );
      }
    }
  }

  const isModernEra = state.date.year >= 1995;
  const isIndustrialAirEra = state.date.year >= 1914;

  for (const c of Object.values(state.countries)) {
    c.carrierCount = carriersByCountry.get(c.id) ?? 0;
    c.nuclearStockpile = Math.max(0, Math.round(c.nuclearStockpile ?? 0));
    c.nuclearReadiness = Boolean(
      c.nuclearReadiness ||
        c.nuclearStockpile > 0 ||
        c.researchedAdvanceIds.includes('nuclear_fission'),
    );
    c.defconLevel = c.defconLevel ?? state.defconLevel;
    if (!c.militaryDoctrine) {
      c.militaryDoctrine = isModernEra
        ? c.id === 'usa' || c.id === 'israel' || c.id === 'great_britain' || c.id === 'france'
          ? 'air_land_battle'
          : c.id === 'ukraine' || c.id === 'iran'
            ? 'asymmetric_drone'
            : 'combined_arms'
        : 'combined_arms';
    }
    if (c.airWings === undefined) {
      if (isModernEra) {
        c.airWings =
          c.id === 'usa'
            ? 28
            : c.id === 'china' || c.id === 'russia'
              ? 18
              : c.carrierCount >= 1 || c.nuclearStockpile >= 50
                ? 10
                : c.rank === 'empire' || c.rank === 'kingdom'
                  ? 5
                  : 2;
      } else if (isIndustrialAirEra) {
        c.airWings = c.rank === 'empire' || c.rank === 'kingdom' ? 3 : 1;
      } else {
        c.airWings = 0;
      }
    }
    if (c.cruiseMissiles === undefined) {
      c.cruiseMissiles = isModernEra
        ? c.id === 'usa'
          ? 120
          : c.id === 'china' || c.id === 'russia'
            ? 80
            : c.carrierCount >= 1 || c.nuclearStockpile >= 50
              ? 40
              : 10
        : 0;
    }
    if (c.droneSwarms === undefined) {
      c.droneSwarms = isModernEra
        ? c.id === 'usa'
          ? 80
          : c.id === 'china' || c.id === 'russia' || c.id === 'ukraine' || c.id === 'iran' || c.id === 'turkey'
            ? 60
            : c.carrierCount >= 1 || c.nuclearStockpile >= 50
              ? 35
              : 12
        : 0;
    }
  }

  // Count owned Sol System bodies (excluding Earth & Sun) for Tier 2 dominance check
  let ownedSolarBodies = 0;
  if (player) {
    for (const body of Object.values(state.spaceBodies)) {
      if (
        body.tier === 'solar' &&
        body.ownerId === player.id &&
        body.id !== 'sol_earth' &&
        body.id !== 'sol_sun' &&
        body.type !== 'star'
      ) {
        ownedSolarBodies += 1;
      }
    }
  }

  const advs = player?.researchedAdvanceIds ?? [];
  const hasReusableRockets = advs.includes('reusable_rockets');
  const hasOrbitalColonization = advs.includes('orbital_colonization');
  const hasFusionDrives = advs.includes('fusion_drives');
  const hasFtlDrives = advs.includes('ftl_hyperlane_drives');
  const allRivalsEliminated = Boolean(
    player && countriesWithLand.size > 0 && rivalCountriesAlive === 0,
  );

  // Tier 1: Real Solar System — unlocked as soon as reusable_rockets or orbital_colonization
  // is researched (immediately active in 2026 without requiring Earth conquest!)
  const prevSolar = Boolean(state.solarSystemUnlocked);
  const nextSolar = Boolean(
    (state.dayCount > 0 && prevSolar) ||
      hasReusableRockets ||
      hasOrbitalColonization ||
      allRivalsEliminated,
  );

  // Tier 2: Nearby Fictional Star Systems — FTL drives OR Fusion Drives + Earth/Sol dominance
  // (also unlocks with orbital_colonization + >=95% Earth unification or eliminating all rivals)
  const prevInterstellar = Boolean(state.interstellarUnlocked);
  const nextInterstellar = Boolean(
    (state.dayCount > 0 && prevInterstellar) ||
      hasFtlDrives ||
      (hasFusionDrives && (unificationPct >= 80 || ownedSolarBodies >= 4)) ||
      (hasOrbitalColonization && unificationPct >= 95) ||
      allRivalsEliminated,
  );

  state.solarSystemUnlocked = nextSolar;
  state.interstellarUnlocked = nextInterstellar;
  state.spaceUnlocked = nextSolar || nextInterstellar;

  if (state.dayCount > 0 && nextSolar && !prevSolar) {
    addNotification(state, {
      title: 'Tier 1 Space Unlocked: The Sol System!',
      body: 'Reusable heavy-lift rockets opened the gateway to Luna, Mars, and the outer planets. Open the Space View to launch missions!',
      severity: 'good',
      countryId: state.playerCountryId,
    });
  }
  if (state.dayCount > 0 && nextInterstellar && !prevInterstellar) {
    addNotification(state, {
      title: 'Tier 2 Unlocked: Interstellar Hyperlanes!',
      body: 'Warp gates beyond Pluto are active — chart and claim the nearby star systems!',
      severity: 'good',
      countryId: state.playerCountryId,
    });
  }

  const agiUnlockedNow = Boolean(
    advs.includes('proto_agi') || advs.includes('artificial_general_intelligence'),
  );
  if (!state.singularity) {
    state.singularity = {
      unlockedAgi: agiUnlockedNow,
      stage: 'dormant',
      alignmentScore: 25,
      computePower: 0,
      ascensionProgress: 0,
      victorCountryId: null,
    };
  } else if (agiUnlockedNow) {
    state.singularity.unlockedAgi = true;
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

  const rankByCountryId = new Map<string, number>();
  for (const r of ranks) {
    rankByCountryId.set(r.countryId, r.rank);
  }
  for (const c of Object.values(state.countries)) {
    c.greatPowerRank = rankByCountryId.get(c.id);
  }
}

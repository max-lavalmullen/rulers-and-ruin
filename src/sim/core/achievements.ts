// ============================================================================
// Rulers & Ruin Live Achievements Engine
// Evaluates all 24 ACHIEVEMENTS in src/shared/constants.ts continuously and
// emits newly earned achievement IDs into GameState / SimSnapshot.
// Strictly guards against Turn-0 false unlocks across all 7 bookmarks (1337–2026).
// ============================================================================

import { ACHIEVEMENTS } from '../../shared/constants';
import type { ContinentId, GameState } from '../../shared/types';

export interface AchievementTracker {
  unlockedIds: Set<string>;
  initialOwnedLocations: number;
  initialBuildingLevels: number;
  initialCbCount: number;
  initialSubjectsCount: number;
  initialBlackDeathResolved: boolean;
  initialOwnedSpaceBodyIds: Set<string>;
  initialSpaceFleetCount: number;
  initialSolarSystemUnlocked: boolean;
  raisedOrRecruited: boolean;
  annexedLocation: boolean;
  buildingsBuilt: number;
  fabricatedCb: boolean;
  annexedSubject: boolean;
  establishedColony: boolean;
  builtSpaceFleet: boolean;
}

function countPlayerOwnedLocations(state: GameState, playerId: string): number {
  let count = 0;
  for (const loc of Object.values(state.locations)) {
    if (!loc.isSea && loc.ownerId === playerId) count += 1;
  }
  return count;
}

function countPlayerBuildingLevels(state: GameState, playerId: string): number {
  let levels = 0;
  for (const loc of Object.values(state.locations)) {
    if (loc.isSea || loc.ownerId !== playerId) continue;
    for (const b of loc.buildings) {
      levels += b.level;
    }
  }
  return levels;
}

export function createAchievementTracker(state: GameState): AchievementTracker {
  const pid = state.playerCountryId;
  const player = state.countries[pid];
  const unlockedIds = new Set<string>(state.recentAchievementIds ?? []);
  const initialOwnedSpaceBodyIds = new Set<string>();
  for (const b of Object.values(state.spaceBodies ?? {})) {
    if (b.ownerId === pid) initialOwnedSpaceBodyIds.add(b.id);
  }
  const initialSpaceFleetCount = Object.values(state.spaceFleets ?? {}).filter(
    (f) => f.countryId === pid,
  ).length;

  return {
    unlockedIds,
    initialOwnedLocations: countPlayerOwnedLocations(state, pid),
    initialBuildingLevels: countPlayerBuildingLevels(state, pid),
    initialCbCount: player?.casusBellis.length ?? 0,
    initialSubjectsCount: player?.subjects.length ?? 0,
    initialBlackDeathResolved: Boolean(state.situations.black_death?.resolved),
    initialOwnedSpaceBodyIds,
    initialSpaceFleetCount,
    initialSolarSystemUnlocked: Boolean(state.solarSystemUnlocked),
    raisedOrRecruited: false,
    annexedLocation: false,
    buildingsBuilt: 0,
    fabricatedCb: false,
    annexedSubject: false,
    establishedColony: false,
    builtSpaceFleet: false,
  };
}

/**
 * Evaluates all 24 achievement milestones against current `GameState` + live
 * campaign event flags. Updates `state.recentAchievementIds` with all unlocked
 * IDs in this campaign and returns any newly earned IDs from this evaluation.
 */
export function evaluateAchievements(
  state: GameState,
  tracker: AchievementTracker,
): string[] {
  const player = state.countries[state.playerCountryId];
  if (!player) return [];

  const pid = player.id;
  const newlyUnlocked: string[] = [];

  const grant = (id: string) => {
    if (!tracker.unlockedIds.has(id)) {
      tracker.unlockedIds.add(id);
      newlyUnlocked.push(id);
    }
  };

  // Precompute location & continent stats for player
  let ownedCount = 0;
  let totalBuildingLevels = 0;
  const continents = new Set<ContinentId>();
  for (const loc of Object.values(state.locations)) {
    if (loc.isSea || loc.ownerId !== pid) continue;
    ownedCount += 1;
    if (loc.continent) continents.add(loc.continent);
    for (const b of loc.buildings) totalBuildingLevels += b.level;
  }

  // 1. Conquest
  const hasRaisedLevy = Object.values(state.armies).some(
    (a) => a.ownerId === pid && a.isRaisedLevy,
  );
  if (tracker.raisedOrRecruited || hasRaisedLevy) {
    grant('first_blood');
  }

  if (tracker.annexedLocation) {
    grant('first_conquest');
  }

  if (
    state.dayCount >= 1 &&
    (state.greatPowerRanks?.some((r) => r.countryId === pid && r.rank <= 8) ?? false)
  ) {
    grant('great_power');
  }

  if (state.dayCount >= 1 && ownedCount >= 40) {
    grant('continental_hegemon');
  }

  if ((state.earthUnificationPct ?? 0) >= 65) {
    grant('earth_unifier');
  }

  // 2. Economy
  const hasProfitableRoute = state.tradeRoutes.some(
    (r) => r.ownerCountryId === pid && r.profitPerMonth > 0,
  );
  if (state.dayCount >= 1 && hasProfitableRoute) {
    grant('first_market_route');
  }

  if (state.dayCount >= 1 && player.treasury >= 2500) {
    grant('golden_treasury');
  }

  if (
    tracker.buildingsBuilt >= 10 ||
    totalBuildingLevels >= tracker.initialBuildingLevels + 10
  ) {
    grant('master_builder');
  }

  if (state.dayCount >= 1 && ownedCount >= 10 && player.averageControl >= 80) {
    grant('high_control');
  }

  // 3. Diplomacy
  if (state.dayCount >= 1 && player.allies.length >= 3) {
    grant('grand_alliance');
  }

  if (tracker.fabricatedCb || player.casusBellis.length > tracker.initialCbCount) {
    grant('master_spy');
  }

  if (tracker.annexedSubject) {
    grant('vassal_overlord');
  }

  if (
    !tracker.initialBlackDeathResolved &&
    state.situations.black_death?.resolved &&
    player.stability > 0
  ) {
    grant('survive_black_death');
  }

  // 4. Exploration
  if (tracker.establishedColony) {
    grant('new_world_colony');
  }

  if (state.dayCount >= 1 && continents.size >= 4) {
    grant('six_continents');
  }

  if (state.dayCount >= 1 && player.embracedInstitutionIds.length >= 4) {
    grant('enlightened_realm');
  }

  const bmYear = Number(state.bookmarkId ?? '1337');
  if (state.dayCount >= 1 && Number.isFinite(bmYear) && bmYear > 1789) {
    grant('time_traveler');
  }

  // 5. Future / 2-Tier Space / Singularity
  // Guarded against Turn-0 2026 starter assets (reusable_rockets, sol_luna, sol_earth, sf_vanguard_1)
  const spaceActive = Boolean(state.solarSystemUnlocked || state.interstellarUnlocked || state.spaceUnlocked);
  const playerSpaceFleets = Object.values(state.spaceFleets ?? {}).filter(
    (f) => f.countryId === pid,
  );
  if (
    spaceActive &&
    playerSpaceFleets.length > 0 &&
    (tracker.builtSpaceFleet ||
      playerSpaceFleets.length > tracker.initialSpaceFleetCount ||
      (!tracker.initialSolarSystemUnlocked && state.dayCount >= 1))
  ) {
    grant('orbital_launch');
  }

  const playerSpaceBodies = Object.values(state.spaceBodies ?? {}).filter(
    (b) => b.ownerId === pid,
  );
  if (
    spaceActive &&
    playerSpaceBodies.some(
      (b) =>
        b.id !== 'earth' &&
        b.id !== 'sol_earth' &&
        b.id !== 'sol_luna' &&
        b.id !== 'sol_sun' &&
        b.type !== 'star' &&
        !tracker.initialOwnedSpaceBodyIds.has(b.id),
    )
  ) {
    grant('mars_colony');
  }

  if (spaceActive && playerSpaceBodies.some((b) => b.hasDysonRing)) {
    grant('dyson_architect');
  }

  if (
    spaceActive &&
    playerSpaceBodies.some(
      (b) => b.tier === 'interstellar' && !tracker.initialOwnedSpaceBodyIds.has(b.id),
    )
  ) {
    grant('interstellar_leap');
  }

  if (
    state.singularity?.stage === 'universal_victory' &&
    state.singularity?.victorCountryId === pid
  ) {
    grant('benevolent_singularity');
  }

  // 6. Multiplayer (cloud_chronicler is triggered directly by gameStore on GCS upload)
  if ((state.multiplayerCountryIds?.length ?? 0) >= 2) {
    grant('multiplayer_host');
  }

  // Keep only valid achievement IDs from catalog
  const validSet = new Set(ACHIEVEMENTS.map((a) => a.id));
  state.recentAchievementIds = Array.from(tracker.unlockedIds).filter((id) =>
    validSet.has(id),
  );

  return newlyUnlocked;
}

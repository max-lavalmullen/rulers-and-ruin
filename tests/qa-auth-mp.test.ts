import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  ACHIEVEMENTS_BY_ID,
  START_BOOKMARKS,
} from '../src/shared/constants';
import type { StartDateId } from '../src/shared/types';
import { SimulationEngine } from '../src/sim/core/engine';

const ROOT = path.resolve(__dirname, '..');

function readRootFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function listTsxFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listTsxFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.tsx')) {
      out.push(full);
    }
  }
  return out;
}

/**
 * Strips single-line (`// ...`) and block/JSX (`/* ... *\/`) comments so UI
 * assertions verify actual rendered JSX and executable code rather than docs.
 */
function stripJsComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

describe('Phase C QA — Mandatory Auth, Zero WebGPU Oval, Achievements, Multiplayer & CI/CD', () => {
  // --------------------------------------------------------------------------
  // 1. Mandatory Auth Gate & Zero WebGPU/FPS Oval Verification
  // --------------------------------------------------------------------------
  it('1. Mandatory Auth Gate strictly blocks Lobby & gameplay and NO WebGPU/FPS oval is rendered anywhere in UI', () => {
    const topBarCode = stripJsComments(readRootFile('src/ui/TopBar.tsx'));
    const lobbyCode = stripJsComments(readRootFile('src/ui/TitleAndLobby.tsx'));
    const hudCode = stripJsComments(readRootFile('src/ui/GameHUD.tsx'));
    const authGateCode = stripJsComments(readRootFile('src/ui/AuthGateScreen.tsx'));

    // (a) Zero WebGPU / WebGL2 / FPS oval rendered in TopBar, Lobby, HUD, AuthGate, or any UI component
    for (const [name, code] of [
      ['TopBar.tsx', topBarCode],
      ['TitleAndLobby.tsx', lobbyCode],
      ['GameHUD.tsx', hudCode],
      ['AuthGateScreen.tsx', authGateCode],
    ] as const) {
      expect(code, `${name} must not read rendererBackend`).not.toContain('rendererBackend');
      expect(code, `${name} must not render FPS badge`).not.toMatch(/\bFPS\b|\bs\.fps\b/);
      expect(code, `${name} must not render WebGPU badge`).not.toMatch(/WebGPU|WebGL2/i);
    }

    // Full sweep across every .tsx file under src/ui/
    const allUiTsx = listTsxFiles(path.join(ROOT, 'src/ui'));
    expect(allUiTsx.length).toBeGreaterThan(10);
    for (const filePath of allUiTsx) {
      const rel = path.relative(ROOT, filePath);
      const code = stripJsComments(fs.readFileSync(filePath, 'utf8'));
      expect(code, `${rel} must not render rendererBackend`).not.toContain('rendererBackend');
      expect(code, `${rel} must not render WebGPU/FPS badge`).not.toMatch(/WebGPU|WebGL2|\bFPS\b/);
    }

    // (b) GameHUD strictly gates Lobby, Playing HUD, MapHoverTooltip, MilitaryStrikeModal & shared modals behind isAuthenticated
    expect(hudCode).toContain(
      'const isAuthenticated = Boolean(cloudUser) && isUserAllowedInCurrentEnv(cloudUser);',
    );
    expect(hudCode).toContain('{phase !== \'loading\' && !isAuthenticated && <AuthGateScreen />}');
    expect(hudCode).toContain('{phase === \'lobby\' && isAuthenticated && <TitleAndLobby />}');
    expect(hudCode).toContain('{phase === \'playing\' && isAuthenticated && (');
    expect(hudCode).toContain('{isAuthenticated && (');
    expect(hudCode).toContain('{isAuthenticated && <MapHoverTooltip />}');
    expect(hudCode).toContain('<MilitaryStrikeModal />');
    expect(hudCode).toContain('!isUserAllowedInCurrentEnv(st.cloudUser)');

    // (c) v4/v4.1 UX checks: MapHoverTooltip only renders while playing, MilitaryStrikeModal deduplicates stateOrRegionLabel,
    // DiplomacyPanel hides "Royal Marriage" in modern eras (shows Strategic Partnership), TopBar uses 36px leader portrait,
    // and gameStore.startCampaign never bypasses Turn-0 achievement guard for time_traveler
    const hoverCode = stripJsComments(readRootFile('src/ui/MapHoverTooltip.tsx'));
    const strikeModalCode = stripJsComments(readRootFile('src/ui/MilitaryStrikeModal.tsx'));
    const diploCode = stripJsComments(readRootFile('src/ui/panels/DiplomacyPanel.tsx'));
    const storeCode = stripJsComments(readRootFile('src/store/gameStore.ts'));
    expect(hoverCode).toContain("phase !== 'playing'");
    expect(strikeModalCode).toContain('loc.stateOrRegionLabel !== loc.name');
    expect(diploCode).toContain('Strategic Partnership');
    expect(diploCode).toContain('snapshot.date.year >= 1900');
    expect(topBarCode).toContain('size={36}');
    expect(storeCode).not.toContain("unlockAchievement('time_traveler'");

    // (c) AuthGateScreen exposes Google, Apple, and Email login + Dev restriction block, with ZERO Skip/Guest/Close bypass
    expect(authGateCode).toContain('data-testid="auth-gate-screen"');
    expect(authGateCode).toContain('Continue with Google');
    expect(authGateCode).toContain('Continue with Apple');
    expect(authGateCode).toContain('Sign In & Play');
    expect(authGateCode).toContain('Create Account');
    expect(authGateCode).toContain('isUserAllowedInCurrentEnv(cloudUser)');
    expect(authGateCode).toContain('getDevRestrictionMessage()');
    expect(authGateCode).toContain('Sign Out &amp; Switch Account');

    expect(authGateCode).not.toMatch(/skip|play\s+as\s+guest|continue\s+as\s+guest|play\s+offline|bypass/i);
  });

  // --------------------------------------------------------------------------
  // 2. Achievements System: Catalog Integrity, Zero Turn-0 False Unlocks & Live Triggers
  // --------------------------------------------------------------------------
  it('2a. All 24 ACHIEVEMENTS have unique valid IDs, metadata, tiers, categories, and ZERO Turn-0 false unlocks across all 7 bookmarks', () => {
    expect(ACHIEVEMENTS.length).toBe(24);
    const seenIds = new Set<string>();
    const validTiers = new Set(['bronze', 'silver', 'gold', 'cosmic']);
    const validCategories = new Set([
      'conquest',
      'economy',
      'diplomacy',
      'exploration',
      'future',
      'multiplayer',
    ]);

    for (const ach of ACHIEVEMENTS) {
      expect(ach.id).toMatch(/^[a-zA-Z0-9_-]{1,64}$/);
      expect(seenIds.has(ach.id), `Duplicate achievement ID: ${ach.id}`).toBe(false);
      seenIds.add(ach.id);
      expect(ach.title.trim().length).toBeGreaterThan(2);
      expect(ach.description.trim().length).toBeGreaterThan(10);
      expect(ach.icon.trim().length).toBeGreaterThan(0);
      expect(validTiers.has(ach.tier), `Invalid tier for ${ach.id}: ${ach.tier}`).toBe(true);
      expect(validCategories.has(ach.category), `Invalid category for ${ach.id}: ${ach.category}`).toBe(true);
      expect(Number.isInteger(ach.points) && ach.points > 0).toBe(true);
      expect(ACHIEVEMENTS_BY_ID[ach.id]).toEqual(ach);
    }

    // Zero Turn-0 false unlocks on fresh single-player campaigns across ALL 7 bookmarks
    const bookmarkIds: StartDateId[] = START_BOOKMARKS.map((b) => b.id);
    expect(bookmarkIds).toEqual(['1337', '1444', '1492', '1618', '1789', '1914', '2026']);

    for (const bm of START_BOOKMARKS) {
      const leadCountry = bm.featuredCountryIds[0] ?? 'france';
      const engine = new SimulationEngine(bm.year, leadCountry, bm.id);
      const snap = engine.getSnapshot();
      expect(
        snap.recentAchievementIds ?? [],
        `Bookmark ${bm.id} (${leadCountry}) must have ZERO Turn-0 false unlocks`,
      ).toEqual([]);
    }

    // Extra v3 2026 Turn-0 check: reusable_rockets + frontier_llms + sol_luna + solarSystemUnlocked=true
    // MUST still yield ZERO Turn-0 false unlocks across key 2026 nations AND after lobby country switch!
    const eng2026 = new SimulationEngine(2026, 'usa', '2026');
    expect(eng2026.state.solarSystemUnlocked).toBe(true);
    expect(eng2026.state.interstellarUnlocked).toBe(false);
    expect(eng2026.state.countries['usa'].researchedAdvanceIds).toContain('reusable_rockets');
    expect(eng2026.state.countries['usa'].researchedAdvanceIds).toContain('frontier_llms');
    expect(eng2026.state.recentAchievementIds ?? []).toEqual([]);

    for (const cid of ['china', 'israel', 'russia', 'france', 'great_britain', 'india', 'mexico', 'taiwan', 'iran']) {
      eng2026.dispatch({ type: 'SELECT_PLAYER_COUNTRY', countryId: cid, startPlaying: false });
      expect(
        eng2026.state.recentAchievementIds ?? [],
        `2026 lobby switch to ${cid} must have ZERO Turn-0 false unlocks`,
      ).toEqual([]);
    }
  });

  it('2b. Achievements genuinely unlock when their gameplay conditions are satisfied', () => {
    // --- Campaign A: 1337 France (Conquest, Military, Diplomacy, Economy, Colonization) ---
    const eng = new SimulationEngine(1337, 'france', '1337');
    expect(eng.state.recentAchievementIds ?? []).toEqual([]);

    // 1. first_blood: Raise levies
    eng.dispatch({ type: 'RAISE_LEVIES' });
    expect(eng.state.recentAchievementIds).toContain('first_blood');

    // 2. master_spy: Fabricate a CB against England
    eng.dispatch({ type: 'FABRICATE_CB', targetCountryId: 'england', cbType: 'conquest' });
    expect(eng.state.recentAchievementIds).toContain('master_spy');

    // 3. first_conquest: Declare war, occupy a target tile, and annex it via PROPOSE_PEACE
    eng.dispatch({
      type: 'DECLARE_WAR',
      targetCountryId: 'england',
      cbType: 'conquest',
      callAllies: false,
    });
    const war = Object.values(eng.state.wars).find(
      (w) => w.attackers.includes('france') && w.defenders.includes('england'),
    );
    expect(war, 'France-England war should start cleanly').toBeDefined();

    const englandLoc = Object.values(eng.state.locations).find(
      (l) => !l.isSea && l.ownerId === 'england' && !l.isCapital,
    );
    expect(englandLoc).toBeDefined();
    englandLoc!.controllerId = 'france';
    war!.warScore = 65;

    eng.dispatch({
      type: 'PROPOSE_PEACE',
      proposal: {
        warId: war!.id,
        proposerId: 'france',
        targetId: 'england',
        cedeLocationIds: [englandLoc!.id],
        ducats: 0,
        warReparations: false,
        forceVassalize: false,
        humiliate: false,
        releaseCountryIds: [],
      },
    });
    expect(eng.state.locations[englandLoc!.id].ownerId).toBe('france');
    expect(eng.state.recentAchievementIds).toContain('first_conquest');

    // 4. golden_treasury & master_builder: Build 10 buildings & hold >= 2500 ducats + step day
    const france = eng.state.countries['france'];
    france.treasury = 50_000;
    const franceLandLocs = Object.values(eng.state.locations).filter(
      (l) => !l.isSea && l.ownerId === 'france' && l.controllerId === 'france',
    );
    let builtCount = 0;
    for (const loc of franceLandLocs) {
      if (builtCount >= 10) break;
      for (const bId of ['marketplace', 'granary', 'workshop', 'counting_house', 'university']) {
        if (builtCount >= 10) break;
        const before = loc.constructionQueue.length;
        eng.dispatch({ type: 'BUILD_BUILDING', locationId: loc.id, buildingId: bId });
        if (loc.constructionQueue.length > before) {
          builtCount += 1;
        }
      }
    }
    expect(builtCount).toBeGreaterThanOrEqual(10);
    expect(eng.state.recentAchievementIds).toContain('master_builder');

    eng.dispatch({ type: 'STEP_DAYS', days: 1 });
    expect(eng.state.recentAchievementIds).toContain('golden_treasury');

    // 5. new_world_colony: Colonize an unclaimed coastal/adjacent frontier and advance months to 100%
    const frontierLoc = Object.values(eng.state.locations).find(
      (l) => !l.isSea && l.ownerId === null && l.isColonizable !== false && l.isCoastal,
    );
    expect(frontierLoc, 'A colonizable coastal frontier tile must exist').toBeDefined();
    eng.dispatch({ type: 'COLONIZE_LOCATION', locationId: frontierLoc!.id });
    expect(eng.state.locations[frontierLoc!.id].colonizerCountryId).toBe('france');
    // Fast-forward monthly ticks until colony completes
    for (let m = 0; m < 14 && eng.state.locations[frontierLoc!.id].ownerId !== 'france'; m++) {
      eng.dispatch({ type: 'STEP_DAYS', days: 32 });
    }
    expect(eng.state.locations[frontierLoc!.id].ownerId).toBe('france');
    expect(eng.state.recentAchievementIds).toContain('new_world_colony');

    // --- Campaign B: 2026 Modern -> Space -> Singularity (time_traveler, earth_unifier, orbital_launch, mars_colony, dyson_architect, interstellar_leap, benevolent_singularity) ---
    const futureEng = new SimulationEngine(2026, 'usa', '2026');
    expect(futureEng.state.recentAchievementIds ?? []).toEqual([]);

    futureEng.dispatch({ type: 'STEP_DAYS', days: 1 });
    expect(futureEng.state.recentAchievementIds).toContain('time_traveler');

    const usa = futureEng.state.countries['usa'];
    usa.treasury = 100_000;
    usa.spaceMinerals = 50_000;
    if (!usa.researchedAdvanceIds.includes('orbital_colonization')) {
      usa.researchedAdvanceIds.push('orbital_colonization');
    }

    // Unify Earth (>= 95% owned by USA) and advance across monthly tick -> unlocks earth_unifier AND spaceUnlocked
    for (const loc of Object.values(futureEng.state.locations)) {
      if (!loc.isSea && (loc.ownerId !== null || loc.isColonizable)) {
        loc.ownerId = 'usa';
        loc.controllerId = 'usa';
      }
    }
    futureEng.dispatch({ type: 'STEP_DAYS', days: 32 });
    expect(futureEng.state.earthUnificationPct).toBeGreaterThanOrEqual(95);
    expect(futureEng.state.spaceUnlocked).toBe(true);
    expect(futureEng.state.recentAchievementIds).toContain('earth_unifier');

    // Launch starfleet -> orbital_launch
    const launchBodyId = futureEng.state.spaceBodies?.['luna'] ? 'luna' : Object.keys(futureEng.state.spaceBodies ?? {})[0]!;
    futureEng.dispatch({
      type: 'BUILD_SPACE_FLEET',
      bodyId: launchBodyId,
      shipClass: 'colony_ship',
      count: 2,
    });
    expect(futureEng.state.recentAchievementIds).toContain('orbital_launch');

    // Colonize Mars (or first unowned non-star solar body) -> mars_colony
    const marsBody =
      futureEng.state.spaceBodies?.['mars'] ??
      Object.values(futureEng.state.spaceBodies ?? {}).find(
        (b) => b.tier === 'solar' && b.type !== 'star' && b.ownerId === null && b.id !== 'earth' && b.id !== 'sol_luna',
      );
    expect(marsBody, 'Mars or solar planet must exist').toBeDefined();
    marsBody!.ownerId = null;
    marsBody!.defenseStrength = 0;

    const usaFleet = Object.values(futureEng.state.spaceFleets ?? {}).find((f) => f.countryId === 'usa');
    expect(usaFleet).toBeDefined();
    usaFleet!.bodyId = marsBody!.id;
    usaFleet!.targetPath = [];
    futureEng.dispatch({ type: 'COLONIZE_PLANET', fleetId: usaFleet!.id, bodyId: marsBody!.id });
    expect(futureEng.state.spaceBodies![marsBody!.id].ownerId).toBe('usa');
    expect(futureEng.state.recentAchievementIds).toContain('mars_colony');

    // Build Dyson Collector Ring -> dyson_architect
    futureEng.dispatch({
      type: 'BUILD_SPACE_STRUCTURE',
      bodyId: marsBody!.id,
      structure: 'dyson_ring',
    });
    expect(futureEng.state.recentAchievementIds).toContain('dyson_architect');

    // Claim an interstellar exoplanet -> interstellar_leap
    const exoBody = Object.values(futureEng.state.spaceBodies ?? {}).find(
      (b) => b.tier === 'interstellar',
    );
    expect(exoBody, 'An interstellar exoplanet must exist').toBeDefined();
    exoBody!.ownerId = null;
    exoBody!.defenseStrength = 0;
    const colonyFleet2 = Object.values(futureEng.state.spaceFleets ?? {}).find(
      (f) => f.countryId === 'usa' && f.colonyShips > 0,
    );
    expect(colonyFleet2).toBeDefined();
    colonyFleet2!.bodyId = exoBody!.id;
    colonyFleet2!.targetPath = [];
    futureEng.dispatch({ type: 'COLONIZE_PLANET', fleetId: colonyFleet2!.id, bodyId: exoBody!.id });
    expect(futureEng.state.recentAchievementIds).toContain('interstellar_leap');

    // Complete Singularity Ascension -> benevolent_singularity
    futureEng.dispatch({ type: 'SINGULARITY_DECISION', decisionId: 'initiate_proto_agi' });
    futureEng.dispatch({ type: 'SINGULARITY_DECISION', decisionId: 'align_safety' });
    futureEng.dispatch({ type: 'SINGULARITY_DECISION', decisionId: 'align_safety' });
    futureEng.dispatch({ type: 'SINGULARITY_DECISION', decisionId: 'accelerate_compute' });
    futureEng.dispatch({ type: 'SINGULARITY_DECISION', decisionId: 'align_safety' });
    futureEng.dispatch({ type: 'SINGULARITY_DECISION', decisionId: 'accelerate_compute' });
    futureEng.dispatch({ type: 'SINGULARITY_DECISION', decisionId: 'align_safety' });
    futureEng.dispatch({ type: 'SINGULARITY_DECISION', decisionId: 'launch_ascension' });

    expect(futureEng.state.singularity?.stage).toBe('universal_victory');
    expect(futureEng.state.singularity?.victorCountryId).toBe('usa');
    expect(futureEng.state.recentAchievementIds).toContain('benevolent_singularity');

    // --- Cloud save achievement wiring check (cloud_chronicler) ---
    const storeCode = readRootFile('src/store/gameStore.ts');
    expect(storeCode).toContain("unlockAchievement('cloud_chronicler'");
  });

  // --------------------------------------------------------------------------
  // 3. Multiplayer 2-Human-Player Command Routing & Strict Isolation Check
  // --------------------------------------------------------------------------
  it('3. 2-human-player APPLY_MULTIPLAYER_COMMANDS routes strictly per countryId without corrupting the other human or flipping isAI', () => {
    const engine = new SimulationEngine(1337, 'france', '1337', ['france', 'england']);

    // Both france and england must be human (non-AI), others AI, and multiplayer_host unlocked
    expect(engine.state.playerCountryId).toBe('france');
    expect(engine.state.countries['france'].isAI).toBe(false);
    expect(engine.state.countries['england'].isAI).toBe(false);
    expect(engine.state.countries['castile'].isAI).toBe(true);
    expect(engine.state.recentAchievementIds).toContain('multiplayer_host');

    // Give both human players ample treasury so builds & levies deterministically succeed
    engine.state.countries['france'].treasury = 5000;
    engine.state.countries['england'].treasury = 5000;

    const frCapId = engine.state.countries['france'].capitalLocationId;
    const enCapId = engine.state.countries['england'].capitalLocationId;
    expect(engine.state.locations[frCapId].ownerId).toBe('france');
    expect(engine.state.locations[enCapId].ownerId).toBe('england');

    const frInitialQueue = engine.state.locations[frCapId].constructionQueue.length;
    const enInitialQueue = engine.state.locations[enCapId].constructionQueue.length;
    const frInitialTreasury = engine.state.countries['france'].treasury;
    const enInitialTreasury = engine.state.countries['england'].treasury;

    // Batch 1: Both humans raise levies, construct buildings in their own capitals, fabricate CBs,
    // AND England attempts unauthorized cross-player build in France's capital + forbidden RESET commands!
    engine.dispatch({
      type: 'APPLY_MULTIPLAYER_COMMANDS',
      commands: [
        { countryId: 'france', command: { type: 'RAISE_LEVIES' } },
        { countryId: 'england', command: { type: 'RAISE_LEVIES' } },
        {
          countryId: 'france',
          command: { type: 'BUILD_BUILDING', locationId: frCapId, buildingId: 'marketplace' },
        },
        {
          countryId: 'england',
          command: { type: 'BUILD_BUILDING', locationId: enCapId, buildingId: 'marketplace' },
        },
        // Cross-player sabotage attempt: England tries to build a granary inside France's capital (MUST BE IGNORED)
        {
          countryId: 'england',
          command: { type: 'BUILD_BUILDING', locationId: frCapId, buildingId: 'granary' },
        },
        {
          countryId: 'france',
          command: { type: 'FABRICATE_CB', targetCountryId: 'castile', cbType: 'conquest' },
        },
        {
          countryId: 'england',
          command: { type: 'FABRICATE_CB', targetCountryId: 'scotland', cbType: 'conquest' },
        },
        // Forbidden lifecycle/hijack nested commands MUST BE IGNORED
        {
          countryId: 'england',
          command: { type: 'SELECT_PLAYER_COUNTRY', countryId: 'england' },
        },
        {
          countryId: 'england',
          command: { type: 'INIT_NEW_GAME', seed: 9999, playerCountryId: 'england' },
        },
      ],
    });

    // Local playerCountryId & both isAI flags must be completely uncorrupted
    expect(engine.state.playerCountryId).toBe('france');
    expect(engine.state.countries['france'].isAI).toBe(false);
    expect(engine.state.countries['england'].isAI).toBe(false);

    // Each player raised their own levy army
    const frLevy = Object.values(engine.state.armies).find(
      (a) => a.ownerId === 'france' && a.isRaisedLevy,
    );
    const enLevy = Object.values(engine.state.armies).find(
      (a) => a.ownerId === 'england' && a.isRaisedLevy,
    );
    expect(frLevy, 'France must have a raised levy army').toBeDefined();
    expect(enLevy, 'England must have a raised levy army').toBeDefined();
    expect(frLevy!.id).not.toBe(enLevy!.id);

    // Each player queued exactly 1 marketplace in their OWN capital; England's granary in Paris was rejected!
    expect(engine.state.locations[frCapId].constructionQueue.length).toBe(frInitialQueue + 1);
    expect(engine.state.locations[frCapId].constructionQueue[frInitialQueue].buildingId).toBe(
      'marketplace',
    );
    expect(engine.state.locations[enCapId].constructionQueue.length).toBe(enInitialQueue + 1);
    expect(engine.state.locations[enCapId].constructionQueue[enInitialQueue].buildingId).toBe(
      'marketplace',
    );
    expect(engine.state.countries['france'].treasury).toBeLessThan(frInitialTreasury);
    expect(engine.state.countries['england'].treasury).toBeLessThan(enInitialTreasury);

    // Each player fabricated strictly their own CB
    expect(
      engine.state.countries['france'].casusBellis.some((cb) => cb.targetCountryId === 'castile'),
    ).toBe(true);
    expect(
      engine.state.countries['france'].casusBellis.some((cb) => cb.targetCountryId === 'scotland'),
    ).toBe(false);
    expect(
      engine.state.countries['england'].casusBellis.some((cb) => cb.targetCountryId === 'scotland'),
    ).toBe(true);
    expect(
      engine.state.countries['england'].casusBellis.some((cb) => cb.targetCountryId === 'castile'),
    ).toBe(false);

    // Batch 2: Both players move their own armies to adjacent friendly land tiles;
    // England ALSO attempts to command France's army (MUST BE REJECTED!)
    const frAdj = engine.state.locations[frLevy!.locationId].adjacentIds.find(
      (id) => !engine.state.locations[id]?.isSea && engine.state.locations[id]?.ownerId === 'france',
    );
    const enAdj = engine.state.locations[enLevy!.locationId].adjacentIds.find(
      (id) => !engine.state.locations[id]?.isSea && engine.state.locations[id]?.ownerId === 'england',
    );
    expect(frAdj, 'France levy must have adjacent friendly land location').toBeDefined();
    expect(enAdj, 'England levy must have adjacent friendly land location').toBeDefined();

    engine.dispatch({
      type: 'APPLY_MULTIPLAYER_COMMANDS',
      commands: [
        {
          countryId: 'france',
          command: { type: 'MOVE_ARMY', armyId: frLevy!.id, targetLocationId: frAdj! },
        },
        {
          countryId: 'england',
          command: { type: 'MOVE_ARMY', armyId: enLevy!.id, targetLocationId: enAdj! },
        },
        // Cross-player army hijack attempt: England tries to redirect France's army to France's capital
        {
          countryId: 'england',
          command: { type: 'MOVE_ARMY', armyId: frLevy!.id, targetLocationId: frCapId },
        },
      ],
    });

    expect(engine.state.armies[frLevy!.id].targetPath).toContain(frAdj);
    expect(engine.state.armies[enLevy!.id].targetPath).toContain(enAdj);

    // Step 45 days (crossing a monthly AI tick) and verify BOTH players stayed non-AI and armies arrived!
    engine.dispatch({ type: 'STEP_DAYS', days: 45 });
    expect(engine.state.playerCountryId).toBe('france');
    expect(engine.state.countries['france'].isAI).toBe(false);
    expect(engine.state.countries['england'].isAI).toBe(false);
    expect(engine.state.armies[frLevy!.id]?.locationId).toBe(frAdj);
    expect(engine.state.armies[enLevy!.id]?.locationId).toBe(enAdj);
  });

  // --------------------------------------------------------------------------
  // 4. CI/CD Workflows & Secret Hygiene Verification
  // --------------------------------------------------------------------------
  it('4. CI/CD workflows (ci, deploy-dev, deploy-prod) parse cleanly, enforce tsc/vitest/build, set VITE_APP_ENV, and keep secrets untracked', () => {
    const ciYml = readRootFile('.github/workflows/ci.yml');
    const devYml = readRootFile('.github/workflows/deploy-dev.yml');
    const prodYml = readRootFile('.github/workflows/deploy-prod.yml');

    // Structural YAML sanity (valid keys, zero tab indentation, no leaked secrets)
    for (const [name, yml] of [
      ['ci.yml', ciYml],
      ['deploy-dev.yml', devYml],
      ['deploy-prod.yml', prodYml],
    ] as const) {
      expect(yml, `${name} must not use tab indentation`).not.toMatch(/^\t/m);
      expect(yml, `${name} must declare name`).toMatch(/^name:\s+.+/m);
      expect(yml, `${name} must declare on`).toMatch(/^on:/m);
      expect(yml, `${name} must declare permissions`).toMatch(/^permissions:/m);
      expect(yml, `${name} must declare jobs`).toMatch(/^jobs:/m);
      expect(yml, `${name} must run tsc --noEmit`).toContain('npx tsc --noEmit');
      expect(yml, `${name} must run npm test`).toContain('npm test');
      expect(yml, `${name} must run npm run build`).toContain('npm run build');
      // Verify no hardcoded Google API keys or PEM private keys
      expect(yml, `${name} must not hardcode AIza key`).not.toMatch(/AIza[0-9A-Za-z_-]{30,}/);
      expect(yml, `${name} must not hardcode private key`).not.toContain('BEGIN PRIVATE KEY');
    }

    // ci.yml runs on PRs to dev & main
    expect(ciYml).toContain('pull_request:');
    expect(ciYml).toContain('dev');
    expect(ciYml).toContain('main');

    // deploy-dev.yml builds with VITE_APP_ENV: dev BEFORE deploying hosting:dev
    expect(devYml).toMatch(/branches:\s*\[dev\]/);
    expect(devYml).toMatch(/VITE_APP_ENV:\s*dev/);
    expect(devYml).toContain('VITE_DEV_ALLOWED_EMAILS');
    expect(devYml).toContain('--only hosting:dev,firestore:rules,firestore:indexes');
    expect(devYml).toContain('umask 077');
    expect(devYml).toContain('trap \'rm -f "$SA_FILE"\' EXIT');
    expect(devYml.indexOf('npx tsc --noEmit')).toBeLessThan(devYml.indexOf('firebase deploy'));
    expect(devYml.indexOf('npm test')).toBeLessThan(devYml.indexOf('firebase deploy'));
    expect(devYml.indexOf('npm run build')).toBeLessThan(devYml.indexOf('firebase deploy'));

    // deploy-prod.yml builds with VITE_APP_ENV: prod BEFORE deploying hosting:prod
    expect(prodYml).toMatch(/branches:\s*\[main\]/);
    expect(prodYml).toMatch(/VITE_APP_ENV:\s*prod/);
    expect(prodYml).toContain('--only hosting:prod,firestore:rules,firestore:indexes,storage');
    expect(prodYml).toContain('umask 077');
    expect(prodYml).toContain('trap \'rm -f "$SA_FILE"\' EXIT');
    expect(prodYml.indexOf('npx tsc --noEmit')).toBeLessThan(prodYml.indexOf('firebase deploy'));
    expect(prodYml.indexOf('npm test')).toBeLessThan(prodYml.indexOf('firebase deploy'));
    expect(prodYml.indexOf('npm run build')).toBeLessThan(prodYml.indexOf('firebase deploy'));

    // Secret hygiene: .gitignore + git ls-files check
    const gitignore = readRootFile('.gitignore');
    expect(gitignore).toContain('.env.local');
    expect(gitignore).toContain('*service-account*.json');
    expect(gitignore).toContain('*serviceAccount*.json');
    expect(gitignore).toContain('*.pem');
    expect(gitignore).toContain('*.p8');
    expect(gitignore).toContain('*.key');

    const trackedFiles = execFileSync('git', ['ls-files'], {
      cwd: ROOT,
      encoding: 'utf8',
    })
      .split(/\r?\n/)
      .filter(Boolean);

    const leakedSecrets = trackedFiles.filter((f) =>
      /(^|\/)\.env($|\.local$|\..*\.local$)|service[-_]?account.*\.json$|\.(pem|p8|key)$/i.test(f),
    );
    expect(leakedSecrets, 'No .env.local or service-account keys may be tracked in git').toEqual([]);
  });

  // --------------------------------------------------------------------------
  // 5. v4/v4.1 Real Flags, Modern 2026 Buildings, Recognizable Portraits & Zero Medieval Diplomacy
  // --------------------------------------------------------------------------
  it('5. v4/v4.1 2026 nations have real flags (iso2/flagSpec), zero medieval buildings, recognizable portraitKeys, and modern diplomacy', () => {
    const eng = new SimulationEngine(2026, 'usa', '2026');
    const countries = Object.values(eng.state.countries);
    expect(countries.length).toBeGreaterThanOrEqual(160);

    // Every 2026 nation must have a real vector flag (iso2 or flagSpec)
    for (const c of countries) {
      expect(
        Boolean(c.iso2 || c.flagSpec),
        `2026 country ${c.id} (${c.name}) must define iso2 or flagSpec for real national flag`,
      ).toBe(true);
    }

    // Specific 10 spotlight nations required by v4 QA must have exact ISO-2 codes & bespoke SVGs in RealFlags.tsx
    const realFlagsCode = readRootFile('src/ui/RealFlags.tsx');
    const spotlightFlags: Array<[string, string]> = [
      ['iceland', 'IS'],
      ['france', 'FR'],
      ['finland', 'FI'],
      ['usa', 'US'],
      ['great_britain', 'GB'],
      ['china', 'CN'],
      ['israel', 'IL'],
      ['iran', 'IR'],
      ['nigeria', 'NG'],
      ['brazil', 'BR'],
    ];
    for (const [cid, expectedIso] of spotlightFlags) {
      const c = eng.state.countries[cid];
      expect(c, `2026 country ${cid} must exist`).toBeDefined();
      expect(c.iso2, `${cid} iso2`).toBe(expectedIso);
      expect(realFlagsCode, `RealFlags.tsx must render bespoke SVG for ${expectedIso}`).toContain(
        `case '${expectedIso}':`,
      );
    }

    // Key 2026 world leaders must carry explicit bespoke portraitKey & zero medieval crowns in PortraitAvatar
    const portraitCode = readRootFile('src/ui/PortraitAvatar.tsx');
    const spotlightLeaders: Array<[string, string, string]> = [
      ['usa', 'Donald Trump', 'trump'],
      ['china', 'Xi Jinping', 'xi'],
      ['france', 'Emmanuel Macron', 'macron'],
      ['great_britain', 'Keir Starmer', 'starmer'],
      ['israel', 'Benjamin Netanyahu', 'netanyahu'],
    ];
    for (const [cid, expectedName, expectedKey] of spotlightLeaders) {
      const c = eng.state.countries[cid];
      expect(c.ruler.name).toBe(expectedName);
      expect(c.ruler.portraitKey).toBe(expectedKey);
      expect(portraitCode).toContain(`${expectedKey}:`);
    }

    // Zero medieval buildings anywhere on Earth in 2026
    const forbiddenMedievalBuildings = new Set([
      'stone_castle',
      'castle',
      'guild_hall',
      'bailiff_office',
      'feudal_manor',
      'cathedral',
      'monastery',
      'windmill',
      'granary',
      'wharf',
      'royal_dockyard',
    ]);
    const medievalLeaks: string[] = [];
    for (const loc of Object.values(eng.state.locations)) {
      if (loc.isSea) continue;
      for (const b of loc.buildings) {
        if (forbiddenMedievalBuildings.has(b.buildingId)) {
          medievalLeaks.push(`${loc.id}:${b.buildingId}`);
        }
      }
    }
    expect(medievalLeaks, '2026 bookmark must have ZERO medieval buildings').toEqual([]);

    // Modern 2026 diplomacy: executing royal_marriage action produces Strategic Partnership with ZERO "Royal Marriage" text
    const prevNotifCount = eng.state.notifications.length;
    eng.dispatch({
      type: 'DIPLOMACY_ACTION',
      targetCountryId: 'france',
      action: 'royal_marriage',
    });
    const newNotifs = eng.state.notifications.slice(prevNotifCount);
    const notifText = newNotifs.map((n) => `${n.title} ${n.body}`).join(' ');
    expect(notifText).not.toMatch(/Royal Marriage/i);
  });
});

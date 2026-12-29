import { modernStart } from './modernStarts';
// ============================================================================
// Rulers & Ruin (1337–2500+) — Global Data Hub & Multi-Bookmark World Builder
// ============================================================================

import {
  getSeasonForMonth,
  POP_CLASSES,
  START_BOOKMARKS_BY_ID,
  TERRAIN_COMBAT_MODIFIERS,
} from '../shared/constants';
import type {
  BuildingInstance,
  GameDate,
  GameState,
  GreatPowerRank,
  Location,
  StartDateId,
} from '../shared/types';
import { ADVANCES, ADVANCES_LIST, INSTITUTIONS, INSTITUTIONS_LIST } from './advancesAndInstitutions';
import { buildBookmarkWorld } from './bookmarks';
import { GLOBAL_COUNTRY_DEFS, GLOBAL_COUNTRY_LIST, instantiateCountry } from './countriesGlobal';
import { CORE_COUNTRY_FLAGS, ISO_TO_2026_COUNTRY_FULL, MODERN_GOV_2026 } from './modernCountries2026';
import {
  createInitialIOs,
  createInitialSituations,
  ESTATE_PRIVILEGES,
  ESTATE_PRIVILEGES_LIST,
  EVENTS_LIST,
  LAW_CATEGORIES,
} from './eventsAndSituations';
import {
  BUILDINGS,
  BUILDINGS_LIST,
  createInitialMarkets,
  GOODS,
  GOODS_LIST,
  INITIAL_TRADE_ROUTES,
  MARKET_SEEDS,
} from './goodsAndBuildings';
import { CULTURES, CULTURES_LIST, populateWorldPops, RELIGIONS, RELIGIONS_LIST } from './pops1337';
import {
  createInitialSingularityState,
  createInitialSpaceBattles,
  createInitialSpaceBodies,
  createInitialSpaceFleets,
  SPACE_BODY_SEEDS,
} from './spaceGalaxy';
import {
  ALL_LOCATION_SEEDS,
  AREAS,
  generateWorldMap,
  LAND_SEEDS,
  lookupModernCountryIso,
  projectGeo,
  REGIONS,
  RIVERS,
  SEA_LANE_LINKS,
  SEA_SEEDS,
  STRAIT_CROSSINGS,
  US_STATE_SEEDS,
} from './worldMap';

export {
  ADVANCES,
  ADVANCES_LIST,
  ALL_LOCATION_SEEDS,
  AREAS,
  BUILDINGS,
  BUILDINGS_LIST,
  buildBookmarkWorld,
  CORE_COUNTRY_FLAGS,
  createInitialSingularityState,
  createInitialSpaceBattles,
  createInitialSpaceBodies,
  createInitialSpaceFleets,
  CULTURES,
  CULTURES_LIST,
  ESTATE_PRIVILEGES,
  ESTATE_PRIVILEGES_LIST,
  EVENTS_LIST,
  generateWorldMap,
  GLOBAL_COUNTRY_DEFS,
  GLOBAL_COUNTRY_LIST,
  GOODS,
  GOODS_LIST,
  INITIAL_TRADE_ROUTES,
  INSTITUTIONS,
  INSTITUTIONS_LIST,
  instantiateCountry,
  ISO_TO_2026_COUNTRY_FULL,
  LAND_SEEDS,
  LAW_CATEGORIES,
  lookupModernCountryIso,
  MARKET_SEEDS,
  MODERN_GOV_2026,
  populateWorldPops,
  projectGeo,
  REGIONS,
  RELIGIONS,
  RELIGIONS_LIST,
  RIVERS,
  SEA_LANE_LINKS,
  SEA_SEEDS,
  SPACE_BODY_SEEDS,
  STRAIT_CROSSINGS,
  US_STATE_SEEDS,
};

function addBuilding(loc: Location, buildingId: string, level = 1): void {
  if (!BUILDINGS[buildingId]) return;
  const existing = loc.buildings.find((b) => b.buildingId === buildingId);
  if (existing) {
    existing.level = Math.min(BUILDINGS[buildingId].maxLevel, Math.max(existing.level, level));
    return;
  }
  const inst: BuildingInstance = {
    buildingId,
    level,
    staffing: 0.92,
    profitability: 1.4,
    active: true,
  };
  loc.buildings.push(inst);
}

const HISTORIC_CATHEDRALS = new Set([
  'rome', 'paris', 'london', 'cologne', 'constantinople', 'cairo', 'prague',
  'krakow', 'venice', 'florence', 'toledo', 'sevilla', 'vienna', 'novgorod',
  'moskva', 'damascus', 'jerusalem', 'fez', 'timbuktu', 'delhi', 'beijing', 'kyoto', 'cusco', 'tenochtitlan',
]);

const HISTORIC_UNIVERSITIES = new Set([
  'paris', 'oxford', 'rome', 'cairo', 'fez', 'timbuktu', 'prague', 'constantinople',
  'baghdad', 'beijing', 'nanjing', 'delhi', 'boston', 'san_francisco', 'tokyo',
]);

function seedInitialBuildings(locations: Record<string, Location>, year: number): void {
  const isModernEra = year >= 1914;

  for (const loc of Object.values(locations)) {
    if (loc.isSea || !loc.ownerId) continue;

    if (isModernEra) {
      // Era-clean modern infrastructure (ZERO medieval castles, guild halls, or bailiff offices!)
      if (loc.isCapital || loc.isMarketCenter || loc.development >= 30) {
        addBuilding(loc, 'factory', loc.isCapital ? 2 : 1);
        addBuilding(loc, 'power_plant', 1);
        addBuilding(loc, 'marketplace', loc.isMarketCenter ? 2 : 1);
      }
      if (loc.isCapital || loc.development >= 36) {
        addBuilding(loc, 'bank', 1);
        addBuilding(loc, 'university', 1);
        addBuilding(loc, 'hospital', 1);
      }
      if (loc.isCoastal && loc.naturalHarbor >= 80) {
        addBuilding(loc, 'dockyard', 1);
      }
      if (year >= 2026 && (loc.isCapital || loc.isMarketCenter || loc.isMajorCity)) {
        addBuilding(loc, 'airport', 1);
        const start = modernStart(loc.ownerId);
        if (!start.rebuilding && (loc.isCapital || start.advanced)) addBuilding(loc, 'research_lab');
        // Seed a second cluster at the two leading launch powers.
        if (loc.isCapital && start.advanced) addBuilding(loc, 'data_center');
        if (['san_francisco', 'shanghai'].includes(loc.id)) {
          addBuilding(loc, 'power_plant');
          addBuilding(loc, 'research_lab');
          addBuilding(loc, 'data_center');
        }
      }
      if (year >= 2026 && loc.hasLaunchpad) {
        addBuilding(loc, 'launchpad', 1);
      }
      continue;
    }

    // Historical eras (1337..1789): authentic medieval & early-modern buildings
    if (loc.fortLevel > 0) {
      addBuilding(loc, 'castle', Math.min(2, loc.fortLevel));
    }
    if (loc.isCapital || loc.isMarketCenter) {
      addBuilding(loc, 'marketplace', loc.isMarketCenter ? 2 : 1);
      addBuilding(loc, 'guild_hall', 1);
      addBuilding(loc, 'bailiff_office', 1);
    } else if (loc.development >= 30) {
      addBuilding(loc, 'marketplace', 1);
    }

    if (loc.terrain === 'farmlands' || loc.rgoGoodId === 'wheat') {
      addBuilding(loc, 'granary', 1);
    }
    if (loc.isCoastal && loc.naturalHarbor >= 76) {
      addBuilding(loc, 'wharf', 1);
      if (loc.naturalHarbor >= 90) addBuilding(loc, 'dockyard', 1);
    }
    if (HISTORIC_CATHEDRALS.has(loc.id)) addBuilding(loc, 'cathedral', 1);
    if (HISTORIC_UNIVERSITIES.has(loc.id)) addBuilding(loc, 'university', 1);
    if (loc.isCapital && loc.development >= 34) addBuilding(loc, 'barracks', 1);
  }
}

function computeInitialProximityAndControl(
  locations: Record<string, Location>,
  countries: GameState['countries']
): void {
  for (const country of Object.values(countries)) {
    const capId = country.capitalLocationId;
    const cap = locations[capId];
    if (!cap) continue;

    const distMap = new Map<string, number>();
    const visited = new Set<string>();
    distMap.set(capId, 0);

    const queue: Array<{ id: string; cost: number }> = [{ id: capId, cost: 0 }];
    while (queue.length > 0) {
      queue.sort((a, b) => a.cost - b.cost);
      const cur = queue.shift()!;
      if (visited.has(cur.id)) continue;
      visited.add(cur.id);

      const curLoc = locations[cur.id];
      if (!curLoc) continue;

      const neighbors = [...curLoc.adjacentIds, ...curLoc.seaAdjacentIds];
      for (const nextId of neighbors) {
        const nextLoc = locations[nextId];
        if (!nextLoc) continue;
        if (!nextLoc.isSea && nextLoc.ownerId !== country.id) continue;

        const baseCost = TERRAIN_COMBAT_MODIFIERS[nextLoc.terrain]?.proximityCost ?? 10;
        const roadDiscount = nextLoc.isSea ? 0.65 : Math.max(0.55, 1 - nextLoc.roadLevel * 0.14);
        const stepCost = baseCost * roadDiscount;
        const nextCost = cur.cost + stepCost;

        if (nextCost < (distMap.get(nextId) ?? Infinity) && nextCost <= 96) {
          distMap.set(nextId, nextCost);
          queue.push({ id: nextId, cost: nextCost });
        }
      }
    }

    for (const loc of Object.values(locations)) {
      if (loc.isSea || loc.ownerId !== country.id) continue;
      const d = distMap.get(loc.id);
      const prox = d !== undefined ? Math.max(10, Math.min(100, Math.round(100 - d))) : 18;
      loc.proximity = prox;

      let ctrlBonus = 0;
      for (const b of loc.buildings) {
        const def = BUILDINGS[b.buildingId];
        if (def?.modifiers.controlTarget) ctrlBonus += def.modifiers.controlTarget * b.level;
      }
      const ctrl = Math.max(18, Math.min(100, Math.round(prox * 0.85 + 15 + ctrlBonus)));
      loc.control = loc.isCapital ? 100 : ctrl;
      loc.targetControl = loc.control;
    }
  }
}

// ============================================================================
// Master Deterministic Global World State Factory (All 7 Start Bookmarks!)
// ============================================================================
export function createInitialWorldState(
  seed = 1337,
  playerCountryId = 'france',
  bookmarkId: StartDateId = '1337'
): GameState {
  const bm = START_BOOKMARKS_BY_ID[bookmarkId] ?? START_BOOKMARKS_BY_ID['1337'];
  const startDate: GameDate = { year: bm.year, month: bm.month, day: bm.day };

  const { locations, provinces, areas, regions, rivers, modernIsoByLoc } = generateWorldMap();
  const { countries, armies, navies, spawnedInstitutionIds } = buildBookmarkWorld(
    bm.id,
    locations,
    modernIsoByLoc
  );

  // Resolve valid player country for this bookmark
  const fallbackId = bm.featuredCountryIds.find((id) => Boolean(countries[id])) ?? Object.keys(countries)[0] ?? 'france';
  const resolvedPlayerId = countries[playerCountryId] ? playerCountryId : fallbackId;

  for (const country of Object.values(countries)) {
    country.isAI = country.id !== resolvedPlayerId;
    const cap = locations[country.capitalLocationId];
    if (cap) {
      cap.isCapital = true;
      cap.ownerId = country.id;
      cap.controllerId = country.id;
      cap.isColonizable = false;
      cap.colonizationProgress = 100;
      if (!cap.coreIds.includes(country.id)) cap.coreIds.push(country.id);
      if (!cap.integratedBy.includes(country.id)) cap.integratedBy.push(country.id);
    }
  }

  // Assign nearest global Market across all 6 continents
  const markets = createInitialMarkets();
  for (const mkt of Object.values(markets)) {
    const center = locations[mkt.centerLocationId];
    if (center) {
      center.isMarketCenter = true;
      center.marketId = mkt.id;
      center.marketAccess = 100;
    }
  }

  for (const loc of Object.values(locations)) {
    if (loc.isSea) {
      loc.marketId = '';
      loc.marketAccess = 0;
      continue;
    }
    let bestMktId = 'mkt_paris';
    let bestDist = Infinity;
    for (const mkt of Object.values(markets)) {
      const center = locations[mkt.centerLocationId];
      if (!center) continue;
      const dx = Math.min(Math.abs(loc.centroid[0] - center.centroid[0]), 360 - Math.abs(loc.centroid[0] - center.centroid[0]));
      const dz = loc.centroid[1] - center.centroid[1];
      const dist = Math.hypot(dx, dz);
      if (dist < bestDist) {
        bestDist = dist;
        bestMktId = mkt.id;
      }
    }
    loc.marketId = bestMktId;
    loc.marketAccess = Math.max(35, Math.min(100, Math.round(100 - bestDist * 1.15)));
    markets[bestMktId].locationIds.push(loc.id);
  }

  // Seed Buildings, Era-Scaled Pops, and Dijkstra Proximity/Control
  seedInitialBuildings(locations, bm.year);
  populateWorldPops(locations, countries, bm.year);
  computeInitialProximityAndControl(locations, countries);

  // Sync location institutions with bookmark spawned institutions
  for (const loc of Object.values(locations)) {
    if (loc.isSea) continue;
    for (const instId of spawnedInstitutionIds) {
      loc.institutions[instId] = loc.ownerId ? 100 : 35;
    }
  }

  // Compute initial Food & Market baselines
  for (const prov of Object.values(provinces)) {
    prov.foodStockpile = 0;
    prov.foodCapacity = 0;
    prov.foodBalance = 0;
    prov.granaryLevel = 0;
  }

  for (const loc of Object.values(locations)) {
    if (loc.isSea) continue;
    const good = GOODS[loc.rgoGoodId];
    const foodGoodBonus = good && good.foodValue > 0 ? good.foodValue * loc.rgoLevel * 1.4 : 0;
    const terrainFood =
      loc.terrain === 'farmlands' ? 12 : loc.terrain === 'plains' || loc.terrain === 'grasslands' ? 8 : loc.terrain === 'desert' || loc.terrain === 'tundra' ? 2 : 5;
    let bldgFood = 0;
    let bldgCap = 0;
    for (const b of loc.buildings) {
      const def = BUILDINGS[b.buildingId];
      if (def?.modifiers.foodProduction) bldgFood += def.modifiers.foodProduction * b.level;
      if (def?.modifiers.foodCapacity) bldgCap += def.modifiers.foodCapacity * b.level;
    }
    const foodCons = loc.pops.reduce(
      (sum, p) => sum + (p.size / 1000) * (POP_CLASSES[p.popClass]?.foodNeed ?? 1.0) * 0.25,
      0
    );
    loc.foodProduction = Number((terrainFood + foodGoodBonus + bldgFood).toFixed(2));
    loc.foodConsumption = Number(Math.max(1, foodCons).toFixed(2));
    loc.foodStockpile = Math.round(35 + bldgCap * 0.5);

    const prov = provinces[loc.provinceId];
    if (prov) {
      prov.foodStockpile += loc.foodStockpile;
      prov.foodCapacity += 60 + bldgCap;
      prov.foodBalance = Number((prov.foodBalance + loc.foodProduction - loc.foodConsumption).toFixed(2));
      if (bldgCap > 0) prov.granaryLevel += 1;
    }

    const mkt = markets[loc.marketId];
    if (mkt && loc.rgoGoodId) {
      mkt.goodsSupply[loc.rgoGoodId] = Number(
        ((mkt.goodsSupply[loc.rgoGoodId] ?? 0) + loc.rgoOutput * 2.2).toFixed(2)
      );
      if (loc.ownerId) {
        mkt.tradeCapacityByCountry[loc.ownerId] =
          (mkt.tradeCapacityByCountry[loc.ownerId] ?? 0) + (loc.isMarketCenter ? 8 : 1.5);
        mkt.merchantPowerByCountry[loc.ownerId] =
          (mkt.merchantPowerByCountry[loc.ownerId] ?? 0) + (loc.isMarketCenter ? 25 : 4);
      }
    }
  }

  // Country summaries, initial budget preview & Great Power Ranks
  for (const country of Object.values(countries)) {
    const owned = Object.values(locations).filter((l) => !l.isSea && l.ownerId === country.id);
    let popSum = 0;
    let ctrlSum = 0;
    let litWeighted = 0;
    let levyPool = 0;

    for (const loc of owned) {
      popSum += loc.totalPopulation;
      ctrlSum += loc.control;
      litWeighted += loc.literacy * loc.totalPopulation;
      for (const p of loc.pops) {
        levyPool += p.size * (POP_CLASSES[p.popClass]?.levyWeight ?? 0.05) * (loc.control / 100);
      }
    }

    country.totalPopulation = popSum;
    country.averageControl = owned.length > 0 ? Number((ctrlSum / owned.length).toFixed(1)) : 0;
    country.averageLiteracy = popSum > 0 ? Number((litWeighted / popSum).toFixed(1)) : 14;
    country.availableLevies = Math.max(600, Math.round(levyPool * 0.4));
    country.maxManpower = Math.max(3500, Math.round(popSum * 0.014 + owned.length * 420));
    country.manpower = Math.round(country.maxManpower * 0.75);
    country.maxSailors = Math.max(900, owned.filter((l) => l.isCoastal).length * 600 + 450);
    country.sailors = Math.round(country.maxSailors * 0.75);
    const carriers = Object.values(navies)
      .filter((n) => n.ownerId === country.id)
      .reduce(
        (sum, n) => sum + n.ships.filter((sg) => sg.type === 'carrier').reduce((s, sg) => s + sg.count, 0),
        0
      );
    country.carrierCount = carriers;
    const nukeBonus = (country.nuclearStockpile ?? 0) > 0 ? 40 + Math.min(80, Math.sqrt(country.nuclearStockpile ?? 0) * 1.4) : 0;
    country.greatPowerScore = Math.round(
      popSum / 14000 + owned.length * 5 + country.prestige * 0.6 + country.treasury * 0.08 + carriers * 28 + nukeBonus
    );
    for (const loc of owned) {
      loc.countryShortLabel = country.tag;
    }

    const estTax = Number(((popSum / 12000) * (country.averageControl / 100) * 1.4).toFixed(2));
    const estTrade = Number((owned.length * 0.6 + (country.countryType === 'extraterritorial' ? 8 : 0)).toFixed(2));
    const estCrown = Number((estTax * (country.crownPower / 100) * 0.5).toFixed(2));
    const estArmyMaint = Object.values(armies)
      .filter((a) => a.ownerId === country.id)
      .reduce((s, a) => s + a.regiments.length * 0.55, 0);
    const estFortMaint = owned.reduce((s, l) => s + l.fortLevel * 0.85, 0);
    const totalIncome = Number((estTax + estTrade + estCrown + 0.4).toFixed(2));
    const totalExpense = Number((estArmyMaint + estFortMaint + 2.2).toFixed(2));

    country.monthlyBalance = {
      taxIncome: estTax,
      crownIncome: estCrown,
      tradeIncome: estTrade,
      goldIncome: 0,
      vassalIncome: 0,
      mintingIncome: 0.4,
      armyMaintenance: Number(estArmyMaint.toFixed(2)),
      navyMaintenance: 0.4,
      fortMaintenance: Number(estFortMaint.toFixed(2)),
      buildingMaintenance: 0.9,
      courtMaintenance: 0.9,
      interestExpense: 0,
      diplomaticExpense: 0,
      totalIncome,
      totalExpense,
      netBalance: Number((totalIncome - totalExpense).toFixed(2)),
    };
  }

  const sortedGPs = Object.values(countries)
    .sort((a, b) => b.greatPowerScore - a.greatPowerScore)
    .slice(0, 8);
  const greatPowerRanks: GreatPowerRank[] = sortedGPs.map((c, idx) => {
    c.greatPowerRank = idx + 1;
    return {
      rank: idx + 1,
      countryId: c.id,
      score: c.greatPowerScore,
      isHegemon: idx === 0,
    };
  });

  // Filter IOs to only countries present in this bookmark
  const ios = createInitialIOs();
  for (const io of Object.values(ios)) {
    io.memberIds = io.memberIds.filter((id) => Boolean(countries[id]));
    if (io.electorIds) io.electorIds = io.electorIds.filter((id) => Boolean(countries[id]));
    if (io.leaderId && !countries[io.leaderId]) io.leaderId = io.memberIds[0] ?? null;
    for (const memberId of io.memberIds) {
      const c = countries[memberId];
      if (c && !c.ioIds.includes(io.id)) c.ioIds.push(io.id);
    }
  }

  // Situations adapted to bookmark year
  const situations = createInitialSituations();
  for (const sit of Object.values(situations)) {
    if (bm.year > sit.startYear + 130) {
      sit.active = false;
      sit.resolved = true;
      sit.intensity = 0;
    } else if (bm.year >= sit.startYear && bm.year <= sit.startYear + 80) {
      sit.active = sit.id !== 'black_death' || bm.year <= 1356;
    }
  }

  // Filter trade routes to active countries
  const tradeRoutes = INITIAL_TRADE_ROUTES
    .filter((r) => Boolean(countries[r.ownerCountryId]))
    .map((r) => ({ ...r }));

  // Earth Unification % & 2-Tier Solaris Space Layer
  const landTiles = Object.values(locations).filter((l) => !l.isSea);
  const playerOwnedCount = landTiles.filter((l) => l.ownerId === resolvedPlayerId).length;
  const earthUnificationPct = Number(((playerOwnedCount / Math.max(1, landTiles.length)) * 100).toFixed(1));
  const playerCountry = countries[resolvedPlayerId];
  const solarSystemUnlocked = false;
  const interstellarUnlocked = Boolean(
    playerCountry && playerCountry.researchedAdvanceIds.includes('ftl_hyperlane_drives')
  );
  const spaceUnlocked = solarSystemUnlocked || interstellarUnlocked;
  const defconLevel = bm.id === '2026' ? 3 : 5;

  return {
    seed,
    rngState: seed >>> 0 || 1337,
    bookmarkId: bm.id,
    date: startDate,
    dayCount: 0,
    season: getSeasonForMonth(startDate.month),
    currentAge: bm.ageId,
    paused: true,
    speed: 3,
    playerCountryId: resolvedPlayerId,

    locations,
    provinces,
    areas,
    regions,
    rivers,
    markets,
    tradeRoutes,
    countries,

    armies,
    navies,
    battles: {},
    sieges: {},
    wars: {},
    rebelFactions: [],
    greatPowerRanks,

    spaceBodies: createInitialSpaceBodies(),
    spaceFleets: createInitialSpaceFleets(),
    spaceBattles: createInitialSpaceBattles(),
    earthUnificationPct,
    solarSystemUnlocked,
    interstellarUnlocked,
    spaceUnlocked,
    defconLevel,
    nukeStrikes: [],
    singularity: createInitialSingularityState(0),

    ios,
    situations,
    spawnedInstitutionIds,
    firedEventIds: [],
    activeEvents: [],
    notifications: [
      {
        id: `notif_welcome_${bm.id}`,
        date: { ...startDate },
        title: `${bm.year} — ${bm.title}`,
        body: `You guide ${countries[resolvedPlayerId]?.name ?? 'your Realm'} across six continents! Expand Control, master global trade, and reach for the Solaris Singularity!`,
        severity: 'good',
        countryId: resolvedPlayerId,
        locationId: countries[resolvedPlayerId]?.capitalLocationId,
      },
    ],
    recentAchievementIds: [],

    goods: GOODS,
    buildings: BUILDINGS,
    advances: ADVANCES,
    institutions: INSTITUTIONS,
    privileges: ESTATE_PRIVILEGES,
    lawCategories: LAW_CATEGORIES,
    cultures: CULTURES,
    religions: RELIGIONS,
    events: EVENTS_LIST,
  };
}

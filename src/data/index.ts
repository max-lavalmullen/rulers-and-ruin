// ============================================================================
// Europa Universalis V (1337–1837) — Data Hub & Deterministic World Initializer
// ============================================================================

import {
  getSeasonForMonth,
  POP_CLASSES,
  START_DATE,
  TERRAIN_COMBAT_MODIFIERS,
} from '../shared/constants';
import type { BuildingInstance, GameState, Location } from '../shared/types';
import { ADVANCES, ADVANCES_LIST, INSTITUTIONS, INSTITUTIONS_LIST } from './advancesAndInstitutions';
import {
  COUNTRY_SEEDS,
  createInitialCountriesAndForces,
  HISTORICAL_ALLIANCES,
  HISTORICAL_CBS,
  HISTORICAL_RIVALRIES,
  HISTORICAL_SUBJECTS,
} from './countries1337';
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
  ALL_LOCATION_SEEDS,
  AREAS,
  generateWorldMap,
  LAND_SEEDS,
  projectGeo,
  REGIONS,
  RIVERS,
  SEA_LANE_LINKS,
  SEA_SEEDS,
  STRAIT_CROSSINGS,
} from './worldMap';

export {
  ADVANCES,
  ADVANCES_LIST,
  ALL_LOCATION_SEEDS,
  AREAS,
  BUILDINGS,
  BUILDINGS_LIST,
  COUNTRY_SEEDS,
  CULTURES,
  CULTURES_LIST,
  ESTATE_PRIVILEGES,
  ESTATE_PRIVILEGES_LIST,
  EVENTS_LIST,
  generateWorldMap,
  GOODS,
  GOODS_LIST,
  HISTORICAL_ALLIANCES,
  HISTORICAL_CBS,
  HISTORICAL_RIVALRIES,
  HISTORICAL_SUBJECTS,
  INITIAL_TRADE_ROUTES,
  INSTITUTIONS,
  INSTITUTIONS_LIST,
  LAND_SEEDS,
  LAW_CATEGORIES,
  MARKET_SEEDS,
  populateWorldPops,
  projectGeo,
  REGIONS,
  RELIGIONS,
  RELIGIONS_LIST,
  RIVERS,
  SEA_LANE_LINKS,
  SEA_SEEDS,
  STRAIT_CROSSINGS,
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
    profitability: 1.2,
    active: true,
  };
  loc.buildings.push(inst);
}

const HISTORIC_CATHEDRALS = new Set([
  'rome', 'paris', 'london', 'cologne', 'constantinople', 'cairo', 'prague',
  'krakow', 'venice', 'florence', 'toledo', 'sevilla', 'vienna', 'reims',
  'chartres', 'santiago', 'novgorod', 'moskva', 'damascus', 'jerusalem', 'fez',
]);

const HISTORIC_UNIVERSITIES = new Set([
  'paris', 'oxford', 'bologna', 'salamanca', 'montpellier', 'cairo', 'fez',
  'padua', 'naples', 'prague', 'coimbra', 'constantinople', 'baghdad',
]);

const HISTORIC_TEXTILE_HUBS = new Set([
  'bruges', 'ghent', 'antwerp', 'florence', 'milan', 'lyon', 'london',
  'barcelona', 'valencia', 'bursa', 'damietta', 'thessaloniki',
]);

const HISTORIC_METAL_HUBS = new Set([
  'milan', 'toledo', 'nuremberg', 'stockholm', 'uppsala', 'damascus', 'liege', 'dresden',
]);

function seedInitialBuildings(locations: Record<string, Location>): void {
  for (const loc of Object.values(locations)) {
    if (loc.isSea) continue;

    if (loc.fortLevel > 0) {
      addBuilding(loc, 'castle', Math.min(2, loc.fortLevel));
    }
    if (loc.isCapital || loc.isMarketCenter) {
      addBuilding(loc, 'marketplace', loc.isMarketCenter ? 2 : 1);
      addBuilding(loc, 'guild_hall', 1);
      addBuilding(loc, 'bailiff_office', 1);
    } else if (loc.development >= 28) {
      addBuilding(loc, 'marketplace', 1);
    }

    if (loc.terrain === 'farmlands' || loc.rgoGoodId === 'wheat') {
      addBuilding(loc, 'granary', 1);
    }
    if (loc.isCoastal && loc.naturalHarbor >= 74) {
      addBuilding(loc, 'wharf', 1);
      if (loc.naturalHarbor >= 88) {
        addBuilding(loc, 'dockyard', 1);
      }
    }
    if (HISTORIC_CATHEDRALS.has(loc.id)) {
      addBuilding(loc, 'cathedral', 1);
    }
    if (HISTORIC_UNIVERSITIES.has(loc.id)) {
      addBuilding(loc, 'university', 1);
    }
    if (HISTORIC_TEXTILE_HUBS.has(loc.id)) {
      addBuilding(loc, 'weaver_workshop', 1);
    }
    if (HISTORIC_METAL_HUBS.has(loc.id)) {
      addBuilding(loc, 'smithy', 1);
    }
    if (loc.rgoGoodId === 'timber' && loc.development >= 22) {
      addBuilding(loc, 'sawmill', 1);
    }
    if (loc.isCapital && loc.development >= 34) {
      addBuilding(loc, 'barracks', 1);
    }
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

    // Dijkstra outward from capital across owned locations (and short coastal hops)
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
        // Allow traversing own land or adjacent sea zones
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
      const prox = d !== undefined ? Math.max(8, Math.min(100, Math.round(100 - d))) : 15;
      loc.proximity = prox;

      let ctrlBonus = 0;
      for (const b of loc.buildings) {
        const def = BUILDINGS[b.buildingId];
        if (def?.modifiers.controlTarget) ctrlBonus += def.modifiers.controlTarget * b.level;
      }
      const ctrl = Math.max(15, Math.min(100, Math.round(prox * 0.85 + 15 + ctrlBonus)));
      loc.control = loc.isCapital ? 100 : ctrl;
      loc.targetControl = loc.control;
    }
  }
}

// ============================================================================
// Master Deterministic Initial 1337 World State Factory
// ============================================================================
export function createInitialWorldState(
  seed = 1337,
  playerCountryId = 'france'
): GameState {
  const { locations, provinces, areas, regions, rivers } = generateWorldMap();
  const { countries, armies, navies } = createInitialCountriesAndForces();

  const resolvedPlayerId = countries[playerCountryId] ? playerCountryId : 'france';
  for (const country of Object.values(countries)) {
    country.isAI = country.id !== resolvedPlayerId;
    const cap = locations[country.capitalLocationId];
    if (cap) {
      cap.isCapital = true;
      cap.ownerId = country.id;
      cap.controllerId = country.id;
      if (!cap.coreIds.includes(country.id)) cap.coreIds.push(country.id);
      if (!cap.integratedBy.includes(country.id)) cap.integratedBy.push(country.id);
    }
  }

  // Markets & nearest-market assignment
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
      const dist = Math.hypot(
        loc.centroid[0] - center.centroid[0],
        loc.centroid[1] - center.centroid[1]
      );
      if (dist < bestDist) {
        bestDist = dist;
        bestMktId = mkt.id;
      }
    }
    loc.marketId = bestMktId;
    loc.marketAccess = Math.max(35, Math.min(100, Math.round(100 - bestDist * 1.45)));
    markets[bestMktId].locationIds.push(loc.id);
  }

  // Buildings, Pops, Proximity & Control
  seedInitialBuildings(locations);
  populateWorldPops(locations, countries);
  computeInitialProximityAndControl(locations, countries);

  // Initial Food Production / Consumption & Market Supply/Demand baseline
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
      loc.terrain === 'farmlands'
        ? 12
        : loc.terrain === 'plains' || loc.terrain === 'grasslands'
          ? 8
          : loc.terrain === 'desert' || loc.terrain === 'tundra'
            ? 2
            : 5;
    let bldgFood = 0;
    let bldgCap = 0;
    for (const b of loc.buildings) {
      const def = BUILDINGS[b.buildingId];
      if (def?.modifiers.foodProduction) bldgFood += def.modifiers.foodProduction * b.level;
      if (def?.modifiers.foodCapacity) bldgCap += def.modifiers.foodCapacity * b.level;
    }
    const foodCons = loc.pops.reduce(
      (sum, p) => sum + (p.size / 1000) * (POP_CLASSES[p.popClass]?.foodNeed ?? 1.0) * 0.28,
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

  // Country summaries & initial monthly balance preview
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
    country.averageLiteracy = popSum > 0 ? Number((litWeighted / popSum).toFixed(1)) : 12;
    country.availableLevies = Math.max(500, Math.round(levyPool * 0.4));
    country.maxManpower = Math.max(3000, Math.round(popSum * 0.015 + owned.length * 400));
    country.manpower = Math.round(country.maxManpower * 0.75);
    country.maxSailors = Math.max(800, owned.filter((l) => l.isCoastal).length * 600 + 400);
    country.sailors = Math.round(country.maxSailors * 0.75);
    country.greatPowerScore = Math.round(
      popSum / 12000 + owned.length * 4 + country.prestige * 0.5 + country.treasury * 0.08
    );

    const estTax = Number(((popSum / 10000) * (country.averageControl / 100) * 1.4).toFixed(2));
    const estTrade = Number((owned.length * 0.55 + (country.countryType === 'extraterritorial' ? 8 : 0)).toFixed(2));
    const estCrown = Number((estTax * (country.crownPower / 100) * 0.5).toFixed(2));
    const estArmyMaint = Object.values(armies)
      .filter((a) => a.ownerId === country.id)
      .reduce((s, a) => s + a.regiments.length * 0.55, 0);
    const estFortMaint = owned.reduce((s, l) => s + l.fortLevel * 0.85, 0);
    const totalIncome = Number((estTax + estTrade + estCrown).toFixed(2));
    const totalExpense = Number((estArmyMaint + estFortMaint + 1.2).toFixed(2));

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
      buildingMaintenance: 0.8,
      courtMaintenance: 0.6,
      interestExpense: 0,
      diplomaticExpense: 0,
      totalIncome: Number((totalIncome + 0.4).toFixed(2)),
      totalExpense: Number((totalExpense + 1.0).toFixed(2)),
      netBalance: Number((totalIncome + 0.4 - (totalExpense + 1.0)).toFixed(2)),
    };
  }

  // International Organizations & member tags
  const ios = createInitialIOs();
  for (const io of Object.values(ios)) {
    for (const memberId of io.memberIds) {
      const c = countries[memberId];
      if (c && !c.ioIds.includes(io.id)) {
        c.ioIds.push(io.id);
      }
    }
  }

  const situations = createInitialSituations();
  const tradeRoutes = INITIAL_TRADE_ROUTES.map((r) => ({ ...r }));

  return {
    seed,
    rngState: seed >>> 0 || 1337,
    date: { ...START_DATE },
    dayCount: 0,
    season: getSeasonForMonth(START_DATE.month),
    currentAge: 'traditions',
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

    ios,
    situations,
    spawnedInstitutionIds: ['feudalism', 'legalism', 'meritocracy', 'banking'],
    firedEventIds: [],
    activeEvents: [],
    notifications: [
      {
        id: 'notif_welcome_1337',
        date: { ...START_DATE },
        title: 'April 1337 — A New Chronicle Begins!',
        body: `You guide the ${countries[resolvedPlayerId]?.name ?? 'Realm'} into the Age of Traditions. Expand Control, grow Markets, and navigate the coming Black Death!`,
        severity: 'good',
        countryId: resolvedPlayerId,
        locationId: countries[resolvedPlayerId]?.capitalLocationId,
      },
    ],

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

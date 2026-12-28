// ============================================================================
// Europa Universalis V (1337–1837) — Shared Constants & Reference Metadata
// ============================================================================

import type {
  AchievementDef,
  AgeId,
  CabinetMissionType,
  EstateId,
  GameDate,
  MapMode,
  PopClass,
  Season,
  ShipType,
  SimSpeed,
  SocietalValueId,
  SpaceStructureType,
  StartBookmarkDef,
  StartDateId,
  TerrainType,
  UnitType,
} from './types';

// Shared 2D -> 3D world space bounds (Full Earth: 6 continents, equirectangular-style lon/lat)
// Location polygon [x, z] maps directly to Three.js (x, elevationY, z) where x ≈ lon, z ≈ -lat
export const MAP_BOUNDS = {
  minX: -180,
  maxX: 180,
  minZ: -78,
  maxZ: 82,
  width: 360,
  height: 160,
} as const;

export const START_DATE: GameDate = { year: 1337, month: 4, day: 1 };
// Soft future era reference — simulation runs unbounded into 2500+ & Stellar Singularity
export const END_YEAR = 2500;

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

export function getSeasonForMonth(month: number): Season {
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

export function formatGameDate(date: GameDate): string {
  const m = MONTH_NAMES[(date.month - 1) % 12] ?? 'January';
  return `${date.day} ${m} ${date.year}`;
}

// Milliseconds per simulated game day at each speed
export const SPEED_TICK_MS: Record<SimSpeed, number> = {
  1: 500,
  2: 260,
  3: 130,
  4: 60,
  5: 22,
};

// ----------------------------------------------------------------------------
// 7 Historical & Modern Start Date Bookmarks (1337 -> 2026)
// ----------------------------------------------------------------------------
export const START_BOOKMARKS: StartBookmarkDef[] = [
  {
    id: '1337',
    year: 1337,
    month: 4,
    day: 1,
    title: 'Dawn of Traditions',
    subtitle: 'Eve of the Hundred Years’ War & Black Death',
    eraLabel: 'Late Medieval',
    ageId: 'traditions',
    featuredCountryIds: [
      'france',
      'england',
      'ottomans',
      'byzantium',
      'yuan',
      'delhi',
      'mali',
      'mamluks',
      'aztec',
      'inca',
      'castile',
      'venice',
    ],
    description:
      'Feudal crowns, great Eurasian khanates, thriving African & Mesoamerican empires, and the coming shadow of the Black Death.',
  },
  {
    id: '1444',
    year: 1444,
    month: 11,
    day: 11,
    title: 'Rise of the Renaissance',
    subtitle: 'After Varna — Gunpowder & Global Trade',
    eraLabel: 'Early Renaissance',
    ageId: 'renaissance',
    featuredCountryIds: [
      'ottomans',
      'france',
      'castile',
      'england',
      'austria',
      'ming',
      'timurids',
      'vijayanagara',
      'mamluks',
      'songhai',
      'aztec',
      'inca',
    ],
    description:
      'The Ottomans surge in Anatolia, Ming treasure fleets echo across the seas, and Renaissance courts ignite a new age.',
  },
  {
    id: '1492',
    year: 1492,
    month: 10,
    day: 12,
    title: 'New Worlds',
    subtitle: 'Age of Oceanic Discovery & Colonization',
    eraLabel: 'Age of Discovery',
    ageId: 'discovery',
    featuredCountryIds: [
      'spain',
      'portugal',
      'france',
      'england',
      'ottomans',
      'ming',
      'aztec',
      'inca',
      'songhai',
      'mughals',
      'russia',
      'japan',
    ],
    description:
      'Caravels cross the Atlantic, Iberian crowns race to chart the Americas, and mighty empires span Asia and the Andes.',
  },
  {
    id: '1618',
    year: 1618,
    month: 5,
    day: 23,
    title: 'The Thirty Years’ Storm',
    subtitle: 'Confessional Wars & Global Merchant Empires',
    eraLabel: 'Age of Reformation',
    ageId: 'reformation',
    featuredCountryIds: [
      'spain',
      'france',
      'austria',
      'sweden',
      'netherlands',
      'england',
      'ottomans',
      'mughals',
      'ming',
      'japan',
      'russia',
      'persia',
    ],
    description:
      'Europe fractures along religious lines while Dutch, English, and Iberian fleets compete for spice routes across the globe.',
  },
  {
    id: '1789',
    year: 1789,
    month: 7,
    day: 14,
    title: 'Age of Revolutions',
    subtitle: 'Liberty, Industry & Global Coalitions',
    eraLabel: 'Revolutionary Era',
    ageId: 'revolutions',
    featuredCountryIds: [
      'france',
      'great_britain',
      'usa',
      'russia',
      'prussia',
      'austria',
      'spain',
      'qing',
      'ottomans',
      'maratha',
      'japan',
      'brazil',
    ],
    description:
      'Revolution sweeps Paris, a young American republic rises, steam engines awaken, and coalitions clash for continental hegemony.',
  },
  {
    id: '1914',
    year: 1914,
    month: 7,
    day: 28,
    title: 'The Great War',
    subtitle: 'Dreadnoughts, Tanks & Industrial Total War',
    eraLabel: 'Industrial / Great War',
    ageId: 'industrial',
    featuredCountryIds: [
      'germany',
      'great_britain',
      'france',
      'russia',
      'usa',
      'austria_hungary',
      'ottomans',
      'japan',
      'italy',
      'china',
      'brazil',
      'australia',
    ],
    description:
      'Steel dreadnoughts rule the oceans, mechanized divisions mobilize across Europe, and alliances ignite a global struggle.',
  },
  {
    id: '2026',
    year: 2026,
    month: 1,
    day: 1,
    title: 'Threshold of the Singularity',
    subtitle: 'Multipolar Earth & Race to the Stars',
    eraLabel: 'Information / Pre-Stellar',
    ageId: 'information',
    featuredCountryIds: [
      'usa',
      'china',
      'israel',
      'iran',
      'taiwan',
      'ukraine',
      'russia',
      'india',
      'france',
      'germany',
      'great_britain',
      'mexico',
      'japan',
      'brazil',
      'south_korea',
      'australia',
    ],
    description:
      'Compute clusters hum across six continents, orbital launchpads warm up, and whoever unifies Earth & masters AGI claims the cosmos.',
  },
];

export const START_BOOKMARKS_BY_ID: Record<StartDateId, StartBookmarkDef> = START_BOOKMARKS.reduce(
  (acc, bm) => {
    acc[bm.id] = bm;
    return acc;
  },
  {} as Record<StartDateId, StartBookmarkDef>
);

// ----------------------------------------------------------------------------
// 10 Ages Spanning Human & Cosmic History (1337 -> 2500+)
// ----------------------------------------------------------------------------
export interface AgeMeta {
  id: AgeId;
  name: string;
  startYear: number;
  endYear: number;
  color: string;
  description: string;
}

export const AGES: AgeMeta[] = [
  {
    id: 'traditions',
    name: 'Age of Traditions',
    startYear: 1337,
    endYear: 1436,
    color: '#c98a4b',
    description: 'Feudal levies, guild towns, the Black Death, and the Hundred Years’ War.',
  },
  {
    id: 'renaissance',
    name: 'Age of Renaissance',
    startYear: 1437,
    endYear: 1536,
    color: '#d97757',
    description: 'Humanism, banking dynasties, pike-and-shot tactics, and centralized crowns.',
  },
  {
    id: 'discovery',
    name: 'Age of Discovery',
    startYear: 1537,
    endYear: 1636,
    color: '#3b9b8e',
    description: 'Oceanic voyages, printing presses, maritime empires, and global trade.',
  },
  {
    id: 'reformation',
    name: 'Age of Reformation',
    startYear: 1637,
    endYear: 1736,
    color: '#9c6bb8',
    description: 'Confessional strife, standing armies, diplomatic coalitions, and statecraft.',
  },
  {
    id: 'absolutism',
    name: 'Age of Absolutism',
    startYear: 1737,
    endYear: 1788,
    color: '#4e7cc2',
    description: 'Grand courts, crown authority, manufactories, and cabinet wars.',
  },
  {
    id: 'revolutions',
    name: 'Age of Revolutions',
    startYear: 1789,
    endYear: 1849,
    color: '#d15660',
    description: 'Enlightenment ideals, mass conscription, and continental revolutions.',
  },
  {
    id: 'industrial',
    name: 'Industrial Age',
    startYear: 1850,
    endYear: 1934,
    color: '#7a7d8a',
    description: 'Railways, steel dreadnoughts, armored tanks, and mechanized empires.',
  },
  {
    id: 'atomic',
    name: 'Atomic Age',
    startYear: 1935,
    endYear: 1994,
    color: '#3e8c9e',
    description: 'Air superiority, nuclear deterrence, orbital rocketry, and global blocs.',
  },
  {
    id: 'information',
    name: 'Information Age',
    startYear: 1995,
    endYear: 2029,
    color: '#5a78d6',
    description: 'Frontier LLMs, gigawatt data centers, Starbase Mechazilla, and early orbital bases.',
  },
  {
    id: 'stellar',
    name: 'Stellar Singularity',
    startYear: 2030,
    endYear: 9999,
    color: '#9c5ee8',
    description: 'AGI awakening, Sol colonization, Dyson rings, interstellar starfleets, and Singularity.',
  },
];

// ----------------------------------------------------------------------------
// 8 Authentic EU5 Pop Classes
// ----------------------------------------------------------------------------
export interface PopClassMeta {
  id: PopClass;
  name: string;
  estateId: EstateId;
  color: string;
  foodNeed: number;    // Per 1,000 pops/month
  taxWeight: number;
  levyWeight: number;  // Fraction mobilizable as levy
  baseLiteracy: number;
}

export const POP_CLASSES: Record<PopClass, PopClassMeta> = {
  nobles: {
    id: 'nobles',
    name: 'Nobles',
    estateId: 'nobles',
    color: '#d4a13c',
    foodNeed: 1.6,
    taxWeight: 3.5,
    levyWeight: 0.14,
    baseLiteracy: 42,
  },
  clergy: {
    id: 'clergy',
    name: 'Clergy',
    estateId: 'clergy',
    color: '#9d74c7',
    foodNeed: 1.3,
    taxWeight: 1.8,
    levyWeight: 0.02,
    baseLiteracy: 68,
  },
  burghers: {
    id: 'burghers',
    name: 'Burghers',
    estateId: 'burghers',
    color: '#4ca6a8',
    foodNeed: 1.35,
    taxWeight: 2.8,
    levyWeight: 0.06,
    baseLiteracy: 36,
  },
  peasants: {
    id: 'peasants',
    name: 'Peasants',
    estateId: 'commoners',
    color: '#7ab85c',
    foodNeed: 1.0,
    taxWeight: 0.85,
    levyWeight: 0.08,
    baseLiteracy: 6,
  },
  laborers: {
    id: 'laborers',
    name: 'Laborers',
    estateId: 'commoners',
    color: '#c4834b',
    foodNeed: 1.05,
    taxWeight: 1.0,
    levyWeight: 0.07,
    baseLiteracy: 10,
  },
  soldiers: {
    id: 'soldiers',
    name: 'Soldiers',
    estateId: 'crown',
    color: '#d4635c',
    foodNeed: 1.25,
    taxWeight: 0.4,
    levyWeight: 0.0,
    baseLiteracy: 14,
  },
  tribesmen: {
    id: 'tribesmen',
    name: 'Tribesmen',
    estateId: 'commoners',
    color: '#b8945e',
    foodNeed: 0.9,
    taxWeight: 0.5,
    levyWeight: 0.16,
    baseLiteracy: 4,
  },
  slaves: {
    id: 'slaves',
    name: 'Slaves',
    estateId: 'commoners',
    color: '#8c837a',
    foodNeed: 0.8,
    taxWeight: 0.6,
    levyWeight: 0.0,
    baseLiteracy: 2,
  },
};

export const POP_CLASS_LIST: PopClass[] = [
  'nobles',
  'clergy',
  'burghers',
  'peasants',
  'laborers',
  'soldiers',
  'tribesmen',
  'slaves',
];

// ----------------------------------------------------------------------------
// 5 EU5 Estates
// ----------------------------------------------------------------------------
export interface EstateMeta {
  id: EstateId;
  name: string;
  color: string;
  description: string;
}

export const ESTATES: Record<EstateId, EstateMeta> = {
  crown: {
    id: 'crown',
    name: 'The Crown',
    color: '#e5a93c',
    description: 'Direct royal authority over realm taxes, cabinet, and central governance.',
  },
  nobles: {
    id: 'nobles',
    name: 'Nobility',
    color: '#c75c5c',
    description: 'Landed aristocrats commanding heavy cavalry levies and rural estates.',
  },
  clergy: {
    id: 'clergy',
    name: 'Clergy',
    color: '#9167b8',
    description: 'Scholars, monasteries, and parishes boosting literacy and realm stability.',
  },
  burghers: {
    id: 'burghers',
    name: 'Burghers',
    color: '#3f9996',
    description: 'Urban merchants and guilds powering trade routes, markets, and fleets.',
  },
  commoners: {
    id: 'commoners',
    name: 'Commoners',
    color: '#6da856',
    description: 'Peasants, laborers, and artisans feeding the realm and filling the ranks.',
  },
};

export const ESTATE_LIST: EstateId[] = ['crown', 'nobles', 'clergy', 'burghers', 'commoners'];

// ----------------------------------------------------------------------------
// 12 Authentic EU5 Societal Value Axes (-100 left .. +100 right)
// ----------------------------------------------------------------------------
export interface SocietalValueMeta {
  id: SocietalValueId;
  leftLabel: string;
  rightLabel: string;
  leftEffect: string;
  rightEffect: string;
  leftColor: string;
  rightColor: string;
}

export const SOCIETAL_VALUES: SocietalValueMeta[] = [
  {
    id: 'centralization_decentralization',
    leftLabel: 'Centralization',
    rightLabel: 'Decentralization',
    leftEffect: '+Crown Power, +Proximity',
    rightEffect: '+Estate Satisfaction, +Subject Loyalty',
    leftColor: '#d99838',
    rightColor: '#6ca868',
  },
  {
    id: 'traditionalist_innovative',
    leftLabel: 'Traditionalist',
    rightLabel: 'Innovative',
    leftEffect: '+Stability Cost Reduction, +Clergy Loyalty',
    rightEffect: '+Research Speed, +Literacy Growth',
    leftColor: '#9c7858',
    rightColor: '#4899c4',
  },
  {
    id: 'spiritualist_humanist',
    leftLabel: 'Spiritualist',
    rightLabel: 'Humanist',
    leftEffect: '+Conversion Speed, +War Score Morale',
    rightEffect: '+Culture Tolerance, +Pop Satisfaction',
    leftColor: '#8f63b8',
    rightColor: '#e0895c',
  },
  {
    id: 'aristocracy_plutocracy',
    leftLabel: 'Aristocracy',
    rightLabel: 'Plutocracy',
    leftEffect: '+Cavalry Power, +Diplomatic Rep',
    rightEffect: '+Trade Capacity, +Burgher Tax',
    leftColor: '#c45460',
    rightColor: '#3f9c8f',
  },
  {
    id: 'serfdom_free_subjects',
    leftLabel: 'Serfdom',
    rightLabel: 'Free Subjects',
    leftEffect: '+Food & RGO Output, +Levy Size',
    rightEffect: '+Pop Promotion, +Prosperity & Literacy',
    leftColor: '#8c7258',
    rightColor: '#5db075',
  },
  {
    id: 'mercantilism_free_trade',
    leftLabel: 'Mercantilism',
    rightLabel: 'Free Trade',
    leftEffect: '+Domestic Market Power, +Tax Efficiency',
    rightEffect: '+Trade Route Profit, +Trade Range',
    leftColor: '#c9883c',
    rightColor: '#4aa3ba',
  },
  {
    id: 'offensive_defensive',
    leftLabel: 'Offensive',
    rightLabel: 'Defensive',
    leftEffect: '+Siege Ability, +Movement Speed',
    rightEffect: '+Fort Defense, +Garrison & Supply',
    leftColor: '#d45a4c',
    rightColor: '#5982b8',
  },
  {
    id: 'land_naval',
    leftLabel: 'Land',
    rightLabel: 'Naval',
    leftEffect: '+Army Morale, +Land Maintenance',
    rightEffect: '+Maritime Presence, +Naval Power',
    leftColor: '#7a9e52',
    rightColor: '#3d85b8',
  },
  {
    id: 'quality_quantity',
    leftLabel: 'Quality',
    rightLabel: 'Quantity',
    leftEffect: '+Discipline, +Regiment Combat Ability',
    rightEffect: '+Manpower, +Levy Recovery',
    leftColor: '#b55b94',
    rightColor: '#cc7b49',
  },
  {
    id: 'belligerent_conciliatory',
    leftLabel: 'Belligerent',
    rightLabel: 'Conciliatory',
    leftEffect: '+CB Fabrication, -War Score Cost',
    rightEffect: '-Antagonism Decay, +Improve Relations',
    leftColor: '#c44b4b',
    rightColor: '#5ba38e',
  },
  {
    id: 'capital_economy_traditional_economy',
    leftLabel: 'Capital Economy',
    rightLabel: 'Traditional Economy',
    leftEffect: '+Building Output, +Loan Interest Reduction',
    rightEffect: '+RGO Efficiency, +Granary Food',
    leftColor: '#d9a438',
    rightColor: '#7ca358',
  },
  {
    id: 'individualism_communalism',
    leftLabel: 'Individualism',
    rightLabel: 'Communalism',
    leftEffect: '+Army Morale, +Migration Speed',
    rightEffect: '+Estate Cohesion, -Unrest & Stability Cost',
    leftColor: '#d96e52',
    rightColor: '#6687b5',
  },
];

// ----------------------------------------------------------------------------
// Cabinet Missions
// ----------------------------------------------------------------------------
export interface CabinetMissionMeta {
  id: CabinetMissionType;
  label: string;
  description: string;
  needsLocation: boolean;
  needsCountry: boolean;
}

export const CABINET_MISSIONS: Record<CabinetMissionType, CabinetMissionMeta> = {
  increase_control: {
    id: 'increase_control',
    label: 'Increase Control',
    description: 'Boosts target Control (+20) and monthly Control convergence in a location.',
    needsLocation: true,
    needsCountry: false,
  },
  integrate_province: {
    id: 'integrate_province',
    label: 'Integrate Location',
    description: 'Integrates conquered land into the realm, unlocking full core Control.',
    needsLocation: true,
    needsCountry: false,
  },
  promote_culture: {
    id: 'promote_culture',
    label: 'Promote Culture',
    description: 'Accelerates assimilation toward primary culture in target location.',
    needsLocation: true,
    needsCountry: false,
  },
  convert_religion: {
    id: 'convert_religion',
    label: 'Convert Faith',
    description: 'Sends gentle missionaries to convert pops to state religion.',
    needsLocation: true,
    needsCountry: false,
  },
  stabilize_realm: {
    id: 'stabilize_realm',
    label: 'Stabilize Realm',
    description: 'Steadily raises realm Stability and Legitimacy each month.',
    needsLocation: false,
    needsCountry: false,
  },
  develop_location: {
    id: 'develop_location',
    label: 'Develop Town',
    description: 'Increases Development, Prosperity, and RGO productivity in a location.',
    needsLocation: true,
    needsCountry: false,
  },
  build_spy_network: {
    id: 'build_spy_network',
    label: 'Build Spy Network',
    description: 'Gathers intelligence abroad to fabricate Casus Belli.',
    needsLocation: false,
    needsCountry: true,
  },
  boost_trade: {
    id: 'boost_trade',
    label: 'Expand Trade',
    description: 'Increases Trade Capacity in your home Market.',
    needsLocation: false,
    needsCountry: false,
  },
};

// ----------------------------------------------------------------------------
// 18 Map Modes (12 Classic + 6 Global/Cosmic Modes)
// ----------------------------------------------------------------------------
export interface MapModeMeta {
  id: MapMode;
  label: string;
  shortcut: string;
  description: string;
  color: string;
}

export const MAP_MODES: MapModeMeta[] = [
  { id: 'political', label: 'Political', shortcut: '1', description: 'Nations, borders & occupations', color: '#e07a5f' },
  { id: 'terrain', label: 'Terrain', shortcut: '2', description: 'Cozy storybook biomes & seasons', color: '#78b863' },
  { id: 'markets', label: 'Markets', shortcut: '3', description: 'Trade hubs & animated merchant arcs', color: '#e3a83b' },
  { id: 'control', label: 'Control', shortcut: '4', description: 'Capital proximity & crown authority', color: '#47b08a' },
  { id: 'population', label: 'Population', shortcut: '5', description: 'Pop density across locations', color: '#d46a8c' },
  { id: 'religion', label: 'Religion', shortcut: '6', description: 'Dominant faiths across Earth', color: '#9c6ec4' },
  { id: 'culture', label: 'Culture', shortcut: '7', description: 'Regional tongues & peoples', color: '#5b8ec9' },
  { id: 'diplomacy', label: 'Diplomacy', shortcut: '8', description: 'Allies, enemies, subjects & wars', color: '#58b3a8' },
  { id: 'goods', label: 'Goods', shortcut: '9', description: 'Location RGO specialties', color: '#c98849' },
  { id: 'food', label: 'Food', shortcut: '0', description: 'Harvest surplus & granaries', color: '#95b84b' },
  { id: 'forts', label: 'Forts', shortcut: '-', description: 'Castles & Zones of Control', color: '#8a8279' },
  { id: 'disease', label: 'Disease', shortcut: '=', description: 'Black Death & contagion tracker', color: '#8f4eb5' },
  { id: 'colonization', label: 'Colonies', shortcut: 'q', description: 'Unclaimed frontiers & active colonies', color: '#53b89a' },
  { id: 'institutions', label: 'Institutions', shortcut: 'w', description: 'Global spread of ideas & technology', color: '#6b86e0' },
  { id: 'prosperity', label: 'Prosperity', shortcut: 'e', description: 'Booming towns vs war devastation', color: '#e8b648' },
  { id: 'maritime', label: 'Maritime', shortcut: 'r', description: 'Sea lane control & naval projection', color: '#3b95c4' },
  { id: 'great_powers', label: 'Great Powers', shortcut: 't', description: 'Top 8 global powers & hegemons', color: '#d65a72' },
  { id: 'space', label: 'Space Layer', shortcut: 'y', description: 'Orbital & interstellar Solaris view', color: '#7c5be8' },
];

// ----------------------------------------------------------------------------
// Terrain Colors & Combat Modifiers (Warm Storybook Pastel Palette)
// ----------------------------------------------------------------------------
export const TERRAIN_COLORS: Record<TerrainType, string> = {
  plains: '#b7d687',
  farmlands: '#d8db7c',
  grasslands: '#98c973',
  hills: '#c7b887',
  mountains: '#b5aba0',
  forest: '#5f9e64',
  woods: '#7ab56e',
  marsh: '#7ea892',
  desert: '#ebd094',
  steppe: '#cfb978',
  tundra: '#d9e3e8',
  coast: '#c9deb0',
  ocean: '#6ec4df',
  inland_sea: '#7ed1e3',
};

export const TERRAIN_COMBAT_MODIFIERS: Record<
  TerrainType,
  { defenderDice: number; frontage: number; moveCost: number; proximityCost: number }
> = {
  plains: { defenderDice: 0, frontage: 30, moveCost: 1.0, proximityCost: 8 },
  farmlands: { defenderDice: 0, frontage: 32, moveCost: 0.9, proximityCost: 7 },
  grasslands: { defenderDice: 0, frontage: 30, moveCost: 1.0, proximityCost: 8 },
  hills: { defenderDice: 1, frontage: 24, moveCost: 1.35, proximityCost: 13 },
  mountains: { defenderDice: 2, frontage: 16, moveCost: 1.9, proximityCost: 22 },
  forest: { defenderDice: 1, frontage: 22, moveCost: 1.3, proximityCost: 14 },
  woods: { defenderDice: 1, frontage: 26, moveCost: 1.15, proximityCost: 11 },
  marsh: { defenderDice: 1, frontage: 20, moveCost: 1.5, proximityCost: 16 },
  desert: { defenderDice: 0, frontage: 28, moveCost: 1.45, proximityCost: 17 },
  steppe: { defenderDice: 0, frontage: 34, moveCost: 0.95, proximityCost: 10 },
  tundra: { defenderDice: 1, frontage: 24, moveCost: 1.5, proximityCost: 18 },
  coast: { defenderDice: 0, frontage: 28, moveCost: 1.0, proximityCost: 8 },
  ocean: { defenderDice: 0, frontage: 20, moveCost: 0.85, proximityCost: 6 },
  inland_sea: { defenderDice: 0, frontage: 20, moveCost: 0.75, proximityCost: 5 },
};

// ----------------------------------------------------------------------------
// Military & Naval Base Stats
// ----------------------------------------------------------------------------
export const UNIT_STATS: Record<
  UnitType,
  {
    name: string;
    cost: number;
    maintenance: number;
    manpowerCost: number;
    attack: number;
    defense: number;
    morale: number;
    bombardment: number;
    speed: number;
    foodPerMonth: number;
  }
> = {
  infantry: {
    name: 'Infantry',
    cost: 18,
    maintenance: 0.45,
    manpowerCost: 500,
    attack: 10,
    defense: 11,
    morale: 3.0,
    bombardment: 1,
    speed: 1.0,
    foodPerMonth: 1.0,
  },
  cavalry: {
    name: 'Cavalry',
    cost: 34,
    maintenance: 0.85,
    manpowerCost: 400,
    attack: 15,
    defense: 10,
    morale: 3.4,
    bombardment: 0,
    speed: 1.35,
    foodPerMonth: 1.4,
  },
  artillery: {
    name: 'Artillery',
    cost: 48,
    maintenance: 1.15,
    manpowerCost: 300,
    attack: 12,
    defense: 7,
    morale: 2.8,
    bombardment: 14,
    speed: 0.8,
    foodPerMonth: 1.1,
  },
  tank: {
    name: 'Armor Division',
    cost: 95,
    maintenance: 2.1,
    manpowerCost: 350,
    attack: 26,
    defense: 24,
    morale: 4.5,
    bombardment: 16,
    speed: 1.55,
    foodPerMonth: 1.6,
  },
  aircraft: {
    name: 'Air Wing',
    cost: 125,
    maintenance: 2.6,
    manpowerCost: 220,
    attack: 30,
    defense: 16,
    morale: 4.8,
    bombardment: 26,
    speed: 2.2,
    foodPerMonth: 1.5,
  },
  mech: {
    name: 'Autonomous Mech',
    cost: 210,
    maintenance: 3.8,
    manpowerCost: 120,
    attack: 48,
    defense: 44,
    morale: 6.5,
    bombardment: 34,
    speed: 1.85,
    foodPerMonth: 1.0,
  },
};

export const SHIP_STATS: Record<
  ShipType,
  {
    name: string;
    cost: number;
    maintenance: number;
    sailorCost: number;
    firepower: number;
    hull: number;
    maritimePower: number;
    transportSlots: number;
  }
> = {
  heavy: {
    name: 'Carrack',
    cost: 55,
    maintenance: 0.9,
    sailorCost: 250,
    firepower: 24,
    hull: 100,
    maritimePower: 6,
    transportSlots: 0,
  },
  light: {
    name: 'Caravel',
    cost: 28,
    maintenance: 0.4,
    sailorCost: 110,
    firepower: 10,
    hull: 60,
    maritimePower: 14,
    transportSlots: 0,
  },
  galley: {
    name: 'Galley',
    cost: 22,
    maintenance: 0.3,
    sailorCost: 130,
    firepower: 16,
    hull: 55,
    maritimePower: 8,
    transportSlots: 0,
  },
  transport: {
    name: 'Cog',
    cost: 20,
    maintenance: 0.25,
    sailorCost: 80,
    firepower: 4,
    hull: 50,
    maritimePower: 2,
    transportSlots: 2,
  },
  destroyer: {
    name: 'Guided-Missile Destroyer',
    cost: 95,
    maintenance: 1.5,
    sailorCost: 220,
    firepower: 48,
    hull: 150,
    maritimePower: 28,
    transportSlots: 0,
  },
  submarine: {
    name: 'Nuclear Submarine',
    cost: 145,
    maintenance: 2.2,
    sailorCost: 180,
    firepower: 72,
    hull: 135,
    maritimePower: 24,
    transportSlots: 0,
  },
  carrier: {
    name: 'Aircraft Carrier',
    cost: 260,
    maintenance: 4.0,
    sailorCost: 480,
    firepower: 115,
    hull: 280,
    maritimePower: 65,
    transportSlots: 4,
  },
};

export const NUKE_WARHEAD_COST = {
  ducats: 650,
  minYear: 1945,
  requiredAdvanceId: 'nuclear_fission',
} as const;

export const DEFCON_LABELS: Record<1 | 2 | 3 | 4 | 5, { label: string; color: string; description: string }> = {
  5: { label: 'DEFCON 5', color: '#4f9e66', description: 'Normal peacetime readiness' },
  4: { label: 'DEFCON 4', color: '#4c9cc4', description: 'Increased intelligence watch' },
  3: { label: 'DEFCON 3', color: '#e5a93c', description: 'Strategic forces on standby' },
  2: { label: 'DEFCON 2', color: '#e07a3f', description: 'Nuclear triad armed & ready' },
  1: { label: 'DEFCON 1', color: '#d94545', description: 'Maximum readiness — nuclear exchange!' },
};

// Featured 1337 starts displayed prominently in the lobby picker
export const FEATURED_1337_COUNTRIES = [
  'france',
  'england',
  'ottomans',
  'byzantium',
  'castile',
  'venice',
  'bohemia',
  'austria',
  'poland',
  'muscovy',
  'mamluks',
  'sweden',
  'hanseatic_league',
] as const;

// ----------------------------------------------------------------------------
// Solaris / Space Conquest & Singularity Constants
// ----------------------------------------------------------------------------
export const SPACE_SHIP_STATS = {
  corvette: { name: 'Star Corvette', costDucats: 120, costMinerals: 30, strength: 18, speed: 1.4 },
  cruiser: { name: 'Orbital Cruiser', costDucats: 260, costMinerals: 75, strength: 48, speed: 1.05 },
  dreadnought: { name: 'Solar Dreadnought', costDucats: 520, costMinerals: 160, strength: 120, speed: 0.75 },
  colony_ship: { name: 'Ark Colony Ship', costDucats: 300, costMinerals: 90, strength: 6, speed: 0.9 },
} as const;

export const SPACE_STRUCTURE_COSTS: Record<
  SpaceStructureType,
  { name: string; ducats: number; minerals: number; energyBonus: number; computeBonus: number; defenseBonus: number }
> = {
  dyson_ring: {
    name: 'Dyson Collector Ring',
    ducats: 900,
    minerals: 260,
    energyBonus: 80,
    computeBonus: 20,
    defenseBonus: 15,
  },
  orbital_shipyard: {
    name: 'Orbital Shipyard',
    ducats: 450,
    minerals: 140,
    energyBonus: 0,
    computeBonus: 10,
    defenseBonus: 25,
  },
  agi_sanctum: {
    name: 'AGI Compute Sanctum',
    ducats: 1200,
    minerals: 320,
    energyBonus: -15,
    computeBonus: 140,
    defenseBonus: 30,
  },
  defense_grid: {
    name: 'Orbital Defense Grid',
    ducats: 380,
    minerals: 110,
    energyBonus: -5,
    computeBonus: 0,
    defenseBonus: 75,
  },
};

// ----------------------------------------------------------------------------
// Achievements Catalog (24 Bronze / Silver / Gold / Cosmic Milestones)
// ----------------------------------------------------------------------------
export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_blood', title: 'First Banner Raised', description: 'Mobilize your realm’s levies or recruit a standing regiment.', tier: 'bronze', points: 10, icon: 'sword', category: 'conquest' },
  { id: 'first_conquest', title: 'Carving the Map', description: 'Annex at least one new location through a peace treaty.', tier: 'bronze', points: 15, icon: 'flag', category: 'conquest' },
  { id: 'great_power', title: 'Seat at the High Table', description: 'Rank among the Top 8 Great Powers of Earth.', tier: 'silver', points: 25, icon: 'crown', category: 'conquest' },
  { id: 'continental_hegemon', title: 'Continental Hegemon', description: 'Control 40 or more land locations across Earth.', tier: 'gold', points: 50, icon: 'trophy', category: 'conquest' },
  { id: 'earth_unifier', title: 'One World, One Crown', description: 'Unify 65% or more of inhabited Earth under one banner.', tier: 'cosmic', points: 100, icon: 'globe', category: 'conquest' },

  { id: 'first_market_route', title: 'Merchant of Dreams', description: 'Establish a profitable inter-market trade route.', tier: 'bronze', points: 10, icon: 'coins', category: 'economy' },
  { id: 'golden_treasury', title: 'Cozy Vaults', description: 'Accumulate 2,500 ducats in your royal treasury.', tier: 'silver', points: 25, icon: 'gem', category: 'economy' },
  { id: 'master_builder', title: 'Architect of Ages', description: 'Construct 10 buildings across your realm.', tier: 'silver', points: 25, icon: 'castle', category: 'economy' },
  { id: 'high_control', title: 'Crown Authority', description: 'Reach 80% average Control across at least 10 locations.', tier: 'gold', points: 45, icon: 'shield', category: 'economy' },

  { id: 'grand_alliance', title: 'Pact of Friendship', description: 'Maintain 3 simultaneous alliances.', tier: 'bronze', points: 15, icon: 'handshake', category: 'diplomacy' },
  { id: 'master_spy', title: 'Whisper in the Court', description: 'Fabricate a Casus Belli using your spy network.', tier: 'bronze', points: 15, icon: 'eye', category: 'diplomacy' },
  { id: 'vassal_overlord', title: 'Feudal Suzerain', description: 'Integrate or annex a subject nation into your realm.', tier: 'silver', points: 30, icon: 'scroll', category: 'diplomacy' },
  { id: 'survive_black_death', title: 'Through the Shadow', description: 'Guide your realm past the Black Death with positive stability.', tier: 'silver', points: 30, icon: 'heart', category: 'diplomacy' },

  { id: 'new_world_colony', title: 'Across the Horizon', description: 'Establish your first overseas colony.', tier: 'bronze', points: 15, icon: 'compass', category: 'exploration' },
  { id: 'six_continents', title: 'Sun Never Sets', description: 'Hold locations on at least 4 different continents.', tier: 'gold', points: 50, icon: 'map', category: 'exploration' },
  { id: 'enlightened_realm', title: 'Beacon of Knowledge', description: 'Embrace 4 or more Institutions.', tier: 'silver', points: 30, icon: 'book', category: 'exploration' },
  { id: 'time_traveler', title: 'Master of Eras', description: 'Play a campaign starting from a bookmark after 1789.', tier: 'bronze', points: 10, icon: 'clock', category: 'exploration' },

  { id: 'orbital_launch', title: 'Ad Astra!', description: 'Unlock the Space Layer and launch your first starfleet.', tier: 'silver', points: 35, icon: 'rocket', category: 'future' },
  { id: 'mars_colony', title: 'Red Frontier', description: 'Colonize Mars or another planetary body in Sol.', tier: 'gold', points: 50, icon: 'planet', category: 'future' },
  { id: 'dyson_architect', title: 'Starlight Harvester', description: 'Construct a Dyson Collector Ring in orbit.', tier: 'gold', points: 60, icon: 'sun', category: 'future' },
  { id: 'interstellar_leap', title: 'Beyond Sol', description: 'Claim an exoplanet beyond our Solar System.', tier: 'cosmic', points: 75, icon: 'sparkles', category: 'future' },
  { id: 'benevolent_singularity', title: 'Universal Singularity', description: 'Complete the AGI Singularity Ascension and win the cosmic endgame.', tier: 'cosmic', points: 150, icon: 'cpu', category: 'future' },

  { id: 'multiplayer_host', title: 'Tabletop Gathering', description: 'Create or join a live Multiplayer Room.', tier: 'bronze', points: 15, icon: 'users', category: 'multiplayer' },
  { id: 'cloud_chronicler', title: 'Keeper of the Cloud', description: 'Save a campaign to Google Cloud Storage.', tier: 'bronze', points: 15, icon: 'cloud', category: 'multiplayer' },
];

export const ACHIEVEMENTS_BY_ID: Record<string, AchievementDef> = ACHIEVEMENTS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<string, AchievementDef>
);

export const SAVE_STORAGE_KEY = 'eu5_cute_save_v1';
export const ACHIEVEMENTS_STORAGE_KEY = 'rulers_and_ruin_achievements_v1';

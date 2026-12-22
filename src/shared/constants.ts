// ============================================================================
// Europa Universalis V (1337–1837) — Shared Constants & Reference Metadata
// ============================================================================

import type {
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
  TerrainType,
  UnitType,
} from './types';

// Shared 2D -> 3D world space bounds:
// Location polygon [x, y] maps directly to Three.js (x, elevationY, y)
export const MAP_BOUNDS = {
  minX: -80,
  maxX: 80,
  minZ: -50,
  maxZ: 50,
  width: 160,
  height: 100,
} as const;

export const START_DATE: GameDate = { year: 1337, month: 4, day: 1 };
export const END_YEAR = 1837;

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
// 6 Authentic EU5 Ages (1337–1837)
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
    endYear: 1837,
    color: '#d15660',
    description: 'Enlightenment ideals, mass conscription, industrial workshops, and upheaval.',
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
// 12 Map Modes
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
  { id: 'religion', label: 'Religion', shortcut: '6', description: 'Dominant faiths of the Old World', color: '#9c6ec4' },
  { id: 'culture', label: 'Culture', shortcut: '7', description: 'Regional tongues & peoples', color: '#5b8ec9' },
  { id: 'diplomacy', label: 'Diplomacy', shortcut: '8', description: 'Allies, enemies, subjects & wars', color: '#58b3a8' },
  { id: 'goods', label: 'Goods', shortcut: '9', description: 'Location RGO specialties', color: '#c98849' },
  { id: 'food', label: 'Food', shortcut: '0', description: 'Harvest surplus & granaries', color: '#95b84b' },
  { id: 'forts', label: 'Forts', shortcut: '-', description: 'Castles & Zones of Control', color: '#8a8279' },
  { id: 'disease', label: 'Disease', shortcut: '=', description: 'Black Death & contagion tracker', color: '#8f4eb5' },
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

export const SAVE_STORAGE_KEY = 'eu5_cute_save_v1';

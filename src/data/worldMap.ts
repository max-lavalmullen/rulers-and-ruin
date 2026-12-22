// ============================================================================
// Europa Universalis V (1337–1837) — 1337 Old World Geographic Map Generator
// Uses d3-delaunay Voronoi over ~365 historically anchored land & sea seeds
// so every polygon shares exact gap-free, overlap-free edges in MAP_BOUNDS.
// ============================================================================

import { Delaunay } from 'd3-delaunay';
import { MAP_BOUNDS } from '../shared/constants';
import type {
  Area,
  ClimateType,
  Location,
  Province,
  Region,
  RiverPath,
  TerrainType,
  TopographyType,
  Vec2,
  VegetationType,
} from '../shared/types';

// ----------------------------------------------------------------------------
// Geographic Projection: (lon, lat) -> [x, z] inside MAP_BOUNDS [-80..80, -50..50]
// North = -z, South = +z, West = -x, East = +x
// ----------------------------------------------------------------------------
export function projectGeo(lon: number, lat: number): Vec2 {
  const x = ((lon + 11.5) / 68.0) * 154 - 77;
  const z = ((64.5 - lat) / 38.5) * 94 - 47;
  return [
    Math.max(MAP_BOUNDS.minX + 0.5, Math.min(MAP_BOUNDS.maxX - 0.5, Number(x.toFixed(3)))),
    Math.max(MAP_BOUNDS.minZ + 0.5, Math.min(MAP_BOUNDS.maxZ - 0.5, Number(z.toFixed(3)))),
  ];
}

// ----------------------------------------------------------------------------
// Regions, Areas & Provinces Catalog
// ----------------------------------------------------------------------------
export const REGIONS: Record<string, Region> = {
  reg_western_europe: {
    id: 'reg_western_europe',
    name: 'Western Europe',
    areaIds: ['area_britain', 'area_ireland', 'area_northern_france', 'area_southern_france', 'area_low_countries'],
    color: '#6b94d9',
  },
  reg_iberia: {
    id: 'reg_iberia',
    name: 'Iberia',
    areaIds: ['area_castile', 'area_aragon', 'area_portugal_andalusia'],
    color: '#e09b52',
  },
  reg_central_europe: {
    id: 'reg_central_europe',
    name: 'Central Europe',
    areaIds: ['area_rhineland', 'area_north_germany', 'area_south_germany', 'area_bohemia_austria'],
    color: '#9c8c7a',
  },
  reg_italy: {
    id: 'reg_italy',
    name: 'Italy',
    areaIds: ['area_northern_italy', 'area_central_italy', 'area_southern_italy'],
    color: '#7ab86c',
  },
  reg_scandinavia: {
    id: 'reg_scandinavia',
    name: 'Scandinavia',
    areaIds: ['area_denmark_norway', 'area_sweden_finland'],
    color: '#5ca3c4',
  },
  reg_eastern_europe: {
    id: 'reg_eastern_europe',
    name: 'Eastern Europe & Steppe',
    areaIds: ['area_poland_baltic', 'area_lithuania_ruthenia', 'area_rus', 'area_steppe'],
    color: '#c97885',
  },
  reg_balkans: {
    id: 'reg_balkans',
    name: 'Balkans & Carpathia',
    areaIds: ['area_hungary', 'area_balkans_north', 'area_greece_thrace'],
    color: '#a372c2',
  },
  reg_near_east: {
    id: 'reg_near_east',
    name: 'Near East & Maghreb',
    areaIds: ['area_anatolia', 'area_caucasus_persia', 'area_levant_egypt', 'area_maghreb'],
    color: '#d9b459',
  },
  reg_seas: {
    id: 'reg_seas',
    name: 'Seas & Oceans',
    areaIds: ['area_atlantic', 'area_mediterranean', 'area_northern_seas', 'area_eastern_seas'],
    color: '#6ec4df',
  },
};

export const AREAS: Record<string, Area> = {
  area_britain: { id: 'area_britain', name: 'Great Britain', regionId: 'reg_western_europe', provinceIds: [] },
  area_ireland: { id: 'area_ireland', name: 'Ireland', regionId: 'reg_western_europe', provinceIds: [] },
  area_northern_france: { id: 'area_northern_france', name: 'Northern France', regionId: 'reg_western_europe', provinceIds: [] },
  area_southern_france: { id: 'area_southern_france', name: 'Southern France', regionId: 'reg_western_europe', provinceIds: [] },
  area_low_countries: { id: 'area_low_countries', name: 'Low Countries', regionId: 'reg_western_europe', provinceIds: [] },

  area_castile: { id: 'area_castile', name: 'Castile & León', regionId: 'reg_iberia', provinceIds: [] },
  area_aragon: { id: 'area_aragon', name: 'Crown of Aragon', regionId: 'reg_iberia', provinceIds: [] },
  area_portugal_andalusia: { id: 'area_portugal_andalusia', name: 'Portugal & Andalusia', regionId: 'reg_iberia', provinceIds: [] },

  area_rhineland: { id: 'area_rhineland', name: 'Rhineland & Westphalia', regionId: 'reg_central_europe', provinceIds: [] },
  area_north_germany: { id: 'area_north_germany', name: 'North Germany', regionId: 'reg_central_europe', provinceIds: [] },
  area_south_germany: { id: 'area_south_germany', name: 'Bavaria, Swabia & Alps', regionId: 'reg_central_europe', provinceIds: [] },
  area_bohemia_austria: { id: 'area_bohemia_austria', name: 'Bohemia & Austria', regionId: 'reg_central_europe', provinceIds: [] },

  area_northern_italy: { id: 'area_northern_italy', name: 'Northern Italy', regionId: 'reg_italy', provinceIds: [] },
  area_central_italy: { id: 'area_central_italy', name: 'Central Italy', regionId: 'reg_italy', provinceIds: [] },
  area_southern_italy: { id: 'area_southern_italy', name: 'Mezzogiorno & Islands', regionId: 'reg_italy', provinceIds: [] },

  area_denmark_norway: { id: 'area_denmark_norway', name: 'Denmark & Norway', regionId: 'reg_scandinavia', provinceIds: [] },
  area_sweden_finland: { id: 'area_sweden_finland', name: 'Sweden & Finland', regionId: 'reg_scandinavia', provinceIds: [] },

  area_poland_baltic: { id: 'area_poland_baltic', name: 'Poland & Prussia', regionId: 'reg_eastern_europe', provinceIds: [] },
  area_lithuania_ruthenia: { id: 'area_lithuania_ruthenia', name: 'Lithuania & Ruthenia', regionId: 'reg_eastern_europe', provinceIds: [] },
  area_rus: { id: 'area_rus', name: 'Rus Principalities', regionId: 'reg_eastern_europe', provinceIds: [] },
  area_steppe: { id: 'area_steppe', name: 'Pontic & Volga Steppe', regionId: 'reg_eastern_europe', provinceIds: [] },

  area_hungary: { id: 'area_hungary', name: 'Carpathian Basin', regionId: 'reg_balkans', provinceIds: [] },
  area_balkans_north: { id: 'area_balkans_north', name: 'Serbia, Bulgaria & Wallachia', regionId: 'reg_balkans', provinceIds: [] },
  area_greece_thrace: { id: 'area_greece_thrace', name: 'Greece & Thrace', regionId: 'reg_balkans', provinceIds: [] },

  area_anatolia: { id: 'area_anatolia', name: 'Anatolia', regionId: 'reg_near_east', provinceIds: [] },
  area_caucasus_persia: { id: 'area_caucasus_persia', name: 'Caucasus, Mesopotamia & Persia', regionId: 'reg_near_east', provinceIds: [] },
  area_levant_egypt: { id: 'area_levant_egypt', name: 'Levant & Egypt', regionId: 'reg_near_east', provinceIds: [] },
  area_maghreb: { id: 'area_maghreb', name: 'Maghreb', regionId: 'reg_near_east', provinceIds: [] },

  area_atlantic: { id: 'area_atlantic', name: 'Atlantic & Channel', regionId: 'reg_seas', provinceIds: [] },
  area_mediterranean: { id: 'area_mediterranean', name: 'Mediterranean Sea', regionId: 'reg_seas', provinceIds: [] },
  area_northern_seas: { id: 'area_northern_seas', name: 'North & Baltic Seas', regionId: 'reg_seas', provinceIds: [] },
  area_eastern_seas: { id: 'area_eastern_seas', name: 'Black, Caspian & Red Seas', regionId: 'reg_seas', provinceIds: [] },
};

// ----------------------------------------------------------------------------
// Location Seed Definition
// Compact tuple-like object describing each 1337 historical location or sea zone
// ----------------------------------------------------------------------------
export interface LocationSeed {
  id: string;
  name: string;
  lon: number;
  lat: number;
  provinceId: string;
  provinceName: string;
  areaId: string;
  ownerId: string | null;
  terrain: TerrainType;
  rgo: string;
  dev?: number;
  fort?: number;
  road?: number;
  harbor?: number;
  elev?: number;
  isSea?: boolean;
  culture?: string;
  religion?: string;
}

// ============================================================================
// ~312 Historical Land Locations + ~54 Sea Zones = ~366 Total Locations
// ============================================================================
export const LAND_SEEDS: LocationSeed[] = [
  // ======================== GREAT BRITAIN (16) ========================
  { id: 'london', name: 'London', lon: -0.1, lat: 51.5, provinceId: 'prov_home_counties', provinceName: 'Home Counties', areaId: 'area_britain', ownerId: 'england', terrain: 'farmlands', rgo: 'wool', dev: 38, fort: 1, road: 2, harbor: 88 },
  { id: 'dover', name: 'Kent & Dover', lon: 1.3, lat: 51.2, provinceId: 'prov_home_counties', provinceName: 'Home Counties', areaId: 'area_britain', ownerId: 'england', terrain: 'coast', rgo: 'fish', dev: 22, fort: 1, road: 2, harbor: 72 },
  { id: 'southampton', name: 'Wessex', lon: -1.4, lat: 51.0, provinceId: 'prov_home_counties', provinceName: 'Home Counties', areaId: 'area_britain', ownerId: 'england', terrain: 'plains', rgo: 'wheat', dev: 24, road: 1, harbor: 68 },
  { id: 'norwich', name: 'East Anglia', lon: 1.3, lat: 52.6, provinceId: 'prov_home_counties', provinceName: 'Home Counties', areaId: 'area_britain', ownerId: 'england', terrain: 'farmlands', rgo: 'wool', dev: 26, road: 1, harbor: 55 },
  { id: 'oxford', name: 'Oxford', lon: -1.3, lat: 51.8, provinceId: 'prov_midlands', provinceName: 'Midlands', areaId: 'area_britain', ownerId: 'england', terrain: 'farmlands', rgo: 'wheat', dev: 25, road: 2 },
  { id: 'bristol', name: 'Bristol', lon: -2.6, lat: 51.4, provinceId: 'prov_west_country', provinceName: 'West Country', areaId: 'area_britain', ownerId: 'england', terrain: 'hills', rgo: 'wool', dev: 24, road: 1, harbor: 74 },
  { id: 'cornwall', name: 'Cornwall', lon: -4.8, lat: 50.4, provinceId: 'prov_west_country', provinceName: 'West Country', areaId: 'area_britain', ownerId: 'england', terrain: 'hills', rgo: 'iron', dev: 16, harbor: 58 },
  { id: 'coventry', name: 'Mercia', lon: -1.5, lat: 52.5, provinceId: 'prov_midlands', provinceName: 'Midlands', areaId: 'area_britain', ownerId: 'england', terrain: 'plains', rgo: 'livestock', dev: 21, road: 1 },
  { id: 'lincoln', name: 'Lincolnshire', lon: -0.5, lat: 53.2, provinceId: 'prov_midlands', provinceName: 'Midlands', areaId: 'area_britain', ownerId: 'england', terrain: 'marsh', rgo: 'wool', dev: 19, harbor: 40 },
  { id: 'wales', name: 'Gwynedd & Wales', lon: -3.7, lat: 52.4, provinceId: 'prov_wales', provinceName: 'Wales', areaId: 'area_britain', ownerId: 'england', terrain: 'hills', rgo: 'livestock', dev: 16, fort: 1, elev: 0.44, culture: 'welsh' },
  { id: 'york', name: 'York', lon: -1.1, lat: 54.0, provinceId: 'prov_northumbria', provinceName: 'Northumbria', areaId: 'area_britain', ownerId: 'england', terrain: 'plains', rgo: 'wool', dev: 24, fort: 1, road: 1 },
  { id: 'lancaster', name: 'Lancaster', lon: -2.8, lat: 53.9, provinceId: 'prov_northumbria', provinceName: 'Northumbria', areaId: 'area_britain', ownerId: 'england', terrain: 'hills', rgo: 'livestock', dev: 17, harbor: 45 },
  { id: 'newcastle', name: 'Northumberland', lon: -1.6, lat: 55.0, provinceId: 'prov_northumbria', provinceName: 'Northumbria', areaId: 'area_britain', ownerId: 'england', terrain: 'hills', rgo: 'stone', dev: 18, fort: 1, harbor: 52 },
  { id: 'edinburgh', name: 'Lothian', lon: -3.2, lat: 55.9, provinceId: 'prov_lowlands', provinceName: 'Scottish Lowlands', areaId: 'area_britain', ownerId: 'scotland', terrain: 'hills', rgo: 'fish', dev: 22, fort: 1, road: 1, harbor: 65, culture: 'scottish' },
  { id: 'ayrshire', name: 'Strathclyde', lon: -4.5, lat: 55.6, provinceId: 'prov_lowlands', provinceName: 'Scottish Lowlands', areaId: 'area_britain', ownerId: 'scotland', terrain: 'hills', rgo: 'livestock', dev: 16, harbor: 50, culture: 'scottish' },
  { id: 'aberdeen', name: 'Highlands', lon: -3.6, lat: 57.3, provinceId: 'prov_highlands', provinceName: 'Scottish Highlands', areaId: 'area_britain', ownerId: 'scotland', terrain: 'mountains', rgo: 'wool', dev: 12, elev: 0.62, harbor: 45, culture: 'scottish' },

  // ======================== IRELAND (5) ========================
  { id: 'dublin', name: 'Dublin', lon: -6.3, lat: 53.3, provinceId: 'prov_leinster', provinceName: 'Leinster', areaId: 'area_ireland', ownerId: 'ireland', terrain: 'grasslands', rgo: 'livestock', dev: 20, fort: 1, road: 1, harbor: 72, culture: 'irish' },
  { id: 'ulster', name: 'Ulster', lon: -6.5, lat: 54.8, provinceId: 'prov_ulster', provinceName: 'Ulster', areaId: 'area_ireland', ownerId: 'ireland', terrain: 'hills', rgo: 'fish', dev: 14, harbor: 50, culture: 'irish' },
  { id: 'connacht', name: 'Connacht', lon: -8.9, lat: 53.6, provinceId: 'prov_ulster', provinceName: 'Ulster', areaId: 'area_ireland', ownerId: 'ireland', terrain: 'marsh', rgo: 'livestock', dev: 12, harbor: 42, culture: 'irish' },
  { id: 'munster', name: 'Munster', lon: -8.5, lat: 52.1, provinceId: 'prov_munster', provinceName: 'Munster', areaId: 'area_ireland', ownerId: 'ireland', terrain: 'grasslands', rgo: 'wheat', dev: 16, harbor: 58, culture: 'irish' },
  { id: 'kilkenny', name: 'Ormond', lon: -7.2, lat: 52.6, provinceId: 'prov_leinster', provinceName: 'Leinster', areaId: 'area_ireland', ownerId: 'ireland', terrain: 'plains', rgo: 'wheat', dev: 15, culture: 'irish' },

  // ======================== LOW COUNTRIES (9) ========================
  { id: 'bruges', name: 'Bruges', lon: 3.2, lat: 51.2, provinceId: 'prov_flanders', provinceName: 'Flanders', areaId: 'area_low_countries', ownerId: 'flanders', terrain: 'farmlands', rgo: 'cloth', dev: 40, fort: 1, road: 2, harbor: 88, culture: 'flemish' },
  { id: 'ghent', name: 'Ghent', lon: 3.8, lat: 51.0, provinceId: 'prov_flanders', provinceName: 'Flanders', areaId: 'area_low_countries', ownerId: 'flanders', terrain: 'farmlands', rgo: 'cloth', dev: 36, road: 2, culture: 'flemish' },
  { id: 'antwerp', name: 'Antwerp', lon: 4.4, lat: 51.3, provinceId: 'prov_brabant', provinceName: 'Brabant', areaId: 'area_low_countries', ownerId: 'brabant', terrain: 'farmlands', rgo: 'fine_cloth', dev: 35, fort: 1, road: 2, harbor: 85, culture: 'flemish' },
  { id: 'brussels', name: 'Brussels', lon: 4.4, lat: 50.6, provinceId: 'prov_brabant', provinceName: 'Brabant', areaId: 'area_low_countries', ownerId: 'brabant', terrain: 'plains', rgo: 'wheat', dev: 30, road: 2, culture: 'flemish' },
  { id: 'liege', name: 'Liège', lon: 5.6, lat: 50.6, provinceId: 'prov_brabant', provinceName: 'Brabant', areaId: 'area_low_countries', ownerId: 'brabant', terrain: 'hills', rgo: 'iron', dev: 24, road: 1, culture: 'french' },
  { id: 'amsterdam', name: 'Holland', lon: 4.9, lat: 52.4, provinceId: 'prov_holland', provinceName: 'Holland', areaId: 'area_low_countries', ownerId: 'holland', terrain: 'marsh', rgo: 'fish', dev: 32, fort: 1, road: 2, harbor: 86, culture: 'dutch' },
  { id: 'utrecht', name: 'Utrecht', lon: 5.2, lat: 52.0, provinceId: 'prov_holland', provinceName: 'Holland', areaId: 'area_low_countries', ownerId: 'holland', terrain: 'farmlands', rgo: 'livestock', dev: 26, road: 2, culture: 'dutch' },
  { id: 'friesland', name: 'Friesland', lon: 5.9, lat: 53.1, provinceId: 'prov_holland', provinceName: 'Holland', areaId: 'area_low_countries', ownerId: 'holland', terrain: 'marsh', rgo: 'livestock', dev: 20, harbor: 58, culture: 'dutch' },
  { id: 'luxembourg', name: 'Luxembourg', lon: 6.1, lat: 49.6, provinceId: 'prov_luxembourg', provinceName: 'Luxembourg', areaId: 'area_low_countries', ownerId: 'bohemia', terrain: 'woods', rgo: 'iron', dev: 20, fort: 1, road: 1, culture: 'rhenish' },

  // ======================== FRANCE (29) ========================
  { id: 'paris', name: 'Paris', lon: 2.3, lat: 48.9, provinceId: 'prov_ile_de_france', provinceName: 'Île-de-France', areaId: 'area_northern_france', ownerId: 'france', terrain: 'farmlands', rgo: 'wheat', dev: 44, fort: 2, road: 2 },
  { id: 'orleans', name: 'Orléans', lon: 1.9, lat: 47.9, provinceId: 'prov_ile_de_france', provinceName: 'Île-de-France', areaId: 'area_northern_france', ownerId: 'france', terrain: 'farmlands', rgo: 'wheat', dev: 28, road: 2 },
  { id: 'chartres', name: 'Chartres', lon: 1.4, lat: 48.4, provinceId: 'prov_ile_de_france', provinceName: 'Île-de-France', areaId: 'area_northern_france', ownerId: 'france', terrain: 'farmlands', rgo: 'wheat', dev: 24, road: 1 },
  { id: 'calais', name: 'Calais & Artois', lon: 1.9, lat: 50.8, provinceId: 'prov_picardy', provinceName: 'Picardy', areaId: 'area_northern_france', ownerId: 'england', terrain: 'coast', rgo: 'fish', dev: 24, fort: 1, road: 2, harbor: 72 },
  { id: 'amiens', name: 'Picardy', lon: 2.3, lat: 49.9, provinceId: 'prov_picardy', provinceName: 'Picardy', areaId: 'area_northern_france', ownerId: 'france', terrain: 'farmlands', rgo: 'cloth', dev: 26, road: 2 },
  { id: 'reims', name: 'Champagne', lon: 4.0, lat: 49.2, provinceId: 'prov_champagne', provinceName: 'Champagne', areaId: 'area_northern_france', ownerId: 'france', terrain: 'plains', rgo: 'wine', dev: 29, road: 2 },
  { id: 'troyes', name: 'Troyes', lon: 4.1, lat: 48.3, provinceId: 'prov_champagne', provinceName: 'Champagne', areaId: 'area_northern_france', ownerId: 'france', terrain: 'plains', rgo: 'cloth', dev: 25, road: 1 },
  { id: 'rouen', name: 'Normandy', lon: 1.1, lat: 49.4, provinceId: 'prov_normandy', provinceName: 'Normandy', areaId: 'area_northern_france', ownerId: 'france', terrain: 'farmlands', rgo: 'livestock', dev: 30, fort: 1, road: 2, harbor: 72 },
  { id: 'caen', name: 'Basse-Normandie', lon: -0.4, lat: 49.2, provinceId: 'prov_normandy', provinceName: 'Normandy', areaId: 'area_northern_france', ownerId: 'france', terrain: 'grasslands', rgo: 'stone', dev: 24, harbor: 62 },
  { id: 'angers', name: 'Anjou & Maine', lon: -0.5, lat: 47.5, provinceId: 'prov_loire', provinceName: 'Val de Loire', areaId: 'area_northern_france', ownerId: 'france', terrain: 'farmlands', rgo: 'wine', dev: 25, road: 1 },
  { id: 'tours', name: 'Touraine', lon: 0.7, lat: 47.3, provinceId: 'prov_loire', provinceName: 'Val de Loire', areaId: 'area_northern_france', ownerId: 'france', terrain: 'farmlands', rgo: 'wheat', dev: 25, road: 2 },
  { id: 'bourges', name: 'Berry', lon: 2.4, lat: 47.0, provinceId: 'prov_loire', provinceName: 'Val de Loire', areaId: 'area_northern_france', ownerId: 'france', terrain: 'plains', rgo: 'wool', dev: 22, road: 1 },
  { id: 'nantes', name: 'Nantes', lon: -1.6, lat: 47.2, provinceId: 'prov_brittany', provinceName: 'Brittany', areaId: 'area_northern_france', ownerId: 'brittany', terrain: 'coast', rgo: 'salt', dev: 25, fort: 1, road: 1, harbor: 74, culture: 'breton' },
  { id: 'rennes', name: 'Rennes', lon: -1.7, lat: 48.1, provinceId: 'prov_brittany', provinceName: 'Brittany', areaId: 'area_northern_france', ownerId: 'brittany', terrain: 'woods', rgo: 'wheat', dev: 22, culture: 'breton' },
  { id: 'brest', name: 'Finistère', lon: -4.2, lat: 48.3, provinceId: 'prov_brittany', provinceName: 'Brittany', areaId: 'area_northern_france', ownerId: 'brittany', terrain: 'coast', rgo: 'fish', dev: 18, harbor: 70, culture: 'breton' },
  { id: 'dijon', name: 'Burgundy', lon: 5.0, lat: 47.3, provinceId: 'prov_burgundy', provinceName: 'Burgundy', areaId: 'area_northern_france', ownerId: 'burgundy', terrain: 'plains', rgo: 'wine', dev: 30, fort: 1, road: 2 },
  { id: 'besancon', name: 'Franche-Comté', lon: 6.0, lat: 47.2, provinceId: 'prov_burgundy', provinceName: 'Burgundy', areaId: 'area_northern_france', ownerId: 'burgundy', terrain: 'hills', rgo: 'salt', dev: 22, road: 1 },
  { id: 'nancy', name: 'Lorraine', lon: 6.2, lat: 48.7, provinceId: 'prov_champagne', provinceName: 'Champagne', areaId: 'area_northern_france', ownerId: 'burgundy', terrain: 'woods', rgo: 'iron', dev: 23, road: 1 },

  // Southern France
  { id: 'poitiers', name: 'Poitou', lon: 0.3, lat: 46.5, provinceId: 'prov_poitou', provinceName: 'Poitou', areaId: 'area_southern_france', ownerId: 'france', terrain: 'plains', rgo: 'salt', dev: 23, road: 1, harbor: 55 },
  { id: 'limoges', name: 'Limousin', lon: 1.3, lat: 45.8, provinceId: 'prov_poitou', provinceName: 'Poitou', areaId: 'area_southern_france', ownerId: 'france', terrain: 'hills', rgo: 'livestock', dev: 19, culture: 'occitan' },
  { id: 'clermont', name: 'Auvergne', lon: 3.1, lat: 45.8, provinceId: 'prov_auvergne', provinceName: 'Auvergne', areaId: 'area_southern_france', ownerId: 'france', terrain: 'hills', rgo: 'livestock', dev: 20, elev: 0.45, culture: 'occitan' },
  { id: 'lyon', name: 'Lyon', lon: 4.8, lat: 45.7, provinceId: 'prov_auvergne', provinceName: 'Auvergne', areaId: 'area_southern_france', ownerId: 'france', terrain: 'plains', rgo: 'silk', dev: 32, fort: 1, road: 2, culture: 'french' },
  { id: 'bordeaux', name: 'Bordeaux', lon: -0.6, lat: 44.8, provinceId: 'prov_aquitaine', provinceName: 'Aquitaine', areaId: 'area_southern_france', ownerId: 'aquitaine', terrain: 'farmlands', rgo: 'wine', dev: 32, fort: 1, road: 2, harbor: 82, culture: 'occitan' },
  { id: 'bayonne', name: 'Gascony', lon: -1.4, lat: 43.5, provinceId: 'prov_aquitaine', provinceName: 'Aquitaine', areaId: 'area_southern_france', ownerId: 'aquitaine', terrain: 'woods', rgo: 'timber', dev: 20, harbor: 60, culture: 'occitan' },
  { id: 'perigueux', name: 'Périgord', lon: 0.7, lat: 45.1, provinceId: 'prov_aquitaine', provinceName: 'Aquitaine', areaId: 'area_southern_france', ownerId: 'aquitaine', terrain: 'woods', rgo: 'wine', dev: 20, culture: 'occitan' },
  { id: 'toulouse', name: 'Toulouse', lon: 1.4, lat: 43.6, provinceId: 'prov_languedoc', provinceName: 'Languedoc', areaId: 'area_southern_france', ownerId: 'france', terrain: 'farmlands', rgo: 'wheat', dev: 30, fort: 1, road: 2, culture: 'occitan' },
  { id: 'montpellier', name: 'Languedoc', lon: 3.8, lat: 43.6, provinceId: 'prov_languedoc', provinceName: 'Languedoc', areaId: 'area_southern_france', ownerId: 'france', terrain: 'coast', rgo: 'wine', dev: 26, road: 2, harbor: 68, culture: 'occitan' },
  { id: 'avignon', name: 'Avignon', lon: 4.8, lat: 44.0, provinceId: 'prov_provence', provinceName: 'Provence', areaId: 'area_southern_france', ownerId: 'papal_states', terrain: 'plains', rgo: 'paper', dev: 32, fort: 1, road: 2, culture: 'occitan' },
  { id: 'marseille', name: 'Provence', lon: 5.5, lat: 43.3, provinceId: 'prov_provence', provinceName: 'Provence', areaId: 'area_southern_france', ownerId: 'naples', terrain: 'coast', rgo: 'olives', dev: 29, road: 2, harbor: 84, culture: 'occitan' },

  // ======================== IBERIA (25) ========================
  { id: 'toledo', name: 'Toledo', lon: -4.0, lat: 39.9, provinceId: 'prov_castile_new', provinceName: 'New Castile', areaId: 'area_castile', ownerId: 'castile', terrain: 'hills', rgo: 'weaponry', dev: 34, fort: 2, road: 2 },
  { id: 'madrid', name: 'Madrid', lon: -3.7, lat: 40.5, provinceId: 'prov_castile_new', provinceName: 'New Castile', areaId: 'area_castile', ownerId: 'castile', terrain: 'plains', rgo: 'wool', dev: 25, road: 1 },
  { id: 'cuenca', name: 'La Mancha', lon: -2.1, lat: 39.6, provinceId: 'prov_castile_new', provinceName: 'New Castile', areaId: 'area_castile', ownerId: 'castile', terrain: 'steppe', rgo: 'wool', dev: 20 },
  { id: 'burgos', name: 'Old Castile', lon: -3.7, lat: 42.3, provinceId: 'prov_castile_old', provinceName: 'Old Castile', areaId: 'area_castile', ownerId: 'castile', terrain: 'hills', rgo: 'wool', dev: 27, fort: 1, road: 2 },
  { id: 'valladolid', name: 'Valladolid', lon: -4.7, lat: 41.6, provinceId: 'prov_castile_old', provinceName: 'Old Castile', areaId: 'area_castile', ownerId: 'castile', terrain: 'plains', rgo: 'wheat', dev: 26, road: 2 },
  { id: 'leon', name: 'León', lon: -5.6, lat: 42.6, provinceId: 'prov_leon', provinceName: 'León & Galicia', areaId: 'area_castile', ownerId: 'castile', terrain: 'hills', rgo: 'livestock', dev: 22, road: 1 },
  { id: 'santiago', name: 'Galicia', lon: -8.5, lat: 42.9, provinceId: 'prov_leon', provinceName: 'León & Galicia', areaId: 'area_castile', ownerId: 'castile', terrain: 'hills', rgo: 'fish', dev: 21, harbor: 66 },
  { id: 'asturias', name: 'Asturias', lon: -5.8, lat: 43.4, provinceId: 'prov_leon', provinceName: 'León & Galicia', areaId: 'area_castile', ownerId: 'castile', terrain: 'mountains', rgo: 'iron', dev: 18, elev: 0.65, harbor: 52 },
  { id: 'bilbao', name: 'Vizcaya', lon: -2.9, lat: 43.2, provinceId: 'prov_castile_old', provinceName: 'Old Castile', areaId: 'area_castile', ownerId: 'castile', terrain: 'hills', rgo: 'iron', dev: 22, harbor: 68, culture: 'basque' },
  { id: 'salamanca', name: 'Salamanca', lon: -5.7, lat: 40.9, provinceId: 'prov_extremadura', provinceName: 'Extremadura', areaId: 'area_castile', ownerId: 'castile', terrain: 'plains', rgo: 'wheat', dev: 23, road: 1 },
  { id: 'badajoz', name: 'Extremadura', lon: -6.7, lat: 38.9, provinceId: 'prov_extremadura', provinceName: 'Extremadura', areaId: 'area_castile', ownerId: 'castile', terrain: 'steppe', rgo: 'livestock', dev: 19, fort: 1 },
  { id: 'murcia', name: 'Murcia', lon: -1.2, lat: 38.0, provinceId: 'prov_murcia', provinceName: 'Murcia', areaId: 'area_castile', ownerId: 'castile', terrain: 'hills', rgo: 'silk', dev: 22, harbor: 56 },
  { id: 'pamplona', name: 'Navarre', lon: -1.6, lat: 42.8, provinceId: 'prov_navarre', provinceName: 'Navarre', areaId: 'area_aragon', ownerId: 'navarre', terrain: 'mountains', rgo: 'iron', dev: 21, fort: 1, elev: 0.72, culture: 'basque' },
  { id: 'zaragoza', name: 'Aragon', lon: -0.9, lat: 41.6, provinceId: 'prov_aragon', provinceName: 'Aragon', areaId: 'area_aragon', ownerId: 'aragon', terrain: 'hills', rgo: 'wool', dev: 26, fort: 1, road: 2 },
  { id: 'barcelona', name: 'Barcelona', lon: 2.1, lat: 41.4, provinceId: 'prov_catalonia', provinceName: 'Catalonia', areaId: 'area_aragon', ownerId: 'aragon', terrain: 'coast', rgo: 'cloth', dev: 36, fort: 1, road: 2, harbor: 86, culture: 'catalan' },
  { id: 'tarragona', name: 'Urgell', lon: 1.1, lat: 42.2, provinceId: 'prov_catalonia', provinceName: 'Catalonia', areaId: 'area_aragon', ownerId: 'aragon', terrain: 'mountains', rgo: 'timber', dev: 19, elev: 0.76, culture: 'catalan' },
  { id: 'valencia', name: 'Valencia', lon: -0.4, lat: 39.5, provinceId: 'prov_valencia', provinceName: 'Valencia', areaId: 'area_aragon', ownerId: 'aragon', terrain: 'farmlands', rgo: 'silk', dev: 32, road: 2, harbor: 78, culture: 'catalan' },
  { id: 'mallorca', name: 'Mallorca', lon: 3.0, lat: 39.6, provinceId: 'prov_valencia', provinceName: 'Valencia', areaId: 'area_aragon', ownerId: 'aragon', terrain: 'coast', rgo: 'olives', dev: 22, harbor: 76, culture: 'catalan' },
  { id: 'lisboa', name: 'Lisboa', lon: -9.1, lat: 38.7, provinceId: 'prov_estremadura_pt', provinceName: 'Estremadura', areaId: 'area_portugal_andalusia', ownerId: 'portugal', terrain: 'coast', rgo: 'fish', dev: 34, fort: 1, road: 2, harbor: 92, culture: 'portuguese' },
  { id: 'porto', name: 'Porto', lon: -8.6, lat: 41.1, provinceId: 'prov_beira', provinceName: 'Beira & Minho', areaId: 'area_portugal_andalusia', ownerId: 'portugal', terrain: 'hills', rgo: 'wine', dev: 26, road: 1, harbor: 74, culture: 'portuguese' },
  { id: 'coimbra', name: 'Coimbra', lon: -8.4, lat: 40.1, provinceId: 'prov_beira', provinceName: 'Beira & Minho', areaId: 'area_portugal_andalusia', ownerId: 'portugal', terrain: 'plains', rgo: 'olives', dev: 23, road: 1, culture: 'portuguese' },
  { id: 'algarve', name: 'Algarve', lon: -8.0, lat: 37.2, provinceId: 'prov_estremadura_pt', provinceName: 'Estremadura', areaId: 'area_portugal_andalusia', ownerId: 'portugal', terrain: 'coast', rgo: 'fish', dev: 20, harbor: 68, culture: 'portuguese' },
  { id: 'sevilla', name: 'Sevilla', lon: -6.0, lat: 37.4, provinceId: 'prov_andalusia', provinceName: 'Andalusia', areaId: 'area_portugal_andalusia', ownerId: 'castile', terrain: 'farmlands', rgo: 'olives', dev: 36, fort: 1, road: 2, harbor: 88 },
  { id: 'cordoba', name: 'Córdoba', lon: -4.8, lat: 37.9, provinceId: 'prov_andalusia', provinceName: 'Andalusia', areaId: 'area_portugal_andalusia', ownerId: 'castile', terrain: 'plains', rgo: 'horses', dev: 28, road: 2 },
  { id: 'granada', name: 'Granada', lon: -3.6, lat: 37.2, provinceId: 'prov_granada', provinceName: 'Granada', areaId: 'area_portugal_andalusia', ownerId: 'granada', terrain: 'mountains', rgo: 'silk', dev: 32, fort: 2, road: 2, elev: 0.68, culture: 'andalusian', religion: 'sunni' },
  { id: 'gibraltar', name: 'Gibraltar & Málaga', lon: -5.3, lat: 36.2, provinceId: 'prov_granada', provinceName: 'Granada', areaId: 'area_portugal_andalusia', ownerId: 'granada', terrain: 'hills', rgo: 'fish', dev: 23, fort: 1, harbor: 76, culture: 'andalusian', religion: 'sunni' },

  // ======================== GERMANY, ALPS, BOHEMIA & AUSTRIA (44) ========================
  // Rhineland
  { id: 'cologne', name: 'Köln', lon: 7.0, lat: 50.9, provinceId: 'prov_rhineland', provinceName: 'Rhineland', areaId: 'area_rhineland', ownerId: 'cologne', terrain: 'farmlands', rgo: 'wine', dev: 36, fort: 1, road: 2, culture: 'rhenish' },
  { id: 'trier', name: 'Trier', lon: 6.7, lat: 49.8, provinceId: 'prov_rhineland', provinceName: 'Rhineland', areaId: 'area_rhineland', ownerId: 'cologne', terrain: 'hills', rgo: 'wine', dev: 24, road: 2, culture: 'rhenish' },
  { id: 'frankfurt', name: 'Mainz & Frankfurt', lon: 8.6, lat: 50.1, provinceId: 'prov_hesse', provinceName: 'Hesse & Main', areaId: 'area_rhineland', ownerId: 'palatinate', terrain: 'farmlands', rgo: 'paper', dev: 34, fort: 1, road: 2, culture: 'rhenish' },
  { id: 'heidelberg', name: 'Palatinate', lon: 8.7, lat: 49.3, provinceId: 'prov_palatinate', provinceName: 'Palatinate', areaId: 'area_rhineland', ownerId: 'palatinate', terrain: 'plains', rgo: 'wine', dev: 29, fort: 1, road: 2, culture: 'rhenish' },
  { id: 'strasbourg', name: 'Alsace', lon: 7.7, lat: 48.6, provinceId: 'prov_palatinate', provinceName: 'Palatinate', areaId: 'area_rhineland', ownerId: 'palatinate', terrain: 'farmlands', rgo: 'wheat', dev: 28, road: 2, culture: 'swabian' },
  { id: 'munster', name: 'Westphalia', lon: 7.6, lat: 51.9, provinceId: 'prov_westphalia', provinceName: 'Westphalia', areaId: 'area_rhineland', ownerId: 'cologne', terrain: 'plains', rgo: 'cloth', dev: 25, road: 1, culture: 'rhenish' },
  { id: 'kassel', name: 'Hesse', lon: 9.5, lat: 51.3, provinceId: 'prov_hesse', provinceName: 'Hesse & Main', areaId: 'area_rhineland', ownerId: 'palatinate', terrain: 'woods', rgo: 'timber', dev: 22, road: 1, culture: 'rhenish' },

  // North Germany
  { id: 'lubeck', name: 'Lübeck', lon: 10.7, lat: 53.9, provinceId: 'prov_holstein', provinceName: 'Holstein & Hansa', areaId: 'area_north_germany', ownerId: 'hanseatic_league', terrain: 'coast', rgo: 'salt', dev: 38, fort: 1, road: 2, harbor: 92, culture: 'saxon' },
  { id: 'hamburg', name: 'Hamburg', lon: 9.9, lat: 53.5, provinceId: 'prov_holstein', provinceName: 'Holstein & Hansa', areaId: 'area_north_germany', ownerId: 'hanseatic_league', terrain: 'coast', rgo: 'naval_supplies', dev: 34, road: 2, harbor: 88, culture: 'saxon' },
  { id: 'bremen', name: 'Bremen', lon: 8.8, lat: 53.1, provinceId: 'prov_hanover', provinceName: 'Lower Saxony', areaId: 'area_north_germany', ownerId: 'hanseatic_league', terrain: 'marsh', rgo: 'fish', dev: 26, harbor: 76, culture: 'saxon' },
  { id: 'hannover', name: 'Brunswick', lon: 9.8, lat: 52.3, provinceId: 'prov_hanover', provinceName: 'Lower Saxony', areaId: 'area_north_germany', ownerId: 'saxony', terrain: 'plains', rgo: 'salt', dev: 25, road: 1, culture: 'saxon' },
  { id: 'magdeburg', name: 'Magdeburg', lon: 11.6, lat: 52.1, provinceId: 'prov_saxony', provinceName: 'Saxony', areaId: 'area_north_germany', ownerId: 'saxony', terrain: 'farmlands', rgo: 'wheat', dev: 27, road: 2, culture: 'saxon' },
  { id: 'wittenberg', name: 'Wittenberg', lon: 12.6, lat: 51.8, provinceId: 'prov_saxony', provinceName: 'Saxony', areaId: 'area_north_germany', ownerId: 'saxony', terrain: 'plains', rgo: 'cloth', dev: 26, road: 1, culture: 'saxon' },
  { id: 'dresden', name: 'Meissen', lon: 13.7, lat: 51.1, provinceId: 'prov_saxony', provinceName: 'Saxony', areaId: 'area_north_germany', ownerId: 'saxony', terrain: 'hills', rgo: 'silver', dev: 30, fort: 1, road: 2, culture: 'saxon' },
  { id: 'erfurt', name: 'Thuringia', lon: 11.0, lat: 51.0, provinceId: 'prov_saxony', provinceName: 'Saxony', areaId: 'area_north_germany', ownerId: 'saxony', terrain: 'woods', rgo: 'wool', dev: 24, road: 1, culture: 'saxon' },
  { id: 'berlin', name: 'Brandenburg', lon: 13.4, lat: 52.5, provinceId: 'prov_brandenburg', provinceName: 'Brandenburg', areaId: 'area_north_germany', ownerId: 'brandenburg', terrain: 'woods', rgo: 'timber', dev: 26, fort: 1, road: 1, culture: 'saxon' },
  { id: 'rostock', name: 'Mecklenburg', lon: 12.2, lat: 54.0, provinceId: 'prov_pomerania', provinceName: 'Pomerania', areaId: 'area_north_germany', ownerId: 'hanseatic_league', terrain: 'coast', rgo: 'fish', dev: 24, harbor: 72, culture: 'saxon' },
  { id: 'stettin', name: 'Stettin', lon: 14.6, lat: 53.5, provinceId: 'prov_pomerania', provinceName: 'Pomerania', areaId: 'area_north_germany', ownerId: 'brandenburg', terrain: 'coast', rgo: 'grain' === 'grain' ? 'wheat' : 'wheat', dev: 24, harbor: 70, culture: 'saxon' },
  { id: 'frankfurt_oder', name: 'Neumark', lon: 15.2, lat: 52.4, provinceId: 'prov_brandenburg', provinceName: 'Brandenburg', areaId: 'area_north_germany', ownerId: 'brandenburg', terrain: 'woods', rgo: 'livestock', dev: 20, culture: 'saxon' },

  // South Germany & Alps
  { id: 'munich', name: 'München', lon: 11.6, lat: 48.1, provinceId: 'prov_bavaria', provinceName: 'Bavaria', areaId: 'area_south_germany', ownerId: 'bavaria', terrain: 'plains', rgo: 'wheat', dev: 34, fort: 1, road: 2, culture: 'bavarian' },
  { id: 'regensburg', name: 'Regensburg', lon: 12.1, lat: 49.0, provinceId: 'prov_bavaria', provinceName: 'Bavaria', areaId: 'area_south_germany', ownerId: 'bavaria', terrain: 'plains', rgo: 'salt', dev: 28, road: 2, culture: 'bavarian' },
  { id: 'nuremberg', name: 'Nürnberg', lon: 11.1, lat: 49.5, provinceId: 'prov_franconia', provinceName: 'Franconia', areaId: 'area_south_germany', ownerId: 'bavaria', terrain: 'plains', rgo: 'tools', dev: 33, fort: 1, road: 2, culture: 'bavarian' },
  { id: 'wurzburg', name: 'Franconia', lon: 9.9, lat: 49.8, provinceId: 'prov_franconia', provinceName: 'Franconia', areaId: 'area_south_germany', ownerId: 'bavaria', terrain: 'hills', rgo: 'wine', dev: 25, road: 1, culture: 'bavarian' },
  { id: 'augsburg', name: 'Augsburg', lon: 10.7, lat: 48.4, provinceId: 'prov_swabia', provinceName: 'Swabia', areaId: 'area_south_germany', ownerId: 'bavaria', terrain: 'farmlands', rgo: 'fine_cloth', dev: 31, road: 2, culture: 'swabian' },
  { id: 'stuttgart', name: 'Württemberg', lon: 9.2, lat: 48.7, provinceId: 'prov_swabia', provinceName: 'Swabia', areaId: 'area_south_germany', ownerId: 'switzerland', terrain: 'hills', rgo: 'wine', dev: 25, road: 1, culture: 'swabian' },
  { id: 'zurich', name: 'Zürich', lon: 8.5, lat: 47.4, provinceId: 'prov_switzerland', provinceName: 'Swiss Alps', areaId: 'area_south_germany', ownerId: 'switzerland', terrain: 'mountains', rgo: 'livestock', dev: 28, fort: 2, road: 1, elev: 0.86, culture: 'swabian' },
  { id: 'bern', name: 'Bern', lon: 7.4, lat: 46.9, provinceId: 'prov_switzerland', provinceName: 'Swiss Alps', areaId: 'area_south_germany', ownerId: 'switzerland', terrain: 'mountains', rgo: 'iron', dev: 26, fort: 1, elev: 0.88, culture: 'swabian' },
  { id: 'geneva', name: 'Savoy & Geneva', lon: 6.2, lat: 46.2, provinceId: 'prov_switzerland', provinceName: 'Swiss Alps', areaId: 'area_south_germany', ownerId: 'switzerland', terrain: 'mountains', rgo: 'cloth', dev: 25, road: 1, elev: 0.84, culture: 'french' },

  // Bohemia & Austria
  { id: 'prague', name: 'Praha', lon: 14.4, lat: 50.1, provinceId: 'prov_bohemia', provinceName: 'Bohemia', areaId: 'area_bohemia_austria', ownerId: 'bohemia', terrain: 'farmlands', rgo: 'silver', dev: 40, fort: 2, road: 2, culture: 'czech' },
  { id: 'pilsen', name: 'West Bohemia', lon: 13.3, lat: 49.7, provinceId: 'prov_bohemia', provinceName: 'Bohemia', areaId: 'area_bohemia_austria', ownerId: 'bohemia', terrain: 'hills', rgo: 'iron', dev: 25, road: 1, culture: 'czech' },
  { id: 'brno', name: 'Moravia', lon: 16.6, lat: 49.2, provinceId: 'prov_bohemia', provinceName: 'Bohemia', areaId: 'area_bohemia_austria', ownerId: 'bohemia', terrain: 'farmlands', rgo: 'wheat', dev: 28, road: 2, culture: 'czech' },
  { id: 'wroclaw', name: 'Silesia', lon: 17.0, lat: 51.1, provinceId: 'prov_silesia', provinceName: 'Silesia', areaId: 'area_bohemia_austria', ownerId: 'bohemia', terrain: 'plains', rgo: 'cloth', dev: 30, fort: 1, road: 2, culture: 'polish' },
  { id: 'gorlitz', name: 'Lusatia', lon: 14.9, lat: 51.2, provinceId: 'prov_silesia', provinceName: 'Silesia', areaId: 'area_bohemia_austria', ownerId: 'bohemia', terrain: 'woods', rgo: 'timber', dev: 22, culture: 'czech' },
  { id: 'vienna', name: 'Wien', lon: 16.4, lat: 48.2, provinceId: 'prov_austria', provinceName: 'Austria', areaId: 'area_bohemia_austria', ownerId: 'austria', terrain: 'farmlands', rgo: 'wine', dev: 38, fort: 2, road: 2, culture: 'austrian' },
  { id: 'linz', name: 'Upper Austria', lon: 14.3, lat: 48.3, provinceId: 'prov_austria', provinceName: 'Austria', areaId: 'area_bohemia_austria', ownerId: 'austria', terrain: 'plains', rgo: 'salt', dev: 26, road: 2, culture: 'austrian' },
  { id: 'salzburg', name: 'Salzburg', lon: 13.0, lat: 47.7, provinceId: 'prov_austria', provinceName: 'Austria', areaId: 'area_bohemia_austria', ownerId: 'austria', terrain: 'mountains', rgo: 'salt', dev: 25, elev: 0.78, culture: 'austrian' },
  { id: 'innsbruck', name: 'Tyrol', lon: 11.4, lat: 47.2, provinceId: 'prov_tyrol', provinceName: 'Tyrol & Styria', areaId: 'area_bohemia_austria', ownerId: 'austria', terrain: 'mountains', rgo: 'silver', dev: 27, fort: 1, elev: 0.92, culture: 'austrian' },
  { id: 'graz', name: 'Styria', lon: 15.4, lat: 47.1, provinceId: 'prov_tyrol', provinceName: 'Tyrol & Styria', areaId: 'area_bohemia_austria', ownerId: 'austria', terrain: 'hills', rgo: 'iron', dev: 25, road: 1, elev: 0.62, culture: 'austrian' },
  { id: 'ljubljana', name: 'Carniola', lon: 14.5, lat: 46.1, provinceId: 'prov_tyrol', provinceName: 'Tyrol & Styria', areaId: 'area_bohemia_austria', ownerId: 'austria', terrain: 'mountains', rgo: 'timber', dev: 21, elev: 0.68, culture: 'austrian' },

  // ======================== ITALY (25) ========================
  { id: 'milan', name: 'Milano', lon: 9.2, lat: 45.5, provinceId: 'prov_lombardy', provinceName: 'Lombardy', areaId: 'area_northern_italy', ownerId: 'milan', terrain: 'farmlands', rgo: 'weaponry', dev: 42, fort: 2, road: 2, culture: 'lombard' },
  { id: 'turin', name: 'Piedmont', lon: 7.7, lat: 45.1, provinceId: 'prov_lombardy', provinceName: 'Lombardy', areaId: 'area_northern_italy', ownerId: 'milan', terrain: 'hills', rgo: 'wine', dev: 28, fort: 1, road: 2, elev: 0.52, culture: 'lombard' },
  { id: 'parma', name: 'Emilia', lon: 10.3, lat: 44.8, provinceId: 'prov_lombardy', provinceName: 'Lombardy', areaId: 'area_northern_italy', ownerId: 'milan', terrain: 'farmlands', rgo: 'livestock', dev: 30, road: 2, culture: 'lombard' },
  { id: 'verona', name: 'Verona', lon: 11.0, lat: 45.4, provinceId: 'prov_venetia', provinceName: 'Venetia', areaId: 'area_northern_italy', ownerId: 'venice', terrain: 'farmlands', rgo: 'wheat', dev: 32, fort: 1, road: 2, culture: 'venetian' },
  { id: 'venice', name: 'Venezia', lon: 12.3, lat: 45.4, provinceId: 'prov_venetia', provinceName: 'Venetia', areaId: 'area_northern_italy', ownerId: 'venice', terrain: 'coast', rgo: 'glass', dev: 44, fort: 2, road: 2, harbor: 96, culture: 'venetian' },
  { id: 'aquileia', name: 'Friuli', lon: 13.4, lat: 46.0, provinceId: 'prov_venetia', provinceName: 'Venetia', areaId: 'area_northern_italy', ownerId: 'venice', terrain: 'hills', rgo: 'timber', dev: 24, road: 1, harbor: 62, culture: 'venetian' },
  { id: 'istria', name: 'Istria & Zara', lon: 14.3, lat: 44.9, provinceId: 'prov_dalmatia', provinceName: 'Dalmatia', areaId: 'area_northern_italy', ownerId: 'venice', terrain: 'coast', rgo: 'naval_supplies', dev: 23, harbor: 76, culture: 'venetian' },
  { id: 'genoa', name: 'Genova', lon: 8.9, lat: 44.4, provinceId: 'prov_liguria', provinceName: 'Liguria', areaId: 'area_northern_italy', ownerId: 'genoa', terrain: 'hills', rgo: 'paper', dev: 40, fort: 2, road: 2, harbor: 94, culture: 'lombard' },
  { id: 'corsica', name: 'Corsica', lon: 9.1, lat: 42.2, provinceId: 'prov_liguria', provinceName: 'Liguria', areaId: 'area_southern_italy', ownerId: 'genoa', terrain: 'mountains', rgo: 'timber', dev: 16, elev: 0.58, harbor: 62, culture: 'tuscan' },
  { id: 'florence', name: 'Firenze', lon: 11.2, lat: 43.8, provinceId: 'prov_tuscany', provinceName: 'Tuscany', areaId: 'area_central_italy', ownerId: 'florence', terrain: 'hills', rgo: 'fine_cloth', dev: 42, fort: 1, road: 2, culture: 'tuscan' },
  { id: 'pisa', name: 'Pisa', lon: 10.4, lat: 43.7, provinceId: 'prov_tuscany', provinceName: 'Tuscany', areaId: 'area_central_italy', ownerId: 'florence', terrain: 'coast', rgo: 'wine', dev: 30, road: 2, harbor: 78, culture: 'tuscan' },
  { id: 'siena', name: 'Siena', lon: 11.3, lat: 43.1, provinceId: 'prov_tuscany', provinceName: 'Tuscany', areaId: 'area_central_italy', ownerId: 'florence', terrain: 'hills', rgo: 'wine', dev: 28, road: 2, culture: 'tuscan' },
  { id: 'bologna', name: 'Romagna', lon: 11.4, lat: 44.5, provinceId: 'prov_papal', provinceName: 'Papal Marches', areaId: 'area_central_italy', ownerId: 'papal_states', terrain: 'farmlands', rgo: 'books', dev: 33, road: 2, culture: 'lombard' },
  { id: 'ancona', name: 'Ancona', lon: 13.4, lat: 43.6, provinceId: 'prov_papal', provinceName: 'Papal Marches', areaId: 'area_central_italy', ownerId: 'papal_states', terrain: 'hills', rgo: 'olives', dev: 26, road: 1, harbor: 72, culture: 'tuscan' },
  { id: 'perugia', name: 'Umbria', lon: 12.4, lat: 43.0, provinceId: 'prov_papal', provinceName: 'Papal Marches', areaId: 'area_central_italy', ownerId: 'papal_states', terrain: 'mountains', rgo: 'olives', dev: 24, elev: 0.56, culture: 'tuscan' },
  { id: 'rome', name: 'Roma', lon: 12.5, lat: 41.9, provinceId: 'prov_latium', provinceName: 'Latium', areaId: 'area_central_italy', ownerId: 'papal_states', terrain: 'farmlands', rgo: 'stone', dev: 38, fort: 2, road: 2, harbor: 68, culture: 'tuscan' },
  { id: 'naples', name: 'Napoli', lon: 14.3, lat: 40.9, provinceId: 'prov_campania', provinceName: 'Campania', areaId: 'area_southern_italy', ownerId: 'naples', terrain: 'coast', rgo: 'wine', dev: 38, fort: 2, road: 2, harbor: 88, culture: 'neapolitan' },
  { id: 'abruzzo', name: 'Abruzzo', lon: 13.8, lat: 42.3, provinceId: 'prov_campania', provinceName: 'Campania', areaId: 'area_southern_italy', ownerId: 'naples', terrain: 'mountains', rgo: 'wool', dev: 22, elev: 0.64, culture: 'neapolitan' },
  { id: 'bari', name: 'Apulia', lon: 16.8, lat: 41.1, provinceId: 'prov_apulia', provinceName: 'Apulia & Calabria', areaId: 'area_southern_italy', ownerId: 'naples', terrain: 'plains', rgo: 'olives', dev: 27, road: 2, harbor: 74, culture: 'neapolitan' },
  { id: 'taranto', name: 'Salento', lon: 17.4, lat: 40.4, provinceId: 'prov_apulia', provinceName: 'Apulia & Calabria', areaId: 'area_southern_italy', ownerId: 'naples', terrain: 'coast', rgo: 'olives', dev: 23, harbor: 72, culture: 'neapolitan' },
  { id: 'reggio', name: 'Calabria', lon: 15.9, lat: 38.4, provinceId: 'prov_apulia', provinceName: 'Apulia & Calabria', areaId: 'area_southern_italy', ownerId: 'naples', terrain: 'mountains', rgo: 'silk', dev: 21, elev: 0.56, harbor: 64, culture: 'neapolitan' },
  { id: 'palermo', name: 'Palermo', lon: 13.4, lat: 38.1, provinceId: 'prov_sicily', provinceName: 'Sicily', areaId: 'area_southern_italy', ownerId: 'sicily', terrain: 'hills', rgo: 'wheat', dev: 32, fort: 1, road: 2, harbor: 84, culture: 'sicilian' },
  { id: 'messina', name: 'Messina', lon: 15.3, lat: 37.8, provinceId: 'prov_sicily', provinceName: 'Sicily', areaId: 'area_southern_italy', ownerId: 'sicily', terrain: 'hills', rgo: 'silk', dev: 28, fort: 1, harbor: 82, culture: 'sicilian' },
  { id: 'sardinia_north', name: 'Sassari', lon: 8.8, lat: 40.7, provinceId: 'prov_sardinia', provinceName: 'Sardinia', areaId: 'area_southern_italy', ownerId: 'aragon', terrain: 'hills', rgo: 'silver', dev: 18, harbor: 60, culture: 'sicilian' },
  { id: 'sardinia_south', name: 'Cagliari', lon: 9.1, lat: 39.3, provinceId: 'prov_sardinia', provinceName: 'Sardinia', areaId: 'area_southern_italy', ownerId: 'aragon', terrain: 'hills', rgo: 'salt', dev: 20, harbor: 68, culture: 'sicilian' },

  // ======================== SCANDINAVIA (18) ========================
  { id: 'copenhagen', name: 'København', lon: 12.5, lat: 55.7, provinceId: 'prov_zealand', provinceName: 'Zealand & Scania', areaId: 'area_denmark_norway', ownerId: 'denmark', terrain: 'farmlands', rgo: 'fish', dev: 32, fort: 1, road: 2, harbor: 90, culture: 'danish' },
  { id: 'lund', name: 'Scania', lon: 13.6, lat: 55.9, provinceId: 'prov_zealand', provinceName: 'Zealand & Scania', areaId: 'area_denmark_norway', ownerId: 'sweden', terrain: 'farmlands', rgo: 'fish', dev: 26, road: 1, harbor: 72, culture: 'danish' },
  { id: 'aarhus', name: 'Jutland', lon: 9.8, lat: 56.2, provinceId: 'prov_jutland', provinceName: 'Jutland', areaId: 'area_denmark_norway', ownerId: 'denmark', terrain: 'grasslands', rgo: 'livestock', dev: 24, road: 1, harbor: 68, culture: 'danish' },
  { id: 'schleswig', name: 'Schleswig', lon: 9.5, lat: 54.8, provinceId: 'prov_jutland', provinceName: 'Jutland', areaId: 'area_denmark_norway', ownerId: 'denmark', terrain: 'plains', rgo: 'livestock', dev: 22, fort: 1, road: 1, harbor: 60, culture: 'danish' },
  { id: 'oslo', name: 'Akershus', lon: 10.7, lat: 59.9, provinceId: 'prov_ostlandet', provinceName: 'Østlandet', areaId: 'area_denmark_norway', ownerId: 'norway', terrain: 'forest', rgo: 'timber', dev: 22, fort: 1, road: 1, harbor: 74, culture: 'norwegian' },
  { id: 'bergen', name: 'Bergen', lon: 5.5, lat: 60.4, provinceId: 'prov_vestlandet', provinceName: 'Vestlandet', areaId: 'area_denmark_norway', ownerId: 'norway', terrain: 'mountains', rgo: 'fish', dev: 24, elev: 0.68, harbor: 82, culture: 'norwegian' },
  { id: 'stavanger', name: 'Agder', lon: 6.8, lat: 58.6, provinceId: 'prov_vestlandet', provinceName: 'Vestlandet', areaId: 'area_denmark_norway', ownerId: 'norway', terrain: 'hills', rgo: 'fish', dev: 17, harbor: 68, culture: 'norwegian' },
  { id: 'trondheim', name: 'Trøndelag', lon: 10.4, lat: 63.3, provinceId: 'prov_trondelag', provinceName: 'Trøndelag', areaId: 'area_denmark_norway', ownerId: 'norway', terrain: 'mountains', rgo: 'naval_supplies', dev: 18, elev: 0.7, harbor: 66, culture: 'norwegian' },
  { id: 'stockholm', name: 'Stockholm', lon: 18.1, lat: 59.3, provinceId: 'prov_svealand', provinceName: 'Svealand', areaId: 'area_sweden_finland', ownerId: 'sweden', terrain: 'woods', rgo: 'iron', dev: 30, fort: 1, road: 2, harbor: 86, culture: 'swedish' },
  { id: 'uppsala', name: 'Bergslagen', lon: 16.0, lat: 60.5, provinceId: 'prov_svealand', provinceName: 'Svealand', areaId: 'area_sweden_finland', ownerId: 'sweden', terrain: 'forest', rgo: 'iron', dev: 24, culture: 'swedish' },
  { id: 'kalmar', name: 'Småland', lon: 15.8, lat: 56.9, provinceId: 'prov_gotaland', provinceName: 'Götaland', areaId: 'area_sweden_finland', ownerId: 'sweden', terrain: 'forest', rgo: 'timber', dev: 22, fort: 1, harbor: 72, culture: 'swedish' },
  { id: 'goteborg', name: 'Västergötland', lon: 12.6, lat: 58.1, provinceId: 'prov_gotaland', provinceName: 'Götaland', areaId: 'area_sweden_finland', ownerId: 'sweden', terrain: 'woods', rgo: 'livestock', dev: 21, harbor: 68, culture: 'swedish' },
  { id: 'gotland', name: 'Gotland', lon: 18.5, lat: 57.5, provinceId: 'prov_gotaland', provinceName: 'Götaland', areaId: 'area_sweden_finland', ownerId: 'hanseatic_league', terrain: 'coast', rgo: 'wool', dev: 24, fort: 1, harbor: 82, culture: 'swedish' },
  { id: 'norrland', name: 'Hälsingland', lon: 16.5, lat: 62.6, provinceId: 'prov_norrland', provinceName: 'Norrland', areaId: 'area_sweden_finland', ownerId: 'sweden', terrain: 'tundra', rgo: 'fur', dev: 12, harbor: 46, culture: 'swedish' },
  { id: 'abo', name: 'Åbo', lon: 22.3, lat: 60.5, provinceId: 'prov_finland', provinceName: 'Finland', areaId: 'area_sweden_finland', ownerId: 'sweden', terrain: 'forest', rgo: 'timber', dev: 19, fort: 1, harbor: 72, culture: 'swedish' },
  { id: 'viborg', name: 'Viborg', lon: 28.4, lat: 60.8, provinceId: 'prov_finland', provinceName: 'Finland', areaId: 'area_sweden_finland', ownerId: 'sweden', terrain: 'forest', rgo: 'fur', dev: 17, fort: 1, harbor: 62, culture: 'swedish' },
  { id: 'ostrobothnia', name: 'Ostrobothnia', lon: 23.0, lat: 63.0, provinceId: 'prov_finland', provinceName: 'Finland', areaId: 'area_sweden_finland', ownerId: 'sweden', terrain: 'tundra', rgo: 'fur', dev: 11, harbor: 45, culture: 'swedish' },
  { id: 'savonia', name: 'Savonia', lon: 27.5, lat: 62.8, provinceId: 'prov_finland', provinceName: 'Finland', areaId: 'area_sweden_finland', ownerId: 'novgorod', terrain: 'forest', rgo: 'fur', dev: 11, culture: 'russian', religion: 'orthodox' },

  // ======================== POLAND, TEUTONIC ORDER & LITHUANIA (23) ========================
  { id: 'krakow', name: 'Kraków', lon: 19.9, lat: 50.1, provinceId: 'prov_lesser_poland', provinceName: 'Lesser Poland', areaId: 'area_poland_baltic', ownerId: 'poland', terrain: 'farmlands', rgo: 'salt', dev: 36, fort: 2, road: 2, culture: 'polish' },
  { id: 'sandomierz', name: 'Sandomierz', lon: 21.7, lat: 50.7, provinceId: 'prov_lesser_poland', provinceName: 'Lesser Poland', areaId: 'area_poland_baltic', ownerId: 'poland', terrain: 'plains', rgo: 'wheat', dev: 24, road: 1, culture: 'polish' },
  { id: 'poznan', name: 'Greater Poland', lon: 16.9, lat: 52.4, provinceId: 'prov_greater_poland', provinceName: 'Greater Poland', areaId: 'area_poland_baltic', ownerId: 'poland', terrain: 'farmlands', rgo: 'wheat', dev: 28, fort: 1, road: 2, culture: 'polish' },
  { id: 'kalisz', name: 'Kalisz', lon: 18.4, lat: 51.7, provinceId: 'prov_greater_poland', provinceName: 'Greater Poland', areaId: 'area_poland_baltic', ownerId: 'poland', terrain: 'plains', rgo: 'livestock', dev: 23, road: 1, culture: 'polish' },
  { id: 'warsaw', name: 'Mazovia', lon: 21.0, lat: 52.2, provinceId: 'prov_mazovia', provinceName: 'Mazovia', areaId: 'area_poland_baltic', ownerId: 'poland', terrain: 'plains', rgo: 'wheat', dev: 26, road: 1, culture: 'polish' },
  { id: 'lublin', name: 'Lublin', lon: 22.6, lat: 51.3, provinceId: 'prov_mazovia', provinceName: 'Mazovia', areaId: 'area_poland_baltic', ownerId: 'poland', terrain: 'plains', rgo: 'wheat', dev: 22, culture: 'polish' },
  { id: 'lwov', name: 'Red Ruthenia', lon: 24.0, lat: 49.8, provinceId: 'prov_galicia', provinceName: 'Galicia-Volhynia', areaId: 'area_poland_baltic', ownerId: 'poland', terrain: 'plains', rgo: 'salt', dev: 27, fort: 1, road: 1, culture: 'polish' },
  { id: 'gdansk', name: 'Danzig', lon: 18.6, lat: 54.3, provinceId: 'prov_prussia', provinceName: 'Prussia', areaId: 'area_poland_baltic', ownerId: 'teutonic_order', terrain: 'coast', rgo: 'wheat', dev: 34, fort: 1, road: 2, harbor: 88, culture: 'saxon' },
  { id: 'marienburg', name: 'Marienburg', lon: 19.3, lat: 53.9, provinceId: 'prov_prussia', provinceName: 'Prussia', areaId: 'area_poland_baltic', ownerId: 'teutonic_order', terrain: 'plains', rgo: 'iron', dev: 30, fort: 2, road: 2, culture: 'saxon' },
  { id: 'konigsberg', name: 'Königsberg', lon: 20.6, lat: 54.7, provinceId: 'prov_prussia', provinceName: 'Prussia', areaId: 'area_poland_baltic', ownerId: 'teutonic_order', terrain: 'woods', rgo: 'naval_supplies', dev: 28, fort: 1, harbor: 80, culture: 'saxon' },
  { id: 'riga', name: 'Livonia & Riga', lon: 24.1, lat: 56.9, provinceId: 'prov_livonia', provinceName: 'Livonia', areaId: 'area_poland_baltic', ownerId: 'teutonic_order', terrain: 'forest', rgo: 'timber', dev: 28, fort: 1, road: 1, harbor: 82, culture: 'saxon' },
  { id: 'reval', name: 'Estonia', lon: 25.0, lat: 59.2, provinceId: 'prov_livonia', provinceName: 'Livonia', areaId: 'area_poland_baltic', ownerId: 'teutonic_order', terrain: 'forest', rgo: 'fish', dev: 22, fort: 1, harbor: 76, culture: 'saxon' },
  { id: 'courland', name: 'Courland', lon: 21.8, lat: 56.8, provinceId: 'prov_livonia', provinceName: 'Livonia', areaId: 'area_poland_baltic', ownerId: 'teutonic_order', terrain: 'woods', rgo: 'naval_supplies', dev: 20, harbor: 68, culture: 'lithuanian' },

  // Lithuania & Ruthenia
  { id: 'wilno', name: 'Wilno', lon: 25.3, lat: 54.7, provinceId: 'prov_lithuania', provinceName: 'Lithuania', areaId: 'area_lithuania_ruthenia', ownerId: 'lithuania', terrain: 'forest', rgo: 'timber', dev: 28, fort: 2, road: 1, culture: 'lithuanian', religion: 'romuva' },
  { id: 'kaunas', name: 'Samogitia', lon: 23.0, lat: 55.4, provinceId: 'prov_lithuania', provinceName: 'Lithuania', areaId: 'area_lithuania_ruthenia', ownerId: 'lithuania', terrain: 'forest', rgo: 'livestock', dev: 20, culture: 'lithuanian', religion: 'romuva' },
  { id: 'grodno', name: 'Black Ruthenia', lon: 24.0, lat: 53.5, provinceId: 'prov_lithuania', provinceName: 'Lithuania', areaId: 'area_lithuania_ruthenia', ownerId: 'lithuania', terrain: 'woods', rgo: 'timber', dev: 21, culture: 'lithuanian', religion: 'romuva' },
  { id: 'minsk', name: 'Minsk', lon: 27.6, lat: 53.9, provinceId: 'prov_ruthenia_north', provinceName: 'White Ruthenia', areaId: 'area_lithuania_ruthenia', ownerId: 'lithuania', terrain: 'forest', rgo: 'timber', dev: 22, culture: 'russian', religion: 'orthodox' },
  { id: 'polotsk', name: 'Polotsk', lon: 28.8, lat: 55.5, provinceId: 'prov_ruthenia_north', provinceName: 'White Ruthenia', areaId: 'area_lithuania_ruthenia', ownerId: 'lithuania', terrain: 'forest', rgo: 'fur', dev: 21, fort: 1, culture: 'russian', religion: 'orthodox' },
  { id: 'brest_litovsk', name: 'Polesia', lon: 24.5, lat: 52.1, provinceId: 'prov_galicia', provinceName: 'Galicia-Volhynia', areaId: 'area_lithuania_ruthenia', ownerId: 'lithuania', terrain: 'marsh', rgo: 'timber', dev: 18, culture: 'russian', religion: 'orthodox' },
  { id: 'lutsk', name: 'Volhynia', lon: 26.2, lat: 50.8, provinceId: 'prov_galicia', provinceName: 'Galicia-Volhynia', areaId: 'area_lithuania_ruthenia', ownerId: 'lithuania', terrain: 'plains', rgo: 'wheat', dev: 22, culture: 'russian', religion: 'orthodox' },
  { id: 'kiev', name: 'Kiev', lon: 30.5, lat: 50.4, provinceId: 'prov_kiev', provinceName: 'Kiev', areaId: 'area_lithuania_ruthenia', ownerId: 'lithuania', terrain: 'farmlands', rgo: 'wheat', dev: 30, fort: 1, road: 1, culture: 'russian', religion: 'orthodox' },
  { id: 'chernigov', name: 'Chernigov', lon: 31.8, lat: 51.7, provinceId: 'prov_kiev', provinceName: 'Kiev', areaId: 'area_lithuania_ruthenia', ownerId: 'lithuania', terrain: 'woods', rgo: 'timber', dev: 21, culture: 'russian', religion: 'orthodox' },
  { id: 'podolia', name: 'Podolia', lon: 27.6, lat: 49.0, provinceId: 'prov_kiev', provinceName: 'Kiev', areaId: 'area_lithuania_ruthenia', ownerId: 'lithuania', terrain: 'steppe', rgo: 'wheat', dev: 20, culture: 'russian', religion: 'orthodox' },

  // ======================== RUS & NOVGOROD (22) ========================
  { id: 'novgorod', name: 'Novgorod', lon: 31.3, lat: 58.5, provinceId: 'prov_novgorod', provinceName: 'Novgorod', areaId: 'area_rus', ownerId: 'novgorod', terrain: 'forest', rgo: 'fur', dev: 34, fort: 2, road: 1, culture: 'russian', religion: 'orthodox' },
  { id: 'pskov', name: 'Pskov', lon: 28.4, lat: 57.8, provinceId: 'prov_novgorod', provinceName: 'Novgorod', areaId: 'area_rus', ownerId: 'novgorod', terrain: 'forest', rgo: 'fur', dev: 24, fort: 1, culture: 'russian', religion: 'orthodox' },
  { id: 'ladoga', name: 'Ingria & Ladoga', lon: 31.5, lat: 60.2, provinceId: 'prov_novgorod', provinceName: 'Novgorod', areaId: 'area_rus', ownerId: 'novgorod', terrain: 'marsh', rgo: 'fish', dev: 20, harbor: 62, culture: 'russian', religion: 'orthodox' },
  { id: 'karelia', name: 'Karelia', lon: 33.5, lat: 62.5, provinceId: 'prov_pomorye', provinceName: 'Pomorye', areaId: 'area_rus', ownerId: 'novgorod', terrain: 'tundra', rgo: 'fur', dev: 12, culture: 'russian', religion: 'orthodox' },
  { id: 'arkhangelsk', name: 'Dvina', lon: 40.5, lat: 63.0, provinceId: 'prov_pomorye', provinceName: 'Pomorye', areaId: 'area_rus', ownerId: 'novgorod', terrain: 'tundra', rgo: 'fur', dev: 13, harbor: 55, culture: 'russian', religion: 'orthodox' },
  { id: 'vologda', name: 'Vologda', lon: 39.8, lat: 59.5, provinceId: 'prov_pomorye', provinceName: 'Pomorye', areaId: 'area_rus', ownerId: 'novgorod', terrain: 'forest', rgo: 'fur', dev: 18, culture: 'russian', religion: 'orthodox' },
  { id: 'vyatka', name: 'Vyatka', lon: 48.0, lat: 59.5, provinceId: 'prov_perm', provinceName: 'Perm & Vyatka', areaId: 'area_rus', ownerId: 'novgorod', terrain: 'forest', rgo: 'fur', dev: 14, culture: 'russian', religion: 'orthodox' },
  { id: 'perm', name: 'Great Perm', lon: 54.0, lat: 60.0, provinceId: 'prov_perm', provinceName: 'Perm & Vyatka', areaId: 'area_rus', ownerId: 'novgorod', terrain: 'tundra', rgo: 'salt', dev: 13, culture: 'russian', religion: 'orthodox' },
  { id: 'moskva', name: 'Moskva', lon: 37.6, lat: 55.8, provinceId: 'prov_muscovy', provinceName: 'Muscovy', areaId: 'area_rus', ownerId: 'muscovy', terrain: 'woods', rgo: 'fur', dev: 36, fort: 2, road: 2, culture: 'russian', religion: 'orthodox' },
  { id: 'tver', name: 'Tver', lon: 35.9, lat: 56.9, provinceId: 'prov_muscovy', provinceName: 'Muscovy', areaId: 'area_rus', ownerId: 'muscovy', terrain: 'forest', rgo: 'timber', dev: 24, fort: 1, culture: 'russian', religion: 'orthodox' },
  { id: 'vladimir', name: 'Vladimir', lon: 40.4, lat: 56.1, provinceId: 'prov_muscovy', provinceName: 'Muscovy', areaId: 'area_rus', ownerId: 'muscovy', terrain: 'woods', rgo: 'wheat', dev: 26, road: 1, culture: 'russian', religion: 'orthodox' },
  { id: 'yaroslavl', name: 'Yaroslavl', lon: 39.9, lat: 57.6, provinceId: 'prov_suzdaal', provinceName: 'Suzdal & Volga', areaId: 'area_rus', ownerId: 'muscovy', terrain: 'forest', rgo: 'cloth', dev: 23, culture: 'russian', religion: 'orthodox' },
  { id: 'nizhny', name: 'Nizhny Novgorod', lon: 44.0, lat: 56.3, provinceId: 'prov_suzdaal', provinceName: 'Suzdal & Volga', areaId: 'area_rus', ownerId: 'muscovy', terrain: 'woods', rgo: 'iron', dev: 25, fort: 1, culture: 'russian', religion: 'orthodox' },
  { id: 'smolensk', name: 'Smolensk', lon: 32.1, lat: 54.8, provinceId: 'prov_smolensk', provinceName: 'Smolensk & Oka', areaId: 'area_rus', ownerId: 'muscovy', terrain: 'forest', rgo: 'timber', dev: 24, fort: 1, culture: 'russian', religion: 'orthodox' },
  { id: 'kaluga', name: 'Kaluga', lon: 36.2, lat: 54.3, provinceId: 'prov_smolensk', provinceName: 'Smolensk & Oka', areaId: 'area_rus', ownerId: 'muscovy', terrain: 'woods', rgo: 'wheat', dev: 21, culture: 'russian', religion: 'orthodox' },
  { id: 'ryazan', name: 'Ryazan', lon: 39.7, lat: 54.4, provinceId: 'prov_smolensk', provinceName: 'Smolensk & Oka', areaId: 'area_rus', ownerId: 'muscovy', terrain: 'plains', rgo: 'livestock', dev: 23, fort: 1, culture: 'russian', religion: 'orthodox' },
  { id: 'kursk', name: 'Kursk', lon: 36.2, lat: 51.8, provinceId: 'prov_oka_steppe', provinceName: 'Wild Fields', areaId: 'area_rus', ownerId: 'muscovy', terrain: 'steppe', rgo: 'wheat', dev: 18, culture: 'russian', religion: 'orthodox' },

  // ======================== GOLDEN HORDE & STEPPE (16) ========================
  { id: 'sarai', name: 'Sarai Berke', lon: 45.6, lat: 48.6, provinceId: 'prov_volga_horde', provinceName: 'Lower Volga', areaId: 'area_steppe', ownerId: 'golden_horde', terrain: 'steppe', rgo: 'horses', dev: 34, fort: 2, road: 1, culture: 'tatar', religion: 'sunni' },
  { id: 'astrakhan', name: 'Astrakhan', lon: 48.0, lat: 46.4, provinceId: 'prov_volga_horde', provinceName: 'Lower Volga', areaId: 'area_steppe', ownerId: 'golden_horde', terrain: 'steppe', rgo: 'salt', dev: 28, fort: 1, harbor: 72, culture: 'tatar', religion: 'sunni' },
  { id: 'saratov', name: 'Ukek', lon: 45.8, lat: 51.5, provinceId: 'prov_volga_horde', provinceName: 'Lower Volga', areaId: 'area_steppe', ownerId: 'golden_horde', terrain: 'steppe', rgo: 'horses', dev: 22, culture: 'tatar', religion: 'sunni' },
  { id: 'kazan', name: 'Kazan & Bulgar', lon: 49.1, lat: 55.6, provinceId: 'prov_kazan', provinceName: 'Volga Bulgaria', areaId: 'area_steppe', ownerId: 'golden_horde', terrain: 'plains', rgo: 'fur', dev: 27, fort: 1, culture: 'tatar', religion: 'sunni' },
  { id: 'samara', name: 'Samara', lon: 50.2, lat: 53.1, provinceId: 'prov_kazan', provinceName: 'Volga Bulgaria', areaId: 'area_steppe', ownerId: 'golden_horde', terrain: 'steppe', rgo: 'horses', dev: 18, culture: 'tatar', religion: 'sunni' },
  { id: 'ural_steppe', name: 'Yaik Steppe', lon: 54.0, lat: 51.0, provinceId: 'prov_nogai', provinceName: 'Nogai Steppe', areaId: 'area_steppe', ownerId: 'golden_horde', terrain: 'steppe', rgo: 'livestock', dev: 14, culture: 'tatar', religion: 'sunni' },
  { id: 'mangyshlak', name: 'Saray-Juk', lon: 52.5, lat: 47.4, provinceId: 'prov_nogai', provinceName: 'Nogai Steppe', areaId: 'area_steppe', ownerId: 'golden_horde', terrain: 'desert', rgo: 'horses', dev: 16, harbor: 52, culture: 'tatar', religion: 'sunni' },
  { id: 'tambov', name: 'Tambov', lon: 41.8, lat: 52.8, provinceId: 'prov_don_steppe', provinceName: 'Don Steppe', areaId: 'area_steppe', ownerId: 'golden_horde', terrain: 'steppe', rgo: 'livestock', dev: 17, culture: 'tatar', religion: 'sunni' },
  { id: 'voronezh', name: 'Upper Don', lon: 39.5, lat: 50.8, provinceId: 'prov_don_steppe', provinceName: 'Don Steppe', areaId: 'area_steppe', ownerId: 'golden_horde', terrain: 'steppe', rgo: 'wheat', dev: 18, culture: 'tatar', religion: 'sunni' },
  { id: 'azov', name: 'Tana & Azov', lon: 39.2, lat: 47.2, provinceId: 'prov_don_steppe', provinceName: 'Don Steppe', areaId: 'area_steppe', ownerId: 'golden_horde', terrain: 'steppe', rgo: 'silk', dev: 26, fort: 1, harbor: 76, culture: 'tatar', religion: 'sunni' },
  { id: 'zaporizhia', name: 'Zaporizhia', lon: 35.0, lat: 48.2, provinceId: 'prov_pontic', provinceName: 'Pontic Steppe', areaId: 'area_steppe', ownerId: 'golden_horde', terrain: 'steppe', rgo: 'horses', dev: 18, culture: 'tatar', religion: 'sunni' },
  { id: 'yedisan', name: 'Yedisan', lon: 31.2, lat: 47.0, provinceId: 'prov_pontic', provinceName: 'Pontic Steppe', areaId: 'area_steppe', ownerId: 'golden_horde', terrain: 'steppe', rgo: 'livestock', dev: 19, harbor: 58, culture: 'tatar', religion: 'sunni' },
  { id: 'crimea', name: 'Qirq Yer', lon: 33.8, lat: 45.2, provinceId: 'prov_crimea', provinceName: 'Crimea', areaId: 'area_steppe', ownerId: 'golden_horde', terrain: 'steppe', rgo: 'horses', dev: 26, fort: 1, harbor: 70, culture: 'tatar', religion: 'sunni' },
  { id: 'caffa', name: 'Caffa', lon: 35.6, lat: 45.1, provinceId: 'prov_crimea', provinceName: 'Crimea', areaId: 'area_steppe', ownerId: 'genoa', terrain: 'coast', rgo: 'silk', dev: 30, fort: 1, harbor: 84, culture: 'greek', religion: 'orthodox' },
  { id: 'kuban', name: 'Circassia', lon: 40.5, lat: 45.0, provinceId: 'prov_caucasus_north', provinceName: 'North Caucasus', areaId: 'area_steppe', ownerId: 'golden_horde', terrain: 'hills', rgo: 'horses', dev: 18, elev: 0.56, culture: 'tatar', religion: 'sunni' },
  { id: 'dagestan', name: 'Terek & Derbent', lon: 46.8, lat: 43.2, provinceId: 'prov_caucasus_north', provinceName: 'North Caucasus', areaId: 'area_steppe', ownerId: 'golden_horde', terrain: 'mountains', rgo: 'silk', dev: 20, elev: 0.78, harbor: 58, culture: 'tatar', religion: 'sunni' },

  // ======================== HUNGARY & BALKANS (27) ========================
  { id: 'buda', name: 'Buda & Pest', lon: 19.0, lat: 47.5, provinceId: 'prov_hungary_core', provinceName: 'Central Hungary', areaId: 'area_hungary', ownerId: 'hungary', terrain: 'farmlands', rgo: 'wheat', dev: 36, fort: 2, road: 2, culture: 'hungarian' },
  { id: 'pressburg', name: 'Upper Hungary', lon: 17.8, lat: 48.5, provinceId: 'prov_hungary_core', provinceName: 'Central Hungary', areaId: 'area_hungary', ownerId: 'hungary', terrain: 'hills', rgo: 'gold', dev: 28, fort: 1, road: 2, culture: 'hungarian' },
  { id: 'kosice', name: 'Slovakia', lon: 21.1, lat: 48.8, provinceId: 'prov_hungary_core', provinceName: 'Central Hungary', areaId: 'area_hungary', ownerId: 'hungary', terrain: 'mountains', rgo: 'silver', dev: 24, elev: 0.68, culture: 'hungarian' },
  { id: 'debrecen', name: 'Alföld', lon: 21.3, lat: 47.2, provinceId: 'prov_hungary_core', provinceName: 'Central Hungary', areaId: 'area_hungary', ownerId: 'hungary', terrain: 'grasslands', rgo: 'horses', dev: 24, road: 1, culture: 'hungarian' },
  { id: 'transylvania', name: 'Transylvania', lon: 24.1, lat: 46.6, provinceId: 'prov_transylvania', provinceName: 'Transylvania', areaId: 'area_hungary', ownerId: 'hungary', terrain: 'mountains', rgo: 'gold', dev: 26, fort: 1, elev: 0.74, culture: 'hungarian' },
  { id: 'temesvar', name: 'Banat', lon: 21.2, lat: 45.8, provinceId: 'prov_transylvania', provinceName: 'Transylvania', areaId: 'area_hungary', ownerId: 'hungary', terrain: 'plains', rgo: 'wheat', dev: 22, culture: 'hungarian' },
  { id: 'zagreb', name: 'Croatia', lon: 16.0, lat: 45.8, provinceId: 'prov_croatia', provinceName: 'Croatia & Slavonia', areaId: 'area_hungary', ownerId: 'hungary', terrain: 'hills', rgo: 'timber', dev: 24, fort: 1, road: 1, culture: 'hungarian' },
  { id: 'split', name: 'Dalmatia', lon: 16.5, lat: 43.6, provinceId: 'prov_croatia', provinceName: 'Croatia & Slavonia', areaId: 'area_hungary', ownerId: 'venice', terrain: 'coast', rgo: 'salt', dev: 24, harbor: 80, culture: 'serbian' },
  { id: 'ragusa', name: 'Ragusa', lon: 18.1, lat: 42.6, provinceId: 'prov_croatia', provinceName: 'Croatia & Slavonia', areaId: 'area_hungary', ownerId: 'venice', terrain: 'coast', rgo: 'cloth', dev: 27, fort: 1, harbor: 84, culture: 'serbian' },

  // Serbia, Bulgaria & Wallachia
  { id: 'belgrade', name: 'Belgrade', lon: 20.5, lat: 44.8, provinceId: 'prov_serbia', provinceName: 'Serbia', areaId: 'area_balkans_north', ownerId: 'serbia', terrain: 'plains', rgo: 'wheat', dev: 28, fort: 2, road: 2, culture: 'serbian', religion: 'orthodox' },
  { id: 'sarajevo', name: 'Bosnia', lon: 18.2, lat: 44.1, provinceId: 'prov_serbia', provinceName: 'Serbia', areaId: 'area_balkans_north', ownerId: 'serbia', terrain: 'mountains', rgo: 'silver', dev: 22, elev: 0.68, culture: 'serbian', religion: 'orthodox' },
  { id: 'nis', name: 'Raška', lon: 21.5, lat: 43.3, provinceId: 'prov_serbia', provinceName: 'Serbia', areaId: 'area_balkans_north', ownerId: 'serbia', terrain: 'hills', rgo: 'silver', dev: 24, road: 1, culture: 'serbian', religion: 'orthodox' },
  { id: 'skopje', name: 'Skopje', lon: 21.4, lat: 41.9, provinceId: 'prov_macedonia', provinceName: 'Macedonia & Albania', areaId: 'area_balkans_north', ownerId: 'serbia', terrain: 'mountains', rgo: 'iron', dev: 26, fort: 1, road: 1, elev: 0.62, culture: 'serbian', religion: 'orthodox' },
  { id: 'durres', name: 'Albania', lon: 19.6, lat: 41.3, provinceId: 'prov_macedonia', provinceName: 'Macedonia & Albania', areaId: 'area_balkans_north', ownerId: 'serbia', terrain: 'mountains', rgo: 'olives', dev: 20, elev: 0.64, harbor: 68, culture: 'serbian', religion: 'orthodox' },
  { id: 'tarnovo', name: 'Tarnovo', lon: 25.6, lat: 43.1, provinceId: 'prov_bulgaria', provinceName: 'Bulgaria', areaId: 'area_balkans_north', ownerId: 'bulgaria', terrain: 'hills', rgo: 'wheat', dev: 28, fort: 2, road: 1, culture: 'bulgarian', religion: 'orthodox' },
  { id: 'sofia', name: 'Sofia', lon: 23.4, lat: 42.7, provinceId: 'prov_bulgaria', provinceName: 'Bulgaria', areaId: 'area_balkans_north', ownerId: 'bulgaria', terrain: 'mountains', rgo: 'iron', dev: 25, road: 1, elev: 0.64, culture: 'bulgarian', religion: 'orthodox' },
  { id: 'varna', name: 'Dobruja', lon: 28.0, lat: 43.4, provinceId: 'prov_bulgaria', provinceName: 'Bulgaria', areaId: 'area_balkans_north', ownerId: 'bulgaria', terrain: 'coast', rgo: 'fish', dev: 22, harbor: 72, culture: 'bulgarian', religion: 'orthodox' },
  { id: 'targoviste', name: 'Wallachia', lon: 25.5, lat: 44.7, provinceId: 'prov_wallachia', provinceName: 'Wallachia & Moldavia', areaId: 'area_balkans_north', ownerId: 'wallachia', terrain: 'plains', rgo: 'livestock', dev: 24, fort: 1, road: 1, culture: 'romanian', religion: 'orthodox' },
  { id: 'craiova', name: 'Oltenia', lon: 23.6, lat: 44.3, provinceId: 'prov_wallachia', provinceName: 'Wallachia & Moldavia', areaId: 'area_balkans_north', ownerId: 'wallachia', terrain: 'plains', rgo: 'wheat', dev: 20, culture: 'romanian', religion: 'orthodox' },
  { id: 'suceava', name: 'Moldavia', lon: 27.5, lat: 47.1, provinceId: 'prov_wallachia', provinceName: 'Wallachia & Moldavia', areaId: 'area_balkans_north', ownerId: 'wallachia', terrain: 'hills', rgo: 'wine', dev: 22, fort: 1, culture: 'romanian', religion: 'orthodox' },

  // Greece & Thrace
  { id: 'constantinople', name: 'Konstantinopolis', lon: 29.0, lat: 41.0, provinceId: 'prov_thrace', provinceName: 'Thrace', areaId: 'area_greece_thrace', ownerId: 'byzantium', terrain: 'coast', rgo: 'silk', dev: 46, fort: 3, road: 2, harbor: 98, culture: 'greek', religion: 'orthodox' },
  { id: 'edirne', name: 'Adrianople', lon: 26.6, lat: 41.7, provinceId: 'prov_thrace', provinceName: 'Thrace', areaId: 'area_greece_thrace', ownerId: 'byzantium', terrain: 'farmlands', rgo: 'wheat', dev: 30, fort: 1, road: 2, culture: 'greek', religion: 'orthodox' },
  { id: 'gallipoli', name: 'Gallipoli', lon: 26.6, lat: 40.4, provinceId: 'prov_thrace', provinceName: 'Thrace', areaId: 'area_greece_thrace', ownerId: 'byzantium', terrain: 'coast', rgo: 'fish', dev: 22, fort: 1, harbor: 76, culture: 'greek', religion: 'orthodox' },
  { id: 'thessaloniki', name: 'Thessaloniki', lon: 23.0, lat: 40.6, provinceId: 'prov_thessaly', provinceName: 'Thessaly & Epirus', areaId: 'area_greece_thrace', ownerId: 'byzantium', terrain: 'coast', rgo: 'cloth', dev: 32, fort: 1, road: 2, harbor: 84, culture: 'greek', religion: 'orthodox' },
  { id: 'epirus', name: 'Epirus', lon: 20.8, lat: 39.7, provinceId: 'prov_thessaly', provinceName: 'Thessaly & Epirus', areaId: 'area_greece_thrace', ownerId: 'byzantium', terrain: 'mountains', rgo: 'wool', dev: 20, elev: 0.66, harbor: 56, culture: 'greek', religion: 'orthodox' },
  { id: 'athens', name: 'Athens', lon: 23.7, lat: 38.0, provinceId: 'prov_morea', provinceName: 'Hellas & Morea', areaId: 'area_greece_thrace', ownerId: 'aragon', terrain: 'hills', rgo: 'olives', dev: 26, fort: 1, harbor: 78, culture: 'greek', religion: 'orthodox' },
  { id: 'morea', name: 'Morea', lon: 22.3, lat: 37.3, provinceId: 'prov_morea', provinceName: 'Hellas & Morea', areaId: 'area_greece_thrace', ownerId: 'byzantium', terrain: 'hills', rgo: 'wine', dev: 25, fort: 1, harbor: 74, culture: 'greek', religion: 'orthodox' },
  { id: 'crete', name: 'Candia (Crete)', lon: 24.9, lat: 35.2, provinceId: 'prov_aegean', provinceName: 'Aegean Islands', areaId: 'area_greece_thrace', ownerId: 'venice', terrain: 'hills', rgo: 'wine', dev: 24, fort: 1, harbor: 80, culture: 'greek', religion: 'orthodox' },

  // ======================== ANATOLIA (17) ========================
  { id: 'bursa', name: 'Bursa', lon: 29.1, lat: 40.1, provinceId: 'prov_bithynia', provinceName: 'Bithynia', areaId: 'area_anatolia', ownerId: 'ottomans', terrain: 'hills', rgo: 'silk', dev: 34, fort: 2, road: 2, culture: 'turkish', religion: 'sunni' },
  { id: 'nicomedia', name: 'Nicomedia', lon: 30.0, lat: 40.7, provinceId: 'prov_bithynia', provinceName: 'Bithynia', areaId: 'area_anatolia', ownerId: 'ottomans', terrain: 'coast', rgo: 'timber', dev: 26, fort: 1, road: 2, harbor: 76, culture: 'turkish', religion: 'sunni' },
  { id: 'troy', name: 'Karesi', lon: 27.1, lat: 39.7, provinceId: 'prov_bithynia', provinceName: 'Bithynia', areaId: 'area_anatolia', ownerId: 'ottomans', terrain: 'hills', rgo: 'olives', dev: 23, harbor: 68, culture: 'turkish', religion: 'sunni' },
  { id: 'smyrna', name: 'Smyrna', lon: 27.3, lat: 38.4, provinceId: 'prov_ionia', provinceName: 'Ionia & Caria', areaId: 'area_anatolia', ownerId: 'ottomans', terrain: 'coast', rgo: 'olives', dev: 30, fort: 1, harbor: 84, culture: 'turkish', religion: 'sunni' },
  { id: 'antalya', name: 'Tekke', lon: 30.7, lat: 37.0, provinceId: 'prov_ionia', provinceName: 'Ionia & Caria', areaId: 'area_anatolia', ownerId: 'karaman', terrain: 'mountains', rgo: 'timber', dev: 22, elev: 0.62, harbor: 72, culture: 'turkish', religion: 'sunni' },
  { id: 'kutahya', name: 'Germiyan', lon: 30.0, lat: 39.1, provinceId: 'prov_phrygia', provinceName: 'Phrygia', areaId: 'area_anatolia', ownerId: 'ottomans', terrain: 'hills', rgo: 'wool', dev: 24, road: 1, culture: 'turkish', religion: 'sunni' },
  { id: 'ankara', name: 'Ankara', lon: 32.8, lat: 39.9, provinceId: 'prov_phrygia', provinceName: 'Phrygia', areaId: 'area_anatolia', ownerId: 'ottomans', terrain: 'steppe', rgo: 'wool', dev: 28, fort: 1, road: 2, culture: 'turkish', religion: 'sunni' },
  { id: 'sinop', name: 'Kastamonu', lon: 34.4, lat: 41.6, provinceId: 'prov_pontus', provinceName: 'Pontus', areaId: 'area_anatolia', ownerId: 'ottomans', terrain: 'hills', rgo: 'naval_supplies', dev: 23, harbor: 74, culture: 'turkish', religion: 'sunni' },
  { id: 'konya', name: 'Konya', lon: 32.5, lat: 37.9, provinceId: 'prov_karaman', provinceName: 'Karaman', areaId: 'area_anatolia', ownerId: 'karaman', terrain: 'steppe', rgo: 'horses', dev: 30, fort: 2, road: 2, culture: 'turkish', religion: 'sunni' },
  { id: 'kayseri', name: 'Cappadocia', lon: 35.5, lat: 38.7, provinceId: 'prov_karaman', provinceName: 'Karaman', areaId: 'area_anatolia', ownerId: 'karaman', terrain: 'hills', rgo: 'stone', dev: 24, road: 1, elev: 0.58, culture: 'turkish', religion: 'sunni' },
  { id: 'adana', name: 'Cilicia', lon: 35.3, lat: 37.0, provinceId: 'prov_karaman', provinceName: 'Karaman', areaId: 'area_anatolia', ownerId: 'karaman', terrain: 'farmlands', rgo: 'cloth', dev: 25, harbor: 68, culture: 'armenian', religion: 'orthodox' },
  { id: 'sivas', name: 'Rum & Sivas', lon: 37.0, lat: 39.7, provinceId: 'prov_pontus', provinceName: 'Pontus', areaId: 'area_anatolia', ownerId: 'karaman', terrain: 'mountains', rgo: 'iron', dev: 24, fort: 1, elev: 0.66, culture: 'turkish', religion: 'sunni' },
  { id: 'trebizond', name: 'Trebizond', lon: 39.7, lat: 41.0, provinceId: 'prov_pontus', provinceName: 'Pontus', areaId: 'area_anatolia', ownerId: 'trebizond', terrain: 'mountains', rgo: 'silk', dev: 28, fort: 2, harbor: 82, elev: 0.64, culture: 'greek', religion: 'orthodox' },
  { id: 'erzurum', name: 'Erzurum', lon: 41.2, lat: 39.9, provinceId: 'prov_armenia', provinceName: 'Highland Armenia', areaId: 'area_anatolia', ownerId: 'chobanids', terrain: 'mountains', rgo: 'livestock', dev: 22, fort: 1, elev: 0.78, culture: 'armenian', religion: 'orthodox' },
  { id: 'diyarbakir', name: 'Diyarbakır', lon: 40.2, lat: 37.9, provinceId: 'prov_armenia', provinceName: 'Highland Armenia', areaId: 'area_anatolia', ownerId: 'jalayirids', terrain: 'hills', rgo: 'cloth', dev: 24, fort: 1, culture: 'turkish', religion: 'sunni' },
  { id: 'van', name: 'Van', lon: 43.3, lat: 38.5, provinceId: 'prov_armenia', provinceName: 'Highland Armenia', areaId: 'area_anatolia', ownerId: 'chobanids', terrain: 'mountains', rgo: 'wool', dev: 20, elev: 0.8, culture: 'armenian', religion: 'orthodox' },
  { id: 'cyprus', name: 'Cyprus', lon: 33.4, lat: 35.1, provinceId: 'prov_aegean', provinceName: 'Aegean Islands', areaId: 'area_anatolia', ownerId: 'venice', terrain: 'hills', rgo: 'wine', dev: 24, fort: 1, harbor: 78, culture: 'greek', religion: 'orthodox' },

  // ======================== CAUCASUS, MESOPOTAMIA & PERSIA (15) ========================
  { id: 'tbilisi', name: 'Kartli (Tbilisi)', lon: 44.8, lat: 41.7, provinceId: 'prov_georgia', provinceName: 'Georgia', areaId: 'area_caucasus_persia', ownerId: 'georgia', terrain: 'mountains', rgo: 'wine', dev: 28, fort: 2, road: 1, elev: 0.82, culture: 'georgian', religion: 'orthodox' },
  { id: 'kutaisi', name: 'Imereti', lon: 42.4, lat: 42.3, provinceId: 'prov_georgia', provinceName: 'Georgia', areaId: 'area_caucasus_persia', ownerId: 'georgia', terrain: 'mountains', rgo: 'timber', dev: 22, elev: 0.76, harbor: 66, culture: 'georgian', religion: 'orthodox' },
  { id: 'baku', name: 'Shirvan', lon: 49.4, lat: 40.5, provinceId: 'prov_azerbaijan', provinceName: 'Shirvan & Tabriz', areaId: 'area_caucasus_persia', ownerId: 'chobanids', terrain: 'hills', rgo: 'silk', dev: 26, harbor: 72, culture: 'persian', religion: 'shia' },
  { id: 'tabriz', name: 'Tabriz', lon: 46.3, lat: 38.1, provinceId: 'prov_azerbaijan', provinceName: 'Shirvan & Tabriz', areaId: 'area_caucasus_persia', ownerId: 'chobanids', terrain: 'mountains', rgo: 'silk', dev: 36, fort: 2, road: 2, elev: 0.72, culture: 'persian', religion: 'shia' },
  { id: 'ardabil', name: 'Gilan', lon: 49.2, lat: 37.3, provinceId: 'prov_azerbaijan', provinceName: 'Shirvan & Tabriz', areaId: 'area_caucasus_persia', ownerId: 'chobanids', terrain: 'woods', rgo: 'silk', dev: 25, harbor: 64, culture: 'persian', religion: 'shia' },
  { id: 'qazvin', name: 'Qazvin & Rayy', lon: 51.0, lat: 35.8, provinceId: 'prov_persia', provinceName: 'Iranian Plateau', areaId: 'area_caucasus_persia', ownerId: 'chobanids', terrain: 'mountains', rgo: 'horses', dev: 28, road: 2, elev: 0.7, culture: 'persian', religion: 'shia' },
  { id: 'isfahan', name: 'Isfahan', lon: 51.8, lat: 32.6, provinceId: 'prov_persia', provinceName: 'Iranian Plateau', areaId: 'area_caucasus_persia', ownerId: 'chobanids', terrain: 'hills', rgo: 'fine_cloth', dev: 34, fort: 1, road: 2, culture: 'persian', religion: 'shia' },
  { id: 'shiraz', name: 'Fars (Shiraz)', lon: 52.6, lat: 29.6, provinceId: 'prov_persia', provinceName: 'Iranian Plateau', areaId: 'area_caucasus_persia', ownerId: 'chobanids', terrain: 'hills', rgo: 'wine', dev: 30, road: 1, culture: 'persian', religion: 'shia' },
  { id: 'kermanshah', name: 'Luristan', lon: 47.4, lat: 34.4, provinceId: 'prov_persia', provinceName: 'Iranian Plateau', areaId: 'area_caucasus_persia', ownerId: 'jalayirids', terrain: 'mountains', rgo: 'wool', dev: 22, elev: 0.7, culture: 'persian', religion: 'shia' },
  { id: 'mosul', name: 'Mosul', lon: 43.1, lat: 36.3, provinceId: 'prov_mesopotamia', provinceName: 'Mesopotamia', areaId: 'area_caucasus_persia', ownerId: 'jalayirids', terrain: 'plains', rgo: 'cloth', dev: 28, fort: 1, road: 2, culture: 'levantine_arabic', religion: 'sunni' },
  { id: 'baghdad', name: 'Baghdad', lon: 44.4, lat: 33.3, provinceId: 'prov_mesopotamia', provinceName: 'Mesopotamia', areaId: 'area_caucasus_persia', ownerId: 'jalayirids', terrain: 'farmlands', rgo: 'paper', dev: 36, fort: 2, road: 2, culture: 'levantine_arabic', religion: 'sunni' },
  { id: 'basra', name: 'Basra', lon: 47.8, lat: 30.5, provinceId: 'prov_mesopotamia', provinceName: 'Mesopotamia', areaId: 'area_caucasus_persia', ownerId: 'jalayirids', terrain: 'marsh', rgo: 'spices', dev: 28, harbor: 80, culture: 'levantine_arabic', religion: 'shia' },
  { id: 'arabia_north', name: 'Syrian Desert', lon: 41.0, lat: 31.5, provinceId: 'prov_arabia', provinceName: 'Arabian Frontier', areaId: 'area_caucasus_persia', ownerId: 'jalayirids', terrain: 'desert', rgo: 'horses', dev: 12, culture: 'levantine_arabic', religion: 'sunni' },
  { id: 'najd', name: 'Hail & Najd', lon: 42.0, lat: 27.6, provinceId: 'prov_arabia', provinceName: 'Arabian Frontier', areaId: 'area_caucasus_persia', ownerId: 'mamluks', terrain: 'desert', rgo: 'horses', dev: 11, culture: 'levantine_arabic', religion: 'sunni' },
  { id: 'khuzestan', name: 'Ahvaz', lon: 49.0, lat: 31.3, provinceId: 'prov_mesopotamia', provinceName: 'Mesopotamia', areaId: 'area_caucasus_persia', ownerId: 'chobanids', terrain: 'desert', rgo: 'salt', dev: 21, culture: 'persian', religion: 'shia' },

  // ======================== LEVANT & EGYPT (14) ========================
  { id: 'aleppo', name: 'Aleppo', lon: 37.2, lat: 36.2, provinceId: 'prov_syria', provinceName: 'Syria', areaId: 'area_levant_egypt', ownerId: 'mamluks', terrain: 'hills', rgo: 'silk', dev: 34, fort: 2, road: 2, culture: 'levantine_arabic', religion: 'sunni' },
  { id: 'antioch', name: 'Antioch', lon: 36.2, lat: 35.8, provinceId: 'prov_syria', provinceName: 'Syria', areaId: 'area_levant_egypt', ownerId: 'mamluks', terrain: 'coast', rgo: 'olives', dev: 26, harbor: 74, culture: 'levantine_arabic', religion: 'sunni' },
  { id: 'damascus', name: 'Damascus', lon: 36.5, lat: 33.5, provinceId: 'prov_syria', provinceName: 'Syria', areaId: 'area_levant_egypt', ownerId: 'mamluks', terrain: 'farmlands', rgo: 'weaponry', dev: 36, fort: 2, road: 2, culture: 'levantine_arabic', religion: 'sunni' },
  { id: 'beirut', name: 'Tripoli & Tyre', lon: 35.6, lat: 34.0, provinceId: 'prov_syria', provinceName: 'Syria', areaId: 'area_levant_egypt', ownerId: 'mamluks', terrain: 'coast', rgo: 'glass', dev: 27, harbor: 78, culture: 'levantine_arabic', religion: 'sunni' },
  { id: 'jerusalem', name: 'Jerusalem', lon: 35.2, lat: 31.8, provinceId: 'prov_palestine', provinceName: 'Palestine', areaId: 'area_levant_egypt', ownerId: 'mamluks', terrain: 'hills', rgo: 'olives', dev: 30, fort: 1, road: 2, culture: 'levantine_arabic', religion: 'sunni' },
  { id: 'gaza', name: 'Gaza & Karak', lon: 35.4, lat: 30.2, provinceId: 'prov_palestine', provinceName: 'Palestine', areaId: 'area_levant_egypt', ownerId: 'mamluks', terrain: 'desert', rgo: 'salt', dev: 20, fort: 1, road: 1, culture: 'levantine_arabic', religion: 'sunni' },
  { id: 'sinai', name: 'Sinai', lon: 33.8, lat: 29.0, provinceId: 'prov_palestine', provinceName: 'Palestine', areaId: 'area_levant_egypt', ownerId: 'mamluks', terrain: 'desert', rgo: 'stone', dev: 14, harbor: 52, culture: 'egyptian_arabic', religion: 'sunni' },
  { id: 'cairo', name: 'Cairo', lon: 31.2, lat: 30.0, provinceId: 'prov_delta', provinceName: 'Lower Egypt', areaId: 'area_levant_egypt', ownerId: 'mamluks', terrain: 'farmlands', rgo: 'wheat', dev: 46, fort: 2, road: 2, culture: 'egyptian_arabic', religion: 'sunni' },
  { id: 'alexandria', name: 'Alexandria', lon: 29.8, lat: 31.1, provinceId: 'prov_delta', provinceName: 'Lower Egypt', areaId: 'area_levant_egypt', ownerId: 'mamluks', terrain: 'coast', rgo: 'spices', dev: 42, fort: 2, road: 2, harbor: 96, culture: 'egyptian_arabic', religion: 'sunni' },
  { id: 'damietta', name: 'Damietta', lon: 31.8, lat: 31.2, provinceId: 'prov_delta', provinceName: 'Lower Egypt', areaId: 'area_levant_egypt', ownerId: 'mamluks', terrain: 'farmlands', rgo: 'cloth', dev: 32, road: 2, harbor: 80, culture: 'egyptian_arabic', religion: 'sunni' },
  { id: 'asyut', name: 'Middle Egypt', lon: 31.1, lat: 27.6, provinceId: 'prov_upper_egypt', provinceName: 'Upper Egypt', areaId: 'area_levant_egypt', ownerId: 'mamluks', terrain: 'farmlands', rgo: 'wheat', dev: 28, road: 1, culture: 'egyptian_arabic', religion: 'sunni' },
  { id: 'western_desert', name: 'Siwa', lon: 26.5, lat: 29.4, provinceId: 'prov_upper_egypt', provinceName: 'Upper Egypt', areaId: 'area_levant_egypt', ownerId: 'mamluks', terrain: 'desert', rgo: 'salt', dev: 12, culture: 'egyptian_arabic', religion: 'sunni' },
  { id: 'cyrenaica', name: 'Barqa (Cyrenaica)', lon: 21.5, lat: 32.0, provinceId: 'prov_cyrenaica', provinceName: 'Cyrenaica', areaId: 'area_levant_egypt', ownerId: 'mamluks', terrain: 'desert', rgo: 'horses', dev: 18, harbor: 62, culture: 'maghrebi_arabic', religion: 'sunni' },
  { id: 'tabuk', name: 'Hejaz Frontier', lon: 36.8, lat: 28.4, provinceId: 'prov_arabia', provinceName: 'Arabian Frontier', areaId: 'area_levant_egypt', ownerId: 'mamluks', terrain: 'desert', rgo: 'spices', dev: 16, harbor: 58, culture: 'levantine_arabic', religion: 'sunni' },

  // ======================== MAGHREB (14) ========================
  { id: 'tripoli_libya', name: 'Tripoli', lon: 13.2, lat: 32.7, provinceId: 'prov_tripolitania', provinceName: 'Tripolitania', areaId: 'area_maghreb', ownerId: 'tunis', terrain: 'desert', rgo: 'olives', dev: 24, fort: 1, harbor: 74, culture: 'maghrebi_arabic', religion: 'sunni' },
  { id: 'sirt', name: 'Sirte', lon: 17.0, lat: 30.8, provinceId: 'prov_tripolitania', provinceName: 'Tripolitania', areaId: 'area_maghreb', ownerId: 'tunis', terrain: 'desert', rgo: 'salt', dev: 14, harbor: 48, culture: 'maghrebi_arabic', religion: 'sunni' },
  { id: 'tunis', name: 'Tunis', lon: 10.2, lat: 36.8, provinceId: 'prov_ifriqiya', provinceName: 'Ifriqiya', areaId: 'area_maghreb', ownerId: 'tunis', terrain: 'coast', rgo: 'olives', dev: 36, fort: 2, road: 2, harbor: 90, culture: 'maghrebi_arabic', religion: 'sunni' },
  { id: 'kairouan', name: 'Kairouan', lon: 10.0, lat: 35.1, provinceId: 'prov_ifriqiya', provinceName: 'Ifriqiya', areaId: 'area_maghreb', ownerId: 'tunis', terrain: 'steppe', rgo: 'wool', dev: 26, road: 1, culture: 'maghrebi_arabic', religion: 'sunni' },
  { id: 'constantine', name: 'Constantine', lon: 6.6, lat: 36.3, provinceId: 'prov_ifriqiya', provinceName: 'Ifriqiya', areaId: 'area_maghreb', ownerId: 'tunis', terrain: 'mountains', rgo: 'wheat', dev: 25, fort: 1, elev: 0.62, culture: 'maghrebi_arabic', religion: 'sunni' },
  { id: 'bejaia', name: 'Béjaïa', lon: 5.0, lat: 36.6, provinceId: 'prov_algiers', provinceName: 'Central Maghreb', areaId: 'area_maghreb', ownerId: 'tunis', terrain: 'hills', rgo: 'timber', dev: 24, harbor: 76, culture: 'maghrebi_arabic', religion: 'sunni' },
  { id: 'algiers', name: 'Algiers', lon: 3.0, lat: 36.7, provinceId: 'prov_algiers', provinceName: 'Central Maghreb', areaId: 'area_maghreb', ownerId: 'morocco', terrain: 'coast', rgo: 'fish', dev: 26, fort: 1, harbor: 80, culture: 'maghrebi_arabic', religion: 'sunni' },
  { id: 'tlemcen', name: 'Tlemcen', lon: -1.3, lat: 35.1, provinceId: 'prov_algiers', provinceName: 'Central Maghreb', areaId: 'area_maghreb', ownerId: 'morocco', terrain: 'hills', rgo: 'cloth', dev: 28, fort: 1, road: 1, harbor: 68, culture: 'maghrebi_arabic', religion: 'sunni' },
  { id: 'tangier', name: 'Tangier & Ceuta', lon: -5.4, lat: 35.6, provinceId: 'prov_fez', provinceName: 'Fez & Rif', areaId: 'area_maghreb', ownerId: 'morocco', terrain: 'hills', rgo: 'fish', dev: 26, fort: 1, harbor: 82, culture: 'maghrebi_arabic', religion: 'sunni' },
  { id: 'fez', name: 'Fez', lon: -5.0, lat: 34.0, provinceId: 'prov_fez', provinceName: 'Fez & Rif', areaId: 'area_maghreb', ownerId: 'morocco', terrain: 'hills', rgo: 'cloth', dev: 36, fort: 2, road: 2, culture: 'maghrebi_arabic', religion: 'sunni' },
  { id: 'rabat', name: 'Salé & Gharb', lon: -6.9, lat: 34.0, provinceId: 'prov_fez', provinceName: 'Fez & Rif', areaId: 'area_maghreb', ownerId: 'morocco', terrain: 'coast', rgo: 'wheat', dev: 25, harbor: 74, culture: 'maghrebi_arabic', religion: 'sunni' },
  { id: 'marrakesh', name: 'Marrakesh', lon: -8.0, lat: 31.6, provinceId: 'prov_marrakesh', provinceName: 'Marrakesh & Atlas', areaId: 'area_maghreb', ownerId: 'morocco', terrain: 'mountains', rgo: 'gold', dev: 32, fort: 2, road: 1, elev: 0.72, culture: 'maghrebi_arabic', religion: 'sunni' },
  { id: 'tafilalt', name: 'Sijilmasa', lon: -4.2, lat: 31.4, provinceId: 'prov_marrakesh', provinceName: 'Marrakesh & Atlas', areaId: 'area_maghreb', ownerId: 'morocco', terrain: 'desert', rgo: 'gold', dev: 22, culture: 'maghrebi_arabic', religion: 'sunni' },
  { id: 'sahara_east', name: 'Fezzan', lon: 8.0, lat: 29.8, provinceId: 'prov_tripolitania', provinceName: 'Tripolitania', areaId: 'area_maghreb', ownerId: 'tunis', terrain: 'desert', rgo: 'salt', dev: 11, culture: 'maghrebi_arabic', religion: 'sunni' },
];

// ============================================================================
// ~56 Navigable Sea Zones — Placed to sculpt crisp recognizable coastlines!
// ============================================================================
export const SEA_SEEDS: LocationSeed[] = [
  // Atlantic & British Isles Seas
  { id: 'sea_north_atlantic_n', name: 'North Atlantic', lon: -10.5, lat: 60.5, provinceId: 'prov_sea_atlantic', provinceName: 'Atlantic Ocean', areaId: 'area_atlantic', ownerId: null, terrain: 'ocean', rgo: 'fish', isSea: true },
  { id: 'sea_hebrides', name: 'Sea of the Hebrides', lon: -7.5, lat: 57.5, provinceId: 'prov_sea_atlantic', provinceName: 'Atlantic Ocean', areaId: 'area_atlantic', ownerId: null, terrain: 'ocean', rgo: 'fish', isSea: true },
  { id: 'sea_rockall', name: 'West Irish Sea', lon: -10.8, lat: 54.0, provinceId: 'prov_sea_atlantic', provinceName: 'Atlantic Ocean', areaId: 'area_atlantic', ownerId: null, terrain: 'ocean', rgo: 'fish', isSea: true },
  { id: 'sea_celtic', name: 'Celtic Sea', lon: -9.0, lat: 49.8, provinceId: 'prov_sea_atlantic', provinceName: 'Atlantic Ocean', areaId: 'area_atlantic', ownerId: null, terrain: 'ocean', rgo: 'fish', isSea: true },
  { id: 'sea_irish_n', name: 'North Channel', lon: -5.5, lat: 54.4, provinceId: 'prov_sea_channel', provinceName: 'Narrow Seas', areaId: 'area_atlantic', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_irish_s', name: 'Irish Sea', lon: -5.1, lat: 52.3, provinceId: 'prov_sea_channel', provinceName: 'Narrow Seas', areaId: 'area_atlantic', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_channel_w', name: 'Western Channel', lon: -3.5, lat: 49.7, provinceId: 'prov_sea_channel', provinceName: 'Narrow Seas', areaId: 'area_atlantic', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_channel_e', name: 'Strait of Dover', lon: 0.4, lat: 50.4, provinceId: 'prov_sea_channel', provinceName: 'Narrow Seas', areaId: 'area_atlantic', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_biscay_n', name: 'Bay of Biscay', lon: -5.4, lat: 46.2, provinceId: 'prov_sea_atlantic', provinceName: 'Atlantic Ocean', areaId: 'area_atlantic', ownerId: null, terrain: 'ocean', rgo: 'fish', isSea: true },
  { id: 'sea_biscay_s', name: 'Cantabrian Sea', lon: -4.2, lat: 44.3, provinceId: 'prov_sea_atlantic', provinceName: 'Atlantic Ocean', areaId: 'area_atlantic', ownerId: null, terrain: 'ocean', rgo: 'fish', isSea: true },
  { id: 'sea_finisterre', name: 'Cape Finisterre', lon: -10.8, lat: 43.2, provinceId: 'prov_sea_atlantic', provinceName: 'Atlantic Ocean', areaId: 'area_atlantic', ownerId: null, terrain: 'ocean', rgo: 'fish', isSea: true },
  { id: 'sea_lisbon_coast', name: 'Lusitanian Sea', lon: -10.9, lat: 38.6, provinceId: 'prov_sea_atlantic', provinceName: 'Atlantic Ocean', areaId: 'area_atlantic', ownerId: null, terrain: 'ocean', rgo: 'fish', isSea: true },
  { id: 'sea_cadiz', name: 'Gulf of Cádiz', lon: -9.5, lat: 35.6, provinceId: 'prov_sea_atlantic', provinceName: 'Atlantic Ocean', areaId: 'area_atlantic', ownerId: null, terrain: 'ocean', rgo: 'fish', isSea: true },
  { id: 'sea_canary', name: 'Moroccan Atlantic', lon: -10.5, lat: 31.0, provinceId: 'prov_sea_atlantic', provinceName: 'Atlantic Ocean', areaId: 'area_atlantic', ownerId: null, terrain: 'ocean', rgo: 'fish', isSea: true },

  // North Sea, Norwegian Sea & Baltic
  { id: 'sea_norwegian_w', name: 'Faroe Waters', lon: -3.5, lat: 62.5, provinceId: 'prov_sea_north', provinceName: 'North Sea', areaId: 'area_northern_seas', ownerId: null, terrain: 'ocean', rgo: 'fish', isSea: true },
  { id: 'sea_norwegian_e', name: 'Norwegian Sea', lon: 2.8, lat: 62.5, provinceId: 'prov_sea_north', provinceName: 'North Sea', areaId: 'area_northern_seas', ownerId: null, terrain: 'ocean', rgo: 'fish', isSea: true },
  { id: 'sea_north_n', name: 'Viking Bank', lon: 1.5, lat: 58.6, provinceId: 'prov_sea_north', provinceName: 'North Sea', areaId: 'area_northern_seas', ownerId: null, terrain: 'ocean', rgo: 'fish', isSea: true },
  { id: 'sea_dogger', name: 'Dogger Bank', lon: 2.5, lat: 55.2, provinceId: 'prov_sea_north', provinceName: 'North Sea', areaId: 'area_northern_seas', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_north_s', name: 'Flemish Bight', lon: 2.8, lat: 52.5, provinceId: 'prov_sea_north', provinceName: 'North Sea', areaId: 'area_northern_seas', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_heligoland', name: 'Heligoland Bight', lon: 6.8, lat: 54.7, provinceId: 'prov_sea_north', provinceName: 'North Sea', areaId: 'area_northern_seas', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_skagerrak', name: 'Skagerrak', lon: 9.2, lat: 57.7, provinceId: 'prov_sea_baltic', provinceName: 'Baltic Sea', areaId: 'area_northern_seas', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_kattegat', name: 'Kattegat & Sound', lon: 11.4, lat: 56.5, provinceId: 'prov_sea_baltic', provinceName: 'Baltic Sea', areaId: 'area_northern_seas', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_baltic_w', name: 'Fehmarn Belt', lon: 11.8, lat: 54.8, provinceId: 'prov_sea_baltic', provinceName: 'Baltic Sea', areaId: 'area_northern_seas', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_bornholm', name: 'Bornholm Basin', lon: 14.8, lat: 55.2, provinceId: 'prov_sea_baltic', provinceName: 'Baltic Sea', areaId: 'area_northern_seas', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_baltic_c', name: 'Southern Baltic', lon: 17.6, lat: 55.8, provinceId: 'prov_sea_baltic', provinceName: 'Baltic Sea', areaId: 'area_northern_seas', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_gotland_w', name: 'Kalmar Strait', lon: 17.2, lat: 57.8, provinceId: 'prov_sea_baltic', provinceName: 'Baltic Sea', areaId: 'area_northern_seas', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_gotland_e', name: 'Gotland Basin', lon: 20.1, lat: 57.1, provinceId: 'prov_sea_baltic', provinceName: 'Baltic Sea', areaId: 'area_northern_seas', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_baltic_e', name: 'Gulf of Riga', lon: 21.5, lat: 58.6, provinceId: 'prov_sea_baltic', provinceName: 'Baltic Sea', areaId: 'area_northern_seas', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_finland', name: 'Gulf of Finland', lon: 25.5, lat: 60.0, provinceId: 'prov_sea_baltic', provinceName: 'Baltic Sea', areaId: 'area_northern_seas', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_bothnia', name: 'Gulf of Bothnia', lon: 19.6, lat: 61.9, provinceId: 'prov_sea_baltic', provinceName: 'Baltic Sea', areaId: 'area_northern_seas', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },

  // Mediterranean Sea
  { id: 'sea_alboran', name: 'Alboran Sea', lon: -3.2, lat: 36.1, provinceId: 'prov_sea_wmed', provinceName: 'Western Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_balearic', name: 'Balearic Sea', lon: 1.2, lat: 40.2, provinceId: 'prov_sea_wmed', provinceName: 'Western Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_algerian', name: 'Algerian Basin', lon: 3.1, lat: 38.0, provinceId: 'prov_sea_wmed', provinceName: 'Western Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_gulf_lion', name: 'Gulf of Lion', lon: 4.8, lat: 42.1, provinceId: 'prov_sea_wmed', provinceName: 'Western Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_corsican_w', name: 'Provençal Sea', lon: 6.9, lat: 41.3, provinceId: 'prov_sea_wmed', provinceName: 'Western Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_ligurian', name: 'Ligurian Sea', lon: 8.3, lat: 43.5, provinceId: 'prov_sea_wmed', provinceName: 'Western Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_elba', name: 'Corsican Channel', lon: 10.1, lat: 42.7, provinceId: 'prov_sea_wmed', provinceName: 'Western Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_sardinian', name: 'Sardinian Sea', lon: 6.3, lat: 39.0, provinceId: 'prov_sea_wmed', provinceName: 'Western Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_tunis_channel', name: 'Sardinian Channel', lon: 9.2, lat: 37.9, provinceId: 'prov_sea_wmed', provinceName: 'Western Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_tyrrhenian_n', name: 'North Tyrrhenian', lon: 10.9, lat: 41.1, provinceId: 'prov_sea_wmed', provinceName: 'Western Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_tyrrhenian_s', name: 'South Tyrrhenian', lon: 13.0, lat: 39.7, provinceId: 'prov_sea_wmed', provinceName: 'Western Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_sicily_strait', name: 'Strait of Sicily', lon: 11.7, lat: 37.2, provinceId: 'prov_sea_cmed', provinceName: 'Central Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_adriatic_n', name: 'North Adriatic', lon: 13.6, lat: 44.5, provinceId: 'prov_sea_cmed', provinceName: 'Central Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_adriatic_s', name: 'South Adriatic', lon: 16.4, lat: 42.3, provinceId: 'prov_sea_cmed', provinceName: 'Central Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_otranto', name: 'Strait of Otranto', lon: 18.8, lat: 40.2, provinceId: 'prov_sea_cmed', provinceName: 'Central Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_ionian', name: 'Ionian Sea', lon: 18.6, lat: 37.3, provinceId: 'prov_sea_cmed', provinceName: 'Central Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_sidra', name: 'Gulf of Sidra', lon: 15.8, lat: 34.4, provinceId: 'prov_sea_cmed', provinceName: 'Central Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_libyan', name: 'Libyan Sea', lon: 21.5, lat: 34.8, provinceId: 'prov_sea_emed', provinceName: 'Eastern Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_crete_w', name: 'Sea of Cythera', lon: 22.8, lat: 36.1, provinceId: 'prov_sea_emed', provinceName: 'Eastern Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_crete_s', name: 'South Cretan Sea', lon: 24.8, lat: 33.4, provinceId: 'prov_sea_emed', provinceName: 'Eastern Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_aegean_n', name: 'North Aegean', lon: 25.0, lat: 39.4, provinceId: 'prov_sea_emed', provinceName: 'Eastern Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_aegean_s', name: 'Cretan Sea', lon: 25.4, lat: 36.8, provinceId: 'prov_sea_emed', provinceName: 'Eastern Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_rhodes', name: 'Carpathian Sea', lon: 28.4, lat: 35.5, provinceId: 'prov_sea_emed', provinceName: 'Eastern Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_cyprus_w', name: 'Pamphylian Sea', lon: 31.2, lat: 35.7, provinceId: 'prov_sea_emed', provinceName: 'Eastern Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_levant_w', name: 'Alexandrian Waters', lon: 28.8, lat: 32.8, provinceId: 'prov_sea_emed', provinceName: 'Eastern Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_levant_e', name: 'Levantine Sea', lon: 33.4, lat: 33.1, provinceId: 'prov_sea_emed', provinceName: 'Eastern Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_cyprus_e', name: 'Phoenician Sea', lon: 34.7, lat: 35.0, provinceId: 'prov_sea_emed', provinceName: 'Eastern Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_cilicia', name: 'Cilician Strait', lon: 33.3, lat: 36.3, provinceId: 'prov_sea_emed', provinceName: 'Eastern Mediterranean', areaId: 'area_mediterranean', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },

  // Black Sea, Azov, Marmara, Caspian, Red Sea, Persian Gulf
  { id: 'sea_marmara', name: 'Sea of Marmara', lon: 28.0, lat: 40.6, provinceId: 'prov_sea_black', provinceName: 'Black Sea', areaId: 'area_eastern_seas', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_black_w', name: 'Western Black Sea', lon: 30.8, lat: 43.3, provinceId: 'prov_sea_black', provinceName: 'Black Sea', areaId: 'area_eastern_seas', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_black_c', name: 'Central Black Sea', lon: 34.8, lat: 43.2, provinceId: 'prov_sea_black', provinceName: 'Black Sea', areaId: 'area_eastern_seas', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_black_e', name: 'Eastern Black Sea', lon: 39.0, lat: 42.8, provinceId: 'prov_sea_black', provinceName: 'Black Sea', areaId: 'area_eastern_seas', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_azov', name: 'Sea of Azov', lon: 37.0, lat: 46.2, provinceId: 'prov_sea_black', provinceName: 'Black Sea', areaId: 'area_eastern_seas', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_caspian_n', name: 'North Caspian', lon: 50.6, lat: 44.2, provinceId: 'prov_sea_caspian', provinceName: 'Caspian & Red Seas', areaId: 'area_eastern_seas', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_caspian_s', name: 'South Caspian', lon: 51.4, lat: 39.2, provinceId: 'prov_sea_caspian', provinceName: 'Caspian & Red Seas', areaId: 'area_eastern_seas', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_red', name: 'Red Sea', lon: 34.8, lat: 27.0, provinceId: 'prov_sea_caspian', provinceName: 'Caspian & Red Seas', areaId: 'area_eastern_seas', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
  { id: 'sea_persian_gulf', name: 'Persian Gulf', lon: 50.4, lat: 27.6, provinceId: 'prov_sea_caspian', provinceName: 'Caspian & Red Seas', areaId: 'area_eastern_seas', ownerId: null, terrain: 'inland_sea', rgo: 'fish', isSea: true },
];

export const ALL_LOCATION_SEEDS: LocationSeed[] = [...LAND_SEEDS, ...SEA_SEEDS];

// Explicit historical strait crossings (land <-> land across narrow waters)
export const STRAIT_CROSSINGS: Array<[string, string]> = [
  ['gibraltar', 'tangier'],
  ['messina', 'reggio'],
  ['constantinople', 'nicomedia'],
  ['constantinople', 'bursa'],
  ['gallipoli', 'troy'],
  ['copenhagen', 'lund'],
  ['copenhagen', 'aarhus'],
  ['stockholm', 'abo'],
  ['ayrshire', 'ulster'],
  ['caffa', 'kuban'],
  ['dover', 'calais'],
];

// Explicit navigable sea-lane links across narrow straits (sea <-> sea)
// Prevents Delaunay land-to-land diagonals across Gibraltar, Channel, Danish Straits,
// Irish Sea, Adriatic, and Bosphorus/Dardanelles from fragmenting maritime routes.
export const SEA_LANE_LINKS: Array<[string, string]> = [
  // English Channel
  ['sea_celtic', 'sea_channel_w'],
  ['sea_biscay_n', 'sea_channel_w'],
  ['sea_channel_w', 'sea_channel_e'],
  ['sea_channel_e', 'sea_north_s'],
  // Irish Sea
  ['sea_hebrides', 'sea_irish_n'],
  ['sea_irish_n', 'sea_irish_s'],
  ['sea_irish_s', 'sea_celtic'],
  // Danish Straits & Baltic
  ['sea_skagerrak', 'sea_kattegat'],
  ['sea_kattegat', 'sea_baltic_w'],
  ['sea_baltic_w', 'sea_bornholm'],
  ['sea_bornholm', 'sea_baltic_c'],
  ['sea_baltic_e', 'sea_finland'],
  ['sea_bothnia', 'sea_finland'],
  // Strait of Gibraltar
  ['sea_cadiz', 'sea_alboran'],
  ['sea_alboran', 'sea_balearic'],
  ['sea_alboran', 'sea_algerian'],
  // Adriatic Sea
  ['sea_otranto', 'sea_adriatic_s'],
  ['sea_adriatic_s', 'sea_adriatic_n'],
  // Dardanelles, Bosphorus & Sea of Azov
  ['sea_aegean_n', 'sea_marmara'],
  ['sea_marmara', 'sea_black_w'],
  ['sea_black_c', 'sea_azov'],
  ['sea_black_e', 'sea_azov'],
];

// ============================================================================
// Major Historical Rivers (for visual diorama ribbons + river-crossing combat)
// ============================================================================
const RAW_RIVERS: Array<{ id: string; name: string; width: number; coords: Array<[number, number]> }> = [
  {
    id: 'riv_rhine',
    name: 'Rhine',
    width: 0.45,
    coords: [[8.5, 46.8], [7.6, 47.6], [7.9, 48.6], [8.4, 49.5], [8.2, 50.0], [7.0, 50.9], [6.2, 51.8], [4.6, 52.0]],
  },
  {
    id: 'riv_danube',
    name: 'Danube',
    width: 0.55,
    coords: [[9.5, 48.1], [12.1, 49.0], [14.3, 48.3], [16.4, 48.2], [18.9, 47.5], [20.4, 44.8], [22.6, 44.2], [25.6, 43.7], [28.6, 45.2]],
  },
  {
    id: 'riv_seine',
    name: 'Seine',
    width: 0.35,
    coords: [[4.7, 47.5], [3.5, 48.4], [2.3, 48.9], [1.1, 49.4], [0.1, 49.5]],
  },
  {
    id: 'riv_loire',
    name: 'Loire',
    width: 0.38,
    coords: [[4.0, 45.2], [3.1, 46.9], [1.9, 47.9], [0.7, 47.4], [-0.6, 47.4], [-2.1, 47.2]],
  },
  {
    id: 'riv_rhone',
    name: 'Rhône',
    width: 0.36,
    coords: [[6.2, 46.2], [4.8, 45.7], [4.8, 44.0], [4.7, 43.3]],
  },
  {
    id: 'riv_thames',
    name: 'Thames',
    width: 0.3,
    coords: [[-1.8, 51.7], [-1.2, 51.8], [-0.1, 51.5], [0.8, 51.5]],
  },
  {
    id: 'riv_po',
    name: 'Po',
    width: 0.36,
    coords: [[7.7, 45.1], [9.2, 45.1], [10.8, 45.0], [12.4, 44.9]],
  },
  {
    id: 'riv_elbe',
    name: 'Elbe',
    width: 0.4,
    coords: [[15.0, 50.2], [13.7, 51.1], [12.6, 51.8], [11.6, 52.2], [9.9, 53.6], [8.8, 53.9]],
  },
  {
    id: 'riv_vistula',
    name: 'Vistula',
    width: 0.42,
    coords: [[19.9, 50.1], [21.7, 50.7], [21.0, 52.2], [18.8, 53.2], [18.7, 54.3]],
  },
  {
    id: 'riv_dnieper',
    name: 'Dnieper',
    width: 0.46,
    coords: [[32.1, 54.8], [30.7, 52.5], [30.5, 50.4], [33.5, 48.8], [35.0, 47.8], [32.6, 46.6]],
  },
  {
    id: 'riv_volga',
    name: 'Volga',
    width: 0.6,
    coords: [[35.9, 56.9], [39.9, 57.6], [44.0, 56.3], [49.0, 55.6], [49.6, 53.2], [46.0, 51.5], [45.0, 48.7], [48.1, 46.2]],
  },
  {
    id: 'riv_nile',
    name: 'Nile',
    width: 0.55,
    coords: [[31.3, 26.5], [31.1, 27.8], [31.2, 30.0], [31.1, 31.3]],
  },
  {
    id: 'riv_tigris',
    name: 'Tigris',
    width: 0.4,
    coords: [[40.2, 37.9], [43.1, 36.3], [44.4, 33.3], [47.8, 30.5]],
  },
  {
    id: 'riv_tagus',
    name: 'Tagus',
    width: 0.34,
    coords: [[-2.4, 40.3], [-4.0, 39.9], [-6.8, 39.6], [-9.1, 38.7]],
  },
];

export const RIVERS: RiverPath[] = RAW_RIVERS.map((r) => ({
  id: r.id,
  name: r.name,
  width: r.width,
  points: r.coords.map(([lon, lat]) => projectGeo(lon, lat)),
}));

// ----------------------------------------------------------------------------
// Terrain Helper Derivations
// ----------------------------------------------------------------------------
function deriveTopography(terrain: TerrainType): TopographyType {
  switch (terrain) {
    case 'ocean':
    case 'inland_sea':
      return 'sea';
    case 'mountains':
      return 'mountains';
    case 'hills':
      return 'hills';
    case 'marsh':
      return 'wetlands';
    case 'steppe':
      return 'plateau';
    default:
      return 'flat';
  }
}

function deriveVegetation(terrain: TerrainType): VegetationType {
  switch (terrain) {
    case 'ocean':
    case 'inland_sea':
      return 'none';
    case 'farmlands':
      return 'farmland';
    case 'forest':
      return 'forest';
    case 'woods':
      return 'woods';
    case 'desert':
      return 'desert';
    case 'tundra':
      return 'tundra';
    case 'mountains':
      return 'sparse';
    default:
      return 'grassland';
  }
}

function deriveClimate(lat: number, lon: number, terrain: TerrainType): ClimateType {
  if (terrain === 'mountains' && lat > 44 && lat < 50 && lon > 5 && lon < 26) return 'alpine';
  if (terrain === 'desert' || (lat < 33 && lon > 24)) return 'arid';
  if (lat >= 60.5) return 'subarctic';
  if (lat <= 42.5 && lon >= -10 && lon <= 38) return 'mediterranean';
  if (lon <= 6 && lat >= 44) return 'oceanic';
  if (lon >= 20 && lat >= 47) return 'continental';
  return 'temperate';
}

function deriveElevation(seed: LocationSeed): number {
  if (seed.isSea) return 0;
  if (seed.elev !== undefined) return seed.elev;
  switch (seed.terrain) {
    case 'mountains':
      return 0.72;
    case 'hills':
      return 0.42;
    case 'steppe':
      return 0.28;
    case 'forest':
    case 'woods':
      return 0.24;
    case 'desert':
      return 0.26;
    case 'marsh':
      return 0.12;
    case 'coast':
      return 0.14;
    default:
      return 0.18;
  }
}

// Deterministic tiny hash for organic shared border edge midpoints
function hashEdge(x1: number, z1: number, x2: number, z2: number): number {
  // Canonicalize order so A->B and B->A produce identical hash
  const aFirst = x1 < x2 || (x1 === x2 && z1 <= z2);
  const ax = Math.round((aFirst ? x1 : x2) * 100);
  const az = Math.round((aFirst ? z1 : z2) * 100);
  const bx = Math.round((aFirst ? x2 : x1) * 100);
  const bz = Math.round((aFirst ? z2 : z1) * 100);
  let h = (ax * 374761393 + az * 668265263 + bx * 2147483647 + bz * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return ((h >>> 0) / 4294967295) * 2 - 1; // -1..+1
}

function isOnMapBorder(p: Vec2): boolean {
  const eps = 0.05;
  return (
    Math.abs(p[0] - MAP_BOUNDS.minX) < eps ||
    Math.abs(p[0] - MAP_BOUNDS.maxX) < eps ||
    Math.abs(p[1] - MAP_BOUNDS.minZ) < eps ||
    Math.abs(p[1] - MAP_BOUNDS.maxZ) < eps
  );
}

function roughenSharedPolygon(poly: Vec2[]): Vec2[] {
  if (poly.length < 3) return poly;
  const out: Vec2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    out.push([Number(a[0].toFixed(3)), Number(a[1].toFixed(3))]);

    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len > 1.6 && !(isOnMapBorder(a) && isOnMapBorder(b))) {
      // Canonical normal direction so shared edges receive identical displacement
      const aFirst = a[0] < b[0] || (a[0] === b[0] && a[1] <= b[1]);
      const ndx = aFirst ? dx : -dx;
      const ndz = aFirst ? dz : -dz;
      const nx = -ndz / len;
      const nz = ndx / len;
      const wobble = hashEdge(a[0], a[1], b[0], b[1]) * Math.min(0.28, len * 0.055);
      const mx = Math.max(MAP_BOUNDS.minX, Math.min(MAP_BOUNDS.maxX, (a[0] + b[0]) * 0.5 + nx * wobble));
      const mz = Math.max(MAP_BOUNDS.minZ, Math.min(MAP_BOUNDS.maxZ, (a[1] + b[1]) * 0.5 + nz * wobble));
      out.push([Number(mx.toFixed(3)), Number(mz.toFixed(3))]);
    }
  }
  return out;
}

function computeCentroid(poly: Vec2[]): Vec2 {
  if (poly.length === 0) return [0, 0];
  let area = 0;
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, z0] = poly[i];
    const [x1, z1] = poly[(i + 1) % poly.length];
    const cross = x0 * z1 - x1 * z0;
    area += cross;
    cx += (x0 + x1) * cross;
    cz += (z0 + z1) * cross;
  }
  if (Math.abs(area) < 1e-5) {
    const sx = poly.reduce((acc, p) => acc + p[0], 0) / poly.length;
    const sz = poly.reduce((acc, p) => acc + p[1], 0) / poly.length;
    return [Number(sx.toFixed(3)), Number(sz.toFixed(3))];
  }
  area *= 0.5;
  return [Number((cx / (6 * area)).toFixed(3)), Number((cz / (6 * area)).toFixed(3))];
}

function segmentsIntersect(a1: Vec2, a2: Vec2, b1: Vec2, b2: Vec2): boolean {
  const ccw = (p1: Vec2, p2: Vec2, p3: Vec2) =>
    (p3[1] - p1[1]) * (p2[0] - p1[0]) > (p2[1] - p1[1]) * (p3[0] - p1[0]);
  return ccw(a1, b1, b2) !== ccw(a2, b1, b2) && ccw(a1, a2, b1) !== ccw(a1, a2, b2);
}

// ============================================================================
// Main Map Builder — Returns Locations, Provinces, Areas, Regions, Rivers
// ============================================================================
export interface GeneratedWorldMap {
  locations: Record<string, Location>;
  locationOrder: string[];
  provinces: Record<string, Province>;
  areas: Record<string, Area>;
  regions: Record<string, Region>;
  rivers: RiverPath[];
}

export function generateWorldMap(): GeneratedWorldMap {
  const seeds = ALL_LOCATION_SEEDS;
  let points: Vec2[] = seeds.map((s) => projectGeo(s.lon, s.lat));

  // 1 gentle constrained Lloyd relaxation pass (18% toward centroid) for plump, organic cells
  {
    const delaunay0 = Delaunay.from(points);
    const voronoi0 = delaunay0.voronoi([MAP_BOUNDS.minX, MAP_BOUNDS.minZ, MAP_BOUNDS.maxX, MAP_BOUNDS.maxZ]);
    points = points.map((pt, i) => {
      const cell = voronoi0.cellPolygon(i);
      if (!cell || cell.length < 4) return pt;
      const openPoly: Vec2[] = cell.slice(0, -1).map(([x, z]) => [x, z]);
      const c = computeCentroid(openPoly);
      const nx = pt[0] + (c[0] - pt[0]) * 0.18;
      const nz = pt[1] + (c[1] - pt[1]) * 0.18;
      return [
        Math.max(MAP_BOUNDS.minX + 0.5, Math.min(MAP_BOUNDS.maxX - 0.5, Number(nx.toFixed(3)))),
        Math.max(MAP_BOUNDS.minZ + 0.5, Math.min(MAP_BOUNDS.maxZ - 0.5, Number(nz.toFixed(3)))),
      ];
    });
  }

  const delaunay = Delaunay.from(points);
  const voronoi = delaunay.voronoi([MAP_BOUNDS.minX, MAP_BOUNDS.minZ, MAP_BOUNDS.maxX, MAP_BOUNDS.maxZ]);

  // Clone regions & areas cleanly
  const regions: Record<string, Region> = {};
  for (const [id, r] of Object.entries(REGIONS)) {
    regions[id] = { ...r, areaIds: [...r.areaIds] };
  }
  const areas: Record<string, Area> = {};
  for (const [id, a] of Object.entries(AREAS)) {
    areas[id] = { ...a, provinceIds: [] };
  }
  const provinces: Record<string, Province> = {};
  const locations: Record<string, Location> = {};
  const locationOrder: string[] = [];

  // Build initial location shells + polygons
  for (let i = 0; i < seeds.length; i++) {
    const seed = seeds[i];
    const rawCell = voronoi.cellPolygon(i);
    let poly: Vec2[];
    if (rawCell && rawCell.length >= 4) {
      const open: Vec2[] = rawCell.slice(0, -1).map(([x, z]) => [
        Math.max(MAP_BOUNDS.minX, Math.min(MAP_BOUNDS.maxX, x)),
        Math.max(MAP_BOUNDS.minZ, Math.min(MAP_BOUNDS.maxZ, z)),
      ]);
      poly = roughenSharedPolygon(open);
    } else {
      const [px, pz] = points[i];
      poly = [
        [px - 1.5, pz - 1.5],
        [px + 1.5, pz - 1.5],
        [px + 1.5, pz + 1.5],
        [px - 1.5, pz + 1.5],
      ];
    }

    const centroid = computeCentroid(poly);
    const area = areas[seed.areaId];
    const regionId = area ? area.regionId : 'reg_western_europe';

    if (!provinces[seed.provinceId]) {
      provinces[seed.provinceId] = {
        id: seed.provinceId,
        name: seed.provinceName,
        areaId: seed.areaId,
        regionId,
        locationIds: [],
        foodStockpile: 80,
        foodCapacity: 240,
        foodBalance: 4,
        granaryLevel: 0,
      };
      if (area && !area.provinceIds.includes(seed.provinceId)) {
        area.provinceIds.push(seed.provinceId);
      }
    }
    provinces[seed.provinceId].locationIds.push(seed.id);

    const isSea = Boolean(seed.isSea);
    const fortLevel = seed.fort ?? 0;
    const roadLevel = seed.road ?? (isSea ? 0 : 0);
    const dev = isSea ? 0 : (seed.dev ?? 20);

    // Check river intersections on polygon edges
    const riverEdges: Array<[Vec2, Vec2]> = [];
    if (!isSea) {
      for (let e = 0; e < poly.length; e++) {
        const ea = poly[e];
        const eb = poly[(e + 1) % poly.length];
        let crossed = false;
        for (const river of RIVERS) {
          for (let r = 0; r < river.points.length - 1; r++) {
            if (segmentsIntersect(ea, eb, river.points[r], river.points[r + 1])) {
              crossed = true;
              break;
            }
          }
          if (crossed) break;
        }
        if (crossed) {
          riverEdges.push([ea, eb]);
        }
      }
    }

    locations[seed.id] = {
      id: seed.id,
      name: seed.name,
      provinceId: seed.provinceId,
      areaId: seed.areaId,
      regionId,
      polygon: poly,
      centroid,
      adjacentIds: [],
      seaAdjacentIds: [],
      riverEdges,
      elevation: deriveElevation(seed),
      terrain: seed.terrain,
      topography: deriveTopography(seed.terrain),
      vegetation: deriveVegetation(seed.terrain),
      climate: deriveClimate(seed.lat, seed.lon, seed.terrain),
      isCoastal: false,
      isSea,
      naturalHarbor: isSea ? 0 : (seed.harbor ?? 0),
      ownerId: seed.ownerId,
      controllerId: seed.ownerId,
      coreIds: seed.ownerId ? [seed.ownerId] : [],
      integratedBy: seed.ownerId ? [seed.ownerId] : [],
      isCapital: false,
      marketId: 'mkt_paris',
      isMarketCenter: false,
      marketAccess: isSea ? 0 : 75,
      rgoGoodId: seed.rgo,
      rgoLevel: isSea ? 0 : Math.max(1, Math.min(5, Math.round(dev / 9))),
      rgoOutput: isSea ? 0 : Number((dev * 0.12).toFixed(2)),
      control: isSea ? 0 : 65,
      targetControl: isSea ? 0 : 65,
      proximity: isSea ? 0 : 60,
      development: dev,
      prosperity: isSea ? 0 : 55,
      devastation: 0,
      foodStockpile: isSea ? 0 : 40,
      foodProduction: isSea ? 0 : 8,
      foodConsumption: isSea ? 0 : 5,
      fortLevel,
      garrison: fortLevel * 400,
      maxGarrison: fortLevel * 400,
      roadLevel,
      maritimePresence: isSea ? 25 : 0,
      diseaseIntensity: 0,
      diseaseImmunity: 0,
      institutions: {
        feudalism: isSea ? 0 : 100,
        legalism: isSea ? 0 : (seed.lon < 35 && seed.lat > 33 ? 100 : 55),
        meritocracy: isSea ? 0 : (seed.lon > 25 && seed.lat < 42 ? 100 : 40),
        banking: isSea ? 0 : (seed.areaId === 'area_northern_italy' || seed.areaId === 'area_central_italy' || seed.areaId === 'area_low_countries' ? 100 : 30),
      },
      buildings: [],
      constructionQueue: [],
      pops: [],
      totalPopulation: 0,
      dominantCultureId: seed.culture ?? 'french',
      dominantReligionId: seed.religion ?? 'catholic',
      literacy: isSea ? 0 : 12,
    };

    locationOrder.push(seed.id);
  }

  // Compute exact Voronoi topological adjacencies
  for (let i = 0; i < seeds.length; i++) {
    const locA = locations[seeds[i].id];
    for (const j of delaunay.neighbors(i)) {
      const locB = locations[seeds[j].id];
      if (!locB || locB.id === locA.id) continue;

      if (locA.isSea && locB.isSea) {
        if (!locA.seaAdjacentIds.includes(locB.id)) locA.seaAdjacentIds.push(locB.id);
        if (!locA.adjacentIds.includes(locB.id)) locA.adjacentIds.push(locB.id);
      } else if (!locA.isSea && !locB.isSea) {
        if (!locA.adjacentIds.includes(locB.id)) locA.adjacentIds.push(locB.id);
      } else if (!locA.isSea && locB.isSea) {
        locA.isCoastal = true;
        if (locA.naturalHarbor === 0) locA.naturalHarbor = 35;
        if (!locA.seaAdjacentIds.includes(locB.id)) locA.seaAdjacentIds.push(locB.id);
      } else if (locA.isSea && !locB.isSea) {
        if (!locA.seaAdjacentIds.includes(locB.id)) locA.seaAdjacentIds.push(locB.id);
        if (!locA.adjacentIds.includes(locB.id)) locA.adjacentIds.push(locB.id);
      }
    }
  }

  // Add explicit historical strait crossings (symmetric land <-> land)
  for (const [idA, idB] of STRAIT_CROSSINGS) {
    const a = locations[idA];
    const b = locations[idB];
    if (a && b) {
      if (!a.adjacentIds.includes(b.id)) a.adjacentIds.push(b.id);
      if (!b.adjacentIds.includes(a.id)) b.adjacentIds.push(a.id);
    }
  }

  // Add explicit navigable sea-lane links across narrow straits (symmetric sea <-> sea)
  for (const [idA, idB] of SEA_LANE_LINKS) {
    const a = locations[idA];
    const b = locations[idB];
    if (a && b && a.isSea && b.isSea) {
      if (!a.seaAdjacentIds.includes(b.id)) a.seaAdjacentIds.push(b.id);
      if (!b.seaAdjacentIds.includes(a.id)) b.seaAdjacentIds.push(a.id);
      if (!a.adjacentIds.includes(b.id)) a.adjacentIds.push(b.id);
      if (!b.adjacentIds.includes(a.id)) b.adjacentIds.push(a.id);
    }
  }

  return {
    locations,
    locationOrder,
    provinces,
    areas,
    regions,
    rivers: RIVERS,
  };
}

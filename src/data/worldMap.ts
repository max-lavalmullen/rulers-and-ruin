// ============================================================================
// Rulers & Ruin — High-Detail 50m Global Country & 50-State US Atlas Engine
// - ALL 50 real US States from us-atlas/states-10m.json
// - Exact per-country 50m borders worldwide from world-atlas/countries-50m.json
// - Zero international border spillover (China, France, UK, India, Mexico, etc.)
// - 100% STRICT ISLAND INTEGRITY (zero cross-water land adjacencies!)
// ============================================================================

import { Delaunay } from 'd3-delaunay';
import polygonClipping from 'polygon-clipping';
import { feature } from 'topojson-client';
import usStatesAtlas from 'us-atlas/states-10m.json';
import countriesAtlas from 'world-atlas/countries-50m.json';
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
import {
  AREAS,
  LAND_SEEDS,
  type LocationSeed,
  RAW_RIVERS,
  REGIONS,
  SEA_LANE_LINKS,
  SEA_SEEDS,
  US_STATE_SEEDS,
} from './worldSeeds';

export { AREAS, LAND_SEEDS, REGIONS, SEA_LANE_LINKS, SEA_SEEDS, US_STATE_SEEDS };
export type { LocationSeed };

export const ALL_LOCATION_SEEDS: LocationSeed[] = [...LAND_SEEDS, ...SEA_SEEDS];

// Empty by design — STRICT island integrity forbids walkable land teleports across oceans/channels!
export const STRAIT_CROSSINGS: Array<[string, string]> = [];

// ----------------------------------------------------------------------------
// Geographic Projection: (lon, lat) -> [x, z] inside MAP_BOUNDS
// x = lon in [-180, 180], z = -lat in [-78, 82] (North = -z, South = +z)
// ----------------------------------------------------------------------------
export function projectGeo(lon: number, lat: number): Vec2 {
  const x = Math.max(MAP_BOUNDS.minX + 0.1, Math.min(MAP_BOUNDS.maxX - 0.1, lon));
  const z = Math.max(MAP_BOUNDS.minZ + 0.1, Math.min(MAP_BOUNDS.maxZ - 0.1, -lat));
  return [Number(x.toFixed(3)), Number(z.toFixed(3))];
}

export const RIVERS: RiverPath[] = RAW_RIVERS.map((r) => ({
  id: r.id,
  name: r.name,
  width: r.width,
  points: r.coords.map(([lon, lat]) => projectGeo(lon, lat)),
}));

// ----------------------------------------------------------------------------
// Geometry Helpers
// ----------------------------------------------------------------------------
interface BBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface LandmassPoly {
  idx: number;
  ring: Vec2[]; // Closed ring in [x, z] = [lon, -lat]
  bbox: BBox;
  area: number;
}

interface CountryComponent {
  compIdx: number;
  isoId: string;
  name: string;
  landmassIdx: number;
  ring: Vec2[];
  bbox: BBox;
  area: number;
}

interface ModernCountryPoly {
  isoId: string;
  name: string;
  rings: Vec2[][];
  bbox: BBox;
}

function computeBBox(ring: Vec2[]): BBox {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of ring) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return { minX, maxX, minZ, maxZ };
}

function ringSignedArea(ring: Vec2[]): number {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i];
    const [x1, z1] = ring[(i + 1) % ring.length];
    a += x0 * z1 - x1 * z0;
  }
  return a * 0.5;
}

function pointInRing(x: number, z: number, ring: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const zi = ring[i][1];
    const xj = ring[j][0];
    const zj = ring[j][1];
    const intersect =
      zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distSqPointToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-12) return (px - ax) ** 2 + (pz - az) ** 2;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  const cx = ax + t * dx;
  const cz = az + t * dz;
  return (px - cx) ** 2 + (pz - cz) ** 2;
}

function distSqPointToRing(px: number, pz: number, ring: Vec2[]): number {
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const d = distSqPointToSegment(px, pz, a[0], a[1], b[0], b[1]);
    if (d < best) best = d;
  }
  return best;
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

function bboxesOverlap(a: BBox, b: BBox, pad = 0.28): boolean {
  return !(
    a.maxX + pad < b.minX ||
    b.maxX + pad < a.minX ||
    a.maxZ + pad < b.minZ ||
    b.maxZ + pad < a.minZ
  );
}

/**
 * Douglas-Peucker polyline simplification for keeping 10m/50m rings crisp yet lightweight for 60 FPS WebGPU.
 */
function douglasPeucker(pts: Vec2[], tolSq: number): Vec2[] {
  if (pts.length <= 2) return pts;
  const first = pts[0];
  const last = pts[pts.length - 1];
  let maxDistSq = -1;
  let splitIdx = 0;

  for (let i = 1; i < pts.length - 1; i++) {
    const dSq = distSqPointToSegment(pts[i][0], pts[i][1], first[0], first[1], last[0], last[1]);
    if (dSq > maxDistSq) {
      maxDistSq = dSq;
      splitIdx = i;
    }
  }

  if (maxDistSq > tolSq) {
    const left = douglasPeucker(pts.slice(0, splitIdx + 1), tolSq);
    const right = douglasPeucker(pts.slice(splitIdx), tolSq);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

function simplifyRing(ring: Vec2[], tol: number): Vec2[] {
  if (ring.length <= 6 || tol <= 0) return ring;
  const closed =
    ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]
      ? ring
      : [...ring, ring[0]];
  const simplified = douglasPeucker(closed, tol * tol);
  const open = simplified.length > 1 ? simplified.slice(0, -1) : ring;
  return open.length >= 4 ? open : ring;
}

/**
 * Adaptive tolerance by polygon area so tiny states (RI, DE, HI) and Israel/Taiwan stay razor-sharp
 * while continental outlines stay smooth & fast.
 */
function simplifyAdaptive(ring: Vec2[], area: number): Vec2[] {
  const tol = area < 2.5 ? 0.025 : area < 25 ? 0.055 : 0.085;
  return simplifyRing(ring, tol);
}

/**
 * Verifies two land polygons ACTUALLY touch along a shared terrestrial border.
 * Checks both vertices AND edge midpoints so straight state/country borders always match cleanly,
 * while preventing single-corner diagonal grazing or cross-gulf jumps.
 */
function polygonsShareTerrestrialBorder(polyA: Vec2[], polyB: Vec2[], tol = 0.24): boolean {
  const tolSq = tol * tol;
  let closeCount = 0;

  for (let i = 0; i < polyA.length; i++) {
    const a = polyA[i];
    const next = polyA[(i + 1) % polyA.length];
    if (distSqPointToRing(a[0], a[1], polyB) <= tolSq) {
      closeCount++;
      if (closeCount >= 2) return true;
    }
    const mx = (a[0] + next[0]) * 0.5;
    const mz = (a[1] + next[1]) * 0.5;
    if (distSqPointToRing(mx, mz, polyB) <= tolSq) {
      closeCount++;
      if (closeCount >= 2) return true;
    }
  }
  for (let i = 0; i < polyB.length; i++) {
    const b = polyB[i];
    const next = polyB[(i + 1) % polyB.length];
    if (distSqPointToRing(b[0], b[1], polyA) <= tolSq) {
      closeCount++;
      if (closeCount >= 2) return true;
    }
    const mx = (b[0] + next[0]) * 0.5;
    const mz = (b[1] + next[1]) * 0.5;
    if (distSqPointToRing(mx, mz, polyA) <= tolSq) {
      closeCount++;
      if (closeCount >= 2) return true;
    }
  }
  return false;
}

/**
 * Checks whether a clipped land tile touches its physical landmass outer ocean coastline.
 */
function polygonTouchesCoastline(poly: Vec2[], landmassRing: Vec2[]): boolean {
  const tolSq = 0.22 * 0.22;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    if (distSqPointToRing(a[0], a[1], landmassRing) <= tolSq) return true;
    if (distSqPointToRing((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, landmassRing) <= tolSq) return true;
  }
  return false;
}

function cleanRing(raw: ReadonlyArray<readonly [number, number]>): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < raw.length; i++) {
    const x = Math.max(MAP_BOUNDS.minX, Math.min(MAP_BOUNDS.maxX, Number(raw[i][0].toFixed(3))));
    const z = Math.max(MAP_BOUNDS.minZ, Math.min(MAP_BOUNDS.maxZ, Number(raw[i][1].toFixed(3))));
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(x - prev[0], z - prev[1]) > 0.012) {
      out.push([x, z]);
    }
  }
  if (out.length > 2) {
    const first = out[0];
    const last = out[out.length - 1];
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) <= 0.012) {
      out.pop();
    }
  }
  return out;
}

/**
 * Splits any Natural Earth / US Atlas ring that wraps across the ±180° antimeridian
 * (e.g. Chukotka/Russia, Wrangel Island, Fiji, Alaska Aleutians) into clean non-wrapping rings.
 */
function splitAntimeridianRing(outerLonLat: number[][]): Vec2[][] {
  if (outerLonLat.length < 4) return [];

  let wraps = false;
  for (let i = 0; i < outerLonLat.length - 1; i++) {
    if (Math.abs(outerLonLat[i + 1][0] - outerLonLat[i][0]) > 180) {
      wraps = true;
      break;
    }
  }

  if (!wraps) {
    const ring: Vec2[] = outerLonLat.map(([lon, lat]) => [
      Math.max(MAP_BOUNDS.minX, Math.min(MAP_BOUNDS.maxX, Number(lon.toFixed(3)))),
      Math.max(MAP_BOUNDS.minZ, Math.min(MAP_BOUNDS.maxZ, Number((-lat).toFixed(3)))),
    ]);
    return [ring];
  }

  let startIdx = 0;
  let bestMidScore = Infinity;
  for (let i = 0; i < outerLonLat.length - 1; i++) {
    const score = Math.abs(outerLonLat[i][0]);
    if (score < bestMidScore) {
      bestMidScore = score;
      startIdx = i;
    }
  }

  const openCount =
    outerLonLat[0][0] === outerLonLat[outerLonLat.length - 1][0] &&
    outerLonLat[0][1] === outerLonLat[outerLonLat.length - 1][1]
      ? outerLonLat.length - 1
      : outerLonLat.length;

  const unwrapped: Array<[number, number]> = [];
  let prevLon = outerLonLat[startIdx][0];
  for (let k = 0; k < openCount; k++) {
    const pt = outerLonLat[(startIdx + k) % openCount];
    let lon = pt[0];
    while (lon - prevLon > 180) lon -= 360;
    while (lon - prevLon < -180) lon += 360;
    prevLon = lon;
    unwrapped.push([lon, -pt[1]]);
  }
  unwrapped.push([unwrapped[0][0], unwrapped[0][1]]);

  const bands: Array<{ box: Array<[number, number]>; shiftX: number }> = [
    {
      box: [
        [-179.95, MAP_BOUNDS.minZ],
        [179.95, MAP_BOUNDS.minZ],
        [179.95, MAP_BOUNDS.maxZ],
        [-179.95, MAP_BOUNDS.maxZ],
        [-179.95, MAP_BOUNDS.minZ],
      ],
      shiftX: 0,
    },
    {
      box: [
        [180.05, MAP_BOUNDS.minZ],
        [360, MAP_BOUNDS.minZ],
        [360, MAP_BOUNDS.maxZ],
        [180.05, MAP_BOUNDS.maxZ],
        [180.05, MAP_BOUNDS.minZ],
      ],
      shiftX: -360,
    },
    {
      box: [
        [-360, MAP_BOUNDS.minZ],
        [-180.05, MAP_BOUNDS.minZ],
        [-180.05, MAP_BOUNDS.maxZ],
        [-360, MAP_BOUNDS.maxZ],
        [-360, MAP_BOUNDS.minZ],
      ],
      shiftX: 360,
    },
  ];

  const out: Vec2[][] = [];
  for (const { box, shiftX } of bands) {
    try {
      const clipped = polygonClipping.intersection([unwrapped], [box]);
      for (const poly of clipped) {
        const outer = poly[0];
        if (!outer || outer.length < 4) continue;
        const shifted: Vec2[] = outer.map(([x, z]) => [
          Math.max(MAP_BOUNDS.minX, Math.min(MAP_BOUNDS.maxX, Number((x + shiftX).toFixed(3)))),
          Math.max(MAP_BOUNDS.minZ, Math.min(MAP_BOUNDS.maxZ, Number(z.toFixed(3)))),
        ]);
        if (Math.abs(ringSignedArea(shifted)) >= 0.04) {
          out.push(shifted);
        }
      }
    } catch {
      // Ignore degenerate slice
    }
  }
  return out;
}

// ----------------------------------------------------------------------------
// Parse Natural Earth 50m Landmasses, 50m Countries & 10m US States Once
// ----------------------------------------------------------------------------
let cachedLandmasses: LandmassPoly[] | null = null;
let cachedModernCountries: ModernCountryPoly[] | null = null;

function getLandmasses(): LandmassPoly[] {
  if (cachedLandmasses) return cachedLandmasses;
  const landGeo = feature(countriesAtlas, countriesAtlas.objects.land);
  const geom = landGeo.type === 'FeatureCollection' ? landGeo.features[0]?.geometry : undefined;

  const list: LandmassPoly[] = [];
  let nextIdx = 0;
  if (geom && geom.type === 'MultiPolygon') {
    geom.coordinates.forEach((polyCoords: number[][][]) => {
      const outerLonLat = polyCoords[0];
      if (!outerLonLat || outerLonLat.length < 4) return;
      let maxLat = -999;
      for (const [, lat] of outerLonLat) {
        if (lat > maxLat) maxLat = lat;
      }
      if (maxLat < -58) return; // Skip Antarctica

      const splitRings = splitAntimeridianRing(outerLonLat);
      for (const rawRing of splitRings) {
        const rawArea = Math.abs(ringSignedArea(rawRing));
        if (rawArea < 0.04) continue;
        const simplified = cleanRing(simplifyAdaptive(rawRing, rawArea));
        if (simplified.length < 3) continue;
        const area = Math.abs(ringSignedArea(simplified));
        if (area < 0.04) continue;
        list.push({
          idx: nextIdx++,
          ring: simplified,
          bbox: computeBBox(simplified),
          area,
        });
      }
    });
  }
  cachedLandmasses = list;
  return list;
}

function findLandmassIdxForPoint(x: number, z: number, landmasses: LandmassPoly[]): number {
  for (const lm of landmasses) {
    if (x >= lm.bbox.minX && x <= lm.bbox.maxX && z >= lm.bbox.minZ && z <= lm.bbox.maxZ) {
      if (pointInRing(x, z, lm.ring)) return lm.idx;
    }
  }
  let bestIdx = 0;
  let bestD = Infinity;
  for (const lm of landmasses) {
    const d = distSqPointToRing(x, z, lm.ring);
    if (d < bestD) {
      bestD = d;
      bestIdx = lm.idx;
    }
  }
  return bestIdx;
}

function getModernCountries(): ModernCountryPoly[] {
  if (cachedModernCountries) return cachedModernCountries;
  const fc = feature(countriesAtlas, countriesAtlas.objects.countries);
  const out: ModernCountryPoly[] = [];
  if (fc.type === 'FeatureCollection') {
    for (const feat of fc.features) {
      let isoId = String(feat.id ?? '');
      const name = String(feat.properties?.name ?? '');
      if (isoId === '010') continue; // Skip Antarctica
      // Handle Natural Earth 50m disputed/unnumbered sovereign territories cleanly
      if (!isoId || isoId === 'undefined') {
        if (name === 'Kosovo') isoId = 'XKX';
        else if (name === 'Somaliland') isoId = '706'; // Somalia horn
        else if (name === 'N. Cyprus') isoId = '196';  // Cyprus island
        else continue;
      }
      const rings: Vec2[][] = [];
      if (feat.geometry?.type === 'Polygon') {
        const r = feat.geometry.coordinates[0];
        if (r) {
          for (const sr of splitAntimeridianRing(r)) {
            const area = Math.abs(ringSignedArea(sr));
            const cleaned = cleanRing(simplifyAdaptive(sr, area));
            if (cleaned.length >= 3) rings.push(cleaned);
          }
        }
      } else if (feat.geometry?.type === 'MultiPolygon') {
        for (const p of feat.geometry.coordinates) {
          if (p[0]) {
            for (const sr of splitAntimeridianRing(p[0])) {
              const area = Math.abs(ringSignedArea(sr));
              if (area < 0.04) continue;
              const cleaned = cleanRing(simplifyAdaptive(sr, area));
              if (cleaned.length >= 3) rings.push(cleaned);
            }
          }
        }
      }
      if (rings.length === 0) continue;
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const r of rings) {
        for (const [x, z] of r) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (z < minZ) minZ = z;
          if (z > maxZ) maxZ = z;
        }
      }
      out.push({ isoId, name, rings, bbox: { minX, maxX, minZ, maxZ } });
    }
  }
  cachedModernCountries = out;
  return out;
}

export function lookupModernCountryIso(lon: number, lat: number): { isoId: string; name: string } | null {
  const x = lon;
  const z = -lat;
  const countries = getModernCountries();
  for (const c of countries) {
    if (x < c.bbox.minX || x > c.bbox.maxX || z < c.bbox.minZ || z > c.bbox.maxZ) continue;
    for (const ring of c.rings) {
      if (pointInRing(x, z, ring)) return { isoId: c.isoId, name: c.name };
    }
  }
  let best: ModernCountryPoly | null = null;
  let bestD = 9;
  for (const c of countries) {
    if (x < c.bbox.minX - 3 || x > c.bbox.maxX + 3 || z < c.bbox.minZ - 3 || z > c.bbox.maxZ + 3) continue;
    for (const ring of c.rings) {
      const d = distSqPointToRing(x, z, ring);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
  }
  return best ? { isoId: best.isoId, name: best.name } : null;
}

// Prominent stylized Hawaiian archipelago polygon (~3.6° x 2.3°) centered around (-156.2, 20.4)
// so Hawaii pops vividly in the Pacific instead of rendering as a tiny sub-pixel dot!
const PROMINENT_HAWAII_POLYGON: Vec2[] = [
  [-158.1, -21.6],
  [-157.3, -21.9],
  [-156.2, -21.5],
  [-155.3, -20.8],
  [-154.5, -19.8],
  [-154.6, -19.1],
  [-155.5, -18.8],
  [-156.4, -19.5],
  [-157.2, -20.2],
  [-158.0, -20.9],
];

// Every sovereign nation on Earth now has its own dedicated 50m seed & polygon (zero enclave merging!).
const ENCLAVE_ABSORB_TO_ISO: Record<string, string> = {};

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

function deriveClimate(lat: number, terrain: TerrainType): ClimateType {
  const absLat = Math.abs(lat);
  if (terrain === 'mountains' && absLat > 25 && absLat < 55) return 'alpine';
  if (terrain === 'desert') return 'arid';
  if (absLat >= 59) return 'subarctic';
  if (absLat <= 22) return terrain === 'forest' ? 'oceanic' : 'arid';
  if (absLat >= 30 && absLat <= 43) return 'mediterranean';
  if (absLat > 43 && absLat < 59) return 'temperate';
  return 'continental';
}

function deriveElevation(seed: LocationSeed): number {
  if (seed.isSea) return 0;
  if (seed.elev !== undefined) return seed.elev;
  switch (seed.terrain) {
    case 'mountains':
      return 0.74;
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

// ----------------------------------------------------------------------------
// Precomputed Static Geometry Cache (computed once, reused across all bookmarks)
// ----------------------------------------------------------------------------
interface PrecomputedGeometry {
  polygons: Record<string, Vec2[]>;
  centroids: Record<string, Vec2>;
  landAdjacentIds: Record<string, string[]>;
  seaAdjacentIds: Record<string, string[]>;
  isCoastal: Record<string, boolean>;
  riverEdges: Record<string, Array<[Vec2, Vec2]>>;
  modernIsoByLoc: Record<string, string>;
}

let cachedGeometry: PrecomputedGeometry | null = null;

function buildStaticGeometry(): PrecomputedGeometry {
  if (cachedGeometry) return cachedGeometry;

  const landmasses = getLandmasses();
  const landmassByIdx = new Map<number, LandmassPoly>();
  for (const lm of landmasses) landmassByIdx.set(lm.idx, lm);

  const polygons: Record<string, Vec2[]> = {};
  const centroids: Record<string, Vec2> = {};
  const polyBBoxes: Record<string, BBox> = {};
  const landAdjacentIds: Record<string, string[]> = {};
  const seaAdjacentIds: Record<string, string[]> = {};
  const isCoastal: Record<string, boolean> = {};
  const riverEdges: Record<string, Array<[Vec2, Vec2]>> = {};
  const modernIsoByLoc: Record<string, string> = {};
  const tileLandmassIdx: Record<string, number> = {};

  for (const s of ALL_LOCATION_SEEDS) {
    landAdjacentIds[s.id] = [];
    seaAdjacentIds[s.id] = [];
    isCoastal[s.id] = false;
    riverEdges[s.id] = [];
  }

  // ==========================================================================
  // 1. ALL 50 REAL US STATES from us-atlas/states-10m.json
  // ==========================================================================
  const usFc = feature(usStatesAtlas, usStatesAtlas.objects.states);
  const usStateRingsByFips = new Map<string, Vec2[]>();

  if (usFc.type === 'FeatureCollection') {
    for (const feat of usFc.features) {
      const fips = String(feat.id ?? '').padStart(2, '0');
      if (['11', '60', '66', '69', '72', '78'].includes(fips)) continue;

      const candidateRings: Vec2[][] = [];
      if (feat.geometry?.type === 'Polygon') {
        const r = feat.geometry.coordinates[0];
        if (r) candidateRings.push(...splitAntimeridianRing(r));
      } else if (feat.geometry?.type === 'MultiPolygon') {
        for (const poly of feat.geometry.coordinates) {
          if (poly[0]) candidateRings.push(...splitAntimeridianRing(poly[0]));
        }
      }

      // Pick the largest exterior ring by area (mainland Alaska, Big Island Hawaii, Lower Peninsula MI, etc.)
      let bestRing: Vec2[] | null = null;
      let bestArea = -1;
      for (const r of candidateRings) {
        const a = Math.abs(ringSignedArea(r));
        if (a > bestArea) {
          bestArea = a;
          bestRing = r;
        }
      }
      if (bestRing && bestArea > 0.01) {
        const tol = bestArea < 2.5 ? 0.02 : bestArea < 20 ? 0.05 : 0.075;
        const simplified = cleanRing(simplifyRing(bestRing, tol));
        if (simplified.length >= 3) {
          usStateRingsByFips.set(fips, simplified);
        }
      }
    }
  }

  for (const seed of LAND_SEEDS) {
    if (!seed.usFips) continue;
    const stateRing = seed.id === 'us_hawaii' ? PROMINENT_HAWAII_POLYGON : usStateRingsByFips.get(seed.usFips);
    const pt = projectGeo(seed.lon, seed.lat);
    const poly: Vec2[] =
      stateRing && stateRing.length >= 3
        ? stateRing
        : [
            [pt[0] - 0.8, pt[1] - 0.8],
            [pt[0] + 0.8, pt[1] - 0.8],
            [pt[0] + 0.8, pt[1] + 0.8],
            [pt[0] - 0.8, pt[1] + 0.8],
          ];
    const cen = computeCentroid(poly);
    polygons[seed.id] = poly;
    centroids[seed.id] = cen;
    polyBBoxes[seed.id] = computeBBox(poly);
    modernIsoByLoc[seed.id] = '840';

    const lmIdx =
      seed.id === 'us_hawaii'
        ? -999 // Dedicated isolated Pacific island landmass ID so Hawaii is NEVER linked by land
        : findLandmassIdxForPoint(cen[0], cen[1], landmasses);
    tileLandmassIdx[seed.id] = lmIdx;
    const lm = landmassByIdx.get(lmIdx);
    isCoastal[seed.id] =
      seed.id === 'us_hawaii'
        ? true
        : lm
          ? polygonTouchesCoastline(poly, lm.ring)
          : false;
  }

  // ==========================================================================
  // 2. PER-COUNTRY 50m POLYGON SUBDIVISION (Zero International Border Spillover!)
  // ==========================================================================
  const modernCountries = getModernCountries();
  const components: CountryComponent[] = [];
  let nextCompIdx = 0;

  for (const c of modernCountries) {
    if (c.isoId === '840' || c.isoId === '010') continue;
    for (const ring of c.rings) {
      const area = Math.abs(ringSignedArea(ring));
      if (area < 0.04) continue;
      const cen = computeCentroid(ring);
      const lmIdx = findLandmassIdxForPoint(cen[0], cen[1], landmasses);
      components.push({
        compIdx: nextCompIdx++,
        isoId: c.isoId,
        name: c.name,
        landmassIdx: lmIdx,
        ring,
        bbox: computeBBox(ring),
        area,
      });
    }
  }

  // Absorb tiny unseeded inland enclaves (Lesotho, eSwatini, Luxembourg, Bhutan, Togo, etc.)
  // into their matching mainland neighbor component so zero inland ocean holes appear.
  const absorbedComps = new Set<number>();
  for (const enclave of components) {
    const targetIso = ENCLAVE_ABSORB_TO_ISO[enclave.isoId];
    if (!targetIso) continue;
    const host = components.find(
      (c) =>
        c.isoId === targetIso &&
        c.landmassIdx === enclave.landmassIdx &&
        bboxesOverlap(c.bbox, enclave.bbox, 0.35)
    );
    if (!host) continue;
    try {
      const hostClosed: Array<[number, number]> = [...host.ring, host.ring[0]];
      const encClosed: Array<[number, number]> = [...enclave.ring, enclave.ring[0]];
      const merged = polygonClipping.union([hostClosed], [encClosed]);
      if (merged && merged.length > 0) {
        let bestOuter: Vec2[] | null = null;
        let bestA = -1;
        for (const p of merged) {
          const r = cleanRing(p[0]);
          const a = Math.abs(ringSignedArea(r));
          if (r.length >= 3 && a > bestA) {
            bestA = a;
            bestOuter = r;
          }
        }
        if (bestOuter) {
          host.ring = bestOuter;
          host.bbox = computeBBox(bestOuter);
          host.area = bestA;
          absorbedComps.add(enclave.compIdx);
        }
      }
    } catch {
      // Keep original host ring safely
    }
  }

  const activeComponents = components.filter((c) => !absorbedComps.has(c.compIdx));
  const compByIdx = new Map<number, CountryComponent>();
  for (const c of activeComponents) compByIdx.set(c.compIdx, c);

  // Assign every non-US land seed to its exact 50m CountryComponent
  const seedsByComp = new Map<number, Array<{ seed: LocationSeed; pt: Vec2 }>>();

  for (const seed of LAND_SEEDS) {
    if (seed.usFips) continue;
    const pt = projectGeo(seed.lon, seed.lat);
    let assignedCompIdx = -1;

    // 1) Preferred ISO exact point-in-ring match
    if (seed.isoHint) {
      for (const comp of activeComponents) {
        if (comp.isoId !== seed.isoHint) continue;
        if (
          pt[0] >= comp.bbox.minX &&
          pt[0] <= comp.bbox.maxX &&
          pt[1] >= comp.bbox.minZ &&
          pt[1] <= comp.bbox.maxZ &&
          pointInRing(pt[0], pt[1], comp.ring)
        ) {
          assignedCompIdx = comp.compIdx;
          break;
        }
      }
    }

    // 2) Any CountryComponent exact point-in-ring match
    if (assignedCompIdx === -1) {
      for (const comp of activeComponents) {
        if (
          pt[0] >= comp.bbox.minX &&
          pt[0] <= comp.bbox.maxX &&
          pt[1] >= comp.bbox.minZ &&
          pt[1] <= comp.bbox.maxZ &&
          pointInRing(pt[0], pt[1], comp.ring)
        ) {
          assignedCompIdx = comp.compIdx;
          break;
        }
      }
    }

    // 3) Preferred ISO closest component boundary (handles tiny coastal/island nudges)
    if (assignedCompIdx === -1 && seed.isoHint) {
      let bestDistSq = 12.25; // 3.5 deg radius
      for (const comp of activeComponents) {
        if (comp.isoId !== seed.isoHint) continue;
        const dSq = distSqPointToRing(pt[0], pt[1], comp.ring);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          assignedCompIdx = comp.compIdx;
        }
      }
    }

    // 4) Overall closest CountryComponent fallback
    if (assignedCompIdx === -1) {
      let bestDistSq = Infinity;
      for (const comp of activeComponents) {
        const dSq = distSqPointToRing(pt[0], pt[1], comp.ring);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          assignedCompIdx = comp.compIdx;
        }
      }
    }

    if (!seedsByComp.has(assignedCompIdx)) {
      seedsByComp.set(assignedCompIdx, []);
    }
    seedsByComp.get(assignedCompIdx)!.push({ seed, pt });

    const matchedComp = compByIdx.get(assignedCompIdx);
    modernIsoByLoc[seed.id] = matchedComp ? matchedComp.isoId : (seed.isoHint ?? '');
    tileLandmassIdx[seed.id] = matchedComp
      ? matchedComp.landmassIdx
      : findLandmassIdxForPoint(pt[0], pt[1], landmasses);
  }

  // Run per-CountryComponent clipped Voronoi (zero spillover outside real 50m country borders!)
  for (const [compIdx, group] of seedsByComp.entries()) {
    const comp = compByIdx.get(compIdx);
    if (!comp) continue;
    const lm = landmassByIdx.get(comp.landmassIdx);

    if (group.length === 1) {
      const { seed } = group[0];
      const cleaned = cleanRing(comp.ring);
      polygons[seed.id] = cleaned;
      centroids[seed.id] = computeCentroid(cleaned);
      polyBBoxes[seed.id] = computeBBox(cleaned);
      isCoastal[seed.id] = lm ? polygonTouchesCoastline(cleaned, lm.ring) : true;
      continue;
    }

    const pts = group.map((g) => g.pt);
    const pad = 2.5;
    const minX = Math.max(MAP_BOUNDS.minX, comp.bbox.minX - pad);
    const maxX = Math.min(MAP_BOUNDS.maxX, comp.bbox.maxX + pad);
    const minZ = Math.max(MAP_BOUNDS.minZ, comp.bbox.minZ - pad);
    const maxZ = Math.min(MAP_BOUNDS.maxZ, comp.bbox.maxZ + pad);

    const delaunay = Delaunay.from(pts);
    const voronoi = delaunay.voronoi([minX, minZ, maxX, maxZ]);
    const compRingClosed: Array<[number, number]> = [...comp.ring, comp.ring[0]];

    for (let i = 0; i < group.length; i++) {
      const { seed, pt } = group[i];
      const rawCell = voronoi.cellPolygon(i);
      let chosen: Vec2[] | null = null;

      if (rawCell && rawCell.length >= 4) {
        const cellRing: Array<[number, number]> = rawCell.map(([x, z]) => [x, z]);
        try {
          const clipped = polygonClipping.intersection([cellRing], [compRingClosed]);
          if (clipped && clipped.length > 0) {
            let bestRing: Vec2[] | null = null;
            let bestScore = -Infinity;
            for (const poly of clipped) {
              const outer = cleanRing(poly[0]);
              if (outer.length < 3) continue;
              const area = Math.abs(ringSignedArea(outer));
              const containsSeed = pointInRing(pt[0], pt[1], outer) ? 10000 : 0;
              const score = containsSeed + area;
              if (score > bestScore) {
                bestScore = score;
                bestRing = outer;
              }
            }
            chosen = bestRing;
          }
        } catch {
          chosen = null;
        }
      }

      if (!chosen || chosen.length < 3) {
        chosen = [
          [pt[0] - 0.5, pt[1] - 0.5],
          [pt[0] + 0.5, pt[1] - 0.5],
          [pt[0] + 0.5, pt[1] + 0.5],
          [pt[0] - 0.5, pt[1] + 0.5],
        ];
      }

      polygons[seed.id] = chosen;
      centroids[seed.id] = computeCentroid(chosen);
      polyBBoxes[seed.id] = computeBBox(chosen);
      isCoastal[seed.id] = lm ? polygonTouchesCoastline(chosen, lm.ring) : false;
    }
  }

  // ==========================================================================
  // 3. STRICT SAME-LANDMASS TERRESTRIAL ADJACENCY (US States + 50m Countries)
  // Zero cross-water land paths! Connects US<->Mexico, US<->Canada, China<->neighbors,
  // Northern Ireland<->Ireland, etc. ONLY along real shared terrestrial borders.
  // ==========================================================================
  const tilesByLandmass = new Map<number, string[]>();
  for (const seed of LAND_SEEDS) {
    const lmIdx = tileLandmassIdx[seed.id];
    if (lmIdx === undefined) continue;
    if (!tilesByLandmass.has(lmIdx)) tilesByLandmass.set(lmIdx, []);
    tilesByLandmass.get(lmIdx)!.push(seed.id);
  }

  for (const ids of tilesByLandmass.values()) {
    if (ids.length <= 1) continue;

    for (let i = 0; i < ids.length; i++) {
      const idA = ids[i];
      const polyA = polygons[idA];
      const boxA = polyBBoxes[idA];
      if (!polyA || !boxA) continue;

      for (let j = i + 1; j < ids.length; j++) {
        const idB = ids[j];
        const polyB = polygons[idB];
        const boxB = polyBBoxes[idB];
        if (!polyB || !boxB) continue;
        if (!bboxesOverlap(boxA, boxB, 0.30)) continue;

        if (polygonsShareTerrestrialBorder(polyA, polyB, 0.24)) {
          landAdjacentIds[idA].push(idB);
          landAdjacentIds[idB].push(idA);
        }
      }
    }

    // Safety guarantee: ensure no land tile on a multi-tile landmass was accidentally orphaned
    for (const idA of ids) {
      if (landAdjacentIds[idA].length === 0 && !isCoastal[idA]) {
        let bestId = '';
        let bestDist = Infinity;
        for (const idB of ids) {
          if (idA === idB) continue;
          const d = Math.hypot(
            centroids[idA][0] - centroids[idB][0],
            centroids[idA][1] - centroids[idB][1]
          );
          if (d < bestDist) {
            bestDist = d;
            bestId = idB;
          }
        }
        if (bestId) {
          landAdjacentIds[idA].push(bestId);
          landAdjacentIds[bestId].push(idA);
        }
      }
    }
  }

  // ==========================================================================
  // 4. Global Sea Zone Voronoi Polygons & Navigable Sea Graph
  // ==========================================================================
  const seaPts: Vec2[] = SEA_SEEDS.map((s) => projectGeo(s.lon, s.lat));
  const seaDelaunay = Delaunay.from(seaPts);
  const seaVoronoi = seaDelaunay.voronoi([
    MAP_BOUNDS.minX,
    MAP_BOUNDS.minZ,
    MAP_BOUNDS.maxX,
    MAP_BOUNDS.maxZ,
  ]);

  for (let i = 0; i < SEA_SEEDS.length; i++) {
    const seed = SEA_SEEDS[i];
    const rawCell = seaVoronoi.cellPolygon(i);
    const poly =
      rawCell && rawCell.length >= 4
        ? cleanRing(rawCell.slice(0, -1).map(([x, z]) => [x, z] as Vec2))
        : [
            [seaPts[i][0] - 4, seaPts[i][1] - 4] as Vec2,
            [seaPts[i][0] + 4, seaPts[i][1] - 4] as Vec2,
            [seaPts[i][0] + 4, seaPts[i][1] + 4] as Vec2,
            [seaPts[i][0] - 4, seaPts[i][1] + 4] as Vec2,
          ];
    polygons[seed.id] = poly;
    centroids[seed.id] = computeCentroid(poly);
  }

  const bigLandmasses = landmasses.filter((lm) => lm.area > 45);
  const pointDeepInBigLand = (x: number, z: number): boolean => {
    for (const lm of bigLandmasses) {
      if (x >= lm.bbox.minX && x <= lm.bbox.maxX && z >= lm.bbox.minZ && z <= lm.bbox.maxZ) {
        if (pointInRing(x, z, lm.ring)) return true;
      }
    }
    return false;
  };

  for (let i = 0; i < SEA_SEEDS.length; i++) {
    const idA = SEA_SEEDS[i].id;
    const pA = seaPts[i];
    for (const j of seaDelaunay.neighbors(i)) {
      if (j <= i) continue;
      const idB = SEA_SEEDS[j].id;
      const pB = seaPts[j];
      const blocked =
        pointDeepInBigLand(pA[0] * 0.75 + pB[0] * 0.25, pA[1] * 0.75 + pB[1] * 0.25) ||
        pointDeepInBigLand((pA[0] + pB[0]) * 0.5, (pA[1] + pB[1]) * 0.5) ||
        pointDeepInBigLand(pA[0] * 0.25 + pB[0] * 0.75, pA[1] * 0.25 + pB[1] * 0.75);
      if (!blocked) {
        seaAdjacentIds[idA].push(idB);
        seaAdjacentIds[idB].push(idA);
        landAdjacentIds[idA].push(idB);
        landAdjacentIds[idB].push(idA);
      }
    }
  }

  for (const [idA, idB] of SEA_LANE_LINKS) {
    if (!seaAdjacentIds[idA] || !seaAdjacentIds[idB]) continue;
    if (!seaAdjacentIds[idA].includes(idB)) seaAdjacentIds[idA].push(idB);
    if (!seaAdjacentIds[idB].includes(idA)) seaAdjacentIds[idB].push(idA);
    if (!landAdjacentIds[idA].includes(idB)) landAdjacentIds[idA].push(idB);
    if (!landAdjacentIds[idB].includes(idA)) landAdjacentIds[idB].push(idA);
  }

  // ==========================================================================
  // 5. Link Every Coastal Land Tile Symmetrically to Nearest Sea Zone(s)
  // ==========================================================================
  for (const seed of LAND_SEEDS) {
    if (!isCoastal[seed.id]) continue;
    const c = centroids[seed.id];
    const ranked: Array<{ id: string; dist: number }> = [];
    for (let i = 0; i < SEA_SEEDS.length; i++) {
      const sp = seaPts[i];
      const dx = Math.min(Math.abs(c[0] - sp[0]), 360 - Math.abs(c[0] - sp[0]));
      const dz = c[1] - sp[1];
      ranked.push({ id: SEA_SEEDS[i].id, dist: Math.hypot(dx, dz) });
    }
    ranked.sort((a, b) => a.dist - b.dist);

    const picks =
      ranked[1] && ranked[1].dist <= ranked[0].dist * 1.25 && ranked[1].dist < 14
        ? [ranked[0].id, ranked[1].id]
        : [ranked[0].id];

    for (const seaId of picks) {
      if (!seaAdjacentIds[seed.id].includes(seaId)) seaAdjacentIds[seed.id].push(seaId);
      if (!seaAdjacentIds[seaId].includes(seed.id)) seaAdjacentIds[seaId].push(seed.id);
      if (!landAdjacentIds[seaId].includes(seed.id)) landAdjacentIds[seaId].push(seed.id);
    }
  }

  // ==========================================================================
  // 6. Compute River Edges on Land Polygons
  // ==========================================================================
  for (const seed of LAND_SEEDS) {
    const poly = polygons[seed.id];
    if (!poly || poly.length < 3) continue;
    const box = polyBBoxes[seed.id];
    const edges: Array<[Vec2, Vec2]> = [];
    for (const river of RIVERS) {
      for (let r = 0; r < river.points.length - 1; r++) {
        const ra = river.points[r];
        const rb = river.points[r + 1];
        if (
          Math.max(ra[0], rb[0]) < box.minX ||
          Math.min(ra[0], rb[0]) > box.maxX ||
          Math.max(ra[1], rb[1]) < box.minZ ||
          Math.min(ra[1], rb[1]) > box.maxZ
        ) {
          continue;
        }
        for (let e = 0; e < poly.length; e++) {
          const ea = poly[e];
          const eb = poly[(e + 1) % poly.length];
          if (segmentsIntersect(ea, eb, ra, rb)) {
            edges.push([ea, eb]);
            break;
          }
        }
      }
    }
    riverEdges[seed.id] = edges;
  }

  cachedGeometry = {
    polygons,
    centroids,
    landAdjacentIds,
    seaAdjacentIds,
    isCoastal,
    riverEdges,
    modernIsoByLoc,
  };
  return cachedGeometry;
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
  modernIsoByLoc: Record<string, string>;
}

export function generateWorldMap(): GeneratedWorldMap {
  const geom = buildStaticGeometry();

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

  for (const seed of ALL_LOCATION_SEEDS) {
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
    const coastal = geom.isCoastal[seed.id] ?? false;
    const fortLevel = seed.fort ?? 0;
    const roadLevel = seed.road ?? 0;
    const dev = isSea ? 0 : (seed.dev ?? 20);
    const isColonizable = isSea ? false : Boolean(seed.isColonizable ?? seed.ownerId === null);

    locations[seed.id] = {
      id: seed.id,
      name: seed.name,
      provinceId: seed.provinceId,
      areaId: seed.areaId,
      regionId,
      continent: seed.continent,
      polygon: geom.polygons[seed.id].map((p) => [p[0], p[1]]),
      centroid: [geom.centroids[seed.id][0], geom.centroids[seed.id][1]],
      adjacentIds: [...(geom.landAdjacentIds[seed.id] ?? [])],
      seaAdjacentIds: [...(geom.seaAdjacentIds[seed.id] ?? [])],
      riverEdges: (geom.riverEdges[seed.id] ?? []).map(([a, b]) => [[a[0], a[1]], [b[0], b[1]]]),
      elevation: deriveElevation(seed),
      terrain: seed.terrain,
      topography: deriveTopography(seed.terrain),
      vegetation: deriveVegetation(seed.terrain),
      climate: deriveClimate(seed.lat, seed.terrain),
      isCoastal: coastal,
      isSea,
      naturalHarbor: isSea ? 0 : (seed.harbor || (coastal ? 40 : 0)),
      isColonizable,
      isTerraIncognita: false,
      colonizationProgress: isColonizable ? 0 : 100,
      colonizerCountryId: null,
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
      control: isSea ? 0 : (seed.ownerId ? 65 : 0),
      targetControl: isSea ? 0 : (seed.ownerId ? 65 : 0),
      proximity: isSea ? 0 : (seed.ownerId ? 60 : 0),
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
      radiationLevel: 0,
      hasLaunchpad: isSea ? false : Boolean(seed.hasLaunchpad),
      landmarkName: isSea ? undefined : seed.landmarkName,
      stateOrRegionLabel: isSea ? undefined : (seed.stateOrRegionLabel ?? seed.name),
      isMajorCity: isSea ? false : Boolean(seed.isMajorCity),
      diseaseIntensity: 0,
      diseaseImmunity: 0,
      institutions: {
        feudalism: isSea ? 0 : (seed.continent === 'europe' || seed.continent === 'asia' ? 100 : 45),
        legalism: isSea ? 0 : (seed.continent === 'europe' ? 95 : 55),
        meritocracy: isSea ? 0 : (seed.continent === 'asia' ? 100 : 40),
        banking: isSea ? 0 : (seed.areaId === 'area_italy' || seed.areaId === 'area_low_countries' ? 100 : 30),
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

  return {
    locations,
    locationOrder,
    provinces,
    areas,
    regions,
    rivers: RIVERS,
    modernIsoByLoc: geom.modernIsoByLoc,
  };
}

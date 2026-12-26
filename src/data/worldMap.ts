// ============================================================================
// Rulers & Ruin — Global Natural Earth Coastline & Clipped Voronoi Map Engine
// Uses world-atlas/land-110m.json + world-atlas/countries-110m.json +
// topojson-client + polygon-clipping + d3-delaunay for real 6-continent shapes
// and 100% STRICT ISLAND INTEGRITY (zero cross-water land adjacencies!).
// ============================================================================

import { Delaunay } from 'd3-delaunay';
import polygonClipping from 'polygon-clipping';
import { feature } from 'topojson-client';
import landAtlas from 'world-atlas/land-110m.json';
import countriesAtlas from 'world-atlas/countries-110m.json';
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
} from './worldSeeds';

export { AREAS, LAND_SEEDS, REGIONS, SEA_LANE_LINKS, SEA_SEEDS };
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

function bboxesOverlap(a: BBox, b: BBox, pad = 0.25): boolean {
  return !(
    a.maxX + pad < b.minX ||
    b.maxX + pad < a.minX ||
    a.maxZ + pad < b.minZ ||
    b.maxZ + pad < a.minZ
  );
}

/**
 * Verifies two clipped land polygons ACTUALLY touch along a shared terrestrial border.
 * Eliminates cross-gulf / cross-sea teleports on concave landmasses (e.g. Adriatic, Red Sea, Gulf of Mexico).
 */
function polygonsShareTerrestrialBorder(polyA: Vec2[], polyB: Vec2[]): boolean {
  const tolSq = 0.16 * 0.16;
  let closeCount = 0;

  for (let i = 0; i < polyA.length; i++) {
    const [ax, az] = polyA[i];
    if (distSqPointToRing(ax, az, polyB) <= tolSq) {
      closeCount++;
      if (closeCount >= 2) return true;
    }
  }
  for (let i = 0; i < polyB.length; i++) {
    const [bx, bz] = polyB[i];
    if (distSqPointToRing(bx, bz, polyA) <= tolSq) {
      closeCount++;
      if (closeCount >= 2) return true;
    }
  }
  return false;
}

/**
 * Checks whether a clipped land tile touches its landmass outer coastline.
 */
function polygonTouchesCoastline(poly: Vec2[], landmassRing: Vec2[]): boolean {
  const tolSq = 0.18 * 0.18;
  for (let i = 0; i < poly.length; i++) {
    if (distSqPointToRing(poly[i][0], poly[i][1], landmassRing) <= tolSq) {
      return true;
    }
  }
  return false;
}

function cleanRing(raw: ReadonlyArray<readonly [number, number]>): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < raw.length; i++) {
    const x = Math.max(MAP_BOUNDS.minX, Math.min(MAP_BOUNDS.maxX, Number(raw[i][0].toFixed(3))));
    const z = Math.max(MAP_BOUNDS.minZ, Math.min(MAP_BOUNDS.maxZ, Number(raw[i][1].toFixed(3))));
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(x - prev[0], z - prev[1]) > 0.015) {
      out.push([x, z]);
    }
  }
  if (out.length > 2) {
    const first = out[0];
    const last = out[out.length - 1];
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) <= 0.015) {
      out.pop();
    }
  }
  return out;
}

// ----------------------------------------------------------------------------
// Parse Natural Earth Landmass Polygons & Modern Country Polygons Once
// ----------------------------------------------------------------------------
let cachedLandmasses: LandmassPoly[] | null = null;
let cachedModernCountries: ModernCountryPoly[] | null = null;

/**
 * Splits any Natural Earth ring that wraps across the ±180° antimeridian (e.g. Chukotka,
 * Wrangel Island, Fiji, Russia) into clean non-wrapping 2D rings in [-179.95, 179.95].
 * Uses sequential longitude unwrapping + polygonClipping hemisphere intersection.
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

  // Pick a starting vertex far from ±180° (if available) so sequential unwrapping stays centered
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
        if (Math.abs(ringSignedArea(shifted)) >= 0.05) {
          out.push(shifted);
        }
      }
    } catch {
      // Ignore degenerate slice
    }
  }
  return out;
}

function getLandmasses(): LandmassPoly[] {
  if (cachedLandmasses) return cachedLandmasses;
  const landGeo = feature(landAtlas, landAtlas.objects.land);
  const geom = landGeo.type === 'FeatureCollection' ? landGeo.features[0]?.geometry : undefined;

  const list: LandmassPoly[] = [];
  let nextIdx = 0;
  if (geom && geom.type === 'MultiPolygon') {
    geom.coordinates.forEach((polyCoords: number[][][]) => {
      const outerLonLat = polyCoords[0];
      if (!outerLonLat || outerLonLat.length < 4) return;
      // Skip Antarctica (maxLat < -58)
      let maxLat = -999;
      for (const [, lat] of outerLonLat) {
        if (lat > maxLat) maxLat = lat;
      }
      if (maxLat < -58) return;

      const splitRings = splitAntimeridianRing(outerLonLat);
      for (const ring of splitRings) {
        const area = Math.abs(ringSignedArea(ring));
        if (area < 0.05) continue;
        list.push({
          idx: nextIdx++,
          ring,
          bbox: computeBBox(ring),
          area,
        });
      }
    });
  }
  cachedLandmasses = list;
  return list;
}

function getModernCountries(): ModernCountryPoly[] {
  if (cachedModernCountries) return cachedModernCountries;
  const fc = feature(countriesAtlas, countriesAtlas.objects.countries);
  const out: ModernCountryPoly[] = [];
  if (fc.type === 'FeatureCollection') {
    for (const feat of fc.features) {
      const isoId = String(feat.id ?? '');
      const name = String(feat.properties?.name ?? '');
      const rings: Vec2[][] = [];
      if (feat.geometry?.type === 'Polygon') {
        const r = feat.geometry.coordinates[0];
        if (r) rings.push(...splitAntimeridianRing(r));
      } else if (feat.geometry?.type === 'MultiPolygon') {
        for (const p of feat.geometry.coordinates) {
          if (p[0]) rings.push(...splitAntimeridianRing(p[0]));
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
  // Nearest fallback within 3 degrees (for coastal islands/ports)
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
// Precomputed Static Geometry Cache (computed once in ~300ms, reused across bookmarks)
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
  const polygons: Record<string, Vec2[]> = {};
  const centroids: Record<string, Vec2> = {};
  const landAdjacentIds: Record<string, string[]> = {};
  const seaAdjacentIds: Record<string, string[]> = {};
  const isCoastal: Record<string, boolean> = {};
  const riverEdges: Record<string, Array<[Vec2, Vec2]>> = {};
  const modernIsoByLoc: Record<string, string> = {};

  for (const s of ALL_LOCATION_SEEDS) {
    landAdjacentIds[s.id] = [];
    seaAdjacentIds[s.id] = [];
    isCoastal[s.id] = false;
    riverEdges[s.id] = [];
  }

  // 1. Assign every land seed to its exact Natural Earth landmass polygon
  const seedsByLandmass = new Map<number, Array<{ seed: LocationSeed; pt: Vec2 }>>();
  const landmassByIdx = new Map<number, LandmassPoly>();
  for (const lm of landmasses) landmassByIdx.set(lm.idx, lm);

  for (const seed of LAND_SEEDS) {
    const pt = projectGeo(seed.lon, seed.lat);
    let assignedIdx = -1;

    // Exact point-in-polygon match first
    for (const lm of landmasses) {
      if (
        pt[0] >= lm.bbox.minX &&
        pt[0] <= lm.bbox.maxX &&
        pt[1] >= lm.bbox.minZ &&
        pt[1] <= lm.bbox.maxZ &&
        pointInRing(pt[0], pt[1], lm.ring)
      ) {
        assignedIdx = lm.idx;
        break;
      }
    }

    // Fallback: closest landmass boundary (handles coastal cities near simplified 110m shores)
    if (assignedIdx === -1) {
      let bestDistSq = Infinity;
      for (const lm of landmasses) {
        const dSq = distSqPointToRing(pt[0], pt[1], lm.ring);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          assignedIdx = lm.idx;
        }
      }
    }

    if (!seedsByLandmass.has(assignedIdx)) {
      seedsByLandmass.set(assignedIdx, []);
    }
    seedsByLandmass.get(assignedIdx)!.push({ seed, pt });

    const iso = lookupModernCountryIso(seed.lon, seed.lat);
    if (iso) modernIsoByLoc[seed.id] = iso.isoId;
  }

  // 2. Per-landmass Voronoi clipped strictly to Natural Earth coastline
  const polyBBoxes: Record<string, BBox> = {};

  for (const [lmIdx, group] of seedsByLandmass.entries()) {
    const lm = landmassByIdx.get(lmIdx);
    if (!lm) continue;

    if (group.length === 1) {
      // Single-tile island: exact Natural Earth island ring!
      const { seed } = group[0];
      const cleaned = cleanRing(lm.ring);
      polygons[seed.id] = cleaned;
      centroids[seed.id] = computeCentroid(cleaned);
      polyBBoxes[seed.id] = computeBBox(cleaned);
      isCoastal[seed.id] = true;
      continue;
    }

    // Multi-tile landmass: run Voronoi ONLY for seeds on this landmass
    const pts = group.map((g) => g.pt);
    const pad = 2.5;
    const minX = Math.max(MAP_BOUNDS.minX, lm.bbox.minX - pad);
    const maxX = Math.min(MAP_BOUNDS.maxX, lm.bbox.maxX + pad);
    const minZ = Math.max(MAP_BOUNDS.minZ, lm.bbox.minZ - pad);
    const maxZ = Math.min(MAP_BOUNDS.maxZ, lm.bbox.maxZ + pad);

    const delaunay = Delaunay.from(pts);
    const voronoi = delaunay.voronoi([minX, minZ, maxX, maxZ]);
    const lmRingClosed: Array<[number, number]> = [...lm.ring, lm.ring[0]];

    for (let i = 0; i < group.length; i++) {
      const { seed, pt } = group[i];
      const rawCell = voronoi.cellPolygon(i);
      let chosen: Vec2[] | null = null;

      if (rawCell && rawCell.length >= 4) {
        const cellRing: Array<[number, number]> = rawCell.map(([x, z]) => [x, z]);
        try {
          const clipped = polygonClipping.intersection([cellRing], [lmRingClosed]);
          if (clipped && clipped.length > 0) {
            // Prefer the polygon containing the seed, or else the largest piece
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
          [pt[0] - 0.8, pt[1] - 0.8],
          [pt[0] + 0.8, pt[1] - 0.8],
          [pt[0] + 0.8, pt[1] + 0.8],
          [pt[0] - 0.8, pt[1] + 0.8],
        ];
      }

      polygons[seed.id] = chosen;
      centroids[seed.id] = computeCentroid(chosen);
      polyBBoxes[seed.id] = computeBBox(chosen);
      isCoastal[seed.id] = polygonTouchesCoastline(chosen, lm.ring);
    }

    // Strict terrestrial adjacency ONLY between Voronoi neighbors on the SAME landmass
    // whose CLIPPED polygons genuinely share a terrestrial boundary!
    for (let i = 0; i < group.length; i++) {
      const idA = group[i].seed.id;
      const polyA = polygons[idA];
      const boxA = polyBBoxes[idA];
      if (!polyA || !boxA) continue;

      for (const j of delaunay.neighbors(i)) {
        if (j <= i) continue;
        const idB = group[j].seed.id;
        const polyB = polygons[idB];
        const boxB = polyBBoxes[idB];
        if (!polyB || !boxB) continue;
        if (!bboxesOverlap(boxA, boxB, 0.25)) continue;

        if (polygonsShareTerrestrialBorder(polyA, polyB)) {
          landAdjacentIds[idA].push(idB);
          landAdjacentIds[idB].push(idA);
        }
      }
    }

    // Safety guarantee: ensure no interior seed on a multi-tile landmass was accidentally orphaned
    for (let i = 0; i < group.length; i++) {
      const idA = group[i].seed.id;
      if (landAdjacentIds[idA].length === 0 && !isCoastal[idA]) {
        // Connect to nearest neighbor on the SAME landmass
        let bestId = '';
        let bestDist = Infinity;
        for (const j of delaunay.neighbors(i)) {
          const idB = group[j].seed.id;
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

  // 3. Build Global Sea Zone Voronoi polygons & navigable sea graph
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
    const poly = rawCell && rawCell.length >= 4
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

  // Connect nearby Delaunay sea neighbors if midpoint doesn't sit deep inside a continent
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
      // Check 3 sample points along segment A->B so open-ocean neighbors don't jump across Africa/Americas/Eurasia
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

  // Add explicit global navigable SEA_LANE_LINKS (straits + Panama + Suez + Pacific dateline wrap)
  for (const [idA, idB] of SEA_LANE_LINKS) {
    if (!seaAdjacentIds[idA] || !seaAdjacentIds[idB]) continue;
    if (!seaAdjacentIds[idA].includes(idB)) seaAdjacentIds[idA].push(idB);
    if (!seaAdjacentIds[idB].includes(idA)) seaAdjacentIds[idB].push(idA);
    if (!landAdjacentIds[idA].includes(idB)) landAdjacentIds[idA].push(idB);
    if (!landAdjacentIds[idB].includes(idA)) landAdjacentIds[idB].push(idA);
  }

  // 4. Link every coastal land tile symmetrically to its nearest sea zone(s)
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

    // Always link nearest sea zone; also link 2nd if very close (e.g. narrow peninsula/island)
    const picks = ranked[1] && ranked[1].dist <= ranked[0].dist * 1.25 && ranked[1].dist < 14
      ? [ranked[0].id, ranked[1].id]
      : [ranked[0].id];

    for (const seaId of picks) {
      if (!seaAdjacentIds[seed.id].includes(seaId)) seaAdjacentIds[seed.id].push(seaId);
      if (!seaAdjacentIds[seaId].includes(seed.id)) seaAdjacentIds[seaId].push(seed.id);
      // Sea zone adjacentIds also lists coastal ports for naval docking & sea-lane plague spread
      if (!landAdjacentIds[seaId].includes(seed.id)) landAdjacentIds[seaId].push(seed.id);
    }
  }

  // 5. Compute river edges on land polygons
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

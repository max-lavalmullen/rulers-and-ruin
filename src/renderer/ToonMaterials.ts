// ============================================================================
// ToonMaterials & Procedural Storybook Cartography Assets
// Shared cel-shading gradient maps, topographic relief & bathymetry textures,
// multi-scale map labels, radiation overlays, and geometry utilities —
// 100% compatible with BOTH WebGPU and WebGL2.
// ============================================================================

import * as THREE from 'three';
import { MAP_BOUNDS, TERRAIN_COLORS } from '../shared/constants';
import type { FlagSpec, LocationStatic, Season, TerrainType, Vec2 } from '../shared/types';

// ----------------------------------------------------------------------------
// Deterministic Hash & Seeded PRNG (stable diorama prop placement)
// ----------------------------------------------------------------------------
export function hashString(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ----------------------------------------------------------------------------
// Polygon Geometry & Elevation Helpers (Vec2 [x, z] -> Three.js (x, y, z))
// ----------------------------------------------------------------------------
export function getLandTopY(loc: LocationStatic): number {
  if (loc.isSea) return 0;
  const base = 0.42;
  const elev = Math.max(0, Math.min(1, loc.elevation));
  let bonus = elev * 0.28;
  if (loc.topography === 'mountains' || loc.terrain === 'mountains') {
    bonus += 0.15;
  } else if (loc.topography === 'hills' || loc.terrain === 'hills') {
    bonus += 0.07;
  } else if (loc.topography === 'plateau') {
    bonus += 0.09;
  } else if (loc.topography === 'wetlands' || loc.terrain === 'marsh') {
    bonus -= 0.04;
  }
  return Math.max(0.34, base + bonus);
}

export function polygonSignedArea(poly: Vec2[]): number {
  let area = 0;
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % n];
    area += x1 * y2 - x2 * y1;
  }
  return area * 0.5;
}

export function pointInPolygon(x: number, z: number, poly: Vec2[]): boolean {
  let inside = false;
  const n = poly.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    const intersect =
      zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function polygonBounds(poly: Vec2[]): {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  radius: number;
} {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of poly) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const dx = maxX - minX;
  const dz = maxZ - minZ;
  return { minX, maxX, minZ, maxZ, radius: Math.hypot(dx, dz) * 0.5 };
}

export function samplePointsInPolygon(
  poly: Vec2[],
  centroid: Vec2,
  count: number,
  seed: number,
  inset = 0.72,
  minDist = 0.85
): Vec2[] {
  if (poly.length < 3 || count <= 0) return [];
  const shrunk: Vec2[] = poly.map(([x, z]) => [
    centroid[0] + (x - centroid[0]) * inset,
    centroid[1] + (z - centroid[1]) * inset,
  ]);
  const bounds = polygonBounds(shrunk);
  const rng = createRng(seed);
  const out: Vec2[] = [];
  const maxAttempts = count * 18;

  for (let a = 0; a < maxAttempts && out.length < count; a++) {
    const px = bounds.minX + rng() * (bounds.maxX - bounds.minX);
    const pz = bounds.minZ + rng() * (bounds.maxZ - bounds.minZ);
    if (!pointInPolygon(px, pz, shrunk)) continue;
    let tooClose = false;
    for (const [ox, oz] of out) {
      if (Math.hypot(px - ox, pz - oz) < minDist) {
        tooClose = true;
        break;
      }
    }
    if (!tooClose) {
      out.push([px, pz]);
    }
  }
  return out;
}

export function cleanPolygonPoints(poly: Vec2[], minSegLen = 0.04): Vec2[] {
  if (poly.length < 3) return [];
  const pts: Vec2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue;
    const prev = pts[pts.length - 1];
    if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) > minSegLen) {
      pts.push(p);
    }
  }
  if (pts.length > 2) {
    const first = pts[0];
    const last = pts[pts.length - 1];
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) <= minSegLen) {
      pts.pop();
    }
  }
  return pts.length >= 3 ? pts : [];
}

export function polygonToShape(poly: Vec2[]): THREE.Shape | null {
  const pts = cleanPolygonPoints(poly, 0.04);
  if (pts.length < 3 || Math.abs(polygonSignedArea(pts)) < 0.002) return null;

  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], -pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], -pts[i][1]);
  }
  shape.closePath();
  return shape;
}

// ----------------------------------------------------------------------------
// Global Seasonal Palette Blending (Both Hemispheres + Tropical Equator)
// ----------------------------------------------------------------------------
const _tmpColor = new THREE.Color();
const _seasonTarget = new THREE.Color();

export function getSeasonalTerrainColor(
  terrain: TerrainType,
  season: Season,
  zCoord: number,
  elevation: number,
  out = new THREE.Color()
): THREE.Color {
  const baseHex = TERRAIN_COLORS[terrain] ?? '#a8cf7e';
  out.set(baseHex);

  const absLat = Math.abs(zCoord);
  const polarFactor = THREE.MathUtils.clamp((absLat - 30) / 38, 0, 1);
  const tropicalFactor = THREE.MathUtils.clamp(1 - absLat / 24, 0, 1);

  let effectiveSeason: Season = season;
  if (zCoord > 12) {
    effectiveSeason =
      season === 'winter'
        ? 'summer'
        : season === 'summer'
          ? 'winter'
          : season === 'spring'
            ? 'autumn'
            : 'spring';
  }

  if (tropicalFactor > 0.25 && (terrain === 'forest' || terrain === 'woods' || terrain === 'grasslands')) {
    _seasonTarget.set('#4eb564');
    out.lerp(_seasonTarget, tropicalFactor * 0.24);
  }

  if (effectiveSeason === 'spring') {
    if (terrain === 'plains' || terrain === 'grasslands' || terrain === 'farmlands' || terrain === 'coast') {
      _seasonTarget.set('#b8e68c');
      out.lerp(_seasonTarget, 0.28);
    } else if (terrain === 'forest' || terrain === 'woods') {
      _seasonTarget.set('#8ad47f');
      out.lerp(_seasonTarget, 0.24);
    }
  } else if (effectiveSeason === 'summer') {
    if (terrain === 'plains' || terrain === 'grasslands' || terrain === 'forest' || terrain === 'woods') {
      _seasonTarget.set('#6cb85c');
      out.lerp(_seasonTarget, 0.14);
    } else if (terrain === 'farmlands') {
      _seasonTarget.set('#e8d96b');
      out.lerp(_seasonTarget, 0.24);
    }
  } else if (effectiveSeason === 'autumn') {
    const temper = 1 - tropicalFactor * 0.85;
    if (terrain === 'forest' || terrain === 'woods') {
      _seasonTarget.set('#d98643');
      out.lerp(_seasonTarget, 0.44 * temper);
    } else if (terrain === 'plains' || terrain === 'grasslands' || terrain === 'farmlands') {
      _seasonTarget.set('#e3b868');
      out.lerp(_seasonTarget, 0.32 * temper);
    } else if (terrain === 'hills') {
      _seasonTarget.set('#cf9c67');
      out.lerp(_seasonTarget, 0.3 * temper);
    }
  } else if (effectiveSeason === 'winter') {
    const snowWeight = THREE.MathUtils.clamp(polarFactor * 0.9 + elevation * 0.42 - tropicalFactor * 0.65, 0, 0.9);
    if (terrain !== 'desert' && snowWeight > 0.04) {
      _seasonTarget.set('#eef5fa');
      out.lerp(_seasonTarget, terrain === 'tundra' ? 0.92 : snowWeight * 0.78);
    } else if (terrain === 'desert') {
      _seasonTarget.set('#e5d2a3');
      out.lerp(_seasonTarget, 0.14);
    }
  }

  return out;
}

export function getSeasonalFoliageColor(
  season: Season,
  variant: number,
  zCoord: number,
  out = new THREE.Color()
): THREE.Color {
  const absLat = Math.abs(zCoord);
  const tropicalFactor = THREE.MathUtils.clamp(1 - absLat / 22, 0, 1);
  if (tropicalFactor > 0.65) {
    return out.set(variant > 0.5 ? '#3ea85c' : '#52bd68');
  }

  let effectiveSeason: Season = season;
  if (zCoord > 12) {
    effectiveSeason =
      season === 'winter'
        ? 'summer'
        : season === 'summer'
          ? 'winter'
          : season === 'spring'
            ? 'autumn'
            : 'spring';
  }

  const polarFactor = THREE.MathUtils.clamp((absLat - 28) / 38, 0, 1);
  if (effectiveSeason === 'spring') {
    if (variant > 0.72) return out.set('#f7b5c8');
    return out.set(variant > 0.35 ? '#7ed472' : '#9ee079');
  }
  if (effectiveSeason === 'summer') {
    return out.set(variant > 0.5 ? '#4da857' : '#65bf64');
  }
  if (effectiveSeason === 'autumn') {
    if (variant > 0.66) return out.set('#e87846');
    if (variant > 0.33) return out.set('#f0b643');
    return out.set('#cc5d43');
  }
  _tmpColor.set(variant > 0.5 ? '#84a89d' : '#9db8ad');
  return out.copy(_tmpColor).lerp(_seasonTarget.set('#f0f6fa'), 0.25 + polarFactor * 0.65);
}

// ----------------------------------------------------------------------------
// Shared 4-Band Cel-Shading Gradient Map (RGBAFormat for WebGPU + WebGL2)
// ----------------------------------------------------------------------------
let cachedToonGradient: THREE.DataTexture | null = null;

export function getToonGradientMap(): THREE.DataTexture {
  if (cachedToonGradient) return cachedToonGradient;

  const bands = [155, 198, 232, 255];
  const data = new Uint8Array(bands.length * 4);
  for (let i = 0; i < bands.length; i++) {
    const v = bands[i];
    data[i * 4 + 0] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }

  const tex = new THREE.DataTexture(data, bands.length, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  cachedToonGradient = tex;
  return tex;
}

export function createCuteToonMaterial(
  color: THREE.ColorRepresentation,
  extra?: Partial<THREE.MeshToonMaterialParameters>
): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getToonGradientMap(),
    ...extra,
  });
}

// ----------------------------------------------------------------------------
// Shaded Topographic Relief Texture (Paradox Atlas Contour Shading on Land!)
// ----------------------------------------------------------------------------
let cachedTopoReliefTex: THREE.CanvasTexture | null = null;

export function getTopographicReliefTexture(): THREE.CanvasTexture {
  if (cachedTopoReliefTex) return cachedTopoReliefTex;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base neutral bright white (multiplies cleanly with topMaterial.color!)
  ctx.fillStyle = '#faf7f0';
  ctx.fillRect(0, 0, size, size);

  const rng = createRng(884422);

  // Subtle parchment grain + soft hill-shaded mottled relief
  for (let i = 0; i < 140; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 18 + rng() * 54;
    const bright = rng() > 0.45;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, bright ? 'rgba(255, 255, 250, 0.14)' : 'rgba(130, 112, 86, 0.12)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate Paradox-style topographic elevation contour rings
  ctx.strokeStyle = 'rgba(115, 92, 64, 0.10)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 24; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const rx = 28 + rng() * 64;
    const ry = 20 + rng() * 48;
    const rot = rng() * Math.PI;
    for (let ring = 0; ring < 3; ring++) {
      const k = 1 - ring * 0.26;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * k, ry * k, rot, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.065, 0.065);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedTopoReliefTex = tex;
  return tex;
}

// ----------------------------------------------------------------------------
// Stylized Global Ocean with Bathymetry Depth Contours & 3 Compass Roses
// ----------------------------------------------------------------------------
export function createStylizedOceanTexture(): THREE.CanvasTexture {
  const width = 2048;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Rich Paradox bathymetry ocean gradient: luminous tropical turquoise -> deep sapphire abyss
  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.48,
    width * 0.06,
    width * 0.5,
    height * 0.5,
    width * 0.68
  );
  grad.addColorStop(0, '#5dc3de');
  grad.addColorStop(0.38, '#41a6cc');
  grad.addColorStop(0.76, '#2d88b5');
  grad.addColorStop(1, '#226f9c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle bathymetry ocean basins & mid-ocean ridge depth contours
  const rng = createRng(133701);
  ctx.save();
  const basins = [
    { x: 0.37, y: 0.44, rx: 180, ry: 220 }, // Atlantic Basin
    { x: 0.14, y: 0.54, rx: 240, ry: 240 }, // East Pacific Basin
    { x: 0.88, y: 0.50, rx: 210, ry: 220 }, // West Pacific Basin
    { x: 0.70, y: 0.64, rx: 190, ry: 170 }, // Indian Ocean Basin
    { x: 0.50, y: 0.92, rx: 460, ry: 90 },  // Southern Ocean Trench
  ];
  for (const b of basins) {
    const cx = b.x * width;
    const cy = b.y * height;
    const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, Math.max(b.rx, b.ry));
    bg.addColorStop(0, 'rgba(18, 68, 108, 0.34)');
    bg.addColorStop(0.65, 'rgba(26, 92, 138, 0.14)');
    bg.addColorStop(1, 'rgba(26, 92, 138, 0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, b.rx, b.ry, 0.15, 0, Math.PI * 2);
    ctx.fill();

    // Concentric bathymetry depth isobaths (cartographic rings)
    ctx.strokeStyle = 'rgba(182, 238, 255, 0.16)';
    ctx.lineWidth = 1.4;
    for (const s of [0.45, 0.72, 0.96]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, b.rx * s, b.ry * s, 0.15, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Sunlit painterly water caustics
  for (let i = 0; i < 280; i++) {
    const x = rng() * width;
    const y = rng() * height;
    const r = 14 + rng() * 54;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(210, 248, 255, 0.12)');
    g.addColorStop(1, 'rgba(210, 248, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Cartographic graticule (meridians + parallels + Equator + Tropics)
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 244, 214, 0.17)';
  ctx.lineWidth = 1.15;
  for (let i = 1; i < 12; i++) {
    const x = (width / 12) * i;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let i = 1; i < 8; i++) {
    const y = (height / 8) * i;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Equator & Tropics golden dotted nautical lines
  const eqY = height * (Math.abs(MAP_BOUNDS.minZ) / MAP_BOUNDS.height);
  ctx.setLineDash([12, 10]);
  ctx.strokeStyle = 'rgba(255, 236, 178, 0.34)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, eqY);
  ctx.lineTo(width, eqY);
  ctx.stroke();

  const tropicOffset = height * (23.5 / MAP_BOUNDS.height);
  ctx.strokeStyle = 'rgba(255, 236, 178, 0.18)';
  ctx.lineWidth = 1.2;
  for (const ty of [eqY - tropicOffset, eqY + tropicOffset]) {
    ctx.beginPath();
    ctx.moveTo(0, ty);
    ctx.lineTo(width, ty);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // 3 Storybook Parchment Compass Roses
  const roses = [
    { cx: width * 0.39, cy: height * 0.36, r: 54 },
    { cx: width * 0.71, cy: height * 0.64, r: 50 },
    { cx: width * 0.14, cy: height * 0.62, r: 54 },
  ];

  for (const rose of roses) {
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.14)';
    ctx.lineWidth = 1.0;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(rose.cx, rose.cy);
      ctx.lineTo(rose.cx + Math.cos(a) * width * 0.52, rose.cy + Math.sin(a) * width * 0.52);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(255, 244, 214, 0.44)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(rose.cx, rose.cy, rose.r * 0.92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(rose.cx, rose.cy, rose.r * 0.75, 0, Math.PI * 2);
    ctx.stroke();

    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 - Math.PI / 2;
      const len = k % 2 === 0 ? rose.r : rose.r * 0.62;
      const sideA = a + Math.PI / 8;
      const sideB = a - Math.PI / 8;
      const inner = rose.r * 0.22;

      ctx.fillStyle = k === 0 ? 'rgba(247, 211, 109, 0.8)' : 'rgba(255, 247, 224, 0.65)';
      ctx.beginPath();
      ctx.moveTo(rose.cx, rose.cy);
      ctx.lineTo(rose.cx + Math.cos(a) * len, rose.cy + Math.sin(a) * len);
      ctx.lineTo(rose.cx + Math.cos(sideA) * inner, rose.cy + Math.sin(sideA) * inner);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(130, 96, 58, 0.42)';
      ctx.beginPath();
      ctx.moveTo(rose.cx, rose.cy);
      ctx.lineTo(rose.cx + Math.cos(a) * len, rose.cy + Math.sin(a) * len);
      ctx.lineTo(rose.cx + Math.cos(sideB) * inner, rose.cy + Math.sin(sideB) * inner);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(255, 232, 160, 0.85)';
    ctx.beginPath();
    ctx.arc(rose.cx, rose.cy, rose.r * 0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 248, 224, 0.74)';
    ctx.font = `bold ${Math.round(rose.r * 0.28)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', rose.cx, rose.cy - rose.r * 1.15);
    ctx.fillText('S', rose.cx, rose.cy + rose.r * 1.15);
    ctx.fillText('E', rose.cx + rose.r * 1.15, rose.cy);
    ctx.fillText('W', rose.cx - rose.r * 1.15, rose.cy);
  }

  // Cute storybook wave squiggles
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 1.9;
  ctx.lineCap = 'round';
  for (let i = 0; i < 200; i++) {
    const wx = 30 + rng() * (width - 60);
    const wy = 30 + rng() * (height - 60);
    const w = 10 + rng() * 14;
    ctx.beginPath();
    ctx.moveTo(wx - w, wy);
    ctx.quadraticCurveTo(wx - w * 0.5, wy - 3.5, wx, wy);
    ctx.quadraticCurveTo(wx + w * 0.5, wy - 3.5, wx + w, wy);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(255, 243, 210, 0.4)';
  ctx.lineWidth = 5;
  ctx.strokeRect(14, 14, width - 28, height - 28);
  ctx.strokeStyle = 'rgba(92, 62, 34, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, width - 48, height - 48);
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

// ----------------------------------------------------------------------------
// Diagonal Occupation Hatch Texture & Nuclear Radiation Fallout Pattern
// ----------------------------------------------------------------------------
export function createOccupationStripeTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 18;
  for (let i = -size; i < size * 2; i += 42) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.32, 0.32);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createRadiationOverlayTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(165, 235, 45, 0.24)';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(255, 224, 48, 0.72)';
  ctx.lineWidth = 12;
  for (let i = -size; i < size * 2; i += 36) {
    ctx.beginPath();
    ctx.moveTo(i, size);
    ctx.lineTo(i + size, 0);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.36, 0.36);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ----------------------------------------------------------------------------
// Cute Chibi Face Texture
// ----------------------------------------------------------------------------
let cachedChibiFaceTex: THREE.CanvasTexture | null = null;

export function getChibiFaceTexture(): THREE.CanvasTexture {
  if (cachedChibiFaceTex) return cachedChibiFaceTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffe0c4';
  ctx.fillRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.52;
  const eyeOffset = size * 0.1;

  ctx.fillStyle = 'rgba(244, 132, 140, 0.55)';
  ctx.beginPath();
  ctx.ellipse(cx - eyeOffset * 1.32, cy + 16, 15, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx + eyeOffset * 1.32, cy + 16, 15, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  for (const dir of [-1, 1]) {
    const ex = cx + dir * eyeOffset;
    ctx.fillStyle = '#2d1f18';
    ctx.beginPath();
    ctx.ellipse(ex, cy, 11, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 3.5, cy - 4.5, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex + 3, cy + 3, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = '#5c3a2b';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy + 14, 8, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedChibiFaceTex = tex;
  return tex;
}

// ----------------------------------------------------------------------------
// Multi-Scale Cartography Labels (Arched Country Names + Zoom-In State/Region Labels)
// ----------------------------------------------------------------------------
export function createCountryLabelTexture(name: string, colorHex: string): {
  texture: THREE.CanvasTexture;
  aspect: number;
} {
  const upper = name.toUpperCase();
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const fontSize = upper.length > 15 ? 44 : upper.length > 10 ? 54 : 64;
  ctx.font = `900 ${fontSize}px "Fredoka", "Cinzel", Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const chars = Array.from(upper);
  const widths = chars.map((c) => ctx.measureText(c).width + 4);
  const totalW = widths.reduce((a, b) => a + b, 0);
  const archStrength = Math.min(26, Math.max(8, totalW * 0.04));

  let cursor = -totalW / 2;
  const centerX = canvas.width / 2;
  const baseY = canvas.height * 0.56;

  for (let pass = 0; pass < 3; pass++) {
    cursor = -totalW / 2;
    for (let i = 0; i < chars.length; i++) {
      const w = widths[i];
      const midX = cursor + w / 2;
      const norm = totalW > 0 ? midX / (totalW / 2) : 0;
      const yOffset = norm * norm * archStrength - archStrength * 0.45;
      const angle = norm * 0.14;

      ctx.save();
      ctx.translate(centerX + midX, baseY + yOffset);
      ctx.rotate(angle);

      if (pass === 0) {
        ctx.fillStyle = 'rgba(42, 26, 14, 0.56)';
        ctx.fillText(chars[i], 3, 5);
      } else if (pass === 1) {
        ctx.strokeStyle = '#362112';
        ctx.lineWidth = 11;
        ctx.lineJoin = 'round';
        ctx.strokeText(chars[i], 0, 0);
      } else {
        const c = new THREE.Color('#fff9eb').lerp(new THREE.Color(colorHex), 0.14);
        ctx.fillStyle = `#${c.getHexString()}`;
        ctx.fillText(chars[i], 0, 0);
      }

      ctx.restore();
      cursor += w;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return { texture: tex, aspect: canvas.width / canvas.height };
}

export function createRegionLabelTexture(
  label: string,
  isMajorCity: boolean
): { texture: THREE.CanvasTexture; aspect: number } {
  const clean = isMajorCity ? `★ ${label.toUpperCase()}` : label.toUpperCase();
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const fontSize = clean.length > 16 ? 28 : clean.length > 11 ? 33 : 38;
  ctx.font = `800 ${fontSize}px "Fredoka", "Nunito", Georgia, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Crisp Paradox atlas ink outline + cream/gold fill
  ctx.fillStyle = 'rgba(32, 20, 10, 0.55)';
  ctx.fillText(clean, 258, 52);

  ctx.strokeStyle = '#2d1c10';
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.strokeText(clean, 256, 48);

  ctx.fillStyle = isMajorCity ? '#ffe89c' : '#fff8e8';
  ctx.fillText(clean, 256, 48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return { texture: tex, aspect: canvas.width / canvas.height };
}

// ----------------------------------------------------------------------------
// Crisp Real National Flag Canvas Renderer (for 3D Army & Navy Unit Counters!)
// Supports all 14 FlagLayout types + bespoke iconic flags (US, GB, IL, CN, etc.)
// ----------------------------------------------------------------------------
export function drawMiniFlagCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  flagSpec: FlagSpec | undefined,
  fallbackColor: string
): void {
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 4);
  ctx.clip();

  if (!flagSpec || (!flagSpec.useModernFlag && flagSpec.layout === 'historical')) {
    ctx.fillStyle = fallbackColor || '#c95e4c';
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    drawRoundedRect(ctx, x, y, w, h, 4);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#362314';
    ctx.stroke();
    return;
  }

  const iso = (flagSpec.iso2 ?? '').toUpperCase();
  const cols = flagSpec.colors && flagSpec.colors.length > 0 ? flagSpec.colors : [fallbackColor, '#ffffff', '#224488'];
  const c0 = cols[0] ?? fallbackColor;
  const c1 = cols[1] ?? '#ffffff';
  const c2 = cols[2] ?? '#224488';
  const c3 = cols[3] ?? '#ffd24a';

  if (iso === 'US' || flagSpec.layout === 'canton_stripes') {
    // 7 alternating stripes + navy canton with tiny star dots
    const stripes = 7;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? (c0 || '#b22234') : (c1 || '#ffffff');
      ctx.fillRect(x, y + (h * i) / stripes, w, h / stripes + 0.6);
    }
    ctx.fillStyle = c2 || '#3c3b6e';
    ctx.fillRect(x, y, w * 0.45, h * 0.56);
    ctx.fillStyle = '#ffffff';
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillRect(x + 3 + c * (w * 0.1), y + 3 + r * (h * 0.16), 2.2, 2.2);
      }
    }
  } else if (iso === 'GB' || flagSpec.layout === 'union_jack') {
    ctx.fillStyle = '#012169';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = h * 0.22;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y + h);
    ctx.moveTo(x + w, y);
    ctx.lineTo(x, y + h);
    ctx.stroke();
    ctx.strokeStyle = '#c8102e';
    ctx.lineWidth = h * 0.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y + h);
    ctx.moveTo(x + w, y);
    ctx.lineTo(x, y + h);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + w * 0.39, y, w * 0.22, h);
    ctx.fillRect(x, y + h * 0.34, w, h * 0.32);
    ctx.fillStyle = '#c8102e';
    ctx.fillRect(x + w * 0.43, y, w * 0.14, h);
    ctx.fillRect(x, y + h * 0.41, w, h * 0.18);
  } else if (iso === 'IL') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#0038b8';
    ctx.fillRect(x, y + h * 0.12, w, h * 0.16);
    ctx.fillRect(x, y + h * 0.72, w, h * 0.16);
    // Crisp mini Star of David (two overlapping triangles)
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;
    const r = h * 0.19;
    ctx.strokeStyle = '#0038b8';
    ctx.lineWidth = 2.1;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const a = (dir * Math.PI) / 2 + (k * Math.PI * 2) / 3;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  } else if (iso === 'CN') {
    ctx.fillStyle = '#de2910';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#ffde00';
    ctx.beginPath();
    ctx.arc(x + w * 0.24, y + h * 0.34, h * 0.16, 0, Math.PI * 2);
    ctx.fill();
    for (const [dx, dy] of [[0.42, 0.18], [0.47, 0.3], [0.47, 0.44], [0.42, 0.54]]) {
      ctx.beginPath();
      ctx.arc(x + w * dx, y + h * dy, h * 0.055, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (flagSpec.layout === 'nordic_cross') {
    ctx.fillStyle = c0;
    ctx.fillRect(x, y, w, h);
    if (cols.length >= 3) {
      // Fimbriated Nordic cross (Iceland, Norway)
      ctx.fillStyle = c1;
      ctx.fillRect(x + w * 0.26, y, w * 0.22, h);
      ctx.fillRect(x, y + h * 0.35, w, h * 0.3);
      ctx.fillStyle = c2;
      ctx.fillRect(x + w * 0.31, y, w * 0.12, h);
      ctx.fillRect(x, y + h * 0.42, w, h * 0.16);
    } else {
      ctx.fillStyle = c1;
      ctx.fillRect(x + w * 0.29, y, w * 0.16, h);
      ctx.fillRect(x, y + h * 0.39, w, h * 0.22);
    }
  } else if (flagSpec.layout === 'tricolor_v') {
    ctx.fillStyle = c0;
    ctx.fillRect(x, y, w / 3 + 0.5, h);
    ctx.fillStyle = c1;
    ctx.fillRect(x + w / 3, y, w / 3 + 0.5, h);
    ctx.fillStyle = c2;
    ctx.fillRect(x + (w * 2) / 3, y, w / 3 + 0.5, h);
  } else if (flagSpec.layout === 'tricolor_h') {
    ctx.fillStyle = c0;
    ctx.fillRect(x, y, w, h / 3 + 0.5);
    ctx.fillStyle = c1;
    ctx.fillRect(x, y + h / 3, w, h / 3 + 0.5);
    ctx.fillStyle = c2;
    ctx.fillRect(x, y + (h * 2) / 3, w, h / 3 + 0.5);
  } else if (flagSpec.layout === 'bicolor_h') {
    ctx.fillStyle = c0;
    ctx.fillRect(x, y, w, h * 0.5 + 0.5);
    ctx.fillStyle = c1;
    ctx.fillRect(x, y + h * 0.5, w, h * 0.5 + 0.5);
  } else if (flagSpec.layout === 'bicolor_v') {
    ctx.fillStyle = c0;
    ctx.fillRect(x, y, w * 0.5 + 0.5, h);
    ctx.fillStyle = c1;
    ctx.fillRect(x + w * 0.5, y, w * 0.5 + 0.5, h);
  } else if (flagSpec.layout === 'triband_center') {
    ctx.fillStyle = c0;
    ctx.fillRect(x, y, w, h * 0.26);
    ctx.fillStyle = c1;
    ctx.fillRect(x, y + h * 0.25, w, h * 0.5);
    ctx.fillStyle = c2 || c0;
    ctx.fillRect(x, y + h * 0.74, w, h * 0.26);
    if (flagSpec.emblem) {
      ctx.fillStyle = c3;
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.5, h * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (flagSpec.layout === 'chevron') {
    ctx.fillStyle = c0;
    ctx.fillRect(x, y, w, h / 3 + 0.5);
    ctx.fillStyle = c1;
    ctx.fillRect(x, y + h / 3, w, h / 3 + 0.5);
    ctx.fillStyle = c2;
    ctx.fillRect(x, y + (h * 2) / 3, w, h / 3 + 0.5);
    ctx.fillStyle = cols[3] ?? '#ce1126';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w * 0.44, y + h * 0.5);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();
  } else if (flagSpec.layout === 'saltire') {
    ctx.fillStyle = c0;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = c1;
    ctx.lineWidth = h * 0.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y + h);
    ctx.moveTo(x + w, y);
    ctx.lineTo(x, y + h);
    ctx.stroke();
  } else if (flagSpec.layout === 'y_pall') {
    ctx.fillStyle = c0;
    ctx.fillRect(x, y, w, h * 0.5);
    ctx.fillStyle = c2;
    ctx.fillRect(x, y + h * 0.5, w, h * 0.5);
    ctx.strokeStyle = c1;
    ctx.lineWidth = h * 0.22;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w * 0.42, y + h * 0.5);
    ctx.lineTo(x + w, y + h * 0.5);
    ctx.moveTo(x, y + h);
    ctx.lineTo(x + w * 0.42, y + h * 0.5);
    ctx.stroke();
  } else if (flagSpec.layout === 'diagonal') {
    ctx.fillStyle = c0;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = c1;
    ctx.lineWidth = h * 0.26;
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x + w, y);
    ctx.stroke();
  } else {
    // solid_emblem (Japan, Bangladesh, Brazil, Turkey, Saudi, Switzerland, etc.)
    ctx.fillStyle = c0;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = c1;
    if (iso === 'CH') {
      ctx.fillRect(x + w * 0.41, y + h * 0.2, w * 0.18, h * 0.6);
      ctx.fillRect(x + w * 0.26, y + h * 0.39, w * 0.48, h * 0.22);
    } else if (iso === 'BR') {
      ctx.beginPath();
      ctx.moveTo(x + w * 0.5, y + h * 0.14);
      ctx.lineTo(x + w * 0.84, y + h * 0.5);
      ctx.lineTo(x + w * 0.5, y + h * 0.86);
      ctx.lineTo(x + w * 0.16, y + h * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.5, h * 0.19, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.5, h * 0.26, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
  // Crisp miniature flag border
  drawRoundedRect(ctx, x, y, w, h, 4);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#362314';
  ctx.stroke();
}

// ----------------------------------------------------------------------------
// Cute Floating Pill / Badge Drawing Helpers
// ----------------------------------------------------------------------------
export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function formatCompactNumber(val: number): string {
  if (val >= 1000000) return `${(val / 1000000).toFixed(1)}M`;
  if (val >= 1000) return `${(val / 1000).toFixed(1)}k`;
  return `${Math.max(0, Math.round(val))}`;
}

export function clampToMapBounds(x: number, z: number, margin = 2): [number, number] {
  return [
    THREE.MathUtils.clamp(x, MAP_BOUNDS.minX + margin, MAP_BOUNDS.maxX - margin),
    THREE.MathUtils.clamp(z, MAP_BOUNDS.minZ + margin, MAP_BOUNDS.maxZ - margin),
  ];
}

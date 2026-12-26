// ============================================================================
// ToonMaterials & Procedural Storybook Assets
// Shared cel-shading gradient maps, geometry utilities, global seasonal palettes,
// and crisp CanvasTextures compatible with BOTH WebGPU and WebGL2.
// ============================================================================

import * as THREE from 'three';
import { MAP_BOUNDS, TERRAIN_COLORS } from '../shared/constants';
import type { LocationStatic, Season, TerrainType, Vec2 } from '../shared/types';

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
  const base = 0.44;
  const elev = Math.max(0, Math.min(1, loc.elevation));
  let bonus = elev * 0.62;
  if (loc.topography === 'mountains' || loc.terrain === 'mountains') {
    bonus += 0.36;
  } else if (loc.topography === 'hills' || loc.terrain === 'hills') {
    bonus += 0.17;
  } else if (loc.topography === 'plateau') {
    bonus += 0.24;
  } else if (loc.topography === 'wetlands' || loc.terrain === 'marsh') {
    bonus -= 0.06;
  }
  return Math.max(0.32, base + bonus);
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

/**
 * Sample N well-spaced deterministic points inside a polygon (shrunk toward centroid
 * so diorama props never overhang cliff edges or fall into water).
 */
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

/**
 * Cleanly deduplicates & lightly simplifies ultra-fine Natural Earth micro-segments
 * while keeping crisp coastline silhouettes (Britain, Italy, Japan, Greece, Americas).
 */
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

/**
 * Builds a THREE.Shape from world [x, z] coordinates such that after
 * `geometry.rotateX(-Math.PI / 2)` the vertices land at exact world (x, y, z)
 * with extrusion growing upward along +Y.
 */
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
// Note: In global MAP_BOUNDS, z ≈ -lat (North is -z, Equator is 0, South is +z)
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

  // Flip effective season softly in the Southern Hemisphere (z > 12)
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

  // Lush tropical saturation near the Equator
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
    if (variant > 0.72) return out.set('#f7b5c8'); // Cute cherry blossoms!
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
// Stylized Global Ocean CanvasTexture (360x160 Earth — 3 Parchment Compass Roses)
// ----------------------------------------------------------------------------
export function createStylizedOceanTexture(): THREE.CanvasTexture {
  const width = 2048;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Warm sunlit turquoise equatorial-to-cerulean ocean gradient
  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.48,
    width * 0.08,
    width * 0.5,
    height * 0.5,
    width * 0.65
  );
  grad.addColorStop(0, '#6fd0e8');
  grad.addColorStop(0.45, '#52b7d9');
  grad.addColorStop(0.85, '#3e9ec4');
  grad.addColorStop(1, '#3187b0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Soft sunlit water caustics
  const rng = createRng(133701);
  ctx.save();
  for (let i = 0; i < 320; i++) {
    const x = rng() * width;
    const y = rng() * height;
    const r = 14 + rng() * 58;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(210, 248, 255, 0.13)');
    g.addColorStop(1, 'rgba(210, 248, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Cartographic graticule (meridians every 30° & parallels + dashed Equator/Tropics)
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 244, 214, 0.18)';
  ctx.lineWidth = 1.2;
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

  // Equator golden dotted line (z = 0 in [-78, 82] => normalized y = 78 / 160 = 0.4875)
  const eqY = height * (Math.abs(MAP_BOUNDS.minZ) / MAP_BOUNDS.height);
  ctx.setLineDash([12, 10]);
  ctx.strokeStyle = 'rgba(255, 236, 178, 0.36)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(0, eqY);
  ctx.lineTo(width, eqY);
  ctx.stroke();
  ctx.setLineDash([]);

  // 3 Storybook Parchment Compass Roses (Atlantic, Indian Ocean, South Pacific)
  const roses = [
    { cx: width * 0.39, cy: height * 0.36, r: 58 }, // North Atlantic
    { cx: width * 0.71, cy: height * 0.64, r: 54 }, // Indian Ocean
    { cx: width * 0.14, cy: height * 0.62, r: 58 }, // South Pacific
  ];

  for (const rose of roses) {
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.15)';
    ctx.lineWidth = 1.0;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(rose.cx, rose.cy);
      ctx.lineTo(rose.cx + Math.cos(a) * width * 0.55, rose.cy + Math.sin(a) * width * 0.55);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(255, 244, 214, 0.45)';
    ctx.lineWidth = 2.2;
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
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  for (let i = 0; i < 220; i++) {
    const wx = 30 + rng() * (width - 60);
    const wy = 30 + rng() * (height - 60);
    const w = 11 + rng() * 14;
    ctx.beginPath();
    ctx.moveTo(wx - w, wy);
    ctx.quadraticCurveTo(wx - w * 0.5, wy - 3.5, wx, wy);
    ctx.quadraticCurveTo(wx + w * 0.5, wy - 3.5, wx + w, wy);
    ctx.stroke();
  }

  // Subtle parchment map border line
  ctx.strokeStyle = 'rgba(255, 243, 210, 0.42)';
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
// Diagonal Occupation Hatch Texture (for wartime occupied locations)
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

// ----------------------------------------------------------------------------
// Cute Chibi Face Texture (big expressive eyes + rosy cheeks!)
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
// Cute Curved Storybook Country Name Texture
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
        ctx.fillStyle = 'rgba(42, 26, 14, 0.52)';
        ctx.fillText(chars[i], 3, 5);
      } else if (pass === 1) {
        ctx.strokeStyle = '#3b2616';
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

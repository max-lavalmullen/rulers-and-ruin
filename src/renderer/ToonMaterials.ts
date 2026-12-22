// ============================================================================
// ToonMaterials & Procedural Storybook Assets
// Shared cel-shading gradient maps, geometry utilities, seasonal palettes,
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
  const base = 0.42;
  const elev = Math.max(0, Math.min(1, loc.elevation));
  let bonus = elev * 0.55;
  if (loc.topography === 'mountains' || loc.terrain === 'mountains') {
    bonus += 0.34;
  } else if (loc.topography === 'hills' || loc.terrain === 'hills') {
    bonus += 0.16;
  } else if (loc.topography === 'plateau') {
    bonus += 0.22;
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
 * so diorama props never overhang the cliff edge or fall into water).
 */
export function samplePointsInPolygon(
  poly: Vec2[],
  centroid: Vec2,
  count: number,
  seed: number,
  inset = 0.72,
  minDist = 0.75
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
 * Builds a THREE.Shape from world [x, z] coordinates such that after
 * `geometry.rotateX(-Math.PI / 2)` the vertices land at exact world (x, y, z)
 * with extrusion growing upward along +Y.
 */
export function polygonToShape(poly: Vec2[]): THREE.Shape | null {
  if (poly.length < 3) return null;
  // Clean consecutive duplicates
  const pts: Vec2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const prev = pts[pts.length - 1];
    if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 0.01) {
      pts.push(p);
    }
  }
  if (pts.length > 2) {
    const first = pts[0];
    const last = pts[pts.length - 1];
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) <= 0.01) {
      pts.pop();
    }
  }
  if (pts.length < 3) return null;

  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], -pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], -pts[i][1]);
  }
  shape.closePath();
  return shape;
}

// ----------------------------------------------------------------------------
// Seasonal Palette Blending (Smooth Cozy Storybook Transitions)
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

  // Normalized northness: minZ (-50) is far north, maxZ (+50) is south
  const northFactor = THREE.MathUtils.clamp((15 - zCoord) / 60, 0, 1);

  if (season === 'spring') {
    if (terrain === 'plains' || terrain === 'grasslands' || terrain === 'farmlands' || terrain === 'coast') {
      _seasonTarget.set('#b8e68c');
      out.lerp(_seasonTarget, 0.28);
    } else if (terrain === 'forest' || terrain === 'woods') {
      _seasonTarget.set('#8ad47f');
      out.lerp(_seasonTarget, 0.25);
    }
  } else if (season === 'summer') {
    if (terrain === 'plains' || terrain === 'grasslands' || terrain === 'forest' || terrain === 'woods') {
      _seasonTarget.set('#6cb85c');
      out.lerp(_seasonTarget, 0.14);
    } else if (terrain === 'farmlands') {
      _seasonTarget.set('#e8d96b');
      out.lerp(_seasonTarget, 0.25);
    }
  } else if (season === 'autumn') {
    if (terrain === 'forest' || terrain === 'woods') {
      _seasonTarget.set('#d98643');
      out.lerp(_seasonTarget, 0.45);
    } else if (terrain === 'plains' || terrain === 'grasslands' || terrain === 'farmlands') {
      _seasonTarget.set('#e3b868');
      out.lerp(_seasonTarget, 0.34);
    } else if (terrain === 'hills') {
      _seasonTarget.set('#cf9c67');
      out.lerp(_seasonTarget, 0.32);
    }
  } else if (season === 'winter') {
    const snowWeight = THREE.MathUtils.clamp(northFactor * 0.85 + elevation * 0.45, 0.08, 0.88);
    if (terrain !== 'desert') {
      _seasonTarget.set('#eef5fa');
      out.lerp(_seasonTarget, terrain === 'tundra' ? 0.92 : snowWeight * 0.72);
    } else {
      _seasonTarget.set('#e5d2a3');
      out.lerp(_seasonTarget, 0.18);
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
  const northFactor = THREE.MathUtils.clamp((10 - zCoord) / 55, 0, 1);
  if (season === 'spring') {
    // Mix fresh spring lime with adorable sakura pink blossoms!
    if (variant > 0.72) {
      return out.set('#f7b5c8');
    }
    return out.set(variant > 0.35 ? '#7ed472' : '#9ee079');
  }
  if (season === 'summer') {
    return out.set(variant > 0.5 ? '#4da857' : '#65bf64');
  }
  if (season === 'autumn') {
    if (variant > 0.66) return out.set('#e87846');
    if (variant > 0.33) return out.set('#f0b643');
    return out.set('#cc5d43');
  }
  // Winter: cozy frosted mint & snow-dusted tops
  _tmpColor.set(variant > 0.5 ? '#84a89d' : '#9db8ad');
  return out.copy(_tmpColor).lerp(_seasonTarget.set('#f0f6fa'), 0.35 + northFactor * 0.55);
}

// ----------------------------------------------------------------------------
// Shared 4-Band Cel-Shading Gradient Map (RGBAFormat for WebGPU + WebGL2)
// ----------------------------------------------------------------------------
let cachedToonGradient: THREE.DataTexture | null = null;

export function getToonGradientMap(): THREE.DataTexture {
  if (cachedToonGradient) return cachedToonGradient;

  // 4 warm cel-shading bands (never muddy black shadows; soft storybook contrast)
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
// Stylized Ocean CanvasTexture (Warm Sunlit Turquoise + Compass Rose + Rhumb Lines)
// ----------------------------------------------------------------------------
export function createStylizedOceanTexture(): THREE.CanvasTexture {
  const width = 2048;
  const height = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Warm sunlit turquoise-to-cerulean ocean gradient
  const grad = ctx.createRadialGradient(
    width * 0.48,
    height * 0.45,
    width * 0.06,
    width * 0.5,
    height * 0.5,
    width * 0.65
  );
  grad.addColorStop(0, '#78d4e8');
  grad.addColorStop(0.45, '#59bedb');
  grad.addColorStop(0.85, '#46a7cc');
  grad.addColorStop(1, '#3a92b8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle sunlit caustic rings / painterly water swirls
  const rng = createRng(133701);
  ctx.save();
  for (let i = 0; i < 240; i++) {
    const x = rng() * width;
    const y = rng() * height;
    const r = 18 + rng() * 68;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(210, 248, 255, 0.14)');
    g.addColorStop(1, 'rgba(210, 248, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Gentle cartographic latitude/longitude curves & rhumb lines
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 244, 214, 0.22)';
  ctx.lineWidth = 1.4;
  for (let i = 1; i < 8; i++) {
    const y = (height / 8) * i;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  for (let i = 1; i < 12; i++) {
    const x = (width / 12) * i;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  // Compass rose positions (Atlantic west of Iberia & Eastern Med)
  const roses = [
    { cx: width * 0.11, cy: height * 0.58, r: 84 },
    { cx: width * 0.62, cy: height * 0.78, r: 58 },
  ];

  for (const rose of roses) {
    // 16 subtle golden rhumb lines radiating out
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.18)';
    ctx.lineWidth = 1.1;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(rose.cx, rose.cy);
      ctx.lineTo(rose.cx + Math.cos(a) * width * 0.75, rose.cy + Math.sin(a) * width * 0.75);
      ctx.stroke();
    }

    // Concentric compass circles
    ctx.strokeStyle = 'rgba(255, 244, 214, 0.48)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(rose.cx, rose.cy, rose.r * 0.92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(rose.cx, rose.cy, rose.r * 0.76, 0, Math.PI * 2);
    ctx.stroke();

    // 8-point storybook star
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 - Math.PI / 2;
      const len = k % 2 === 0 ? rose.r : rose.r * 0.64;
      const sideA = a + Math.PI / 8;
      const sideB = a - Math.PI / 8;
      const inner = rose.r * 0.22;

      // Left half cream
      ctx.fillStyle = k === 0 ? 'rgba(247, 211, 109, 0.78)' : 'rgba(255, 247, 224, 0.68)';
      ctx.beginPath();
      ctx.moveTo(rose.cx, rose.cy);
      ctx.lineTo(rose.cx + Math.cos(a) * len, rose.cy + Math.sin(a) * len);
      ctx.lineTo(rose.cx + Math.cos(sideA) * inner, rose.cy + Math.sin(sideA) * inner);
      ctx.closePath();
      ctx.fill();

      // Right half warm sepia-gold
      ctx.fillStyle = 'rgba(130, 96, 58, 0.45)';
      ctx.beginPath();
      ctx.moveTo(rose.cx, rose.cy);
      ctx.lineTo(rose.cx + Math.cos(a) * len, rose.cy + Math.sin(a) * len);
      ctx.lineTo(rose.cx + Math.cos(sideB) * inner, rose.cy + Math.sin(sideB) * inner);
      ctx.closePath();
      ctx.fill();
    }

    // Center gold stud
    ctx.fillStyle = 'rgba(255, 232, 160, 0.85)';
    ctx.beginPath();
    ctx.arc(rose.cx, rose.cy, rose.r * 0.1, 0, Math.PI * 2);
    ctx.fill();

    // N / E / S / W labels
    ctx.fillStyle = 'rgba(255, 248, 224, 0.75)';
    ctx.font = `bold ${Math.round(rose.r * 0.28)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', rose.cx, rose.cy - rose.r * 1.15);
    ctx.fillText('S', rose.cx, rose.cy + rose.r * 1.15);
    ctx.fillText('E', rose.cx + rose.r * 1.15, rose.cy);
    ctx.fillText('W', rose.cx - rose.r * 1.15, rose.cy);
  }

  // Cute tiny storybook wave squiggles painted subtly into the water
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 160; i++) {
    const wx = 40 + rng() * (width - 80);
    const wy = 40 + rng() * (height - 80);
    const w = 14 + rng() * 16;
    ctx.beginPath();
    ctx.moveTo(wx - w, wy);
    ctx.quadraticCurveTo(wx - w * 0.5, wy - 4, wx, wy);
    ctx.quadraticCurveTo(wx + w * 0.5, wy - 4, wx + w, wy);
    ctx.stroke();
  }

  // Subtle parchment border inner frame line around the map edges
  ctx.strokeStyle = 'rgba(255, 243, 210, 0.42)';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, width - 36, height - 36);
  ctx.strokeStyle = 'rgba(92, 62, 34, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, width - 56, height - 56);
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
  tex.repeat.set(0.35, 0.35);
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

  // Warm peach skin tone
  ctx.fillStyle = '#ffe0c4';
  ctx.fillRect(0, 0, size, size);

  // Eyes placed near front face (u ~ 0.5 on sphere UV)
  const cx = size * 0.5;
  const cy = size * 0.52;
  const eyeOffset = size * 0.1;

  // Rosy cheeks
  ctx.fillStyle = 'rgba(244, 132, 140, 0.55)';
  ctx.beginPath();
  ctx.ellipse(cx - eyeOffset * 1.32, cy + 16, 15, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx + eyeOffset * 1.32, cy + 16, 15, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cute dark oval eyes with white sparkles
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

  // Little happy/determined smile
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

  // Subtle curved arch for storybook cartography charm
  const fontSize = upper.length > 14 ? 46 : upper.length > 9 ? 56 : 64;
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

  // Soft warm parchment halo behind letters so every name pops on every mapmode
  for (let pass = 0; pass < 3; pass++) {
    cursor = -totalW / 2;
    for (let i = 0; i < chars.length; i++) {
      const w = widths[i];
      const midX = cursor + w / 2;
      const norm = totalW > 0 ? midX / (totalW / 2) : 0; // -1..1
      const yOffset = norm * norm * archStrength - archStrength * 0.45;
      const angle = norm * 0.14;

      ctx.save();
      ctx.translate(centerX + midX, baseY + yOffset);
      ctx.rotate(angle);

      if (pass === 0) {
        // Drop shadow
        ctx.fillStyle = 'rgba(42, 26, 14, 0.52)';
        ctx.fillText(chars[i], 3, 5);
      } else if (pass === 1) {
        // Dark cocoa hand-inked outline
        ctx.strokeStyle = '#3b2616';
        ctx.lineWidth = 11;
        ctx.lineJoin = 'round';
        ctx.strokeText(chars[i], 0, 0);
      } else {
        // Warm butter-cream fill slightly tinted with realm warmth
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
// Cute Floating Pill / Badge Sprites (Armies, Navies, Goods, Battles, Sieges)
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

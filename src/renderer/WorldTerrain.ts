// ============================================================================
// WorldTerrain — Paradox-Grade Global 360x160 Atlas Diorama
// Shaded topographic relief, ocean bathymetry depth contours + coastal shelf,
// Natural Earth land polygons, pulsing crimson War Frontlines, multi-scale zoom
// labels (Country names -> State/Region/City names), occupation stripes &
// glowing nuclear radiation fallout overlays!
// ============================================================================

import * as THREE from 'three';
import { MAP_BOUNDS } from '../shared/constants';
import type { RenderFrameState, RenderLocationState, SimSnapshot } from '../shared/protocol';
import type { LocationStatic, Vec2, WorldStaticData } from '../shared/types';
import {
  cleanPolygonPoints,
  createCountryLabelTexture,
  createCuteToonMaterial,
  createOccupationStripeTexture,
  createRadiationOverlayTexture,
  createRegionLabelTexture,
  createRng,
  createStylizedOceanTexture,
  getLandTopY,
  getTopographicReliefTexture,
  pointInPolygon,
  polygonBounds,
  polygonToShape,
} from './ToonMaterials';

interface LandTileRecord {
  loc: LocationStatic;
  mesh: THREE.Mesh;
  topMaterial: THREE.MeshToonMaterial;
  targetColor: THREE.Color;
  baseY: number;
  topY: number;
  occupationMesh: THREE.Mesh | null;
  occupationMat: THREE.MeshBasicMaterial | null;
  radiationMesh: THREE.Mesh | null;
  radiationMat: THREE.MeshBasicMaterial | null;
}

interface SeaTileRecord {
  loc: LocationStatic;
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  targetColor: THREE.Color;
  targetOpacity: number;
}

interface CountryLabelRecord {
  countryId: string;
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  texture: THREE.CanvasTexture;
  baseWidth: number;
  baseHeight: number;
  baseY: number;
  sizeTier: 0 | 1 | 2; // 0=major global, 1=regional, 2=compact
}

interface RegionLabelRecord {
  key: string;
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  texture: THREE.CanvasTexture;
  isMajorCity: boolean;
  isProminentIsland: boolean;
  baseY: number;
}

interface WaveGlint {
  x: number;
  z: number;
  phase: number;
  speed: number;
  scale: number;
}

function quantizeEdgeKey(a: Vec2, b: Vec2): string {
  const ax = Math.round(a[0] * 25);
  const az = Math.round(a[1] * 25);
  const bx = Math.round(b[0] * 25);
  const bz = Math.round(b[1] * 25);
  if (ax < bx || (ax === bx && az <= bz)) {
    return `${ax},${az}|${bx},${bz}`;
  }
  return `${bx},${bz}|${ax},${az}`;
}

export class WorldTerrain {
  public readonly group = new THREE.Group();
  public readonly pickableMeshes: THREE.Object3D[] = [];

  private worldStatic: WorldStaticData | null = null;
  private readonly landTiles = new Map<string, LandTileRecord>();
  private readonly seaTiles = new Map<string, SeaTileRecord>();
  private readonly locationTopY = new Map<string, number>();

  // Shared materials & textures
  private readonly cliffMaterial: THREE.MeshToonMaterial;
  private readonly topoReliefTexture: THREE.CanvasTexture;
  private readonly occupationTexture: THREE.CanvasTexture;
  private readonly radiationTexture: THREE.CanvasTexture;
  private readonly shelfMat: THREE.MeshBasicMaterial;
  private readonly foamInnerMat: THREE.MeshBasicMaterial;
  private readonly foamOuterMat: THREE.MeshBasicMaterial;
  private readonly riverMaterial: THREE.MeshToonMaterial;
  private readonly frontlineCoreMat: THREE.MeshBasicMaterial;
  private readonly frontlineGlowMat: THREE.MeshBasicMaterial;

  // Dynamic groups
  private readonly oceanGroup = new THREE.Group();
  private readonly landGroup = new THREE.Group();
  private readonly foamGroup = new THREE.Group();
  private readonly borderGroup = new THREE.Group();
  private readonly countryBorderGroup = new THREE.Group();
  private readonly frontlineGroup = new THREE.Group();
  private readonly riverGroup = new THREE.Group();
  private readonly highlightGroup = new THREE.Group();
  private readonly labelGroup = new THREE.Group();
  private readonly regionLabelGroup = new THREE.Group();

  // Animated water elements
  private foamInnerMesh: THREE.Mesh | null = null;
  private foamOuterMesh: THREE.Mesh | null = null;
  private waveGlintsMesh: THREE.InstancedMesh | null = null;
  private waveGlints: WaveGlint[] = [];
  private readonly dummy = new THREE.Object3D();

  // Hover & Selection outlines (closed THREE.Line for WebGPU + WebGL2 compatibility)
  private hoverOutline: THREE.Line | null = null;
  private selectOutline: THREE.Line | null = null;
  private hoveredLocationId: string | null = null;
  private selectedLocationId: string | null = null;

  // Dynamic country border, frontline & multi-scale label caching
  private lastOwnershipHash = '';
  private lastFrontlineHash = '';
  private countryLabels = new Map<string, CountryLabelRecord>();
  private regionLabels: RegionLabelRecord[] = [];
  private labelsVisible = true;

  // Shared edge registry for instant country border & frontline rebuilds
  private sharedLandEdges: Array<{
    locA: string;
    locB: string;
    a: Vec2;
    b: Vec2;
    y: number;
  }> = [];

  constructor(scene: THREE.Scene) {
    this.group.name = 'WorldTerrain';

    this.cliffMaterial = createCuteToonMaterial('#e5cfa8');
    this.topoReliefTexture = getTopographicReliefTexture();
    this.occupationTexture = createOccupationStripeTexture();
    this.radiationTexture = createRadiationOverlayTexture();

    this.shelfMat = new THREE.MeshBasicMaterial({
      color: '#7fe8fa',
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.foamInnerMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.foamOuterMat = new THREE.MeshBasicMaterial({
      color: '#e5f9ff',
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.riverMaterial = createCuteToonMaterial('#5acdf0', {
      emissive: new THREE.Color('#2d95bd'),
      emissiveIntensity: 0.25,
    });
    this.frontlineCoreMat = new THREE.MeshBasicMaterial({
      color: '#ff2b3a',
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.frontlineGlowMat = new THREE.MeshBasicMaterial({
      color: '#ff7066',
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.group.add(
      this.oceanGroup,
      this.foamGroup,
      this.landGroup,
      this.riverGroup,
      this.borderGroup,
      this.countryBorderGroup,
      this.frontlineGroup,
      this.highlightGroup,
      this.labelGroup,
      this.regionLabelGroup
    );

    this.buildOceanAndTabletopFrame();
    scene.add(this.group);
  }

  public getLocationTopY(locationId: string): number {
    return this.locationTopY.get(locationId) ?? 0.45;
  }

  public getLocationCentroid3D(locationId: string, yOffset = 0): THREE.Vector3 | null {
    const loc = this.worldStatic?.locations[locationId];
    if (!loc) return null;
    const topY = this.getLocationTopY(locationId);
    return new THREE.Vector3(loc.centroid[0], topY + yOffset, loc.centroid[1]);
  }

  private buildOceanAndTabletopFrame(): void {
    const w = MAP_BOUNDS.width;
    const h = MAP_BOUNDS.height;
    const centerX = (MAP_BOUNDS.minX + MAP_BOUNDS.maxX) * 0.5;
    const centerZ = (MAP_BOUNDS.minZ + MAP_BOUNDS.maxZ) * 0.5;

    const oceanTex = createStylizedOceanTexture();
    const oceanGeo = new THREE.PlaneGeometry(w + 6, h + 6);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMat = new THREE.MeshLambertMaterial({ map: oceanTex });
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.position.set(centerX, 0, centerZ);
    oceanMesh.receiveShadow = true;
    oceanMesh.name = 'OceanBase';
    this.oceanGroup.add(oceanMesh);

    // Carved Walnut Tabletop Board-Game Frame around global MAP_BOUNDS
    const frameThick = 5.5;
    const frameHeight = 2.4;
    const woodMat = createCuteToonMaterial('#6e482c');
    const trimMat = createCuteToonMaterial('#d9a84e');

    const topRailGeo = new THREE.BoxGeometry(w + frameThick * 2 + 6, frameHeight, frameThick);
    const sideRailGeo = new THREE.BoxGeometry(frameThick, frameHeight, h + 6);

    const northRail = new THREE.Mesh(topRailGeo, woodMat);
    northRail.position.set(centerX, frameHeight * 0.3, MAP_BOUNDS.minZ - 3 - frameThick * 0.5);
    northRail.receiveShadow = true;
    const southRail = new THREE.Mesh(topRailGeo, woodMat);
    southRail.position.set(centerX, frameHeight * 0.3, MAP_BOUNDS.maxZ + 3 + frameThick * 0.5);
    southRail.receiveShadow = true;
    const westRail = new THREE.Mesh(sideRailGeo, woodMat);
    westRail.position.set(MAP_BOUNDS.minX - 3 - frameThick * 0.5, frameHeight * 0.3, centerZ);
    westRail.receiveShadow = true;
    const eastRail = new THREE.Mesh(sideRailGeo, woodMat);
    eastRail.position.set(MAP_BOUNDS.maxX + 3 + frameThick * 0.5, frameHeight * 0.3, centerZ);
    eastRail.receiveShadow = true;

    this.oceanGroup.add(northRail, southRail, westRail, eastRail);

    const studGeo = new THREE.CylinderGeometry(1.5, 1.75, 0.6, 12);
    const corners: Array<[number, number]> = [
      [MAP_BOUNDS.minX - 3 - frameThick * 0.5, MAP_BOUNDS.minZ - 3 - frameThick * 0.5],
      [MAP_BOUNDS.maxX + 3 + frameThick * 0.5, MAP_BOUNDS.minZ - 3 - frameThick * 0.5],
      [MAP_BOUNDS.minX - 3 - frameThick * 0.5, MAP_BOUNDS.maxZ + 3 + frameThick * 0.5],
      [MAP_BOUNDS.maxX + 3 + frameThick * 0.5, MAP_BOUNDS.maxZ + 3 + frameThick * 0.5],
    ];
    for (const [cx, cz] of corners) {
      const stud = new THREE.Mesh(studGeo, trimMat);
      stud.position.set(cx, frameHeight * 0.85, cz);
      this.oceanGroup.add(stud);
    }

    const skirtGeo = new THREE.BoxGeometry(w + frameThick * 2 + 6, 3.0, h + frameThick * 2 + 6);
    const skirtMesh = new THREE.Mesh(skirtGeo, createCuteToonMaterial('#53351f'));
    skirtMesh.position.set(centerX, -1.65, centerZ);
    this.oceanGroup.add(skirtMesh);

    const waveGeo = new THREE.PlaneGeometry(1.8, 0.3);
    waveGeo.rotateX(-Math.PI / 2);
    const waveMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    const glintCount = 240;
    this.waveGlintsMesh = new THREE.InstancedMesh(waveGeo, waveMat, glintCount);
    const rng = createRng(991337);
    this.waveGlints = [];
    for (let i = 0; i < glintCount; i++) {
      this.waveGlints.push({
        x: MAP_BOUNDS.minX + 5 + rng() * (w - 10),
        z: MAP_BOUNDS.minZ + 5 + rng() * (h - 10),
        phase: rng() * Math.PI * 2,
        speed: 0.65 + rng() * 0.9,
        scale: 0.65 + rng() * 1.0,
      });
    }
    this.oceanGroup.add(this.waveGlintsMesh);
  }

  public setWorldData(worldStatic: WorldStaticData): void {
    this.clearWorldMeshes();
    this.worldStatic = worldStatic;

    const edgeRegistry = new Map<
      string,
      Array<{ locId: string; a: Vec2; b: Vec2; topY: number; isSea: boolean }>
    >();

    const landBorderPositions: number[] = [];
    const seaBorderPositions: number[] = [];

    for (const locId of worldStatic.locationOrder) {
      const loc = worldStatic.locations[locId];
      if (!loc || !loc.polygon || loc.polygon.length < 3) continue;

      const cleanedPoly = cleanPolygonPoints(loc.polygon, 0.04);
      if (cleanedPoly.length < 3) continue;
      const shape = polygonToShape(cleanedPoly);
      if (!shape) continue;

      const topY = getLandTopY(loc);
      this.locationTopY.set(locId, topY);

      if (loc.isSea) {
        const seaGeo = new THREE.ShapeGeometry(shape);
        seaGeo.rotateX(-Math.PI / 2);
        const seaMat = new THREE.MeshBasicMaterial({
          color: '#7cd8ee',
          transparent: true,
          opacity: 0.01,
          depthWrite: false,
        });
        const seaMesh = new THREE.Mesh(seaGeo, seaMat);
        seaMesh.position.y = 0.025;
        seaMesh.userData = { locationId: locId, isSea: true };
        this.landGroup.add(seaMesh);
        this.pickableMeshes.push(seaMesh);
        this.seaTiles.set(locId, {
          loc,
          mesh: seaMesh,
          material: seaMat,
          targetColor: new THREE.Color('#7cd8ee'),
          targetOpacity: 0.01,
        });

        for (let i = 0; i < cleanedPoly.length; i++) {
          const a = cleanedPoly[i];
          const b = cleanedPoly[(i + 1) % cleanedPoly.length];
          seaBorderPositions.push(a[0], 0.032, a[1], b[0], 0.032, b[1]);
        }
        continue;
      }

      // Cel-shaded extruded land polygon with subtle Paradox topographic relief map
      const bevelThickness = 0.06;
      const extrudeDepth = Math.max(0.18, topY - bevelThickness);
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: extrudeDepth,
        bevelEnabled: true,
        bevelThickness,
        bevelSize: 0.035,
        bevelSegments: 1,
        curveSegments: 1,
      });
      geo.rotateX(-Math.PI / 2);

      const topMaterial = createCuteToonMaterial('#b7d687', {
        map: this.topoReliefTexture,
      });
      const mesh = new THREE.Mesh(geo, [topMaterial, this.cliffMaterial]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = { locationId: locId, isSea: false };
      this.landGroup.add(mesh);
      this.pickableMeshes.push(mesh);

      const actualTopY = extrudeDepth + bevelThickness;
      this.landTiles.set(locId, {
        loc,
        mesh,
        topMaterial,
        targetColor: new THREE.Color('#b7d687'),
        baseY: 0,
        topY: actualTopY,
        occupationMesh: null,
        occupationMat: null,
        radiationMesh: null,
        radiationMat: null,
      });
      this.locationTopY.set(locId, actualTopY);

      const borderY = actualTopY + 0.025;
      for (let i = 0; i < cleanedPoly.length; i++) {
        const a = cleanedPoly[i];
        const b = cleanedPoly[(i + 1) % cleanedPoly.length];
        landBorderPositions.push(a[0], borderY, a[1], b[0], borderY, b[1]);

        const key = quantizeEdgeKey(a, b);
        let list = edgeRegistry.get(key);
        if (!list) {
          list = [];
          edgeRegistry.set(key, list);
        }
        list.push({ locId, a, b, topY: actualTopY, isSea: false });
      }
    }

    // 1. Crisp Hand-Inked Dark-Sepia State/Location Borders
    if (landBorderPositions.length > 0) {
      const borderGeo = new THREE.BufferGeometry();
      borderGeo.setAttribute('position', new THREE.Float32BufferAttribute(landBorderPositions, 3));
      const borderMat = new THREE.LineBasicMaterial({
        color: '#3f2b1c',
        transparent: true,
        opacity: 0.48,
      });
      this.borderGroup.add(new THREE.LineSegments(borderGeo, borderMat));
    }

    // 2. Subtle Nautical Sea Zone Borders
    if (seaBorderPositions.length > 0) {
      const seaGeo = new THREE.BufferGeometry();
      seaGeo.setAttribute('position', new THREE.Float32BufferAttribute(seaBorderPositions, 3));
      const seaMat = new THREE.LineBasicMaterial({
        color: '#e8f8ff',
        transparent: true,
        opacity: 0.14,
      });
      this.borderGroup.add(new THREE.LineSegments(seaGeo, seaMat));
    }

    // 3. Classify shared land borders vs true coastal edges for shelf & foam
    this.sharedLandEdges = [];
    const coastalEdges: Array<{ a: Vec2; b: Vec2; centroid: Vec2 }> = [];

    for (const entries of edgeRegistry.values()) {
      if (entries.length >= 2) {
        const e0 = entries[0];
        const e1 = entries[1];
        this.sharedLandEdges.push({
          locA: e0.locId,
          locB: e1.locId,
          a: e0.a,
          b: e0.b,
          y: Math.max(e0.topY, e1.topY) + 0.045,
        });
      } else if (entries.length === 1) {
        const e0 = entries[0];
        const loc = worldStatic.locations[e0.locId];
        if (loc && !loc.isSea) {
          coastalEdges.push({ a: e0.a, b: e0.b, centroid: loc.centroid });
        }
      }
    }

    this.buildCoastlineFoamAndShelf(coastalEdges);
    this.buildRivers(worldStatic);
    this.buildRegionZoomLabels(worldStatic);
  }

  private buildCoastlineFoamAndShelf(
    coastalEdges: Array<{ a: Vec2; b: Vec2; centroid: Vec2 }>
  ): void {
    if (coastalEdges.length === 0) return;

    const buildRibbon = (
      innerOffset: number,
      outerOffset: number,
      y: number,
      mat: THREE.Material
    ): THREE.Mesh => {
      const verts: number[] = [];
      for (const edge of coastalEdges) {
        const dx = edge.b[0] - edge.a[0];
        const dz = edge.b[1] - edge.a[1];
        const len = Math.hypot(dx, dz);
        if (len < 0.02) continue;

        let nx = -dz / len;
        let nz = dx / len;
        const midX = (edge.a[0] + edge.b[0]) * 0.5;
        const midZ = (edge.a[1] + edge.b[1]) * 0.5;
        const toMidX = midX - edge.centroid[0];
        const toMidZ = midZ - edge.centroid[1];
        if (nx * toMidX + nz * toMidZ < 0) {
          nx = -nx;
          nz = -nz;
        }

        const tx = (dx / len) * 0.04;
        const tz = (dz / len) * 0.04;

        const ax0 = edge.a[0] - tx + nx * innerOffset;
        const az0 = edge.a[1] - tz + nz * innerOffset;
        const bx0 = edge.b[0] + tx + nx * innerOffset;
        const bz0 = edge.b[1] + tz + nz * innerOffset;

        const ax1 = edge.a[0] - tx + nx * outerOffset;
        const az1 = edge.a[1] - tz + nz * outerOffset;
        const bx1 = edge.b[0] + tx + nx * outerOffset;
        const bz1 = edge.b[1] + tz + nz * outerOffset;

        verts.push(
          ax0, y, az0,
          bx0, y, bz0,
          bx1, y, bz1,
          ax0, y, az0,
          bx1, y, bz1,
          ax1, y, az1
        );
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.computeVertexNormals();
      return new THREE.Mesh(geo, mat);
    };

    // Soft turquoise bathymetry continental shelf shallows + tight crisp foam rings
    const shelfMesh = buildRibbon(0.14, 0.95, 0.022, this.shelfMat);
    this.foamInnerMesh = buildRibbon(0.02, 0.16, 0.042, this.foamInnerMat);
    this.foamOuterMesh = buildRibbon(0.22, 0.36, 0.032, this.foamOuterMat);
    this.foamGroup.add(shelfMesh, this.foamInnerMesh, this.foamOuterMesh);
  }

  private buildRivers(worldStatic: WorldStaticData): void {
    const rivers = worldStatic.rivers ?? [];
    for (const river of rivers) {
      if (!river.points || river.points.length < 2) continue;
      const curvePts: THREE.Vector3[] = [];
      for (const [x, z] of river.points) {
        const y = this.estimateSurfaceYAt(x, z) + 0.06;
        curvePts.push(new THREE.Vector3(x, y, z));
      }
      if (curvePts.length < 2) continue;
      const curve = new THREE.CatmullRomCurve3(curvePts);
      const segments = Math.max(12, curvePts.length * 5);
      const radius = Math.max(0.11, Math.min(0.28, (river.width || 1) * 0.14));
      const tubeGeo = new THREE.TubeGeometry(curve, segments, radius, 5, false);
      tubeGeo.scale(1, 0.35, 1);
      const mesh = new THREE.Mesh(tubeGeo, this.riverMaterial);
      mesh.receiveShadow = true;
      this.riverGroup.add(mesh);
    }
  }

  /**
   * Builds crisp zoom-in State, Region & Major City labels (e.g. TEXAS, CALIFORNIA,
   * NORMANDY, SCOTLAND, TAIWAN, ★ LONDON, ★ TOKYO) that fade in smoothly as the
   * camera zooms in below ~38% zoom!
   */
  private buildRegionZoomLabels(worldStatic: WorldStaticData): void {
    const placed: Array<{ x: number; z: number }> = [];

    // Prioritize explicit stateOrRegionLabel & isMajorCity tiles
    const candidates: LocationStatic[] = [];
    for (const locId of worldStatic.locationOrder) {
      const loc = worldStatic.locations[locId];
      if (!loc || loc.isSea) continue;
      if (loc.stateOrRegionLabel || loc.isMajorCity) {
        candidates.push(loc);
      }
    }
    // Sort major cities first, then larger tiles so dense regions (like NE US) stay readable
    candidates.sort((a, b) => {
      const ca = a.isMajorCity ? 1 : 0;
      const cb = b.isMajorCity ? 1 : 0;
      if (ca !== cb) return cb - ca;
      return polygonBounds(b.polygon).radius - polygonBounds(a.polygon).radius;
    });

    const seenLabels = new Set<string>();
    for (const loc of candidates) {
      const text = (loc.stateOrRegionLabel || loc.name || '').trim();
      if (!text) continue;
      const normKey = text.toLowerCase();
      if (seenLabels.has(normKey)) continue;

      const isHawaii = loc.id === 'us_hawaii' || normKey === 'hawaii';
      if (!isHawaii) {
        // Minimum spacing to avoid overlapping labels on tiny adjacent tiles
        let tooClose = false;
        const minGap = loc.isMajorCity ? 1.55 : 2.15;
        for (const p of placed) {
          if (Math.hypot(loc.centroid[0] - p.x, loc.centroid[1] - p.z) < minGap) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;
      }

      seenLabels.add(normKey);
      placed.push({ x: loc.centroid[0], z: loc.centroid[1] });

      const { texture, aspect } = createRegionLabelTexture(text, Boolean(loc.isMajorCity || isHawaii));
      const rad = polygonBounds(loc.polygon).radius;
      const width = isHawaii
        ? Math.max(4.6, Math.min(6.4, rad * 1.45))
        : THREE.MathUtils.clamp(rad * 1.15, 2.2, 5.4);
      const height = width / aspect;

      const geo = new THREE.PlaneGeometry(width, height);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });

      const baseY = this.getLocationTopY(loc.id) + (isHawaii ? 0.65 : 0.34);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(loc.centroid[0], baseY, loc.centroid[1] + (isHawaii ? 1.1 : 0.42));
      mesh.renderOrder = isHawaii ? 15 : 12;
      this.regionLabelGroup.add(mesh);

      this.regionLabels.push({
        key: loc.id,
        mesh,
        material: mat,
        texture,
        isMajorCity: Boolean(loc.isMajorCity || isHawaii),
        isProminentIsland: isHawaii,
        baseY,
      });
    }
  }

  private estimateSurfaceYAt(x: number, z: number): number {
    if (!this.worldStatic) return 0.5;
    let bestY = 0.48;
    let bestDist = Infinity;
    for (const locId of this.worldStatic.locationOrder) {
      const loc = this.worldStatic.locations[locId];
      if (!loc || loc.isSea) continue;
      const d = (loc.centroid[0] - x) ** 2 + (loc.centroid[1] - z) ** 2;
      if (d < bestDist) {
        bestDist = d;
        bestY = this.getLocationTopY(locId);
      }
    }
    return bestY;
  }

  public setLocationTargetColor(locationId: string, color: THREE.Color): void {
    const rec = this.landTiles.get(locationId);
    if (rec) {
      rec.targetColor.copy(color);
    }
  }

  public setSeaTileOverlay(locationId: string, color: THREE.Color | null, opacity: number): void {
    const rec = this.seaTiles.get(locationId);
    if (!rec) return;
    if (color) {
      rec.targetColor.copy(color);
    } else {
      rec.targetColor.set('#7cd8ee');
    }
    rec.targetOpacity = opacity;
  }

  public syncFrameState(renderFrame: RenderFrameState, snapshot: SimSnapshot | null = null): void {
    if (!this.worldStatic) return;

    let hashParts = '';
    for (const locId of this.worldStatic.locationOrder) {
      const state: RenderLocationState | undefined = renderFrame.locations[locId];
      if (!state) continue;
      hashParts += `${state.ownerId ?? ''},`;

      const tile = this.landTiles.get(locId);
      if (!tile) continue;

      // 1. Wartime Occupation Hatch Stripes
      const isOccupied = Boolean(state.controllerId && state.ownerId && state.controllerId !== state.ownerId);
      if (isOccupied && state.controllerId) {
        const occColor = renderFrame.countryColors[state.controllerId] ?? '#d9534f';
        if (!tile.occupationMesh) {
          const shape = polygonToShape(tile.loc.polygon);
          if (shape) {
            const geo = new THREE.ShapeGeometry(shape);
            geo.rotateX(-Math.PI / 2);
            const mat = new THREE.MeshBasicMaterial({
              map: this.occupationTexture,
              color: occColor,
              transparent: true,
              opacity: 0.72,
              depthWrite: false,
            });
            const occMesh = new THREE.Mesh(geo, mat);
            occMesh.position.y = tile.topY + 0.032;
            tile.occupationMesh = occMesh;
            tile.occupationMat = mat;
            this.landGroup.add(occMesh);
          }
        } else if (tile.occupationMat) {
          tile.occupationMat.color.set(occColor);
          tile.occupationMesh.visible = true;
        }
      } else if (tile.occupationMesh) {
        tile.occupationMesh.visible = false;
      }

      // 2. Glowing Nuclear Radiation Fallout Overlay
      const rad = state.radiationLevel ?? 0;
      if (rad >= 8) {
        const radOpacity = THREE.MathUtils.clamp((rad / 100) * 0.78, 0.22, 0.78);
        if (!tile.radiationMesh) {
          const shape = polygonToShape(tile.loc.polygon);
          if (shape) {
            const geo = new THREE.ShapeGeometry(shape);
            geo.rotateX(-Math.PI / 2);
            const mat = new THREE.MeshBasicMaterial({
              map: this.radiationTexture,
              color: '#c8ff3d',
              transparent: true,
              opacity: radOpacity,
              depthWrite: false,
            });
            const radMesh = new THREE.Mesh(geo, mat);
            radMesh.position.y = tile.topY + 0.042;
            tile.radiationMesh = radMesh;
            tile.radiationMat = mat;
            this.landGroup.add(radMesh);
          }
        } else if (tile.radiationMat) {
          tile.radiationMat.opacity = radOpacity;
          tile.radiationMesh.visible = true;
        }
      } else if (tile.radiationMesh) {
        tile.radiationMesh.visible = false;
      }
    }

    if (hashParts !== this.lastOwnershipHash) {
      this.lastOwnershipHash = hashParts;
      this.rebuildCountryBorders(renderFrame);
      this.rebuildCountryLabels(renderFrame);
    }

    // 3. Pulsing Crimson War Frontlines along active enemy borders!
    this.syncWarFrontlines(renderFrame, snapshot);
  }

  private syncWarFrontlines(renderFrame: RenderFrameState, snapshot: SimSnapshot | null): void {
    const warPairs = new Set<string>();
    if (snapshot?.wars) {
      for (const war of Object.values(snapshot.wars)) {
        for (const a of war.attackers) {
          for (const d of war.defenders) {
            const key = a < d ? `${a}|${d}` : `${d}|${a}`;
            warPairs.add(key);
          }
        }
      }
    }

    const frontHash =
      Array.from(warPairs).sort().join(';') +
      '#' +
      (warPairs.size > 0
        ? Object.values(renderFrame.locations)
            .map((l) => l.controllerId ?? l.ownerId ?? '')
            .join(',')
        : '');

    if (frontHash === this.lastFrontlineHash) return;
    this.lastFrontlineHash = frontHash;

    while (this.frontlineGroup.children.length > 0) {
      const c = this.frontlineGroup.children[0];
      this.frontlineGroup.remove(c);
      if (c instanceof THREE.Mesh) c.geometry.dispose();
    }

    if (warPairs.size === 0) return;

    const coreVerts: number[] = [];
    const glowVerts: number[] = [];

    const pushRibbon = (verts: number[], a: Vec2, b: Vec2, y: number, halfWidth: number) => {
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len < 0.01) return;
      const nx = (-dz / len) * halfWidth;
      const nz = (dx / len) * halfWidth;
      const tx = (dx / len) * halfWidth * 0.25;
      const tz = (dz / len) * halfWidth * 0.25;
      const ax = a[0] - tx;
      const az = a[1] - tz;
      const bx = b[0] + tx;
      const bz = b[1] + tz;
      verts.push(
        ax - nx, y, az - nz,
        bx - nx, y, bz - nz,
        bx + nx, y, bz + nz,
        ax - nx, y, az - nz,
        bx + nx, y, bz + nz,
        ax + nx, y, az + nz
      );
    };

    for (const edge of this.sharedLandEdges) {
      const sA = renderFrame.locations[edge.locA];
      const sB = renderFrame.locations[edge.locB];
      if (!sA || !sB) continue;
      const sideA = sA.controllerId ?? sA.ownerId;
      const sideB = sB.controllerId ?? sB.ownerId;
      if (!sideA || !sideB || sideA === sideB) continue;
      const pairKey = sideA < sideB ? `${sideA}|${sideB}` : `${sideB}|${sideA}`;
      if (warPairs.has(pairKey)) {
        pushRibbon(glowVerts, edge.a, edge.b, edge.y + 0.022, 0.18);
        pushRibbon(coreVerts, edge.a, edge.b, edge.y + 0.028, 0.085);
      }
    }

    if (glowVerts.length > 0) {
      const glowGeo = new THREE.BufferGeometry();
      glowGeo.setAttribute('position', new THREE.Float32BufferAttribute(glowVerts, 3));
      glowGeo.computeVertexNormals();
      this.frontlineGroup.add(new THREE.Mesh(glowGeo, this.frontlineGlowMat));
    }
    if (coreVerts.length > 0) {
      const coreGeo = new THREE.BufferGeometry();
      coreGeo.setAttribute('position', new THREE.Float32BufferAttribute(coreVerts, 3));
      coreGeo.computeVertexNormals();
      this.frontlineGroup.add(new THREE.Mesh(coreGeo, this.frontlineCoreMat));
    }
  }

  private rebuildCountryBorders(renderFrame: RenderFrameState): void {
    while (this.countryBorderGroup.children.length > 0) {
      const child = this.countryBorderGroup.children[0];
      this.countryBorderGroup.remove(child);
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        if (child.material instanceof THREE.Material) child.material.dispose();
      }
    }

    const darkInkVerts: number[] = [];
    const glowVerts: number[] = [];

    const pushRibbon = (verts: number[], a: Vec2, b: Vec2, y: number, halfWidth: number) => {
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len < 0.01) return;
      const nx = (-dz / len) * halfWidth;
      const nz = (dx / len) * halfWidth;
      const tx = (dx / len) * halfWidth * 0.22;
      const tz = (dz / len) * halfWidth * 0.22;

      const ax = a[0] - tx;
      const az = a[1] - tz;
      const bx = b[0] + tx;
      const bz = b[1] + tz;

      verts.push(
        ax - nx, y, az - nz,
        bx - nx, y, bz - nz,
        bx + nx, y, bz + nz,
        ax - nx, y, az - nz,
        bx + nx, y, bz + nz,
        ax + nx, y, az + nz
      );
    };

    for (const edge of this.sharedLandEdges) {
      const sA = renderFrame.locations[edge.locA];
      const sB = renderFrame.locations[edge.locB];
      if (!sA || !sB) continue;
      if (sA.ownerId !== sB.ownerId) {
        pushRibbon(darkInkVerts, edge.a, edge.b, edge.y + 0.012, 0.05);
        pushRibbon(glowVerts, edge.a, edge.b, edge.y + 0.004, 0.1);
      }
    }

    if (glowVerts.length > 0) {
      const glowGeo = new THREE.BufferGeometry();
      glowGeo.setAttribute('position', new THREE.Float32BufferAttribute(glowVerts, 3));
      glowGeo.computeVertexNormals();
      const glowMat = new THREE.MeshBasicMaterial({
        color: '#fff3cf',
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.countryBorderGroup.add(new THREE.Mesh(glowGeo, glowMat));
    }

    if (darkInkVerts.length > 0) {
      const inkGeo = new THREE.BufferGeometry();
      inkGeo.setAttribute('position', new THREE.Float32BufferAttribute(darkInkVerts, 3));
      inkGeo.computeVertexNormals();
      const inkMat = new THREE.MeshBasicMaterial({
        color: '#2e1b0f',
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.countryBorderGroup.add(new THREE.Mesh(inkGeo, inkMat));
    }
  }

  private rebuildCountryLabels(renderFrame: RenderFrameState): void {
    if (!this.worldStatic) return;

    for (const rec of this.countryLabels.values()) {
      this.labelGroup.remove(rec.mesh);
      rec.mesh.geometry.dispose();
      rec.material.dispose();
      rec.texture.dispose();
    }
    this.countryLabels.clear();

    const byOwner = new Map<string, string[]>();
    for (const locId of this.worldStatic.locationOrder) {
      const loc = this.worldStatic.locations[locId];
      if (!loc || loc.isSea) continue;
      const state = renderFrame.locations[locId];
      if (!state?.ownerId) continue;
      let arr = byOwner.get(state.ownerId);
      if (!arr) {
        arr = [];
        byOwner.set(state.ownerId, arr);
      }
      arr.push(locId);
    }

    for (const [countryId, ownedIds] of byOwner.entries()) {
      const name = renderFrame.countryNames[countryId];
      if (!name || ownedIds.length === 0) continue;

      const ownedSet = new Set(ownedIds);
      const visited = new Set<string>();
      let bestComponent: string[] = [];

      for (const startId of ownedIds) {
        if (visited.has(startId)) continue;
        const comp: string[] = [];
        const queue = [startId];
        visited.add(startId);
        while (queue.length > 0) {
          const curr = queue.shift()!;
          comp.push(curr);
          const loc = this.worldStatic.locations[curr];
          if (!loc) continue;
          for (const adj of loc.adjacentIds) {
            if (ownedSet.has(adj) && !visited.has(adj)) {
              visited.add(adj);
              queue.push(adj);
            }
          }
        }
        if (comp.length > bestComponent.length) {
          bestComponent = comp;
        }
      }

      let cx = 0;
      let cz = 0;
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      let maxTopY = 0.6;

      for (const id of bestComponent) {
        const loc = this.worldStatic.locations[id];
        if (!loc) continue;
        cx += loc.centroid[0];
        cz += loc.centroid[1];
        minX = Math.min(minX, loc.centroid[0]);
        maxX = Math.max(maxX, loc.centroid[0]);
        minZ = Math.min(minZ, loc.centroid[1]);
        maxZ = Math.max(maxZ, loc.centroid[1]);
        maxTopY = Math.max(maxTopY, this.getLocationTopY(id));
      }
      cx /= bestComponent.length;
      cz /= bestComponent.length;

      // Guard concave countries (e.g. Mexico, Japan, Italy): if arithmetic mean lands in water,
      // snap cleanly onto the centroid of the owned tile closest to (cx, cz)!
      let insideOwned = false;
      for (const id of bestComponent) {
        const loc = this.worldStatic.locations[id];
        if (loc && loc.polygon.length >= 3 && pointInPolygon(cx, cz, loc.polygon)) {
          insideOwned = true;
          break;
        }
      }
      if (!insideOwned) {
        let bestTileDist = Infinity;
        let snapX = cx;
        let snapZ = cz;
        for (const id of bestComponent) {
          const loc = this.worldStatic.locations[id];
          if (!loc) continue;
          const d = (loc.centroid[0] - cx) ** 2 + (loc.centroid[1] - cz) ** 2;
          if (d < bestTileDist) {
            bestTileDist = d;
            snapX = loc.centroid[0];
            snapZ = loc.centroid[1];
          }
        }
        cx = snapX;
        cz = snapZ;
      }

      let covXX = 0;
      let covZZ = 0;
      let covXZ = 0;
      for (const id of bestComponent) {
        const loc = this.worldStatic.locations[id];
        if (!loc) continue;
        const dx = loc.centroid[0] - cx;
        const dz = loc.centroid[1] - cz;
        covXX += dx * dx;
        covZZ += dz * dz;
        covXZ += dx * dz;
      }
      let angle = 0;
      if (bestComponent.length >= 3 && Math.abs(covXX - covZZ) > 0.5) {
        angle = 0.5 * Math.atan2(2 * covXZ, covXX - covZZ);
        angle = THREE.MathUtils.clamp(angle, -0.3, 0.3);
      }

      // 3-tier multi-scale LOD for 170+ sovereign countries so regional & compact nations never collide!
      const rawSpan = Math.hypot(maxX - minX, maxZ - minZ);
      const sizeTier: 0 | 1 | 2 = rawSpan >= 12 ? 0 : rawSpan >= 5 ? 1 : 2;
      const isCompact = sizeTier === 2;
      const baseWidth =
        sizeTier === 0
          ? THREE.MathUtils.clamp(rawSpan * 0.84, 8.8, 34)
          : sizeTier === 1
            ? THREE.MathUtils.clamp(rawSpan * 0.88, 4.2, 10.5)
            : THREE.MathUtils.clamp(Math.max(2.4, rawSpan) * 0.94, 2.4, 4.5);
      const colorHex = renderFrame.countryColors[countryId] ?? '#e0b060';
      const { texture, aspect } = createCountryLabelTexture(name, colorHex);
      const baseHeight = baseWidth / aspect;

      const planeGeo = new THREE.PlaneGeometry(baseWidth, baseHeight);
      planeGeo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
      });

      const mesh = new THREE.Mesh(planeGeo, mat);
      const baseY = maxTopY + (isCompact ? 0.72 : 0.58);
      mesh.position.set(cx, baseY, cz);
      mesh.rotation.y = -angle;
      mesh.renderOrder = isCompact ? 14 : 10;

      this.labelGroup.add(mesh);
      this.countryLabels.set(countryId, {
        countryId,
        mesh,
        material: mat,
        texture,
        baseWidth,
        baseHeight,
        baseY,
        sizeTier,
      });
    }
  }

  public setLabelsVisible(visible: boolean): void {
    this.labelsVisible = visible;
    this.labelGroup.visible = visible;
    this.regionLabelGroup.visible = visible;
  }

  public setHoverLocation(locationId: string | null): void {
    if (this.hoveredLocationId === locationId) return;
    this.hoveredLocationId = locationId;

    if (this.hoverOutline) {
      this.highlightGroup.remove(this.hoverOutline);
      this.hoverOutline.geometry.dispose();
      (this.hoverOutline.material as THREE.Material).dispose();
      this.hoverOutline = null;
    }

    if (!locationId || !this.worldStatic) return;
    const loc = this.worldStatic.locations[locationId];
    if (!loc || loc.polygon.length < 3) return;

    const topY = this.getLocationTopY(locationId) + 0.085;
    const pts = loc.polygon.map(([x, z]) => new THREE.Vector3(x, topY, z));
    if (pts.length > 0) pts.push(pts[0].clone());
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: '#fff6cc',
      transparent: true,
      opacity: 0.95,
    });
    this.hoverOutline = new THREE.Line(geo, mat);
    this.highlightGroup.add(this.hoverOutline);
  }

  public setSelectLocation(locationId: string | null): void {
    if (this.selectedLocationId === locationId) return;
    this.selectedLocationId = locationId;

    if (this.selectOutline) {
      this.highlightGroup.remove(this.selectOutline);
      this.selectOutline.geometry.dispose();
      (this.selectOutline.material as THREE.Material).dispose();
      this.selectOutline = null;
    }

    if (!locationId || !this.worldStatic) return;
    const loc = this.worldStatic.locations[locationId];
    if (!loc || loc.polygon.length < 3) return;

    const topY = this.getLocationTopY(locationId) + 0.11;
    const pts = loc.polygon.map(([x, z]) => new THREE.Vector3(x, topY, z));
    if (pts.length > 0) pts.push(pts[0].clone());
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: '#ffd24d',
      transparent: true,
      opacity: 1,
    });
    this.selectOutline = new THREE.Line(geo, mat);
    this.highlightGroup.add(this.selectOutline);
  }

  public update(elapsed: number, dt: number, zoomFraction: number): void {
    if (!this.group.visible) return;
    const colorLerp = Math.min(1, dt * 8.5);

    for (const [locId, tile] of this.landTiles.entries()) {
      tile.topMaterial.color.lerp(tile.targetColor, colorLerp);

      const isHovered = locId === this.hoveredLocationId;
      const isSelected = locId === this.selectedLocationId;
      const desiredLift = isSelected ? 0.075 : isHovered ? 0.055 : 0;
      tile.mesh.position.y = THREE.MathUtils.lerp(tile.mesh.position.y, desiredLift, Math.min(1, dt * 14));
      if (tile.occupationMesh) {
        tile.occupationMesh.position.y = tile.topY + 0.032 + tile.mesh.position.y;
      }
      if (tile.radiationMesh && tile.radiationMesh.visible) {
        tile.radiationMesh.position.y = tile.topY + 0.042 + tile.mesh.position.y;
      }

      const targetEmissive = isHovered ? 0.14 : isSelected ? 0.1 : 0;
      tile.topMaterial.emissive.set('#fff2cc');
      tile.topMaterial.emissiveIntensity = THREE.MathUtils.lerp(
        tile.topMaterial.emissiveIntensity,
        targetEmissive,
        Math.min(1, dt * 12)
      );

      if (isHovered && this.hoverOutline) {
        this.hoverOutline.position.y = tile.mesh.position.y;
      }
      if (isSelected && this.selectOutline) {
        this.selectOutline.position.y = tile.mesh.position.y;
      }
    }

    for (const [locId, sea] of this.seaTiles.entries()) {
      const active = locId === this.hoveredLocationId || locId === this.selectedLocationId;
      sea.material.color.lerp(sea.targetColor, colorLerp);
      const goalOpacity = active ? Math.max(0.24, sea.targetOpacity + 0.15) : sea.targetOpacity;
      sea.material.opacity = THREE.MathUtils.lerp(sea.material.opacity, goalOpacity, colorLerp);
    }

    // Pulse crimson War Frontlines dramatically
    if (this.frontlineGroup.children.length > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 5.2);
      this.frontlineCoreMat.opacity = 0.72 + pulse * 0.28;
      this.frontlineGlowMat.opacity = 0.25 + pulse * 0.36;
    }

    // Animate coastline foam rings
    const waveA = (Math.sin(elapsed * 2.1) + 1) * 0.5;
    const waveB = (Math.sin(elapsed * 2.1 - 1.4) + 1) * 0.5;
    this.foamInnerMat.opacity = 0.42 + waveA * 0.34;
    this.foamOuterMat.opacity = 0.12 + waveB * 0.28;
    if (this.foamInnerMesh) {
      this.foamInnerMesh.position.y = Math.sin(elapsed * 2.1) * 0.01;
    }
    if (this.foamOuterMesh) {
      this.foamOuterMesh.position.y = Math.sin(elapsed * 2.1 - 1.4) * 0.01;
    }

    // Animate sparkling ocean wave crests
    if (this.waveGlintsMesh) {
      for (let i = 0; i < this.waveGlints.length; i++) {
        const g = this.waveGlints[i];
        const pulse = Math.max(0, Math.sin(elapsed * g.speed + g.phase));
        const sx = g.scale * (0.45 + pulse * 0.9);
        const sz = g.scale * (0.4 + pulse * 0.65);
        this.dummy.position.set(g.x + Math.sin(elapsed * 0.4 + g.phase) * 0.45, 0.028, g.z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(sx, 1, sz);
        this.dummy.updateMatrix();
        this.waveGlintsMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.waveGlintsMesh.instanceMatrix.needsUpdate = true;
    }

    this.riverMaterial.emissiveIntensity = 0.18 + Math.sin(elapsed * 2.6) * 0.08;

    // Multi-Scale Zoom Labels for 170+ Sovereign Nations + Sub-National States/Provinces:
    if (this.labelsVisible) {
      const majorScale = THREE.MathUtils.lerp(0.55, 1.48, zoomFraction);
      const regionalScale = THREE.MathUtils.lerp(0.68, 1.18, zoomFraction);
      const compactScale = THREE.MathUtils.lerp(0.75, 1.05, Math.min(1, zoomFraction / 0.5));

      for (const rec of this.countryLabels.values()) {
        if (rec.sizeTier === 0) {
          // Major nations: always legible globally, soften at very close zoom so US States/French/UK/Chinese/Canadian provinces shine!
          rec.mesh.visible = true;
          rec.mesh.scale.setScalar(majorScale);
          rec.mesh.position.y = rec.baseY + zoomFraction * 1.1;
          rec.material.opacity = THREE.MathUtils.clamp(
            THREE.MathUtils.mapLinear(zoomFraction, 0.06, 0.28, 0.2, 0.96),
            0.18,
            0.96
          );
        } else if (rec.sizeTier === 1) {
          // Regional nations (Finland, Iceland, Ukraine, Iraq, Kenya, Chile, etc.): crisp across regional/continental views
          const show = zoomFraction < 0.84;
          rec.mesh.visible = show;
          if (show) {
            rec.mesh.scale.setScalar(regionalScale);
            rec.mesh.position.y = rec.baseY + zoomFraction * 0.85;
            const fadeOutFar = THREE.MathUtils.clamp(
              THREE.MathUtils.mapLinear(zoomFraction, 0.62, 0.84, 0.95, 0.0),
              0,
              0.95
            );
            const fadeClose = THREE.MathUtils.clamp(
              THREE.MathUtils.mapLinear(zoomFraction, 0.04, 0.16, 0.45, 0.95),
              0.45,
              0.95
            );
            rec.material.opacity = Math.min(fadeOutFar, fadeClose);
          }
        } else {
          // Compact nations (Israel, Taiwan, Cuba, Baltics, Balkans, Central America, West Africa): crisp zero-overlap on zoom-in!
          const show = zoomFraction < 0.54;
          rec.mesh.visible = show;
          if (show) {
            rec.mesh.scale.setScalar(compactScale);
            rec.mesh.position.y = rec.baseY + zoomFraction * 0.65;
            rec.material.opacity = THREE.MathUtils.clamp(
              THREE.MathUtils.mapLinear(zoomFraction, 0.34, 0.54, 0.96, 0.0),
              0,
              0.96
            );
          }
        }
      }

      // Sub-national states/regions (US 50 States, France 13, UK 13, China 30, Canada 13) + prominent ★ HAWAII
      const showAnyRegions = zoomFraction < 0.68;
      this.regionLabelGroup.visible = showAnyRegions;
      if (showAnyRegions) {
        const regOpacity = THREE.MathUtils.clamp(
          THREE.MathUtils.mapLinear(zoomFraction, 0.08, 0.34, 0.96, 0.0),
          0,
          0.96
        );
        const hawaiiOpacity = THREE.MathUtils.clamp(
          THREE.MathUtils.mapLinear(zoomFraction, 0.42, 0.68, 0.96, 0.0),
          0,
          0.96
        );
        const regScale = THREE.MathUtils.lerp(0.85, 1.25, Math.min(1, zoomFraction / 0.36));
        for (const rl of this.regionLabels) {
          if (rl.isProminentIsland) {
            rl.mesh.visible = hawaiiOpacity > 0.02;
            rl.material.opacity = hawaiiOpacity;
            rl.mesh.scale.setScalar(THREE.MathUtils.lerp(0.9, 1.45, zoomFraction / 0.68));
          } else {
            const op = rl.isMajorCity ? Math.min(1, regOpacity * 1.15) : regOpacity;
            rl.mesh.visible = op > 0.02;
            rl.material.opacity = op;
            rl.mesh.scale.setScalar(regScale);
          }
        }
      }
    }
  }

  private clearWorldMeshes(): void {
    this.pickableMeshes.length = 0;
    this.locationTopY.clear();
    this.lastOwnershipHash = '';
    this.lastFrontlineHash = '';

    for (const tile of this.landTiles.values()) {
      this.landGroup.remove(tile.mesh);
      tile.mesh.geometry.dispose();
      tile.topMaterial.dispose();
      if (tile.occupationMesh) {
        this.landGroup.remove(tile.occupationMesh);
        tile.occupationMesh.geometry.dispose();
        tile.occupationMat?.dispose();
      }
      if (tile.radiationMesh) {
        this.landGroup.remove(tile.radiationMesh);
        tile.radiationMesh.geometry.dispose();
        tile.radiationMat?.dispose();
      }
    }
    this.landTiles.clear();

    for (const sea of this.seaTiles.values()) {
      this.landGroup.remove(sea.mesh);
      sea.mesh.geometry.dispose();
      sea.material.dispose();
    }
    this.seaTiles.clear();

    for (const grp of [
      this.foamGroup,
      this.borderGroup,
      this.countryBorderGroup,
      this.frontlineGroup,
      this.riverGroup,
    ]) {
      while (grp.children.length > 0) {
        const c = grp.children[0];
        grp.remove(c);
        if (c instanceof THREE.Mesh || c instanceof THREE.LineSegments) {
          c.geometry.dispose();
          if (
            c.material instanceof THREE.Material &&
            c.material !== this.shelfMat &&
            c.material !== this.foamInnerMat &&
            c.material !== this.foamOuterMat &&
            c.material !== this.riverMaterial &&
            c.material !== this.frontlineCoreMat &&
            c.material !== this.frontlineGlowMat
          ) {
            c.material.dispose();
          }
        }
      }
    }
    this.foamInnerMesh = null;
    this.foamOuterMesh = null;

    for (const rec of this.countryLabels.values()) {
      this.labelGroup.remove(rec.mesh);
      rec.mesh.geometry.dispose();
      rec.material.dispose();
      rec.texture.dispose();
    }
    this.countryLabels.clear();

    for (const rl of this.regionLabels) {
      this.regionLabelGroup.remove(rl.mesh);
      rl.mesh.geometry.dispose();
      rl.material.dispose();
      rl.texture.dispose();
    }
    this.regionLabels = [];
  }

  public dispose(): void {
    this.clearWorldMeshes();
    this.cliffMaterial.dispose();
    this.occupationTexture.dispose();
    this.radiationTexture.dispose();
    this.shelfMat.dispose();
    this.foamInnerMat.dispose();
    this.foamOuterMat.dispose();
    this.riverMaterial.dispose();
    this.frontlineCoreMat.dispose();
    this.frontlineGlowMat.dispose();
    if (this.hoverOutline) {
      this.hoverOutline.geometry.dispose();
      (this.hoverOutline.material as THREE.Material).dispose();
    }
    if (this.selectOutline) {
      this.selectOutline.geometry.dispose();
      (this.selectOutline.material as THREE.Material).dispose();
    }
    if (this.waveGlintsMesh) {
      this.waveGlintsMesh.geometry.dispose();
      (this.waveGlintsMesh.material as THREE.Material).dispose();
    }
  }
}

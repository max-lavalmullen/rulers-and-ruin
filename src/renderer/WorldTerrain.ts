// ============================================================================
// WorldTerrain — Stylized Ocean, Carved Tabletop Frame, Cel-Shaded Extruded
// Land Polygons, Animated Coastline Foam Rings, Hand-Inked Borders, Rivers,
// Occupation Stripes & Curved Floating Storybook Country Labels
// ============================================================================

import * as THREE from 'three';
import { MAP_BOUNDS } from '../shared/constants';
import type { RenderFrameState, RenderLocationState } from '../shared/protocol';
import type { LocationStatic, Vec2, WorldStaticData } from '../shared/types';
import {
  createCountryLabelTexture,
  createCuteToonMaterial,
  createOccupationStripeTexture,
  createRng,
  createStylizedOceanTexture,
  getLandTopY,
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
}

interface SeaTileRecord {
  loc: LocationStatic;
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
}

interface CountryLabelRecord {
  countryId: string;
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  texture: THREE.CanvasTexture;
  baseWidth: number;
  baseHeight: number;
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
  const ax = Math.round(a[0] * 20);
  const az = Math.round(a[1] * 20);
  const bx = Math.round(b[0] * 20);
  const bz = Math.round(b[1] * 20);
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

  // Shared materials
  private readonly cliffMaterial: THREE.MeshToonMaterial;
  private readonly occupationTexture: THREE.CanvasTexture;
  private readonly foamInnerMat: THREE.MeshBasicMaterial;
  private readonly foamOuterMat: THREE.MeshBasicMaterial;
  private readonly riverMaterial: THREE.MeshToonMaterial;

  // Dynamic groups
  private readonly oceanGroup = new THREE.Group();
  private readonly landGroup = new THREE.Group();
  private readonly foamGroup = new THREE.Group();
  private readonly borderGroup = new THREE.Group();
  private readonly countryBorderGroup = new THREE.Group();
  private readonly riverGroup = new THREE.Group();
  private readonly highlightGroup = new THREE.Group();
  private readonly labelGroup = new THREE.Group();

  // Animated water elements
  private foamInnerMesh: THREE.Mesh | null = null;
  private foamOuterMesh: THREE.Mesh | null = null;
  private waveGlintsMesh: THREE.InstancedMesh | null = null;
  private waveGlints: WaveGlint[] = [];
  private readonly dummy = new THREE.Object3D();

  // Hover & Selection outlines (THREE.Line with closed loop for WebGPU + WebGL2 compatibility)
  private hoverOutline: THREE.Line | null = null;
  private selectOutline: THREE.Line | null = null;
  private hoveredLocationId: string | null = null;
  private selectedLocationId: string | null = null;

  // Dynamic country border & label caching
  private lastOwnershipHash = '';
  private countryLabels = new Map<string, CountryLabelRecord>();
  private labelsVisible = true;

  // Shared edge registry for instant country border rebuilds
  private sharedLandEdges: Array<{
    locA: string;
    locB: string;
    a: Vec2;
    b: Vec2;
    y: number;
  }> = [];

  constructor(scene: THREE.Scene) {
    this.group.name = 'WorldTerrain';

    this.cliffMaterial = createCuteToonMaterial('#e7d3af');
    this.occupationTexture = createOccupationStripeTexture();
    this.foamInnerMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.foamOuterMat = new THREE.MeshBasicMaterial({
      color: '#e5f9ff',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.riverMaterial = createCuteToonMaterial('#5acdf0', {
      emissive: new THREE.Color('#2d95bd'),
      emissiveIntensity: 0.25,
    });

    this.group.add(
      this.oceanGroup,
      this.foamGroup,
      this.landGroup,
      this.riverGroup,
      this.borderGroup,
      this.countryBorderGroup,
      this.highlightGroup,
      this.labelGroup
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

    // 1. Stylized Sunlit Ocean Plane with Compass Rose & Rhumb Lines
    const oceanTex = createStylizedOceanTexture();
    const oceanGeo = new THREE.PlaneGeometry(w + 4, h + 4);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMat = new THREE.MeshLambertMaterial({
      map: oceanTex,
    });
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.position.set(0, 0, 0);
    oceanMesh.receiveShadow = true;
    oceanMesh.name = 'OceanBase';
    this.oceanGroup.add(oceanMesh);

    // 2. Cozy Wooden Tabletop Board-Game Frame around MAP_BOUNDS
    const frameThick = 3.2;
    const frameHeight = 1.65;
    const woodMat = createCuteToonMaterial('#6e482c');
    const trimMat = createCuteToonMaterial('#d9a84e');

    const topRailGeo = new THREE.BoxGeometry(w + frameThick * 2 + 4, frameHeight, frameThick);
    const sideRailGeo = new THREE.BoxGeometry(frameThick, frameHeight, h + 4);

    const northRail = new THREE.Mesh(topRailGeo, woodMat);
    northRail.position.set(0, frameHeight * 0.32, MAP_BOUNDS.minZ - 2 - frameThick * 0.5);
    northRail.receiveShadow = true;
    const southRail = new THREE.Mesh(topRailGeo, woodMat);
    southRail.position.set(0, frameHeight * 0.32, MAP_BOUNDS.maxZ + 2 + frameThick * 0.5);
    southRail.receiveShadow = true;
    const westRail = new THREE.Mesh(sideRailGeo, woodMat);
    westRail.position.set(MAP_BOUNDS.minX - 2 - frameThick * 0.5, frameHeight * 0.32, 0);
    westRail.receiveShadow = true;
    const eastRail = new THREE.Mesh(sideRailGeo, woodMat);
    eastRail.position.set(MAP_BOUNDS.maxX + 2 + frameThick * 0.5, frameHeight * 0.32, 0);
    eastRail.receiveShadow = true;

    this.oceanGroup.add(northRail, southRail, westRail, eastRail);

    // Cute brass corner studs on the wooden board frame
    const studGeo = new THREE.CylinderGeometry(0.9, 1.05, 0.45, 12);
    const corners: Array<[number, number]> = [
      [MAP_BOUNDS.minX - 2 - frameThick * 0.5, MAP_BOUNDS.minZ - 2 - frameThick * 0.5],
      [MAP_BOUNDS.maxX + 2 + frameThick * 0.5, MAP_BOUNDS.minZ - 2 - frameThick * 0.5],
      [MAP_BOUNDS.minX - 2 - frameThick * 0.5, MAP_BOUNDS.maxZ + 2 + frameThick * 0.5],
      [MAP_BOUNDS.maxX + 2 + frameThick * 0.5, MAP_BOUNDS.maxZ + 2 + frameThick * 0.5],
    ];
    for (const [cx, cz] of corners) {
      const stud = new THREE.Mesh(studGeo, trimMat);
      stud.position.set(cx, frameHeight * 0.88, cz);
      this.oceanGroup.add(stud);
    }

    // Deep table backdrop skirt under the ocean so edges look solid from low angles
    const skirtGeo = new THREE.BoxGeometry(w + frameThick * 2 + 4, 2.2, h + frameThick * 2 + 4);
    const skirtMesh = new THREE.Mesh(skirtGeo, createCuteToonMaterial('#53351f'));
    skirtMesh.position.set(0, -1.25, 0);
    this.oceanGroup.add(skirtMesh);

    // 3. Animated Gentle Sparkling Toon Wave Crests (Instanced)
    const waveGeo = new THREE.PlaneGeometry(1.4, 0.24);
    waveGeo.rotateX(-Math.PI / 2);
    const waveMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const glintCount = 140;
    this.waveGlintsMesh = new THREE.InstancedMesh(waveGeo, waveMat, glintCount);
    const rng = createRng(991337);
    this.waveGlints = [];
    for (let i = 0; i < glintCount; i++) {
      this.waveGlints.push({
        x: MAP_BOUNDS.minX + 3 + rng() * (w - 6),
        z: MAP_BOUNDS.minZ + 3 + rng() * (h - 6),
        phase: rng() * Math.PI * 2,
        speed: 0.65 + rng() * 0.9,
        scale: 0.65 + rng() * 0.95,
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

      const shape = polygonToShape(loc.polygon);
      if (!shape) continue;

      const topY = getLandTopY(loc);
      this.locationTopY.set(locId, topY);

      if (loc.isSea) {
        // Clickable subtle sea tile for naval orders & hover feedback
        const seaGeo = new THREE.ShapeGeometry(shape);
        seaGeo.rotateX(-Math.PI / 2);
        const seaMat = new THREE.MeshBasicMaterial({
          color: '#7cd8ee',
          transparent: true,
          opacity: 0.01,
          depthWrite: false,
        });
        const seaMesh = new THREE.Mesh(seaGeo, seaMat);
        seaMesh.position.y = 0.02;
        seaMesh.userData = { locationId: locId, isSea: true };
        this.landGroup.add(seaMesh);
        this.pickableMeshes.push(seaMesh);
        this.seaTiles.set(locId, { loc, mesh: seaMesh, material: seaMat });

        // Faint nautical sea zone outline
        for (let i = 0; i < loc.polygon.length; i++) {
          const a = loc.polygon[i];
          const b = loc.polygon[(i + 1) % loc.polygon.length];
          seaBorderPositions.push(a[0], 0.03, a[1], b[0], 0.03, b[1]);
        }
        continue;
      }

      // Cel-shaded extruded land polygon with gentle rounded cliff bevel
      const bevelThickness = 0.075;
      const extrudeDepth = Math.max(0.18, topY - bevelThickness);
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: extrudeDepth,
        bevelEnabled: true,
        bevelThickness,
        bevelSize: 0.055,
        bevelSegments: 2,
        curveSegments: 1,
      });
      geo.rotateX(-Math.PI / 2);

      const topMaterial = createCuteToonMaterial('#b7d687');
      const mesh = new THREE.Mesh(geo, [topMaterial, this.cliffMaterial]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = { locationId: locId, isSea: false };
      this.landGroup.add(mesh);
      this.pickableMeshes.push(mesh);

      this.landTiles.set(locId, {
        loc,
        mesh,
        topMaterial,
        targetColor: new THREE.Color('#b7d687'),
        baseY: 0,
        topY: extrudeDepth + bevelThickness,
        occupationMesh: null,
        occupationMat: null,
      });
      this.locationTopY.set(locId, extrudeDepth + bevelThickness);

      // Register polygon edges for ink borders, country borders & coastline foam
      const borderY = extrudeDepth + bevelThickness + 0.025;
      for (let i = 0; i < loc.polygon.length; i++) {
        const a = loc.polygon[i];
        const b = loc.polygon[(i + 1) % loc.polygon.length];
        landBorderPositions.push(a[0], borderY, a[1], b[0], borderY, b[1]);

        const key = quantizeEdgeKey(a, b);
        let list = edgeRegistry.get(key);
        if (!list) {
          list = [];
          edgeRegistry.set(key, list);
        }
        list.push({ locId, a, b, topY: extrudeDepth + bevelThickness, isSea: false });
      }
    }

    // 1. Hand-Inked Dark-Sepia Province/Location Borders
    if (landBorderPositions.length > 0) {
      const borderGeo = new THREE.BufferGeometry();
      borderGeo.setAttribute('position', new THREE.Float32BufferAttribute(landBorderPositions, 3));
      const borderMat = new THREE.LineBasicMaterial({
        color: '#4a3525',
        transparent: true,
        opacity: 0.42,
      });
      const borderLines = new THREE.LineSegments(borderGeo, borderMat);
      this.borderGroup.add(borderLines);
    }

    // 2. Subtle Nautical Sea Zone Borders
    if (seaBorderPositions.length > 0) {
      const seaGeo = new THREE.BufferGeometry();
      seaGeo.setAttribute('position', new THREE.Float32BufferAttribute(seaBorderPositions, 3));
      const seaMat = new THREE.LineBasicMaterial({
        color: '#e8f8ff',
        transparent: true,
        opacity: 0.16,
      });
      this.borderGroup.add(new THREE.LineSegments(seaGeo, seaMat));
    }

    // 3. Classify shared land borders vs coastal shoreline edges for foam rings!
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

    this.buildCoastlineFoamRings(coastalEdges);
    this.buildRivers(worldStatic);
  }

  private buildCoastlineFoamRings(
    coastalEdges: Array<{ a: Vec2; b: Vec2; centroid: Vec2 }>
  ): void {
    if (coastalEdges.length === 0) return;

    const buildRibbon = (innerOffset: number, outerOffset: number, y: number): THREE.Mesh => {
      const verts: number[] = [];
      for (const edge of coastalEdges) {
        const dx = edge.b[0] - edge.a[0];
        const dz = edge.b[1] - edge.a[1];
        const len = Math.hypot(dx, dz);
        if (len < 0.01) continue;

        // Compute outward normal pointing AWAY from the land polygon centroid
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

        // Extend slightly along tangent so corners meet cleanly
        const tx = (dx / len) * 0.08;
        const tz = (dz / len) * 0.08;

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
      return new THREE.Mesh(geo, this.foamInnerMat);
    };

    this.foamInnerMesh = buildRibbon(0.02, 0.32, 0.045);
    this.foamInnerMesh.material = this.foamInnerMat;
    this.foamOuterMesh = buildRibbon(0.42, 0.68, 0.032);
    this.foamOuterMesh.material = this.foamOuterMat;
    this.foamGroup.add(this.foamInnerMesh, this.foamOuterMesh);
  }

  private buildRivers(worldStatic: WorldStaticData): void {
    const rivers = worldStatic.rivers ?? [];
    for (const river of rivers) {
      if (!river.points || river.points.length < 2) continue;
      const curvePts: THREE.Vector3[] = [];
      for (const [x, z] of river.points) {
        // Estimate terrain height along river
        const y = this.estimateSurfaceYAt(x, z) + 0.06;
        curvePts.push(new THREE.Vector3(x, y, z));
      }
      if (curvePts.length < 2) continue;
      const curve = new THREE.CatmullRomCurve3(curvePts);
      const segments = Math.max(12, curvePts.length * 6);
      const radius = Math.max(0.11, Math.min(0.28, (river.width || 1) * 0.14));
      const tubeGeo = new THREE.TubeGeometry(curve, segments, radius, 5, false);
      // Flatten vertically so the river hugs the terrain like a sparkling ribbon
      tubeGeo.scale(1, 0.35, 1);
      const mesh = new THREE.Mesh(tubeGeo, this.riverMaterial);
      mesh.receiveShadow = true;
      this.riverGroup.add(mesh);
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

  public syncFrameState(renderFrame: RenderFrameState): void {
    if (!this.worldStatic) return;

    // 1. Update occupation diagonal stripe overlays & compute ownership hash
    let hashParts = '';
    for (const locId of this.worldStatic.locationOrder) {
      const state: RenderLocationState | undefined = renderFrame.locations[locId];
      if (!state) continue;
      hashParts += `${state.ownerId ?? ''},`;

      const tile = this.landTiles.get(locId);
      if (!tile) continue;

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
    }

    // 2. Rebuild dynamic country borders & curved labels only when ownership changes
    if (hashParts !== this.lastOwnershipHash) {
      this.lastOwnershipHash = hashParts;
      this.rebuildCountryBorders(renderFrame);
      this.rebuildCountryLabels(renderFrame);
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
      const tx = (dx / len) * halfWidth * 0.65;
      const tz = (dz / len) * halfWidth * 0.65;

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
        pushRibbon(darkInkVerts, edge.a, edge.b, edge.y + 0.012, 0.14);
        pushRibbon(glowVerts, edge.a, edge.b, edge.y + 0.004, 0.28);
      }
    }

    if (glowVerts.length > 0) {
      const glowGeo = new THREE.BufferGeometry();
      glowGeo.setAttribute('position', new THREE.Float32BufferAttribute(glowVerts, 3));
      glowGeo.computeVertexNormals();
      const glowMat = new THREE.MeshBasicMaterial({
        color: '#fff3cf',
        transparent: true,
        opacity: 0.48,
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
        color: '#3b2416',
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.countryBorderGroup.add(new THREE.Mesh(inkGeo, inkMat));
    }
  }

  private rebuildCountryLabels(renderFrame: RenderFrameState): void {
    if (!this.worldStatic) return;

    // Dispose previous labels
    for (const rec of this.countryLabels.values()) {
      this.labelGroup.remove(rec.mesh);
      rec.mesh.geometry.dispose();
      rec.material.dispose();
      rec.texture.dispose();
    }
    this.countryLabels.clear();

    // Group land locations by owner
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

      // Find largest contiguous component so overseas enclaves don't pull the label into the ocean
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

      // Compute centroid and bounding box of main contiguous territory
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

      // Compute slight principal axis tilt (clamped so labels always read comfortably left-to-right)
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
        angle = THREE.MathUtils.clamp(angle, -0.32, 0.32);
      }

      const span = Math.max(4.5, Math.hypot(maxX - minX, maxZ - minZ));
      const baseWidth = THREE.MathUtils.clamp(span * 0.92, 4.8, 19.5);
      const colorHex = renderFrame.countryColors[countryId] ?? '#e0b060';
      const { texture, aspect } = createCountryLabelTexture(name, colorHex);
      const baseHeight = baseWidth / aspect;

      const planeGeo = new THREE.PlaneGeometry(baseWidth, baseHeight);
      planeGeo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
      });

      const mesh = new THREE.Mesh(planeGeo, mat);
      const baseY = maxTopY + 0.52;
      mesh.position.set(cx, baseY, cz);
      mesh.rotation.y = -angle;
      mesh.renderOrder = 10;

      this.labelGroup.add(mesh);
      this.countryLabels.set(countryId, {
        countryId,
        mesh,
        material: mat,
        texture,
        baseWidth,
        baseHeight,
        baseY,
      });
    }
  }

  public setLabelsVisible(visible: boolean): void {
    this.labelsVisible = visible;
    this.labelGroup.visible = visible;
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
    const colorLerp = Math.min(1, dt * 8.5);

    // 1. Smoothly transition tile colors & playful hover lift
    for (const [locId, tile] of this.landTiles.entries()) {
      tile.topMaterial.color.lerp(tile.targetColor, colorLerp);

      const isHovered = locId === this.hoveredLocationId;
      const isSelected = locId === this.selectedLocationId;
      const desiredLift = isSelected ? 0.075 : isHovered ? 0.055 : 0;
      tile.mesh.position.y = THREE.MathUtils.lerp(tile.mesh.position.y, desiredLift, Math.min(1, dt * 14));
      if (tile.occupationMesh) {
        tile.occupationMesh.position.y = tile.topY + 0.032 + tile.mesh.position.y;
      }

      // Gentle bright hover tint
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

    // Highlight hovered sea tile gently
    for (const [locId, sea] of this.seaTiles.entries()) {
      const active = locId === this.hoveredLocationId || locId === this.selectedLocationId;
      sea.material.opacity = active ? 0.22 : 0.01;
    }

    // 2. Animate concentric cartoon coastline foam rings (gentle breathing wave pulse!)
    const waveA = (Math.sin(elapsed * 2.1) + 1) * 0.5;
    const waveB = (Math.sin(elapsed * 2.1 - 1.4) + 1) * 0.5;
    this.foamInnerMat.opacity = 0.48 + waveA * 0.36;
    this.foamOuterMat.opacity = 0.14 + waveB * 0.34;
    if (this.foamInnerMesh) {
      this.foamInnerMesh.position.y = Math.sin(elapsed * 2.1) * 0.012;
    }
    if (this.foamOuterMesh) {
      this.foamOuterMesh.position.y = Math.sin(elapsed * 2.1 - 1.4) * 0.012;
    }

    // 3. Animate sparkling ocean wave crests
    if (this.waveGlintsMesh) {
      for (let i = 0; i < this.waveGlints.length; i++) {
        const g = this.waveGlints[i];
        const pulse = Math.max(0, Math.sin(elapsed * g.speed + g.phase));
        const sx = g.scale * (0.45 + pulse * 0.9);
        const sz = g.scale * (0.4 + pulse * 0.65);
        this.dummy.position.set(
          g.x + Math.sin(elapsed * 0.4 + g.phase) * 0.45,
          0.025,
          g.z
        );
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(sx, 1, sz);
        this.dummy.updateMatrix();
        this.waveGlintsMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.waveGlintsMesh.instanceMatrix.needsUpdate = true;
    }

    // 4. Subtle river sparkle shimmer
    this.riverMaterial.emissiveIntensity = 0.18 + Math.sin(elapsed * 2.6) * 0.08;

    // 5. Dynamic zoom-based scaling & opacity of curved floating storybook country names
    if (this.labelsVisible) {
      const labelScale = THREE.MathUtils.lerp(0.62, 1.38, zoomFraction);
      const labelOpacity = THREE.MathUtils.clamp(
        THREE.MathUtils.mapLinear(zoomFraction, 0.04, 0.28, 0.25, 0.94),
        0.22,
        0.94
      );
      for (const rec of this.countryLabels.values()) {
        rec.mesh.scale.setScalar(labelScale);
        rec.mesh.position.y = rec.baseY + zoomFraction * 0.9;
        rec.material.opacity = labelOpacity;
      }
    }
  }

  private clearWorldMeshes(): void {
    this.pickableMeshes.length = 0;
    this.locationTopY.clear();
    this.lastOwnershipHash = '';

    for (const tile of this.landTiles.values()) {
      this.landGroup.remove(tile.mesh);
      tile.mesh.geometry.dispose();
      tile.topMaterial.dispose();
      if (tile.occupationMesh) {
        this.landGroup.remove(tile.occupationMesh);
        tile.occupationMesh.geometry.dispose();
        tile.occupationMat?.dispose();
      }
    }
    this.landTiles.clear();

    for (const sea of this.seaTiles.values()) {
      this.landGroup.remove(sea.mesh);
      sea.mesh.geometry.dispose();
      sea.material.dispose();
    }
    this.seaTiles.clear();

    for (const grp of [this.foamGroup, this.borderGroup, this.countryBorderGroup, this.riverGroup]) {
      while (grp.children.length > 0) {
        const c = grp.children[0];
        grp.remove(c);
        if (c instanceof THREE.Mesh || c instanceof THREE.LineSegments) {
          c.geometry.dispose();
          if (c.material instanceof THREE.Material && c.material !== this.foamInnerMat && c.material !== this.foamOuterMat && c.material !== this.riverMaterial) {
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
  }

  public dispose(): void {
    this.clearWorldMeshes();
    this.cliffMaterial.dispose();
    this.occupationTexture.dispose();
    this.foamInnerMat.dispose();
    this.foamOuterMat.dispose();
    this.riverMaterial.dispose();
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

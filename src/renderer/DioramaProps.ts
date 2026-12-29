// ============================================================================
// DioramaProps — Global Instanced 3D Cute Diorama Props with Era Evolution!
// Lollipop pines, puffy seasonal deciduous trees, snow-capped mountain cones,
// cozy red-roofed cottages -> Industrial brick factories -> Futuristic towers
// & Orbital Launchpads! GPU-instanced for 60 FPS across 600 global locations!
// ============================================================================

import * as THREE from 'three';
import type { RenderFrameState, RenderLocationState } from '../shared/protocol';
import type { LocationStatic, Season, WorldStaticData } from '../shared/types';
import {
  createCuteToonMaterial,
  createRng,
  getLandTopY,
  getSeasonalFoliageColor,
  hashString,
  polygonSignedArea,
  samplePointsInPolygon,
} from './ToonMaterials';

type ArchitectureEra = 'medieval' | 'industrial' | 'modern' | 'futuristic';

interface DeciduousRecord {
  x: number;
  y: number;
  z: number;
  scale: number;
  variant: number;
}

interface AnimatedWindmill {
  x: number;
  y: number;
  z: number;
  rotY: number;
  phase: number;
}

interface AnimatedFlag {
  x: number;
  y: number;
  z: number;
  color: THREE.Color;
  phase: number;
}

export class DioramaProps {
  public readonly group = new THREE.Group();

  private readonly staticNatureGroup = new THREE.Group();
  private readonly dynamicBuildingsGroup = new THREE.Group();

  private worldStatic: WorldStaticData | null = null;
  private currentSeason: Season = 'spring';
  private lastBuildingsHash = '';

  // Seasonal foliage references
  private deciduousCrownMesh: THREE.InstancedMesh | null = null;
  private deciduousSecondaryMesh: THREE.InstancedMesh | null = null;
  private deciduousRecords: DeciduousRecord[] = [];
  private pineMesh: THREE.InstancedMesh | null = null;
  private pineBaseColors: THREE.Color[] = [];
  private pineZCoords: number[] = [];

  // Animated dynamic props
  private windmillBladesMesh: THREE.InstancedMesh | null = null;
  private animatedWindmills: AnimatedWindmill[] = [];
  private castleFlagsMesh: THREE.InstancedMesh | null = null;
  private animatedFlags: AnimatedFlag[] = [];

  // Reusable math helpers
  private readonly dummy = new THREE.Object3D();
  private readonly tmpColor = new THREE.Color();
  private readonly snowColor = new THREE.Color('#eef6fa');

  // Shared materials
  private readonly trunkMat = createCuteToonMaterial('#7c5233');
  private readonly pineMat = createCuteToonMaterial('#ffffff');
  private readonly foliageMat = createCuteToonMaterial('#ffffff');
  private readonly mountainStoneMat = createCuteToonMaterial('#9e95a8');
  private readonly mountainSnowMat = createCuteToonMaterial('#f7fbff');
  private readonly hillKnollMat = createCuteToonMaterial('#8ec46c');

  // Medieval & Early Modern materials
  private readonly wallMat = createCuteToonMaterial('#fdf4df');
  private readonly cottageRoofMat = createCuteToonMaterial('#db624c');
  private readonly capitalGoldMat = createCuteToonMaterial('#f2be42');
  private readonly castleStoneMat = createCuteToonMaterial('#dcd3c4');
  private readonly flagMat = createCuteToonMaterial('#ffffff', { side: THREE.DoubleSide });
  private readonly windmillBladeMat = createCuteToonMaterial('#f7ead2');
  private readonly cathedralRoofMat = createCuteToonMaterial('#6b85b8');
  private readonly lighthouseRedMat = createCuteToonMaterial('#e05248');
  private readonly lighthouseGlowMat = new THREE.MeshBasicMaterial({ color: '#ffe57a' });
  private readonly pierWoodMat = createCuteToonMaterial('#8c5f3b');
  private readonly marketAwningMat = createCuteToonMaterial('#e8a33c');

  // Industrial Era materials (1850–1994)
  private readonly brickFactoryMat = createCuteToonMaterial('#b85443');
  private readonly smokestackMat = createCuteToonMaterial('#5c5856');
  private readonly steelBastionMat = createCuteToonMaterial('#8b96a3');

  // Modern 1914–2039 & Futuristic/Stellar (2040+) materials
  private readonly modernGlassMat = createCuteToonMaterial('#6d89a8');
  private readonly modernTrimMat = createCuteToonMaterial('#b9cde0');
  private readonly modernBunkerMat = createCuteToonMaterial('#7f8a96');
  private readonly radarDomeMat = createCuteToonMaterial('#f0f4f8');
  private readonly runwayMat = createCuteToonMaterial('#474f59');
  private readonly arcologyWallMat = createCuteToonMaterial('#e8f4fc');
  private readonly neonCyanMat = new THREE.MeshBasicMaterial({ color: '#5ef2ff' });
  private readonly rocketWhiteMat = createCuteToonMaterial('#f5f8fc');
  private readonly rocketChromeMat = createCuteToonMaterial('#d4dee8');
  private readonly rocketNoseMat = createCuteToonMaterial('#ff6b57');
  private readonly towerGantryMat = createCuteToonMaterial('#505866');

  constructor(scene: THREE.Scene) {
    this.group.name = 'DioramaProps';
    this.group.add(this.staticNatureGroup, this.dynamicBuildingsGroup);
    scene.add(this.group);
  }

  public setWorldData(worldStatic: WorldStaticData): void {
    this.clearGroup(this.staticNatureGroup);
    this.clearGroup(this.dynamicBuildingsGroup);
    this.worldStatic = worldStatic;
    this.lastBuildingsHash = '';
    this.deciduousRecords = [];
    this.pineBaseColors = [];
    this.pineZCoords = [];
    this.deciduousCrownMesh = null;
    this.deciduousSecondaryMesh = null;
    this.pineMesh = null;

    this.buildStaticNature(worldStatic);
  }

  private buildStaticNature(worldStatic: WorldStaticData): void {
    const pines: Array<{ x: number; y: number; z: number; scale: number; variant: number }> = [];
    const deciduous: DeciduousRecord[] = [];
    const mountains: Array<{ x: number; y: number; z: number; scale: number; rotY: number }> = [];
    const hills: Array<{ x: number; y: number; z: number; scale: number }> = [];

    for (const locId of worldStatic.locationOrder) {
      const loc = worldStatic.locations[locId];
      if (!loc || loc.isSea || loc.polygon.length < 3) continue;

      const area = Math.abs(polygonSignedArea(loc.polygon));
      const areaBudget = THREE.MathUtils.clamp(Math.sqrt(area) * 0.35, 0.5, 2.0);
      const topY = getLandTopY(loc);
      const seed = hashString(locId);
      const rng = createRng(seed);

      // 1. Chunky cute snow-capped mountain cones
      if (loc.terrain === 'mountains' || loc.topography === 'mountains') {
        const count = Math.max(1, Math.min(5, Math.round((2 + rng() * 2) * areaBudget)));
        const pts = samplePointsInPolygon(loc.polygon, loc.centroid, count, seed + 11, 0.72, 1.05);
        for (const [px, pz] of pts) {
          if (Math.hypot(px - loc.centroid[0], pz - loc.centroid[1]) < 0.5) continue;
          mountains.push({
            x: px,
            y: topY,
            z: pz,
            scale: 0.72 + rng() * 0.6,
            rotY: rng() * Math.PI * 2,
          });
        }
      } else if (loc.terrain === 'hills' || loc.topography === 'hills') {
        const count = Math.max(1, Math.min(3, Math.round((1.5 + rng() * 1.5) * areaBudget)));
        const pts = samplePointsInPolygon(loc.polygon, loc.centroid, count, seed + 19, 0.72, 1.05);
        for (const [px, pz] of pts) {
          if (Math.hypot(px - loc.centroid[0], pz - loc.centroid[1]) < 0.55) continue;
          hills.push({
            x: px,
            y: topY,
            z: pz,
            scale: 0.65 + rng() * 0.45,
          });
        }
      }

      // 2. Lollipop Pine Trees & Puffy Deciduous Trees (budgeted for 600 global tiles)
      const isForest = loc.terrain === 'forest' || loc.vegetation === 'forest';
      const isWoods = loc.terrain === 'woods' || loc.vegetation === 'woods';
      const isSparseWood =
        !isForest &&
        !isWoods &&
        (loc.terrain === 'grasslands' || loc.terrain === 'hills' || loc.terrain === 'plains') &&
        rng() < 0.38;

      const baseTreeCount = isForest ? 5 : isWoods ? 3 : isSparseWood ? 1 : 0;
      const treeCount = Math.min(7, Math.round(baseTreeCount * areaBudget));
      if (treeCount > 0) {
        const pts = samplePointsInPolygon(loc.polygon, loc.centroid, treeCount, seed + 37, 0.75, 0.7);
        const absLat = Math.abs(loc.centroid[1]);
        const preferPine =
          loc.climate === 'subarctic' ||
          loc.climate === 'alpine' ||
          absLat > 48;

        for (const [px, pz] of pts) {
          if (Math.hypot(px - loc.centroid[0], pz - loc.centroid[1]) < 0.55) continue;
          const variant = rng();
          if (preferPine ? rng() < 0.78 : rng() < 0.24) {
            pines.push({ x: px, y: topY, z: pz, scale: 0.75 + rng() * 0.5, variant });
          } else {
            deciduous.push({ x: px, y: topY, z: pz, scale: 0.72 + rng() * 0.48, variant });
          }
        }
      }
    }

    // Pine InstancedMeshes
    if (pines.length > 0) {
      const trunkGeo = new THREE.CylinderGeometry(0.055, 0.08, 0.34, 6);
      trunkGeo.translate(0, 0.17, 0);
      const coneLowerGeo = new THREE.ConeGeometry(0.32, 0.62, 7);
      coneLowerGeo.translate(0, 0.54, 0);
      const coneUpperGeo = new THREE.ConeGeometry(0.24, 0.52, 7);
      coneUpperGeo.translate(0, 0.84, 0);

      const trunkInst = new THREE.InstancedMesh(trunkGeo, this.trunkMat, pines.length);
      const lowerInst = new THREE.InstancedMesh(coneLowerGeo, this.pineMat, pines.length);
      const upperInst = new THREE.InstancedMesh(coneUpperGeo, this.pineMat, pines.length);
      lowerInst.castShadow = true;
      upperInst.castShadow = true;

      for (let i = 0; i < pines.length; i++) {
        const p = pines[i];
        this.dummy.position.set(p.x, p.y, p.z);
        this.dummy.rotation.set(0, p.variant * Math.PI * 2, 0);
        this.dummy.scale.setScalar(p.scale);
        this.dummy.updateMatrix();
        trunkInst.setMatrixAt(i, this.dummy.matrix);
        lowerInst.setMatrixAt(i, this.dummy.matrix);
        upperInst.setMatrixAt(i, this.dummy.matrix);

        const baseCol = new THREE.Color(p.variant > 0.5 ? '#3e8557' : '#4e9661');
        this.pineBaseColors.push(baseCol);
        this.pineZCoords.push(p.z);
        lowerInst.setColorAt(i, baseCol);
        upperInst.setColorAt(i, baseCol.clone().offsetHSL(0, 0, 0.05));
      }
      trunkInst.instanceMatrix.needsUpdate = true;
      lowerInst.instanceMatrix.needsUpdate = true;
      upperInst.instanceMatrix.needsUpdate = true;
      if (lowerInst.instanceColor) lowerInst.instanceColor.needsUpdate = true;
      if (upperInst.instanceColor) upperInst.instanceColor.needsUpdate = true;

      this.pineMesh = upperInst;
      this.staticNatureGroup.add(trunkInst, lowerInst, upperInst);
    }

    // Deciduous InstancedMeshes
    if (deciduous.length > 0) {
      this.deciduousRecords = deciduous;
      const trunkGeo = new THREE.CylinderGeometry(0.055, 0.085, 0.36, 6);
      trunkGeo.translate(0, 0.18, 0);
      const crownGeo = new THREE.IcosahedronGeometry(0.32, 1);
      crownGeo.translate(0, 0.56, 0);
      const puffGeo = new THREE.IcosahedronGeometry(0.22, 1);
      puffGeo.translate(0.18, 0.48, 0.12);

      const trunkInst = new THREE.InstancedMesh(trunkGeo, this.trunkMat, deciduous.length);
      const crownInst = new THREE.InstancedMesh(crownGeo, this.foliageMat, deciduous.length);
      const puffInst = new THREE.InstancedMesh(puffGeo, this.foliageMat, deciduous.length);
      crownInst.castShadow = true;

      for (let i = 0; i < deciduous.length; i++) {
        const d = deciduous[i];
        this.dummy.position.set(d.x, d.y, d.z);
        this.dummy.rotation.set(0, d.variant * Math.PI * 2, 0);
        this.dummy.scale.setScalar(d.scale);
        this.dummy.updateMatrix();
        trunkInst.setMatrixAt(i, this.dummy.matrix);
        crownInst.setMatrixAt(i, this.dummy.matrix);
        puffInst.setMatrixAt(i, this.dummy.matrix);

        getSeasonalFoliageColor(this.currentSeason, d.variant, d.z, this.tmpColor);
        crownInst.setColorAt(i, this.tmpColor);
        puffInst.setColorAt(i, this.tmpColor);
      }
      trunkInst.instanceMatrix.needsUpdate = true;
      crownInst.instanceMatrix.needsUpdate = true;
      puffInst.instanceMatrix.needsUpdate = true;
      if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
      if (puffInst.instanceColor) puffInst.instanceColor.needsUpdate = true;

      this.deciduousCrownMesh = crownInst;
      this.deciduousSecondaryMesh = puffInst;
      this.staticNatureGroup.add(trunkInst, crownInst, puffInst);
    }

    // Mountains InstancedMeshes
    if (mountains.length > 0) {
      const baseGeo = new THREE.ConeGeometry(0.95, 1.55, 7);
      baseGeo.translate(0, 0.72, 0);
      const snowGeo = new THREE.ConeGeometry(0.46, 0.72, 7);
      snowGeo.translate(0, 1.18, 0);

      const baseInst = new THREE.InstancedMesh(baseGeo, this.mountainStoneMat, mountains.length);
      const snowInst = new THREE.InstancedMesh(snowGeo, this.mountainSnowMat, mountains.length);
      baseInst.castShadow = true;
      baseInst.receiveShadow = true;

      for (let i = 0; i < mountains.length; i++) {
        const m = mountains[i];
        this.dummy.position.set(m.x, m.y - 0.08, m.z);
        this.dummy.rotation.set(0, m.rotY, 0);
        this.dummy.scale.set(m.scale, m.scale * 1.08, m.scale);
        this.dummy.updateMatrix();
        baseInst.setMatrixAt(i, this.dummy.matrix);
        snowInst.setMatrixAt(i, this.dummy.matrix);
      }
      baseInst.instanceMatrix.needsUpdate = true;
      snowInst.instanceMatrix.needsUpdate = true;
      this.staticNatureGroup.add(baseInst, snowInst);
    }

    // Cozy Grassy Hills InstancedMesh
    if (hills.length > 0) {
      const hillGeo = new THREE.SphereGeometry(0.72, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.5);
      const hillInst = new THREE.InstancedMesh(hillGeo, this.hillKnollMat, hills.length);
      hillInst.receiveShadow = true;
      for (let i = 0; i < hills.length; i++) {
        const h = hills[i];
        this.dummy.position.set(h.x, h.y - 0.05, h.z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(h.scale * 1.15, h.scale * 0.52, h.scale * 1.0);
        this.dummy.updateMatrix();
        hillInst.setMatrixAt(i, this.dummy.matrix);
      }
      hillInst.instanceMatrix.needsUpdate = true;
      this.staticNatureGroup.add(hillInst);
    }
  }

  public setSeason(season: Season): void {
    if (this.currentSeason === season) return;
    this.currentSeason = season;

    if (this.deciduousCrownMesh && this.deciduousSecondaryMesh) {
      for (let i = 0; i < this.deciduousRecords.length; i++) {
        const d = this.deciduousRecords[i];
        getSeasonalFoliageColor(season, d.variant, d.z, this.tmpColor);
        this.deciduousCrownMesh.setColorAt(i, this.tmpColor);
        this.deciduousSecondaryMesh.setColorAt(i, this.tmpColor);
      }
      if (this.deciduousCrownMesh.instanceColor) {
        this.deciduousCrownMesh.instanceColor.needsUpdate = true;
      }
      if (this.deciduousSecondaryMesh.instanceColor) {
        this.deciduousSecondaryMesh.instanceColor.needsUpdate = true;
      }
    }

    if (this.pineMesh) {
      for (let i = 0; i < this.pineBaseColors.length; i++) {
        const col = this.tmpColor.copy(this.pineBaseColors[i]);
        if (season === 'winter') {
          const polar = THREE.MathUtils.clamp((Math.abs(this.pineZCoords[i]) - 30) / 38, 0.15, 0.85);
          col.lerp(this.snowColor, polar * 0.72);
        }
        this.pineMesh.setColorAt(i, col);
      }
      if (this.pineMesh.instanceColor) {
        this.pineMesh.instanceColor.needsUpdate = true;
      }
    }

    if (season === 'autumn') {
      this.hillKnollMat.color.set('#b8a35a');
    } else if (season === 'winter') {
      this.hillKnollMat.color.set('#dce8ee');
    } else if (season === 'spring') {
      this.hillKnollMat.color.set('#9fd474');
    } else {
      this.hillKnollMat.color.set('#7eb860');
    }
  }

  private getArchitectureEra(year: number): ArchitectureEra {
    if (year >= 2040) return 'futuristic';
    if (year >= 1914) return 'modern';
    if (year >= 1850) return 'industrial';
    return 'medieval';
  }

  public syncBuildings(renderFrame: RenderFrameState): void {
    if (!this.worldStatic) return;

    const era = this.getArchitectureEra(renderFrame.date.year);
    let hash = `${era}#`;
    for (const locId of this.worldStatic.locationOrder) {
      const s = renderFrame.locations[locId];
      if (!s) continue;
      const popTier = s.totalPopulation > 65000 ? 3 : s.totalPopulation > 22000 ? 2 : s.totalPopulation > 6000 ? 1 : 0;
      hash += `${s.fortLevel}${s.hasCastle ? 1 : 0}${s.hasTown ? 1 : 0}${s.hasCathedral ? 1 : 0}${s.hasPort ? 1 : 0}${s.hasWindmill ? 1 : 0}${s.hasLaunchpad ? 1 : 0}${s.isCapital ? 1 : 0}${s.isMarketCenter ? 1 : 0}${popTier}${s.ownerId ?? ''}|`;
    }

    if (hash === this.lastBuildingsHash) return;
    this.lastBuildingsHash = hash;
    this.rebuildDynamicBuildings(renderFrame, era);
  }

  private rebuildDynamicBuildings(renderFrame: RenderFrameState, era: ArchitectureEra): void {
    this.clearGroup(this.dynamicBuildingsGroup);
    this.windmillBladesMesh = null;
    this.animatedWindmills = [];
    this.castleFlagsMesh = null;
    this.animatedFlags = [];

    if (!this.worldStatic) return;

    const cottages: Array<{ x: number; y: number; z: number; scale: number; rotY: number; isCapital: boolean }> = [];
    const castles: Array<{ x: number; y: number; z: number; scale: number; color: string }> = [];
    const windmills: Array<{ x: number; y: number; z: number; rotY: number; phase: number }> = [];
    const cathedrals: Array<{ x: number; y: number; z: number; scale: number }> = [];
    const lighthouses: Array<{ x: number; y: number; z: number; rotY: number }> = [];
    const marketTents: Array<{ x: number; y: number; z: number; rotY: number }> = [];
    const factories: Array<{ x: number; y: number; z: number; scale: number; rotY: number }> = [];
    const modernSkylines: Array<{ x: number; y: number; z: number; scale: number; rotY: number; isCapital: boolean }> = [];
    const modernBases: Array<{ x: number; y: number; z: number; scale: number; color: string }> = [];
    const airports: Array<{ x: number; y: number; z: number; rotY: number }> = [];
    const arcologies: Array<{ x: number; y: number; z: number; scale: number; rotY: number }> = [];
    const launchpads: Array<{ x: number; y: number; z: number; scale: number }> = [];

    for (const locId of this.worldStatic.locationOrder) {
      const loc: LocationStatic | undefined = this.worldStatic.locations[locId];
      const state: RenderLocationState | undefined = renderFrame.locations[locId];
      if (!loc || loc.isSea || !state || !state.ownerId) continue;

      const topY = getLandTopY(loc);
      const [cx, cz] = loc.centroid;
      const seed = hashString(locId + '_bldg');
      const rng = createRng(seed);
      const ownerColor = renderFrame.countryColors[state.ownerId] || '#e0584f';
      const pop = state.totalPopulation;

      // 1. Era-Clean Defense Structures: Medieval Castles (<1914) vs Modern Military Bases / Radar Bunkers (>=1914)!
      const isPearlHarbor = Boolean(
        (state.landmarkName ?? loc.landmarkName ?? '').toLowerCase().includes('pearl harbor')
      );
      if (state.fortLevel > 0 || state.hasCastle || isPearlHarbor) {
        const fortScale = 0.72 + Math.min(3, Math.max(1, state.fortLevel)) * 0.14;
        if (era === 'modern' || era === 'futuristic') {
          modernBases.push({
            x: cx + (state.isCapital ? -0.4 : 0),
            y: topY,
            z: cz + (state.isCapital ? -0.22 : 0),
            scale: isPearlHarbor ? 1.25 : fortScale,
            color: ownerColor,
          });
        } else {
          castles.push({
            x: cx + (state.isCapital ? -0.45 : 0),
            y: topY,
            z: cz + (state.isCapital ? -0.25 : 0),
            scale: fortScale,
            color: ownerColor,
          });
        }
      }

      // 2. Era-Evolving Settlements!
      if (era === 'futuristic' && (state.isCapital || state.hasTown || pop > 35000)) {
        // 2040+ Gleaming futuristic arcology towers with glowing cyan sky-rings!
        const tileArea = Math.abs(polygonSignedArea(loc.polygon));
        const towerCount = tileArea < 8 ? 1 : state.isCapital ? 2 : 1;
        for (let t = 0; t < towerCount; t++) {
          const angle = (t / towerCount) * Math.PI * 2 + rng() * 0.5;
          const dist = t === 0 ? 0.12 : 0.42;
          arcologies.push({
            x: cx + Math.cos(angle) * dist,
            y: topY,
            z: cz + Math.sin(angle) * dist,
            scale: t === 0 && state.isCapital ? 1.15 : 0.8 + rng() * 0.25,
            rotY: rng() * Math.PI * 2,
          });
        }
        // Future era extra orbital launchpads on major capitals (unless already hasLaunchpad)
        if ((state.isCapital || state.isMarketCenter) && !(state.hasLaunchpad || loc.hasLaunchpad)) {
          launchpads.push({
            x: cx + 0.55,
            y: topY,
            z: cz - 0.34,
            scale: state.isCapital ? 1.0 : 0.85,
          });
        }
      } else if (era === 'modern' && (state.isCapital || loc.isMajorCity || state.hasTown || pop > 45000)) {
        // 1914–2039 (Modern Era): Sleek, compact, grounded slate-blue & silver glass skyline cluster!
        // ZERO medieval cottages or castles! Capped to 1 tight cluster per tile so 170+ country borders stay crisp!
        const tileArea = Math.abs(polygonSignedArea(loc.polygon));
        const compactScale = tileArea < 6 ? 0.65 : state.isCapital || loc.isMajorCity ? 0.96 : 0.75;
        modernSkylines.push({
          x: cx + (state.hasCastle || state.fortLevel > 0 ? 0.32 : 0.08),
          y: topY,
          z: cz - 0.12,
          scale: compactScale,
          rotY: rng() * Math.PI * 2,
          isCapital: state.isCapital,
        });
        if (renderFrame.date.year >= 1950 && (state.isCapital || state.isMarketCenter) && tileArea > 5) {
          airports.push({
            x: cx - 0.38,
            y: topY,
            z: cz + 0.36,
            rotY: rng() * Math.PI,
          });
        }
      } else if (era === 'industrial' && (state.isCapital || state.hasTown || pop > 25000)) {
        // Red-brick Industrial Factories with twin smokestacks + cozy towns
        factories.push({
          x: cx + 0.46,
          y: topY,
          z: cz - 0.3,
          scale: state.isCapital ? 1.1 : 0.88,
          rotY: rng() * Math.PI * 2,
        });
        const houseCount = state.isCapital ? 3 : 2;
        for (let h = 0; h < houseCount; h++) {
          const angle = (h / houseCount) * Math.PI * 2 + 0.8;
          cottages.push({
            x: cx + Math.cos(angle) * 0.42,
            y: topY,
            z: cz + Math.sin(angle) * 0.42,
            scale: 0.82 + rng() * 0.26,
            rotY: rng() * Math.PI * 2,
            isCapital: h === 0 && state.isCapital,
          });
        }
      } else {
        // Medieval / Early Modern cozy red-roofed cottages
        let houseCount = 0;
        if (state.isCapital) houseCount = 3;
        else if (state.hasTown || pop > 45000) houseCount = 2;
        else if (pop > 12000) houseCount = 1;

        for (let h = 0; h < houseCount; h++) {
          const angle = (h / Math.max(1, houseCount)) * Math.PI * 2 + rng() * 0.6;
          const dist = h === 0 && !state.hasCastle && state.fortLevel === 0 ? 0.12 : 0.4 + rng() * 0.3;
          cottages.push({
            x: cx + Math.cos(angle) * dist,
            y: topY,
            z: cz + Math.sin(angle) * dist,
            scale: h === 0 && state.isCapital ? 1.15 : 0.78 + rng() * 0.3,
            rotY: rng() * Math.PI * 2,
            isCapital: h === 0 && state.isCapital,
          });
        }
      }

      // 3. Cute Rotating Windmills (medieval/industrial only)
      if (
        (era === 'medieval' || era === 'industrial') &&
        (state.hasWindmill || (loc.terrain === 'farmlands' && pop > 24000 && rng() < 0.45))
      ) {
        windmills.push({
          x: cx + 0.55,
          y: topY,
          z: cz - 0.38,
          rotY: rng() * Math.PI * 2,
          phase: rng() * Math.PI * 2,
        });
      }

      // 4. Cathedrals / Landmarks
      if (era === 'medieval' && (state.hasCathedral || (state.isCapital && pop > 35000))) {
        cathedrals.push({
          x: cx + 0.35,
          y: topY,
          z: cz + 0.32,
          scale: state.isCapital ? 1.05 : 0.85,
        });
      }

      // 5. Coastal Ports & Lighthouses / INDOPACOM Naval Piers
      if (loc.isCoastal && (state.hasPort || loc.naturalHarbor >= 72 || state.isMarketCenter || isPearlHarbor)) {
        const edgePt = loc.polygon[Math.floor(rng() * loc.polygon.length)] ?? loc.centroid;
        const lx = THREE.MathUtils.lerp(cx, edgePt[0], 0.56);
        const lz = THREE.MathUtils.lerp(cz, edgePt[1], 0.56);
        lighthouses.push({
          x: lx,
          y: topY,
          z: lz,
          rotY: Math.atan2(edgePt[0] - cx, edgePt[1] - cz),
        });
      }

      // 6. Colorful Market Center Pavilions (pre-1914 only; modern uses skylines & airports!)
      if (era !== 'modern' && era !== 'futuristic' && state.isMarketCenter) {
        marketTents.push({
          x: cx - 0.42,
          y: topY,
          z: cz + 0.45,
          rotY: rng() * Math.PI,
        });
      }

      // 7. Starbase (Mechazilla Catch-Tower) & Space Launchpads
      if (state.hasLaunchpad || loc.hasLaunchpad) {
        const isStarbase = Boolean(
          (state.landmarkName ?? loc.landmarkName ?? '').toLowerCase().includes('starbase')
        );
        launchpads.push({
          x: cx + (isStarbase ? 0.35 : 0.56),
          y: topY,
          z: cz + (isStarbase ? 0.32 : -0.34),
          scale: isStarbase ? 1.38 : 1.05,
        });
      }
    }

    // --- Instantiate Cottages ---
    if (cottages.length > 0) {
      const bodyGeo = new THREE.BoxGeometry(0.32, 0.24, 0.28);
      bodyGeo.translate(0, 0.12, 0);
      const roofGeo = new THREE.ConeGeometry(0.28, 0.24, 4);
      roofGeo.rotateY(Math.PI / 4);
      roofGeo.translate(0, 0.35, 0);

      const bodyInst = new THREE.InstancedMesh(bodyGeo, this.wallMat, cottages.length);
      const roofInst = new THREE.InstancedMesh(roofGeo, this.cottageRoofMat, cottages.length);
      bodyInst.castShadow = true;
      roofInst.castShadow = true;

      const capitals = cottages.filter((c) => c.isCapital);
      const crownGeo = new THREE.ConeGeometry(0.12, 0.36, 6);
      crownGeo.translate(0, 0.56, 0);
      const crownInst =
        capitals.length > 0
          ? new THREE.InstancedMesh(crownGeo, this.capitalGoldMat, capitals.length)
          : null;

      let capIdx = 0;
      for (let i = 0; i < cottages.length; i++) {
        const c = cottages[i];
        this.dummy.position.set(c.x, c.y, c.z);
        this.dummy.rotation.set(0, c.rotY, 0);
        this.dummy.scale.setScalar(c.scale);
        this.dummy.updateMatrix();
        bodyInst.setMatrixAt(i, this.dummy.matrix);
        roofInst.setMatrixAt(i, this.dummy.matrix);
        if (c.isCapital && crownInst) {
          crownInst.setMatrixAt(capIdx++, this.dummy.matrix);
        }
      }
      bodyInst.instanceMatrix.needsUpdate = true;
      roofInst.instanceMatrix.needsUpdate = true;
      this.dynamicBuildingsGroup.add(bodyInst, roofInst);
      if (crownInst) {
        crownInst.instanceMatrix.needsUpdate = true;
        this.dynamicBuildingsGroup.add(crownInst);
      } else {
        crownGeo.dispose();
      }
    }

    // --- Instantiate Castles / Bastions + Fluttering Pennant Flags ---
    if (castles.length > 0) {
      const keepGeo = new THREE.BoxGeometry(0.52, 0.44, 0.52);
      keepGeo.translate(0, 0.22, 0);
      const towerGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.62, 8);
      towerGeo.translate(0.22, 0.31, 0.22);
      const towerCapGeo = new THREE.ConeGeometry(0.18, 0.24, 8);
      towerCapGeo.translate(0.22, 0.74, 0.22);
      const poleGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.52, 5);
      poleGeo.translate(0, 0.68, 0);
      const flagGeo = new THREE.PlaneGeometry(0.32, 0.16);
      flagGeo.translate(0.16, 0, 0);

      const stoneMat = era === 'medieval' ? this.castleStoneMat : this.steelBastionMat;
      const capMat = era === 'futuristic' ? this.neonCyanMat : this.cottageRoofMat;
      const keepInst = new THREE.InstancedMesh(keepGeo, stoneMat, castles.length);
      const towerInst = new THREE.InstancedMesh(towerGeo, stoneMat, castles.length);
      const capInst = new THREE.InstancedMesh(towerCapGeo, capMat, castles.length);
      const poleInst = new THREE.InstancedMesh(poleGeo, this.trunkMat, castles.length);
      const flagInst = new THREE.InstancedMesh(flagGeo, this.flagMat, castles.length);
      keepInst.castShadow = true;
      towerInst.castShadow = true;

      for (let i = 0; i < castles.length; i++) {
        const c = castles[i];
        this.dummy.position.set(c.x, c.y, c.z);
        this.dummy.rotation.set(0, (i * 0.7) % (Math.PI * 2), 0);
        this.dummy.scale.setScalar(c.scale);
        this.dummy.updateMatrix();
        keepInst.setMatrixAt(i, this.dummy.matrix);
        towerInst.setMatrixAt(i, this.dummy.matrix);
        capInst.setMatrixAt(i, this.dummy.matrix);
        poleInst.setMatrixAt(i, this.dummy.matrix);

        const col = new THREE.Color(c.color);
        flagInst.setColorAt(i, col);
        this.animatedFlags.push({
          x: c.x,
          y: c.y + 0.85 * c.scale,
          z: c.z,
          color: col,
          phase: i * 1.1,
        });
      }
      keepInst.instanceMatrix.needsUpdate = true;
      towerInst.instanceMatrix.needsUpdate = true;
      capInst.instanceMatrix.needsUpdate = true;
      poleInst.instanceMatrix.needsUpdate = true;
      if (flagInst.instanceColor) flagInst.instanceColor.needsUpdate = true;

      this.castleFlagsMesh = flagInst;
      this.dynamicBuildingsGroup.add(keepInst, towerInst, capInst, poleInst, flagInst);
    }

    // --- Instantiate Industrial Red-Brick Factories (1850–1994) ---
    if (factories.length > 0) {
      const hallGeo = new THREE.BoxGeometry(0.56, 0.34, 0.38);
      hallGeo.translate(0, 0.17, 0);
      const stack1 = new THREE.CylinderGeometry(0.055, 0.08, 0.68, 7);
      stack1.translate(-0.14, 0.44, -0.06);
      const stack2 = new THREE.CylinderGeometry(0.055, 0.08, 0.56, 7);
      stack2.translate(0.14, 0.38, -0.06);

      const hallInst = new THREE.InstancedMesh(hallGeo, this.brickFactoryMat, factories.length);
      const stack1Inst = new THREE.InstancedMesh(stack1, this.smokestackMat, factories.length);
      const stack2Inst = new THREE.InstancedMesh(stack2, this.smokestackMat, factories.length);
      hallInst.castShadow = true;

      for (let i = 0; i < factories.length; i++) {
        const f = factories[i];
        this.dummy.position.set(f.x, f.y, f.z);
        this.dummy.rotation.set(0, f.rotY, 0);
        this.dummy.scale.setScalar(f.scale);
        this.dummy.updateMatrix();
        hallInst.setMatrixAt(i, this.dummy.matrix);
        stack1Inst.setMatrixAt(i, this.dummy.matrix);
        stack2Inst.setMatrixAt(i, this.dummy.matrix);
      }
      hallInst.instanceMatrix.needsUpdate = true;
      stack1Inst.instanceMatrix.needsUpdate = true;
      stack2Inst.instanceMatrix.needsUpdate = true;
      this.dynamicBuildingsGroup.add(hallInst, stack1Inst, stack2Inst);
    }

    // --- Instantiate Modern Military Bases / Radar Outposts (1914+, zero medieval castles!) ---
    if (modernBases.length > 0) {
      const bunkerGeo = new THREE.BoxGeometry(0.46, 0.22, 0.42);
      bunkerGeo.translate(0, 0.11, 0);
      const domeGeo = new THREE.SphereGeometry(0.14, 10, 8);
      domeGeo.translate(0.14, 0.28, 0.08);
      const poleGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.44, 5);
      poleGeo.translate(-0.14, 0.42, -0.08);
      const flagGeo = new THREE.PlaneGeometry(0.28, 0.15);
      flagGeo.translate(0.14, 0, 0);

      const bunkerInst = new THREE.InstancedMesh(bunkerGeo, this.modernBunkerMat, modernBases.length);
      const domeInst = new THREE.InstancedMesh(domeGeo, this.radarDomeMat, modernBases.length);
      const poleInst = new THREE.InstancedMesh(poleGeo, this.steelBastionMat, modernBases.length);
      const flagInst = new THREE.InstancedMesh(flagGeo, this.flagMat, modernBases.length);
      bunkerInst.castShadow = true;

      for (let i = 0; i < modernBases.length; i++) {
        const b = modernBases[i];
        this.dummy.position.set(b.x, b.y, b.z);
        this.dummy.rotation.set(0, (i * 0.8) % (Math.PI * 2), 0);
        this.dummy.scale.setScalar(b.scale);
        this.dummy.updateMatrix();
        bunkerInst.setMatrixAt(i, this.dummy.matrix);
        domeInst.setMatrixAt(i, this.dummy.matrix);
        poleInst.setMatrixAt(i, this.dummy.matrix);

        const col = new THREE.Color(b.color);
        flagInst.setColorAt(i, col);
        this.animatedFlags.push({
          x: b.x - 0.14 * b.scale,
          y: b.y + 0.56 * b.scale,
          z: b.z - 0.08 * b.scale,
          color: col,
          phase: i * 1.1,
        });
      }
      bunkerInst.instanceMatrix.needsUpdate = true;
      domeInst.instanceMatrix.needsUpdate = true;
      poleInst.instanceMatrix.needsUpdate = true;
      if (flagInst.instanceColor) flagInst.instanceColor.needsUpdate = true;
      this.castleFlagsMesh = flagInst;
      this.dynamicBuildingsGroup.add(bunkerInst, domeInst, poleInst, flagInst);
    }

    // --- Instantiate Modern Airports / Control Towers (1950+) ---
    if (airports.length > 0) {
      const stripGeo = new THREE.BoxGeometry(0.14, 0.03, 0.58);
      stripGeo.translate(0, 0.018, 0);
      const towerGeo = new THREE.CylinderGeometry(0.06, 0.04, 0.34, 7);
      towerGeo.translate(0.16, 0.17, 0);

      const stripInst = new THREE.InstancedMesh(stripGeo, this.runwayMat, airports.length);
      const towerInst = new THREE.InstancedMesh(towerGeo, this.radarDomeMat, airports.length);
      for (let i = 0; i < airports.length; i++) {
        const a = airports[i];
        this.dummy.position.set(a.x, a.y, a.z);
        this.dummy.rotation.set(0, a.rotY, 0);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        stripInst.setMatrixAt(i, this.dummy.matrix);
        towerInst.setMatrixAt(i, this.dummy.matrix);
      }
      stripInst.instanceMatrix.needsUpdate = true;
      towerInst.instanceMatrix.needsUpdate = true;
      this.dynamicBuildingsGroup.add(stripInst, towerInst);
    }

    // --- Instantiate Modern 2026 Compact Slate-Blue Glass Skylines (1914–2039) ---
    if (modernSkylines.length > 0) {
      const mainTowerGeo = new THREE.BoxGeometry(0.22, 0.62, 0.22);
      mainTowerGeo.translate(0, 0.31, 0);
      const sideTowerGeo = new THREE.BoxGeometry(0.18, 0.4, 0.18);
      sideTowerGeo.translate(0.18, 0.2, 0.1);
      const roofCapGeo = new THREE.BoxGeometry(0.24, 0.05, 0.24);
      roofCapGeo.translate(0, 0.63, 0);
      const antennaGeo = new THREE.CylinderGeometry(0.012, 0.016, 0.22, 5);
      antennaGeo.translate(0, 0.74, 0);

      const mainInst = new THREE.InstancedMesh(mainTowerGeo, this.modernGlassMat, modernSkylines.length);
      const sideInst = new THREE.InstancedMesh(sideTowerGeo, this.modernTrimMat, modernSkylines.length);
      const roofInst = new THREE.InstancedMesh(roofCapGeo, this.modernTrimMat, modernSkylines.length);
      const caps = modernSkylines.filter((m) => m.isCapital);
      const antInst =
        caps.length > 0
          ? new THREE.InstancedMesh(antennaGeo, this.capitalGoldMat, caps.length)
          : null;
      mainInst.castShadow = true;

      let capIdx = 0;
      for (let i = 0; i < modernSkylines.length; i++) {
        const m = modernSkylines[i];
        this.dummy.position.set(m.x, m.y, m.z);
        this.dummy.rotation.set(0, m.rotY, 0);
        this.dummy.scale.setScalar(m.scale);
        this.dummy.updateMatrix();
        mainInst.setMatrixAt(i, this.dummy.matrix);
        sideInst.setMatrixAt(i, this.dummy.matrix);
        roofInst.setMatrixAt(i, this.dummy.matrix);
        if (m.isCapital && antInst) {
          antInst.setMatrixAt(capIdx++, this.dummy.matrix);
        }
      }
      mainInst.instanceMatrix.needsUpdate = true;
      sideInst.instanceMatrix.needsUpdate = true;
      roofInst.instanceMatrix.needsUpdate = true;
      this.dynamicBuildingsGroup.add(mainInst, sideInst, roofInst);
      if (antInst) {
        antInst.instanceMatrix.needsUpdate = true;
        this.dynamicBuildingsGroup.add(antInst);
      } else {
        antennaGeo.dispose();
      }
    }

    // --- Instantiate Futuristic Arcology Towers (2040+) ---
    if (arcologies.length > 0) {
      const spireGeo = new THREE.CylinderGeometry(0.11, 0.22, 0.92, 8);
      spireGeo.translate(0, 0.46, 0);
      const ringGeo = new THREE.TorusGeometry(0.24, 0.032, 6, 14);
      ringGeo.rotateX(Math.PI / 2);
      ringGeo.translate(0, 0.62, 0);

      const spireInst = new THREE.InstancedMesh(spireGeo, this.arcologyWallMat, arcologies.length);
      const ringInst = new THREE.InstancedMesh(ringGeo, this.neonCyanMat, arcologies.length);
      spireInst.castShadow = true;

      for (let i = 0; i < arcologies.length; i++) {
        const a = arcologies[i];
        this.dummy.position.set(a.x, a.y, a.z);
        this.dummy.rotation.set(0, a.rotY, 0);
        this.dummy.scale.setScalar(a.scale);
        this.dummy.updateMatrix();
        spireInst.setMatrixAt(i, this.dummy.matrix);
        ringInst.setMatrixAt(i, this.dummy.matrix);
      }
      spireInst.instanceMatrix.needsUpdate = true;
      ringInst.instanceMatrix.needsUpdate = true;
      this.dynamicBuildingsGroup.add(spireInst, ringInst);
    }

    // --- Instantiate Starbase Mechazilla Catch-Towers & Orbital Launchpads ---
    if (launchpads.length > 0) {
      const padGeo = new THREE.CylinderGeometry(0.4, 0.44, 0.1, 10);
      padGeo.translate(0, 0.05, 0);
      const gantryGeo = new THREE.BoxGeometry(0.14, 0.96, 0.14);
      gantryGeo.translate(-0.2, 0.5, 0);
      const chopsticksGeo = new THREE.BoxGeometry(0.32, 0.06, 0.24);
      chopsticksGeo.translate(-0.04, 0.78, 0);
      const rocketBodyGeo = new THREE.CylinderGeometry(0.085, 0.11, 0.7, 10);
      rocketBodyGeo.translate(0.1, 0.42, 0);
      const rocketNoseGeo = new THREE.ConeGeometry(0.085, 0.25, 10);
      rocketNoseGeo.translate(0.1, 0.89, 0);
      const glowRingGeo = new THREE.TorusGeometry(0.36, 0.03, 6, 16);
      glowRingGeo.rotateX(Math.PI / 2);
      glowRingGeo.translate(0, 0.12, 0);

      const padInst = new THREE.InstancedMesh(padGeo, this.steelBastionMat, launchpads.length);
      const gantryInst = new THREE.InstancedMesh(gantryGeo, this.towerGantryMat, launchpads.length);
      const chopInst = new THREE.InstancedMesh(chopsticksGeo, this.towerGantryMat, launchpads.length);
      const bodyInst = new THREE.InstancedMesh(rocketBodyGeo, this.rocketChromeMat, launchpads.length);
      const noseInst = new THREE.InstancedMesh(rocketNoseGeo, this.rocketNoseMat, launchpads.length);
      const glowInst = new THREE.InstancedMesh(glowRingGeo, this.neonCyanMat, launchpads.length);
      bodyInst.castShadow = true;
      gantryInst.castShadow = true;

      for (let i = 0; i < launchpads.length; i++) {
        const lp = launchpads[i];
        this.dummy.position.set(lp.x, lp.y, lp.z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.setScalar(lp.scale);
        this.dummy.updateMatrix();
        padInst.setMatrixAt(i, this.dummy.matrix);
        gantryInst.setMatrixAt(i, this.dummy.matrix);
        chopInst.setMatrixAt(i, this.dummy.matrix);
        bodyInst.setMatrixAt(i, this.dummy.matrix);
        noseInst.setMatrixAt(i, this.dummy.matrix);
        glowInst.setMatrixAt(i, this.dummy.matrix);
      }
      padInst.instanceMatrix.needsUpdate = true;
      gantryInst.instanceMatrix.needsUpdate = true;
      chopInst.instanceMatrix.needsUpdate = true;
      bodyInst.instanceMatrix.needsUpdate = true;
      noseInst.instanceMatrix.needsUpdate = true;
      glowInst.instanceMatrix.needsUpdate = true;
      this.dynamicBuildingsGroup.add(padInst, gantryInst, chopInst, bodyInst, noseInst, glowInst);
    }

    // --- Instantiate Rotating Windmills ---
    if (windmills.length > 0) {
      const bodyGeo = new THREE.CylinderGeometry(0.14, 0.22, 0.56, 8);
      bodyGeo.translate(0, 0.28, 0);
      const capGeo = new THREE.ConeGeometry(0.18, 0.22, 8);
      capGeo.translate(0, 0.66, 0);

      const bladeGeo = new THREE.BoxGeometry(0.56, 0.09, 0.03);
      const bladeGeo2 = new THREE.BoxGeometry(0.09, 0.56, 0.03);
      const combinedBlades = this.mergeSimpleBoxes([bladeGeo, bladeGeo2]);
      bladeGeo.dispose();
      bladeGeo2.dispose();

      const bodyInst = new THREE.InstancedMesh(bodyGeo, this.wallMat, windmills.length);
      const capInst = new THREE.InstancedMesh(capGeo, this.cottageRoofMat, windmills.length);
      const bladeInst = new THREE.InstancedMesh(combinedBlades, this.windmillBladeMat, windmills.length);
      bodyInst.castShadow = true;

      for (let i = 0; i < windmills.length; i++) {
        const w = windmills[i];
        this.dummy.position.set(w.x, w.y, w.z);
        this.dummy.rotation.set(0, w.rotY, 0);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        bodyInst.setMatrixAt(i, this.dummy.matrix);
        capInst.setMatrixAt(i, this.dummy.matrix);

        this.animatedWindmills.push({
          x: w.x + Math.sin(w.rotY) * 0.2,
          y: w.y + 0.48,
          z: w.z + Math.cos(w.rotY) * 0.2,
          rotY: w.rotY,
          phase: w.phase,
        });
      }
      bodyInst.instanceMatrix.needsUpdate = true;
      capInst.instanceMatrix.needsUpdate = true;

      this.windmillBladesMesh = bladeInst;
      this.dynamicBuildingsGroup.add(bodyInst, capInst, bladeInst);
    }

    // --- Instantiate Cathedrals ---
    if (cathedrals.length > 0) {
      const naveGeo = new THREE.BoxGeometry(0.36, 0.34, 0.54);
      naveGeo.translate(0, 0.17, 0);
      const spireGeo = new THREE.ConeGeometry(0.16, 0.65, 6);
      spireGeo.translate(0, 0.64, -0.12);

      const naveInst = new THREE.InstancedMesh(naveGeo, this.wallMat, cathedrals.length);
      const spireInst = new THREE.InstancedMesh(spireGeo, this.cathedralRoofMat, cathedrals.length);
      naveInst.castShadow = true;
      spireInst.castShadow = true;

      for (let i = 0; i < cathedrals.length; i++) {
        const c = cathedrals[i];
        this.dummy.position.set(c.x, c.y, c.z);
        this.dummy.rotation.set(0, (i * 1.3) % (Math.PI * 2), 0);
        this.dummy.scale.setScalar(c.scale);
        this.dummy.updateMatrix();
        naveInst.setMatrixAt(i, this.dummy.matrix);
        spireInst.setMatrixAt(i, this.dummy.matrix);
      }
      naveInst.instanceMatrix.needsUpdate = true;
      spireInst.instanceMatrix.needsUpdate = true;
      this.dynamicBuildingsGroup.add(naveInst, spireInst);
    }

    // --- Instantiate Coastal Lighthouses + Tiny Wooden Piers ---
    if (lighthouses.length > 0) {
      const towerWhiteGeo = new THREE.CylinderGeometry(0.1, 0.16, 0.62, 8);
      towerWhiteGeo.translate(0, 0.31, 0);
      const stripeRedGeo = new THREE.CylinderGeometry(0.125, 0.145, 0.18, 8);
      stripeRedGeo.translate(0, 0.32, 0);
      const capRedGeo = new THREE.ConeGeometry(0.14, 0.18, 8);
      capRedGeo.translate(0, 0.78, 0);
      const lanternGeo = new THREE.SphereGeometry(0.085, 8, 6);
      lanternGeo.translate(0, 0.66, 0);
      const pierGeo = new THREE.BoxGeometry(0.18, 0.08, 0.52);
      pierGeo.translate(0, 0.04, 0.34);

      const towerInst = new THREE.InstancedMesh(towerWhiteGeo, this.wallMat, lighthouses.length);
      const stripeInst = new THREE.InstancedMesh(stripeRedGeo, this.lighthouseRedMat, lighthouses.length);
      const capInst = new THREE.InstancedMesh(capRedGeo, this.lighthouseRedMat, lighthouses.length);
      const lanternInst = new THREE.InstancedMesh(lanternGeo, this.lighthouseGlowMat, lighthouses.length);
      const pierInst = new THREE.InstancedMesh(pierGeo, this.pierWoodMat, lighthouses.length);
      towerInst.castShadow = true;

      for (let i = 0; i < lighthouses.length; i++) {
        const l = lighthouses[i];
        this.dummy.position.set(l.x, l.y, l.z);
        this.dummy.rotation.set(0, l.rotY, 0);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        towerInst.setMatrixAt(i, this.dummy.matrix);
        stripeInst.setMatrixAt(i, this.dummy.matrix);
        capInst.setMatrixAt(i, this.dummy.matrix);
        lanternInst.setMatrixAt(i, this.dummy.matrix);
        pierInst.setMatrixAt(i, this.dummy.matrix);
      }
      towerInst.instanceMatrix.needsUpdate = true;
      stripeInst.instanceMatrix.needsUpdate = true;
      capInst.instanceMatrix.needsUpdate = true;
      lanternInst.instanceMatrix.needsUpdate = true;
      pierInst.instanceMatrix.needsUpdate = true;
      this.dynamicBuildingsGroup.add(towerInst, stripeInst, capInst, lanternInst, pierInst);
    }

    // --- Instantiate Market Pavilions ---
    if (marketTents.length > 0) {
      const baseGeo = new THREE.BoxGeometry(0.42, 0.16, 0.34);
      baseGeo.translate(0, 0.08, 0);
      const canopyGeo = new THREE.ConeGeometry(0.36, 0.26, 4);
      canopyGeo.rotateY(Math.PI / 4);
      canopyGeo.translate(0, 0.32, 0);

      const baseInst = new THREE.InstancedMesh(baseGeo, this.wallMat, marketTents.length);
      const canopyInst = new THREE.InstancedMesh(canopyGeo, this.marketAwningMat, marketTents.length);
      canopyInst.castShadow = true;

      for (let i = 0; i < marketTents.length; i++) {
        const t = marketTents[i];
        this.dummy.position.set(t.x, t.y, t.z);
        this.dummy.rotation.set(0, t.rotY, 0);
        this.dummy.scale.setScalar(1.05);
        this.dummy.updateMatrix();
        baseInst.setMatrixAt(i, this.dummy.matrix);
        canopyInst.setMatrixAt(i, this.dummy.matrix);
      }
      baseInst.instanceMatrix.needsUpdate = true;
      canopyInst.instanceMatrix.needsUpdate = true;
      this.dynamicBuildingsGroup.add(baseInst, canopyInst);
    }
  }

  private mergeSimpleBoxes(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];
    let vertOffset = 0;

    for (const g of geos) {
      const pos = g.attributes.position;
      const norm = g.attributes.normal;
      for (let i = 0; i < pos.count; i++) {
        positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
        normals.push(norm.getX(i), norm.getY(i), norm.getZ(i));
      }
      const idx = g.index;
      if (idx) {
        for (let i = 0; i < idx.count; i++) {
          indices.push(idx.getX(i) + vertOffset);
        }
      }
      vertOffset += pos.count;
    }

    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    if (indices.length > 0) out.setIndex(indices);
    return out;
  }

  public update(elapsed: number): void {
    if (!this.group.visible) return;

    if (this.windmillBladesMesh && this.animatedWindmills.length > 0) {
      for (let i = 0; i < this.animatedWindmills.length; i++) {
        const w = this.animatedWindmills[i];
        this.dummy.position.set(w.x, w.y, w.z);
        this.dummy.rotation.set(0, w.rotY, elapsed * 1.85 + w.phase);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        this.windmillBladesMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.windmillBladesMesh.instanceMatrix.needsUpdate = true;
    }

    if (this.castleFlagsMesh && this.animatedFlags.length > 0) {
      for (let i = 0; i < this.animatedFlags.length; i++) {
        const f = this.animatedFlags[i];
        this.dummy.position.set(f.x, f.y, f.z);
        this.dummy.rotation.set(0, Math.sin(elapsed * 4.2 + f.phase) * 0.35 + 0.3, 0);
        this.dummy.scale.set(1 + Math.sin(elapsed * 5.1 + f.phase) * 0.08, 1, 1);
        this.dummy.updateMatrix();
        this.castleFlagsMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.castleFlagsMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private clearGroup(grp: THREE.Group): void {
    while (grp.children.length > 0) {
      const child = grp.children[0];
      grp.remove(child);
      if (child instanceof THREE.Mesh || child instanceof THREE.InstancedMesh) {
        child.geometry.dispose();
      }
    }
  }

  public dispose(): void {
    this.clearGroup(this.staticNatureGroup);
    this.clearGroup(this.dynamicBuildingsGroup);
    this.trunkMat.dispose();
    this.pineMat.dispose();
    this.foliageMat.dispose();
    this.mountainStoneMat.dispose();
    this.mountainSnowMat.dispose();
    this.hillKnollMat.dispose();
    this.wallMat.dispose();
    this.cottageRoofMat.dispose();
    this.capitalGoldMat.dispose();
    this.castleStoneMat.dispose();
    this.flagMat.dispose();
    this.windmillBladeMat.dispose();
    this.cathedralRoofMat.dispose();
    this.lighthouseRedMat.dispose();
    this.lighthouseGlowMat.dispose();
    this.pierWoodMat.dispose();
    this.marketAwningMat.dispose();
    this.brickFactoryMat.dispose();
    this.smokestackMat.dispose();
    this.steelBastionMat.dispose();
    this.modernGlassMat.dispose();
    this.modernTrimMat.dispose();
    this.modernBunkerMat.dispose();
    this.radarDomeMat.dispose();
    this.runwayMat.dispose();
    this.arcologyWallMat.dispose();
    this.neonCyanMat.dispose();
    this.rocketWhiteMat.dispose();
    this.rocketChromeMat.dispose();
    this.rocketNoseMat.dispose();
    this.towerGantryMat.dispose();
  }
}

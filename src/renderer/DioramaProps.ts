// ============================================================================
// DioramaProps — Instanced 3D Cute Storybook Props
// Lollipop pines, puffy seasonal deciduous trees, snow-capped mountain cones,
// cozy red-roofed cottages, crenellated castles with fluttering flags,
// rotating windmills, cathedrals, coastal lighthouses & market pavilions!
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
  samplePointsInPolygon,
} from './ToonMaterials';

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

  // Seasonal foliage references for instant smooth seasonal tinting
  private deciduousCrownMesh: THREE.InstancedMesh | null = null;
  private deciduousSecondaryMesh: THREE.InstancedMesh | null = null;
  private deciduousRecords: DeciduousRecord[] = [];
  private pineMesh: THREE.InstancedMesh | null = null;
  private pineBaseColors: THREE.Color[] = [];
  private pineZCoords: number[] = [];

  // Animated dynamic props (windmill blades & castle pennant flags)
  private windmillBladesMesh: THREE.InstancedMesh | null = null;
  private animatedWindmills: AnimatedWindmill[] = [];
  private castleFlagsMesh: THREE.InstancedMesh | null = null;
  private animatedFlags: AnimatedFlag[] = [];

  // Reusable math helpers
  private readonly dummy = new THREE.Object3D();
  private readonly tmpColor = new THREE.Color();
  private readonly snowColor = new THREE.Color('#eef6fa');

  // Shared materials (kept clean and disposed on teardown)
  private readonly trunkMat = createCuteToonMaterial('#7c5233');
  private readonly pineMat = createCuteToonMaterial('#ffffff');
  private readonly foliageMat = createCuteToonMaterial('#ffffff');
  private readonly mountainStoneMat = createCuteToonMaterial('#9e95a8');
  private readonly mountainSnowMat = createCuteToonMaterial('#f7fbff');
  private readonly hillKnollMat = createCuteToonMaterial('#8ec46c');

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

      const topY = getLandTopY(loc);
      const seed = hashString(locId);
      const rng = createRng(seed);

      // 1. Chunky cute snow-capped mountain cones
      if (loc.terrain === 'mountains' || loc.topography === 'mountains') {
        const count = 2 + Math.floor(rng() * 3);
        const pts = samplePointsInPolygon(loc.polygon, loc.centroid, count, seed + 11, 0.72, 0.95);
        for (const [px, pz] of pts) {
          // Avoid overlapping dead center where forts/towns sit
          if (Math.hypot(px - loc.centroid[0], pz - loc.centroid[1]) < 0.48) continue;
          mountains.push({
            x: px,
            y: topY,
            z: pz,
            scale: 0.72 + rng() * 0.55,
            rotY: rng() * Math.PI * 2,
          });
        }
      } else if (loc.terrain === 'hills' || loc.topography === 'hills') {
        const count = 2 + Math.floor(rng() * 2);
        const pts = samplePointsInPolygon(loc.polygon, loc.centroid, count, seed + 19, 0.72, 0.95);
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

      // 2. Lollipop Pine Trees & Puffy Deciduous Trees
      const isForest = loc.terrain === 'forest' || loc.vegetation === 'forest';
      const isWoods = loc.terrain === 'woods' || loc.vegetation === 'woods';
      const isSparseWood =
        !isForest &&
        !isWoods &&
        (loc.terrain === 'grasslands' || loc.terrain === 'hills' || loc.terrain === 'plains') &&
        rng() < 0.45;

      const treeCount = isForest ? 7 : isWoods ? 4 : isSparseWood ? 2 : 0;
      if (treeCount > 0) {
        const pts = samplePointsInPolygon(loc.polygon, loc.centroid, treeCount, seed + 37, 0.76, 0.58);
        const preferPine =
          loc.climate === 'subarctic' ||
          loc.climate === 'alpine' ||
          loc.climate === 'continental' ||
          loc.centroid[1] < -16;

        for (const [px, pz] of pts) {
          if (Math.hypot(px - loc.centroid[0], pz - loc.centroid[1]) < 0.52) continue;
          const variant = rng();
          if (preferPine ? rng() < 0.76 : rng() < 0.28) {
            pines.push({ x: px, y: topY, z: pz, scale: 0.75 + rng() * 0.48, variant });
          } else {
            deciduous.push({ x: px, y: topY, z: pz, scale: 0.72 + rng() * 0.45, variant });
          }
        }
      }
    }

    // Build InstancedMesh for Pine Trees (trunk + 2 stacked rounded cones)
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

    // Build InstancedMesh for Puffy Deciduous Trees (trunk + main puff + cute side puff)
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

    // Build InstancedMesh for Chunky Cute Snow-Capped Mountain Cones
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

    // Build InstancedMesh for Cozy Grassy Hills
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

    // Retint deciduous trees with spring blossoms / summer emerald / autumn orange / winter frost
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

    // Dust northern pine tips with snow in winter!
    if (this.pineMesh) {
      for (let i = 0; i < this.pineBaseColors.length; i++) {
        const col = this.tmpColor.copy(this.pineBaseColors[i]);
        if (season === 'winter') {
          const north = THREE.MathUtils.clamp((15 - this.pineZCoords[i]) / 55, 0.25, 0.85);
          col.lerp(this.snowColor, north * 0.72);
        }
        this.pineMesh.setColorAt(i, col);
      }
      if (this.pineMesh.instanceColor) {
        this.pineMesh.instanceColor.needsUpdate = true;
      }
    }

    // Seasonal hillock tint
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

  public syncBuildings(renderFrame: RenderFrameState): void {
    if (!this.worldStatic) return;

    // Build compact hash of building/fort/pop tiers so we only rebuild when buildings change
    let hash = '';
    for (const locId of this.worldStatic.locationOrder) {
      const s = renderFrame.locations[locId];
      if (!s) continue;
      const popTier = s.totalPopulation > 65000 ? 3 : s.totalPopulation > 22000 ? 2 : s.totalPopulation > 6000 ? 1 : 0;
      hash += `${s.fortLevel}${s.hasCastle ? 1 : 0}${s.hasTown ? 1 : 0}${s.hasCathedral ? 1 : 0}${s.hasPort ? 1 : 0}${s.hasWindmill ? 1 : 0}${s.isCapital ? 1 : 0}${s.isMarketCenter ? 1 : 0}${popTier}${s.ownerId ?? ''}|`;
    }

    if (hash === this.lastBuildingsHash) return;
    this.lastBuildingsHash = hash;
    this.rebuildDynamicBuildings(renderFrame);
  }

  private rebuildDynamicBuildings(renderFrame: RenderFrameState): void {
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

    for (const locId of this.worldStatic.locationOrder) {
      const loc: LocationStatic | undefined = this.worldStatic.locations[locId];
      const state: RenderLocationState | undefined = renderFrame.locations[locId];
      if (!loc || loc.isSea || !state) continue;

      const topY = getLandTopY(loc);
      const [cx, cz] = loc.centroid;
      const seed = hashString(locId + '_bldg');
      const rng = createRng(seed);
      const ownerColor = (state.ownerId && renderFrame.countryColors[state.ownerId]) || '#e0584f';

      // 1. Storybook Castles / Forts
      if (state.fortLevel > 0 || state.hasCastle) {
        const fortScale = 0.78 + Math.min(3, Math.max(1, state.fortLevel)) * 0.16;
        castles.push({
          x: cx + (state.isCapital ? -0.45 : 0),
          y: topY,
          z: cz + (state.isCapital ? -0.25 : 0),
          scale: fortScale,
          color: ownerColor,
        });
      }

      // 2. Cozy Red-Roofed Cottages / Towns scaled by Pop size
      const pop = state.totalPopulation;
      let houseCount = 0;
      if (state.isCapital) houseCount = 4;
      else if (state.hasTown || pop > 45000) houseCount = 3;
      else if (pop > 16000) houseCount = 2;
      else if (pop > 4500) houseCount = 1;

      for (let h = 0; h < houseCount; h++) {
        const angle = (h / Math.max(1, houseCount)) * Math.PI * 2 + rng() * 0.6;
        const dist = h === 0 && !state.hasCastle && state.fortLevel === 0 ? 0.12 : 0.42 + rng() * 0.35;
        cottages.push({
          x: cx + Math.cos(angle) * dist,
          y: topY,
          z: cz + Math.sin(angle) * dist,
          scale: (h === 0 && state.isCapital ? 1.15 : 0.75 + rng() * 0.32),
          rotY: rng() * Math.PI * 2,
          isCapital: h === 0 && state.isCapital,
        });
      }

      // 3. Cute Rotating Windmills (when built OR major farmlands)
      if (state.hasWindmill || (loc.terrain === 'farmlands' && pop > 20000 && rng() < 0.55)) {
        windmills.push({
          x: cx + 0.55,
          y: topY,
          z: cz - 0.38,
          rotY: rng() * Math.PI * 2,
          phase: rng() * Math.PI * 2,
        });
      }

      // 4. Cathedrals / Landmarks
      if (state.hasCathedral || (state.isCapital && pop > 35000)) {
        cathedrals.push({
          x: cx + 0.35,
          y: topY,
          z: cz + 0.32,
          scale: state.isCapital ? 1.05 : 0.85,
        });
      }

      // 5. Coastal Ports & Red-White Striped Lighthouses
      if (loc.isCoastal && (state.hasPort || loc.naturalHarbor >= 68 || state.isMarketCenter)) {
        // Place slightly toward the polygon edge (coastward)
        const edgePt = loc.polygon[Math.floor(rng() * loc.polygon.length)] ?? loc.centroid;
        const lx = THREE.MathUtils.lerp(cx, edgePt[0], 0.58);
        const lz = THREE.MathUtils.lerp(cz, edgePt[1], 0.58);
        lighthouses.push({
          x: lx,
          y: topY,
          z: lz,
          rotY: Math.atan2(edgePt[0] - cx, edgePt[1] - cz),
        });
      }

      // 6. Colorful Market Center Pavilions
      if (state.isMarketCenter) {
        marketTents.push({
          x: cx - 0.42,
          y: topY,
          z: cz + 0.45,
          rotY: rng() * Math.PI,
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

    // --- Instantiate Castles / Forts + Fluttering Pennant Flags ---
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

      const keepInst = new THREE.InstancedMesh(keepGeo, this.castleStoneMat, castles.length);
      const towerInst = new THREE.InstancedMesh(towerGeo, this.castleStoneMat, castles.length);
      const capInst = new THREE.InstancedMesh(towerCapGeo, this.cottageRoofMat, castles.length);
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

    // --- Instantiate Rotating Windmills ---
    if (windmills.length > 0) {
      const bodyGeo = new THREE.CylinderGeometry(0.14, 0.22, 0.56, 8);
      bodyGeo.translate(0, 0.28, 0);
      const capGeo = new THREE.ConeGeometry(0.18, 0.22, 8);
      capGeo.translate(0, 0.66, 0);

      // Cross-shaped 4-blade windmill sail
      const bladeGeo = new THREE.BoxGeometry(0.56, 0.09, 0.03);
      const bladeGeo2 = new THREE.BoxGeometry(0.09, 0.56, 0.03);
      // Combine two crossed boxes into one clean BufferGeometry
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
    // 1. Spin cute windmill sails gently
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

    // 2. Flutter castle pennant flags in the breeze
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
  }
}

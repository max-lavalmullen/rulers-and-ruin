// ============================================================================
// SpaceScene — Real Solar System (Sun -> Mercury..Pluto + Parent-Planet Moons
// + Asteroid Belt) & Tier 2 Fictional Nearby Star Cluster (with Lock Halo)!
// 100% WebGPU + WebGL2 compatible!
// ============================================================================

import * as THREE from 'three';
import type { RenderFrameState } from '../shared/protocol';
import type {
  CelestialBody,
  SingularityState,
  SpaceBattle,
  SpaceFleet,
} from '../shared/types';
import {
  createCuteToonMaterial,
  createRng,
  drawRoundedRect,
  formatCompactNumber,
  hashString,
} from './ToonMaterials';

interface BodyActor {
  id: string;
  body: CelestialBody;
  root: THREE.Group;
  planetMesh: THREE.Object3D;
  ownerHalo: THREE.Mesh;
  selectRing: THREE.Mesh;
  dysonGroup: THREE.Group;
  shipyardGroup: THREE.Group;
  agiGroup: THREE.Group;
  pickCollider: THREE.Mesh;
  labelSprite: THREE.Sprite;
  labelCanvas: HTMLCanvasElement;
  labelTex: THREE.CanvasTexture;
  lastLabelKey: string;
  basePos: THREE.Vector3;
}

interface FleetActor {
  id: string;
  root: THREE.Group;
  shipPivot: THREE.Group;
  selectRing: THREE.Mesh;
  pickCollider: THREE.Mesh;
  badgeSprite: THREE.Sprite;
  badgeCanvas: HTMLCanvasElement;
  badgeTex: THREE.CanvasTexture;
  lastBadgeKey: string;
  targetPos: THREE.Vector3;
  facingYaw: number;
  bobPhase: number;
}

interface SpaceBattleActor {
  id: string;
  root: THREE.Group;
  sparks: THREE.Mesh[];
  lasers: THREE.Mesh[];
  badgeSprite: THREE.Sprite;
  badgeCanvas: HTMLCanvasElement;
  badgeTex: THREE.CanvasTexture;
  lastKey: string;
}

interface HyperlanePulse {
  from: THREE.Vector3;
  to: THREE.Vector3;
  dot: THREE.Mesh;
  phase: number;
  speed: number;
  isInterstellar: boolean;
}

interface TwinkleStar {
  x: number;
  y: number;
  z: number;
  scale: number;
  phase: number;
}

export class SpaceScene {
  public readonly group = new THREE.Group();
  public readonly pickableBodyMeshes: THREE.Object3D[] = [];
  public readonly pickableFleetMeshes: THREE.Object3D[] = [];

  private readonly backdropGroup = new THREE.Group();
  private readonly orbitTrackGroup = new THREE.Group();
  private readonly hyperlaneGroup = new THREE.Group();
  private readonly bodiesGroup = new THREE.Group();
  private readonly fleetsGroup = new THREE.Group();
  private readonly battlesGroup = new THREE.Group();
  private readonly auraGroup = new THREE.Group();
  private readonly warpArrowGroup = new THREE.Group();

  private readonly bodies = new Map<string, BodyActor>();
  private readonly fleets = new Map<string, FleetActor>();
  private readonly battles = new Map<string, SpaceBattleActor>();
  private hyperlanePulses: HyperlanePulse[] = [];
  private lastHyperlaneHash = '';
  private lastOrbitHash = '';

  // Interstellar Tier 2 Lock Halo
  private tier2BarrierRing: THREE.Mesh | null = null;
  private tier2BarrierMat: THREE.MeshBasicMaterial;
  private interstellarUnlocked = false;

  // Twinkling starfield & glowing central Sun corona
  private starMesh: THREE.InstancedMesh | null = null;
  private stars: TwinkleStar[] = [];
  private backdropSunCore: THREE.Mesh | null = null;
  private sunCoronaA: THREE.Mesh | null = null;
  private sunCoronaB: THREE.Mesh | null = null;
  private auraRingA: THREE.Mesh | null = null;
  private auraRingB: THREE.Mesh | null = null;
  private auraMatA: THREE.MeshBasicMaterial;
  private auraMatB: THREE.MeshBasicMaterial;

  // Selection & warp arrow preview
  private selectedBodyId: string | null = null;
  private selectedFleetId: string | null = null;
  private warpDots: THREE.Mesh[] = [];
  private warpCurve: THREE.QuadraticBezierCurve3 | null = null;

  // Reusable math & shared materials
  private readonly dummy = new THREE.Object3D();
  private readonly haloGeo = new THREE.RingGeometry(1.15, 1.42, 28);
  private readonly selectRingGeo = new THREE.RingGeometry(1.5, 1.85, 32);
  private readonly fleetRingGeo = new THREE.RingGeometry(0.95, 1.25, 24);
  private readonly dotGeo = new THREE.SphereGeometry(0.22, 8, 6);
  private readonly sparkGeo = new THREE.OctahedronGeometry(0.28, 0);
  private readonly laserGeo = new THREE.BoxGeometry(0.1, 0.1, 1.5);
  private readonly colliderGeo = new THREE.SphereGeometry(2.6, 10, 8);
  private readonly fleetColliderGeo = new THREE.SphereGeometry(1.4, 8, 6);

  private readonly goldDysonMat = createCuteToonMaterial('#ffd24a', {
    emissive: new THREE.Color('#c78312'),
    emissiveIntensity: 0.35,
  });
  private readonly cyanGlowMat = new THREE.MeshBasicMaterial({ color: '#64f5ff' });
  private readonly agiCrystalMat = createCuteToonMaterial('#c278ff', {
    emissive: new THREE.Color('#8a38f5'),
    emissiveIntensity: 0.65,
  });
  private readonly shipyardMat = createCuteToonMaterial('#eef4fa');
  private readonly selectRingMat = new THREE.MeshBasicMaterial({
    color: '#ffe066',
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private readonly invisibleMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  private readonly sparkMat = new THREE.MeshBasicMaterial({ color: '#ffe566' });
  private readonly laserMat = new THREE.MeshBasicMaterial({ color: '#ff6e9c' });

  constructor(scene: THREE.Scene) {
    this.group.name = 'SpaceScene';
    this.group.visible = false;

    this.haloGeo.rotateX(-Math.PI / 2);
    this.selectRingGeo.rotateX(-Math.PI / 2);
    this.fleetRingGeo.rotateX(-Math.PI / 2);

    this.tier2BarrierMat = new THREE.MeshBasicMaterial({
      color: '#c97cff',
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.auraMatA = new THREE.MeshBasicMaterial({
      color: '#a86eff',
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.auraMatB = new THREE.MeshBasicMaterial({
      color: '#ffd65c',
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    this.group.add(
      this.backdropGroup,
      this.auraGroup,
      this.orbitTrackGroup,
      this.hyperlaneGroup,
      this.bodiesGroup,
      this.fleetsGroup,
      this.battlesGroup,
      this.warpArrowGroup
    );

    this.buildCosmicBackdrop();
    this.buildSingularityAura();
    scene.add(this.group);
  }

  private buildCosmicBackdrop(): void {
    // 1. 700 Twinkling Pastel Cartoon Stars
    const starGeo = new THREE.OctahedronGeometry(0.32, 0);
    const starMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const count = 700;
    const inst = new THREE.InstancedMesh(starGeo, starMat, count);
    inst.frustumCulled = false;

    const palette = ['#ffffff', '#fff2bf', '#bfe6ff', '#ffd1eb', '#d2c2ff'];
    const rng = createRng(250001);
    const col = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const x = (rng() - 0.5) * 560;
      const z = (rng() - 0.5) * 460;
      const y = -45 + rng() * 38;
      const scale = 0.45 + rng() * 1.15;
      this.stars.push({ x, y, z, scale, phase: rng() * Math.PI * 2 });
      this.dummy.position.set(x, y, z);
      this.dummy.scale.setScalar(scale);
      this.dummy.updateMatrix();
      inst.setMatrixAt(i, this.dummy.matrix);
      col.set(palette[Math.floor(rng() * palette.length)]);
      inst.setColorAt(i, col);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    this.starMesh = inst;
    this.backdropGroup.add(inst);

    // 2. Soft Translucent Cosmic Nebula Backdrop
    const nebCanvas = document.createElement('canvas');
    nebCanvas.width = 1024;
    nebCanvas.height = 1024;
    const ctx = nebCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, 1024, 1024);

    const blobs = [
      { x: 300, y: 340, r: 290, c: 'rgba(130, 82, 235, 0.24)' },
      { x: 700, y: 400, r: 310, c: 'rgba(66, 175, 235, 0.22)' },
      { x: 520, y: 680, r: 280, c: 'rgba(235, 112, 185, 0.18)' },
      { x: 512, y: 512, r: 210, c: 'rgba(255, 205, 110, 0.16)' },
    ];
    for (const b of blobs) {
      const g = ctx.createRadialGradient(b.x, b.y, 10, b.x, b.y, b.r);
      g.addColorStop(0, b.c);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
    const nebTex = new THREE.CanvasTexture(nebCanvas);
    nebTex.colorSpace = THREE.SRGBColorSpace;
    const nebGeo = new THREE.PlaneGeometry(500, 420);
    nebGeo.rotateX(-Math.PI / 2);
    const nebMesh = new THREE.Mesh(
      nebGeo,
      new THREE.MeshBasicMaterial({ map: nebTex, transparent: true, depthWrite: false })
    );
    nebMesh.position.y = -13;
    this.backdropGroup.add(nebMesh);

    // 3. Radiant Golden Sun Corona at Sol's center (0, 0, 0)
    const sunGroup = new THREE.Group();
    this.backdropSunCore = new THREE.Mesh(
      new THREE.SphereGeometry(4.4, 22, 18),
      new THREE.MeshBasicMaterial({ color: '#ffe169' })
    );
    const coronaGeoA = new THREE.RingGeometry(5.3, 7.2, 36);
    coronaGeoA.rotateX(-Math.PI / 2);
    this.sunCoronaA = new THREE.Mesh(
      coronaGeoA,
      new THREE.MeshBasicMaterial({
        color: '#ffbe42',
        transparent: true,
        opacity: 0.44,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const coronaGeoB = new THREE.RingGeometry(7.5, 9.6, 36);
    coronaGeoB.rotateX(-Math.PI / 2);
    this.sunCoronaB = new THREE.Mesh(
      coronaGeoB,
      new THREE.MeshBasicMaterial({
        color: '#ff9642',
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    sunGroup.add(this.backdropSunCore, this.sunCoronaA, this.sunCoronaB);
    this.backdropGroup.add(sunGroup);
  }

  private buildSingularityAura(): void {
    const rA = new THREE.RingGeometry(46, 50, 64);
    rA.rotateX(-Math.PI / 2);
    this.auraRingA = new THREE.Mesh(rA, this.auraMatA);
    this.auraRingA.position.y = -2.4;

    const rB = new THREE.RingGeometry(82, 87, 72);
    rB.rotateX(-Math.PI / 2);
    this.auraRingB = new THREE.Mesh(rB, this.auraMatB);
    this.auraRingB.position.y = -2.8;

    this.auraGroup.add(this.auraRingA, this.auraRingB);
  }

  public getBodyPosition(bodyId: string): THREE.Vector3 | null {
    const actor = this.bodies.get(bodyId);
    return actor ? actor.root.position.clone() : null;
  }

  public setSelectedBody(bodyId: string | null): void {
    this.selectedBodyId = bodyId;
    for (const [id, actor] of this.bodies.entries()) {
      actor.selectRing.visible = id === bodyId;
    }
  }

  public setSelectedFleet(fleetId: string | null): void {
    this.selectedFleetId = fleetId;
    for (const [id, actor] of this.fleets.entries()) {
      actor.selectRing.visible = id === fleetId;
    }
  }

  public setWarpPreview(fromBodyId: string | null, toBodyId: string | null): void {
    this.clearWarpPreview();
    if (!fromBodyId || !toBodyId || fromBodyId === toBodyId) return;
    const a = this.bodies.get(fromBodyId);
    const b = this.bodies.get(toBodyId);
    if (!a || !b) return;

    const p0 = a.root.position.clone().add(new THREE.Vector3(0, 1.2, 0));
    const p2 = b.root.position.clone().add(new THREE.Vector3(0, 1.2, 0));
    const mid = p0.clone().lerp(p2, 0.5);
    mid.y += Math.min(12, Math.max(3, p0.distanceTo(p2) * 0.22));
    this.warpCurve = new THREE.QuadraticBezierCurve3(p0, mid, p2);

    const dotCount = Math.max(8, Math.min(20, Math.round(p0.distanceTo(p2) * 0.55)));
    const dotMat = new THREE.MeshBasicMaterial({ color: '#78f7ff' });
    for (let i = 0; i < dotCount; i++) {
      const m = new THREE.Mesh(this.dotGeo, dotMat);
      this.warpArrowGroup.add(m);
      this.warpDots.push(m);
    }
  }

  private clearWarpPreview(): void {
    while (this.warpArrowGroup.children.length > 0) {
      const c = this.warpArrowGroup.children[0];
      this.warpArrowGroup.remove(c);
      if (c instanceof THREE.Mesh && c.material instanceof THREE.Material) {
        c.material.dispose();
      }
    }
    this.warpDots = [];
    this.warpCurve = null;
  }

  public syncFrameState(renderFrame: RenderFrameState): void {
    const spaceBodies = renderFrame.spaceBodies;
    if (!spaceBodies || Object.keys(spaceBodies).length === 0) return;

    this.interstellarUnlocked = Boolean(renderFrame.interstellarUnlocked);
    // Avoid double-Sun z-fighting when sol_sun is an interactive CelestialBody at [0, 0]
    if (this.backdropSunCore) {
      this.backdropSunCore.visible = !spaceBodies['sol_sun'];
    }

    this.syncBodies(spaceBodies, renderFrame.countryColors);
    this.syncOrbitTracks(spaceBodies);
    this.syncHyperlanes(spaceBodies);
    this.syncFleets(renderFrame.spaceFleets ?? {}, renderFrame.countryColors);
    this.syncBattles(renderFrame.spaceBattles ?? [], renderFrame.countryColors);
    this.syncSingularityAura(renderFrame.singularity);
    this.rebuildPickables();
  }

  private syncOrbitTracks(spaceBodies: Record<string, CelestialBody>): void {
    const hash =
      Object.values(spaceBodies)
        .map((b) => `${b.id}:${b.orbitRadius}:${b.parentBodyId ?? ''}:${b.tier}`)
        .join('|') + `|u=${this.interstellarUnlocked ? 1 : 0}`;
    if (hash === this.lastOrbitHash) return;
    this.lastOrbitHash = hash;

    while (this.orbitTrackGroup.children.length > 0) {
      const c = this.orbitTrackGroup.children[0];
      this.orbitTrackGroup.remove(c);
      if (c instanceof THREE.Line || c instanceof THREE.Mesh) {
        c.geometry.dispose();
        if (c.material instanceof THREE.Material && c.material !== this.tier2BarrierMat) {
          c.material.dispose();
        }
      }
    }
    this.tier2BarrierRing = null;

    let maxSolarRadius = 60;
    const drawnSolarRadii = new Set<number>();

    for (const body of Object.values(spaceBodies)) {
      const isSolar = body.isRealSolarSystem ?? body.tier === 'solar';
      if (!isSolar) continue;

      if (body.parentBodyId && spaceBodies[body.parentBodyId]) {
        // Moon mini-orbit centered around its parent planet (Luna->Earth, Europa->Jupiter, Titan->Saturn)!
        const parent = spaceBodies[body.parentBodyId];
        const r = Math.max(
          2.6,
          Math.hypot(body.position[0] - parent.position[0], body.position[1] - parent.position[1])
        );
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= 48; i++) {
          const a = (i / 48) * Math.PI * 2;
          pts.push(
            new THREE.Vector3(
              parent.position[0] + Math.cos(a) * r,
              -0.28,
              parent.position[1] + Math.sin(a) * r
            )
          );
        }
        this.orbitTrackGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(pts),
            new THREE.LineBasicMaterial({ color: '#9ee6ff', transparent: true, opacity: 0.34 })
          )
        );
        continue;
      }

      // Concentric planet orbit ring around the Sun (0, 0, 0)
      const r = Math.hypot(body.position[0], body.position[1]) || body.orbitRadius;
      if (r < 6) continue;
      maxSolarRadius = Math.max(maxSolarRadius, r);
      const bucket = Math.round(r);
      if (drawnSolarRadii.has(bucket)) continue;
      drawnSolarRadii.add(bucket);

      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * r, -0.36, Math.sin(a) * r));
      }
      const isBelt = body.type === 'asteroid_belt';
      this.orbitTrackGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineBasicMaterial({
            color: isBelt ? '#e3c798' : '#7ec2ff',
            transparent: true,
            opacity: isBelt ? 0.32 : 0.24,
          })
        )
      );
    }

    // Tier 2 Interstellar Frontier Ring separating Sol System from nearby Fictional Star Cluster!
    const frontierR = maxSolarRadius + 8;
    const barrierGeo = new THREE.RingGeometry(frontierR - 0.65, frontierR + 0.65, 96);
    barrierGeo.rotateX(-Math.PI / 2);
    this.tier2BarrierMat.color.set(this.interstellarUnlocked ? '#66f5ff' : '#c97cff');
    this.tier2BarrierMat.opacity = this.interstellarUnlocked ? 0.22 : 0.42;
    this.tier2BarrierRing = new THREE.Mesh(barrierGeo, this.tier2BarrierMat);
    this.tier2BarrierRing.position.y = -0.32;
    this.orbitTrackGroup.add(this.tier2BarrierRing);
  }

  private syncBodies(
    spaceBodies: Record<string, CelestialBody>,
    countryColors: Record<string, string>
  ): void {
    const activeIds = new Set<string>();

    for (const body of Object.values(spaceBodies)) {
      activeIds.add(body.id);
      let actor = this.bodies.get(body.id);

      if (!actor) {
        actor = this.createBodyActor(body);
        this.bodies.set(body.id, actor);
        this.bodiesGroup.add(actor.root);
      }

      actor.body = body;
      const ownerColor = body.ownerId ? countryColors[body.ownerId] ?? '#7be3ff' : null;
      const haloMat = actor.ownerHalo.material as THREE.MeshBasicMaterial;
      if (ownerColor) {
        haloMat.color.set(ownerColor);
        haloMat.opacity = 0.85;
        actor.ownerHalo.visible = true;
      } else {
        actor.ownerHalo.visible = false;
      }

      actor.dysonGroup.visible = Boolean(body.hasDysonRing);
      actor.shipyardGroup.visible = Boolean(body.hasOrbitalShipyard);
      actor.agiGroup.visible = Boolean(body.hasAgiSanctum);
      actor.selectRing.visible = body.id === this.selectedBodyId;

      const isLockedInterstellar = body.tier === 'interstellar' && !this.interstellarUnlocked;
      this.updateBodyLabel(actor, body, ownerColor, isLockedInterstellar);
    }

    for (const [id, actor] of this.bodies.entries()) {
      if (!activeIds.has(id)) {
        this.bodiesGroup.remove(actor.root);
        actor.labelTex.dispose();
        (actor.labelSprite.material as THREE.Material).dispose();
        this.bodies.delete(id);
      }
    }
  }

  private createBodyActor(body: CelestialBody): BodyActor {
    const root = new THREE.Group();
    const bx = body.position[0];
    const bz = body.position[1];
    root.position.set(bx, 0, bz);

    const visualRadius = THREE.MathUtils.clamp(body.radius || 2.0, 1.05, 5.2);
    let planetMesh: THREE.Object3D;

    if (body.type === 'asteroid_belt') {
      const cluster = new THREE.Group();
      const rockGeo = new THREE.DodecahedronGeometry(0.42, 0);
      const rockMat = createCuteToonMaterial(body.color || '#c7b8a3');
      const rng = createRng(hashString(body.id));
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const r = 0.65 + rng() * 1.25;
        const rock = new THREE.Mesh(rockGeo, rockMat);
        rock.position.set(Math.cos(a) * r, (rng() - 0.5) * 0.5, Math.sin(a) * r);
        rock.scale.setScalar(0.5 + rng() * 0.72);
        rock.rotation.set(rng() * 3, rng() * 3, 0);
        cluster.add(rock);
      }
      planetMesh = cluster;
    } else if (body.type === 'star') {
      const starOrb = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(visualRadius, 18, 14),
        new THREE.MeshBasicMaterial({ color: body.color || '#ffdb6e' })
      );
      const corona = new THREE.Mesh(
        new THREE.RingGeometry(visualRadius * 1.15, visualRadius * 1.55, 28).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: body.ringColor || body.color || '#ffd066',
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      starOrb.add(core, corona);
      planetMesh = starOrb;
    } else {
      const planetGroup = new THREE.Group();
      const tex = this.createCutePlanetTexture(body);
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(visualRadius, 22, 16),
        createCuteToonMaterial('#ffffff', { map: tex })
      );
      planetGroup.add(sphere);

      // Iconic tilted planetary rings for Saturn, Uranus, and ringed gas giants!
      const isSaturn = body.id.includes('saturn') || body.name.toLowerCase().includes('saturn');
      const isUranus = body.id.includes('uranus') || body.name.toLowerCase().includes('uranus');
      if (body.ringColor || isSaturn || isUranus) {
        const innerR = isSaturn ? visualRadius * 1.28 : visualRadius * 1.32;
        const outerR = isSaturn ? visualRadius * 2.2 : visualRadius * 1.82;
        const ringGeo = new THREE.RingGeometry(innerR, outerR, 36);
        ringGeo.rotateX(isUranus ? Math.PI / 2 + 1.15 : Math.PI / 2 - 0.36);
        const ringMat = new THREE.MeshBasicMaterial({
          color: body.ringColor || (isUranus ? '#b3f0ff' : '#f2d9a8'),
          transparent: true,
          opacity: isUranus ? 0.45 : 0.82,
          side: THREE.DoubleSide,
        });
        planetGroup.add(new THREE.Mesh(ringGeo, ringMat));
      }

      // Earth luminous sky-blue atmosphere rim!
      if (body.id === 'sol_earth' || body.name.toLowerCase() === 'earth') {
        const atmo = new THREE.Mesh(
          new THREE.RingGeometry(visualRadius * 1.08, visualRadius * 1.28, 28).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({
            color: '#7ef0ff',
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        planetGroup.add(atmo);
      }

      planetMesh = planetGroup;
    }

    root.add(planetMesh);

    const ownerHalo = new THREE.Mesh(
      this.haloGeo,
      new THREE.MeshBasicMaterial({
        color: '#7be3ff',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ownerHalo.scale.setScalar(visualRadius * 1.18);
    ownerHalo.position.y = -0.15;
    ownerHalo.visible = false;
    root.add(ownerHalo);

    const selectRing = new THREE.Mesh(this.selectRingGeo, this.selectRingMat);
    selectRing.scale.setScalar(visualRadius * 1.25);
    selectRing.position.y = -0.1;
    selectRing.visible = body.id === this.selectedBodyId;
    root.add(selectRing);

    const dysonGroup = new THREE.Group();
    const dRing1 = new THREE.Mesh(
      new THREE.TorusGeometry(visualRadius * 1.52, 0.14, 8, 32),
      this.goldDysonMat
    );
    dRing1.rotation.x = Math.PI / 2 + 0.28;
    const dRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(visualRadius * 1.65, 0.1, 8, 32),
      this.goldDysonMat
    );
    dRing2.rotation.x = Math.PI / 2 - 0.38;
    dRing2.rotation.y = 0.7;
    dysonGroup.add(dRing1, dRing2);
    dysonGroup.visible = Boolean(body.hasDysonRing);
    root.add(dysonGroup);

    const shipyardGroup = new THREE.Group();
    const dock = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.25, 0.45), this.shipyardMat);
    dock.position.set(visualRadius * 1.38, 0.45, 0);
    const dockLight = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), this.cyanGlowMat);
    dockLight.position.set(visualRadius * 1.38, 0.65, 0);
    shipyardGroup.add(dock, dockLight);
    shipyardGroup.visible = Boolean(body.hasOrbitalShipyard);
    root.add(shipyardGroup);

    const agiGroup = new THREE.Group();
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), this.agiCrystalMat);
    crystal.position.y = visualRadius + 1.35;
    const agiHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.07, 6, 20).rotateX(Math.PI / 2),
      this.cyanGlowMat
    );
    agiHalo.position.y = visualRadius + 1.35;
    agiGroup.add(crystal, agiHalo);
    agiGroup.visible = Boolean(body.hasAgiSanctum);
    root.add(agiGroup);

    const pickCollider = new THREE.Mesh(this.colliderGeo, this.invisibleMat);
    pickCollider.scale.setScalar(Math.max(1.0, visualRadius * 0.78));
    pickCollider.userData = { spaceBodyId: body.id };
    root.add(pickCollider);

    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 512;
    labelCanvas.height = 128;
    const labelTex = new THREE.CanvasTexture(labelCanvas);
    labelTex.colorSpace = THREE.SRGBColorSpace;
    labelTex.anisotropy = 4;
    const labelSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false })
    );
    const labelYOffset = -(visualRadius + (body.ringColor || body.type === 'gas_giant' ? 3.2 : 2.3));
    labelSprite.position.set(0, labelYOffset, 0);
    labelSprite.scale.set(16, 4.0, 1);
    labelSprite.renderOrder = 22;
    root.add(labelSprite);

    return {
      id: body.id,
      body,
      root,
      planetMesh,
      ownerHalo,
      selectRing,
      dysonGroup,
      shipyardGroup,
      agiGroup,
      pickCollider,
      labelSprite,
      labelCanvas,
      labelTex,
      lastLabelKey: '',
      basePos: new THREE.Vector3(bx, 0, bz),
    };
  }

  private createCutePlanetTexture(body: CelestialBody): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const idLower = `${body.id} ${body.name}`.toLowerCase();

    if (idLower.includes('earth')) {
      // Unmistakable blue-ocean Earth with emerald continents & white clouds!
      ctx.fillStyle = '#3b9ce0';
      ctx.fillRect(0, 0, 256, 128);
      ctx.fillStyle = '#62bf68';
      const blobs = [
        [55, 48, 28, 18], [72, 82, 16, 20], [140, 44, 34, 18],
        [152, 74, 20, 22], [202, 54, 28, 16], [218, 92, 16, 11],
      ];
      for (const [x, y, rx, ry] of blobs) {
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.fillRect(0, 0, 256, 12);
      ctx.fillRect(0, 116, 256, 12);
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.ellipse(24 + i * 42, 34 + (i % 3) * 26, 22, 6, 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (idLower.includes('jupiter')) {
      // Iconic banded Jupiter + cute Great Red Spot!
      ctx.fillStyle = '#e8c494';
      ctx.fillRect(0, 0, 256, 128);
      const bands = ['#c97b4c', '#f5dfb8', '#b86a42', '#e8b680', '#c47245', '#f2d8ae'];
      bands.forEach((c, idx) => {
        ctx.fillStyle = c;
        ctx.fillRect(0, idx * 21, 256, 15);
      });
      ctx.fillStyle = '#d9523b';
      ctx.beginPath();
      ctx.ellipse(145, 76, 20, 11, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (body.type === 'gas_giant') {
      ctx.fillStyle = body.color || '#e6c27a';
      ctx.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,250,235,0.28)' : 'rgba(60,30,80,0.14)';
        ctx.fillRect(0, i * 21 + 4, 256, 11);
      }
    } else if (body.type === 'ice_moon') {
      ctx.fillStyle = body.color || '#a6dff2';
      ctx.fillRect(0, 0, 256, 128);
      const rng = createRng(hashString(body.id + '_ice'));
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      for (let i = 0; i < 10; i++) {
        ctx.beginPath();
        ctx.arc(rng() * 256, rng() * 128, 6 + rng() * 12, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = body.color || '#6ec4e8';
      ctx.fillRect(0, 0, 256, 128);
      const rng = createRng(hashString(body.id + '_tex'));
      ctx.fillStyle = 'rgba(255, 248, 224, 0.3)';
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.ellipse(rng() * 256, 20 + rng() * 88, 16 + rng() * 24, 9 + rng() * 14, rng() * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.fillRect(0, 0, 256, 10);
      ctx.fillRect(0, 118, 256, 10);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private updateBodyLabel(
    actor: BodyActor,
    body: CelestialBody,
    ownerColor: string | null,
    isLockedInterstellar: boolean
  ): void {
    const prog = Math.round(body.colonizationProgress ?? 0);
    const key = `${body.name}|${ownerColor ?? 'none'}|${prog}|${body.hasDysonRing ? 1 : 0}|${body.hasAgiSanctum ? 1 : 0}|${isLockedInterstellar ? 1 : 0}`;
    if (key === actor.lastLabelKey) return;
    actor.lastLabelKey = key;

    const ctx = actor.labelCanvas.getContext('2d')!;
    const w = actor.labelCanvas.width;
    const h = actor.labelCanvas.height;
    ctx.clearRect(0, 0, w, h);

    drawRoundedRect(ctx, 10, 10, w - 20, h - 20, 36);
    ctx.fillStyle = isLockedInterstellar ? 'rgba(24, 16, 46, 0.90)' : 'rgba(14, 18, 44, 0.94)';
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = ownerColor ?? (isLockedInterstellar ? '#b682f0' : '#7ec2ff');
    ctx.stroke();

    // Left status/owner indicator orb
    ctx.fillStyle = ownerColor ?? (isLockedInterstellar ? '#b682f0' : '#7ec2ff');
    ctx.beginPath();
    ctx.arc(54, h / 2, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    const badges = `${isLockedInterstellar ? '🔒 ' : ''}${body.hasDysonRing ? '☀ ' : ''}${body.hasAgiSanctum ? '✦ ' : ''}`;
    const label = `${badges}${body.name}`;
    const trimmed = label.length > 20 ? label.slice(0, 19) + '…' : label;
    const fontSize = trimmed.length > 15 ? 34 : 40;

    ctx.font = `900 ${fontSize}px "Fredoka", "Nunito", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#090b1f';
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.strokeText(trimmed, 88, h / 2 + 2);
    ctx.fillStyle = isLockedInterstellar ? '#ebd9ff' : '#fffdf5';
    ctx.fillText(trimmed, 88, h / 2 + 2);

    actor.labelTex.needsUpdate = true;
  }

  private syncHyperlanes(spaceBodies: Record<string, CelestialBody>): void {
    const edges: Array<[CelestialBody, CelestialBody, boolean]> = [];
    const seen = new Set<string>();
    let hash = `u=${this.interstellarUnlocked ? 1 : 0}|`;

    for (const body of Object.values(spaceBodies)) {
      for (const adjId of body.adjacentIds) {
        const key = body.id < adjId ? `${body.id}|${adjId}` : `${adjId}|${body.id}`;
        if (seen.has(key)) continue;
        const other = spaceBodies[adjId];
        if (!other) continue;
        seen.add(key);
        const isInterstellar = body.tier === 'interstellar' || other.tier === 'interstellar';
        edges.push([body, other, isInterstellar]);
        hash += key + ';';
      }
    }

    if (hash === this.lastHyperlaneHash) return;
    this.lastHyperlaneHash = hash;

    while (this.hyperlaneGroup.children.length > 0) {
      const c = this.hyperlaneGroup.children[0];
      this.hyperlaneGroup.remove(c);
      if (c instanceof THREE.LineSegments || c instanceof THREE.Mesh) {
        if (c.geometry !== this.dotGeo) c.geometry.dispose();
        if (c.material instanceof THREE.Material) c.material.dispose();
      }
    }
    this.hyperlanePulses = [];

    const solarVerts: number[] = [];
    const interVerts: number[] = [];
    const solarPulseMat = new THREE.MeshBasicMaterial({ color: '#8ef7ff' });
    const interPulseMat = new THREE.MeshBasicMaterial({
      color: this.interstellarUnlocked ? '#ffe078' : '#b278e8',
    });

    edges.forEach(([a, b, isInterstellar], idx) => {
      const pA = new THREE.Vector3(a.position[0], -0.2, a.position[1]);
      const pB = new THREE.Vector3(b.position[0], -0.2, b.position[1]);
      if (isInterstellar) {
        interVerts.push(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z);
      } else {
        solarVerts.push(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z);
      }

      // Starlight pulses cruise freely on unlocked lanes (gentle dim pulse on locked Tier 2)
      const dot = new THREE.Mesh(this.dotGeo, isInterstellar ? interPulseMat : solarPulseMat);
      this.hyperlaneGroup.add(dot);
      this.hyperlanePulses.push({
        from: pA,
        to: pB,
        dot,
        phase: (idx * 0.27) % 1,
        speed: isInterstellar && !this.interstellarUnlocked ? 0.05 : 0.14 + (idx % 3) * 0.04,
        isInterstellar,
      });
    });

    if (solarVerts.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(solarVerts, 3));
      this.hyperlaneGroup.add(
        new THREE.LineSegments(
          geo,
          new THREE.LineBasicMaterial({ color: '#6ee2ff', transparent: true, opacity: 0.48 })
        )
      );
    }

    if (interVerts.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(interVerts, 3));
      this.hyperlaneGroup.add(
        new THREE.LineSegments(
          geo,
          new THREE.LineBasicMaterial({
            color: this.interstellarUnlocked ? '#ffd978' : '#a86ee8',
            transparent: true,
            opacity: this.interstellarUnlocked ? 0.56 : 0.24,
          })
        )
      );
    }
  }

  private syncFleets(
    spaceFleets: Record<string, SpaceFleet>,
    countryColors: Record<string, string>
  ): void {
    const activeIds = new Set<string>();
    const stackByBody = new Map<string, number>();

    for (const fleet of Object.values(spaceFleets)) {
      activeIds.add(fleet.id);
      const bodyA = this.bodies.get(fleet.bodyId);
      if (!bodyA) continue;

      const pos = bodyA.basePos.clone();
      let yaw = 0;
      const nextId = fleet.targetPath?.[0];
      const bodyB = nextId ? this.bodies.get(nextId) : undefined;

      if (bodyB && fleet.moveProgress > 0) {
        const t = THREE.MathUtils.clamp(fleet.moveProgress, 0, 1);
        pos.lerp(bodyB.basePos, t);
        pos.y = 1.6 + Math.sin(t * Math.PI) * 1.4;
        yaw = Math.atan2(bodyB.basePos.x - bodyA.basePos.x, bodyB.basePos.z - bodyA.basePos.z);
      } else {
        const stackIdx = stackByBody.get(fleet.bodyId) ?? 0;
        stackByBody.set(fleet.bodyId, stackIdx + 1);
        const orbitR = (bodyA.body.radius || 2.0) + 2.4;
        const angle = stackIdx * 1.4 + 0.6;
        pos.x += Math.cos(angle) * orbitR;
        pos.z += Math.sin(angle) * orbitR;
        pos.y = 1.1;
      }

      const color = countryColors[fleet.countryId] ?? '#7be3ff';
      let actor = this.fleets.get(fleet.id);
      if (!actor) {
        actor = this.createChibiStarshipActor(fleet, color);
        actor.root.position.copy(pos);
        this.fleets.set(fleet.id, actor);
        this.fleetsGroup.add(actor.root);
      }

      actor.targetPos.copy(pos);
      if (bodyB && fleet.moveProgress > 0) actor.facingYaw = yaw;
      actor.selectRing.visible = fleet.id === this.selectedFleetId;
      this.updateFleetBadge(actor, fleet, color);
    }

    for (const [id, actor] of this.fleets.entries()) {
      if (!activeIds.has(id)) {
        this.fleetsGroup.remove(actor.root);
        actor.badgeTex.dispose();
        (actor.badgeSprite.material as THREE.Material).dispose();
        this.fleets.delete(id);
      }
    }
  }

  private createChibiStarshipActor(fleet: SpaceFleet, color: string): FleetActor {
    const root = new THREE.Group();
    const shipPivot = new THREE.Group();
    root.add(shipPivot);

    const hullMat = createCuteToonMaterial('#f5f9ff');
    const accentMat = createCuteToonMaterial(color);

    const fuselage = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 0.9, 6, 12), hullMat);
    fuselage.rotation.x = Math.PI / 2;
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), this.cyanGlowMat);
    canopy.position.set(0, 0.34, 0.25);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 0.55), accentMat);
    wing.position.set(0, 0, -0.15);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.45), accentMat);
    fin.position.set(0, 0.35, -0.5);
    const engine = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), this.cyanGlowMat);
    engine.position.set(0, 0, -0.82);

    shipPivot.add(fuselage, canopy, wing, fin, engine);

    const selectRing = new THREE.Mesh(this.fleetRingGeo, this.selectRingMat);
    selectRing.position.y = -0.55;
    selectRing.visible = fleet.id === this.selectedFleetId;
    root.add(selectRing);

    const pickCollider = new THREE.Mesh(this.fleetColliderGeo, this.invisibleMat);
    pickCollider.userData = { spaceFleetId: fleet.id, spaceBodyId: fleet.bodyId };
    root.add(pickCollider);

    const badgeCanvas = document.createElement('canvas');
    badgeCanvas.width = 160;
    badgeCanvas.height = 60;
    const badgeTex = new THREE.CanvasTexture(badgeCanvas);
    badgeTex.colorSpace = THREE.SRGBColorSpace;
    const badgeSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false })
    );
    badgeSprite.position.set(0, 1.85, 0);
    badgeSprite.scale.set(3.8, 1.42, 1);
    badgeSprite.renderOrder = 26;
    root.add(badgeSprite);

    return {
      id: fleet.id,
      root,
      shipPivot,
      selectRing,
      pickCollider,
      badgeSprite,
      badgeCanvas,
      badgeTex,
      lastBadgeKey: '',
      targetPos: new THREE.Vector3(),
      facingYaw: 0,
      bobPhase: Math.random() * Math.PI * 2,
    };
  }

  private updateFleetBadge(actor: FleetActor, fleet: SpaceFleet, color: string): void {
    const str = formatCompactNumber(fleet.strength);
    const ships = fleet.corvettes + fleet.cruisers + fleet.dreadnoughts + fleet.colonyShips;
    const key = `${str}|${ships}|${color}`;
    if (key === actor.lastBadgeKey) return;
    actor.lastBadgeKey = key;
    actor.pickCollider.userData.spaceBodyId = fleet.bodyId;

    const ctx = actor.badgeCanvas.getContext('2d')!;
    const w = actor.badgeCanvas.width;
    const h = actor.badgeCanvas.height;
    ctx.clearRect(0, 0, w, h);

    drawRoundedRect(ctx, 6, 6, w - 12, h - 12, 16);
    ctx.fillStyle = 'rgba(20, 26, 62, 0.92)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = color;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 22px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`🚀 ${str}`, w / 2, h / 2 + 1);

    actor.badgeTex.needsUpdate = true;
  }

  private syncBattles(battles: SpaceBattle[], countryColors: Record<string, string>): void {
    const activeIds = new Set<string>();

    for (const battle of battles) {
      activeIds.add(battle.id);
      const body = this.bodies.get(battle.bodyId);
      if (!body) continue;

      let actor = this.battles.get(battle.id);
      if (!actor) {
        actor = this.createSpaceBattleActor(battle);
        this.battles.set(battle.id, actor);
        this.battlesGroup.add(actor.root);
      }

      actor.root.position.set(body.basePos.x, (body.body.radius || 2) + 2.4, body.basePos.z);
      const key = `${Math.round(battle.attackerStrength)}|${Math.round(battle.defenderStrength)}`;
      if (key !== actor.lastKey) {
        actor.lastKey = key;
        const ctx = actor.badgeCanvas.getContext('2d')!;
        ctx.clearRect(0, 0, 224, 68);
        drawRoundedRect(ctx, 6, 6, 212, 56, 16);
        ctx.fillStyle = 'rgba(34, 14, 46, 0.92)';
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#ff72a6';
        ctx.stroke();

        ctx.fillStyle = countryColors[battle.attackerId] ?? '#ff6e7f';
        ctx.font = '900 21px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          `${formatCompactNumber(battle.attackerStrength)} ✦ ${formatCompactNumber(battle.defenderStrength)}`,
          112,
          35
        );
        actor.badgeTex.needsUpdate = true;
      }
    }

    for (const [id, actor] of this.battles.entries()) {
      if (!activeIds.has(id)) {
        this.battlesGroup.remove(actor.root);
        actor.badgeTex.dispose();
        (actor.badgeSprite.material as THREE.Material).dispose();
        this.battles.delete(id);
      }
    }
  }

  private createSpaceBattleActor(battle: SpaceBattle): SpaceBattleActor {
    const root = new THREE.Group();
    const sparks: THREE.Mesh[] = [];
    const lasers: THREE.Mesh[] = [];

    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(this.sparkGeo, this.sparkMat);
      sparks.push(sp);
      root.add(sp);
    }
    for (let i = 0; i < 4; i++) {
      const lz = new THREE.Mesh(this.laserGeo, this.laserMat);
      lasers.push(lz);
      root.add(lz);
    }

    const badgeCanvas = document.createElement('canvas');
    badgeCanvas.width = 224;
    badgeCanvas.height = 68;
    const badgeTex = new THREE.CanvasTexture(badgeCanvas);
    badgeTex.colorSpace = THREE.SRGBColorSpace;
    const badgeSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false })
    );
    badgeSprite.position.set(0, 2.6, 0);
    badgeSprite.scale.set(5.6, 1.7, 1);
    badgeSprite.renderOrder = 30;
    root.add(badgeSprite);

    return {
      id: battle.id,
      root,
      sparks,
      lasers,
      badgeSprite,
      badgeCanvas,
      badgeTex,
      lastKey: '',
    };
  }

  private syncSingularityAura(singularity?: SingularityState): void {
    if (!singularity || singularity.stage === 'dormant') {
      this.auraMatA.opacity = 0;
      this.auraMatB.opacity = 0;
      return;
    }

    if (singularity.stage === 'rogue_crisis') {
      this.auraMatA.color.set('#ff3b6b');
      this.auraMatB.color.set('#b824ff');
      this.auraMatA.opacity = 0.48;
      this.auraMatB.opacity = 0.36;
    } else if (singularity.stage === 'universal_victory') {
      this.auraMatA.color.set('#ffe066');
      this.auraMatB.color.set('#78f5ff');
      this.auraMatA.opacity = 0.62;
      this.auraMatB.opacity = 0.45;
    } else {
      const prog = THREE.MathUtils.clamp((singularity.ascensionProgress ?? 20) / 100, 0.2, 1);
      this.auraMatA.color.set('#a86eff');
      this.auraMatB.color.set('#6befff');
      this.auraMatA.opacity = 0.18 + prog * 0.32;
      this.auraMatB.opacity = 0.12 + prog * 0.24;
    }
  }

  public update(elapsed: number, dt: number, zoomFraction = 0.45): void {
    if (!this.group.visible) return;

    if (this.starMesh) {
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const tw = 0.65 + Math.sin(elapsed * 2.2 + s.phase) * 0.35;
        this.dummy.position.set(s.x, s.y, s.z);
        this.dummy.rotation.set(0, elapsed * 0.3 + s.phase, 0);
        this.dummy.scale.setScalar(s.scale * tw);
        this.dummy.updateMatrix();
        this.starMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.starMesh.instanceMatrix.needsUpdate = true;
    }

    if (this.sunCoronaA && this.sunCoronaB) {
      this.sunCoronaA.scale.setScalar(1 + Math.sin(elapsed * 2.4) * 0.07);
      this.sunCoronaB.scale.setScalar(1 + Math.cos(elapsed * 1.9) * 0.09);
    }
    if (this.auraRingA && this.auraRingB) {
      // Spin flat along the ecliptic Y-axis so aura rings frame Sol cleanly without slicing vertically!
      this.auraRingA.rotation.y = elapsed * 0.25;
      this.auraRingB.rotation.y = -elapsed * 0.18;
      const aPulse = 1 + Math.sin(elapsed * 1.8) * 0.03;
      this.auraRingA.scale.setScalar(aPulse);
      this.auraRingB.scale.setScalar(1 + Math.cos(elapsed * 1.5) * 0.025);
    }
    if (this.tier2BarrierRing) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.6);
      this.tier2BarrierMat.opacity = this.interstellarUnlocked
        ? 0.18 + pulse * 0.14
        : 0.28 + pulse * 0.24;
    }

    // Zoom-responsive crisp scaling for planet, moon & interstellar system labels
    const zoomScale = THREE.MathUtils.lerp(0.82, 2.35, zoomFraction);
    for (const actor of this.bodies.values()) {
      actor.planetMesh.rotation.y = elapsed * (0.28 + (actor.body.orbitSpeed || 0.2) * 0.4);
      if (actor.dysonGroup.visible) actor.dysonGroup.rotation.y = elapsed * 0.85;
      if (actor.shipyardGroup.visible) actor.shipyardGroup.rotation.y = -elapsed * 0.95;
      if (actor.agiGroup.visible) {
        actor.agiGroup.rotation.y = elapsed * 1.6;
        actor.agiGroup.position.y = Math.sin(elapsed * 3.1 + actor.basePos.x) * 0.25;
      }
      if (actor.selectRing.visible) actor.selectRing.rotation.y = elapsed * 0.8;

      const isMoon = Boolean(actor.body.parentBodyId);
      const isOuter = actor.body.tier === 'interstellar';
      const wBase = isOuter ? 16.5 : isMoon ? 11.2 : 13.8;
      const wScaled = wBase * zoomScale;
      actor.labelSprite.scale.set(wScaled, wScaled * 0.25, 1);
    }

    for (const p of this.hyperlanePulses) {
      const t = (elapsed * p.speed + p.phase) % 1;
      p.dot.position.lerpVectors(p.from, p.to, t);
      const scaleMult = p.isInterstellar && !this.interstellarUnlocked ? 0.5 : 1.0;
      p.dot.scale.setScalar((0.6 + Math.sin(t * Math.PI) * 0.8) * scaleMult);
    }

    const smoothPos = Math.min(1, dt * 8);
    const fleetBadgeScale = THREE.MathUtils.lerp(1.0, 2.05, zoomFraction);
    for (const actor of this.fleets.values()) {
      actor.root.position.lerp(actor.targetPos, smoothPos);
      const dYaw = Math.atan2(
        Math.sin(actor.facingYaw - actor.shipPivot.rotation.y),
        Math.cos(actor.facingYaw - actor.shipPivot.rotation.y)
      );
      actor.shipPivot.rotation.y += dYaw * Math.min(1, dt * 8);
      actor.shipPivot.position.y = Math.sin(elapsed * 3.2 + actor.bobPhase) * 0.22;
      actor.shipPivot.rotation.z = Math.sin(elapsed * 2.2 + actor.bobPhase) * 0.14;
      actor.badgeSprite.scale.set(4.6 * fleetBadgeScale, 1.72 * fleetBadgeScale, 1);
    }

    for (const b of this.battles.values()) {
      for (let i = 0; i < b.sparks.length; i++) {
        const life = (elapsed * 2.4 + i / b.sparks.length) % 1;
        const a = i * 1.1 + elapsed * 2.2;
        b.sparks[i].position.set(
          Math.cos(a) * (0.6 + life * 2.1),
          Math.sin(life * Math.PI) * 1.2,
          Math.sin(a) * (0.6 + life * 2.1)
        );
        b.sparks[i].scale.setScalar(Math.max(0.05, 1 - life));
      }
      for (let i = 0; i < b.lasers.length; i++) {
        const a = elapsed * 3.8 + (i * Math.PI) / 2;
        b.lasers[i].position.set(Math.cos(a) * 1.4, Math.sin(elapsed * 5 + i) * 0.4, Math.sin(a) * 1.4);
        b.lasers[i].rotation.y = a + Math.PI / 2;
      }
    }

    if (this.warpCurve && this.warpDots.length > 0) {
      const n = this.warpDots.length;
      const offset = (elapsed * 0.9) % 1;
      for (let i = 0; i < n; i++) {
        const t = ((i + offset) / n) * 0.96;
        this.warpDots[i].position.copy(this.warpCurve.getPoint(t));
      }
    }
  }

  private rebuildPickables(): void {
    this.pickableBodyMeshes.length = 0;
    this.pickableFleetMeshes.length = 0;
    for (const b of this.bodies.values()) this.pickableBodyMeshes.push(b.pickCollider);
    for (const f of this.fleets.values()) this.pickableFleetMeshes.push(f.pickCollider);
  }

  public dispose(): void {
    this.clearWarpPreview();
    for (const b of this.bodies.values()) {
      b.labelTex.dispose();
      (b.labelSprite.material as THREE.Material).dispose();
    }
    for (const f of this.fleets.values()) {
      f.badgeTex.dispose();
      (f.badgeSprite.material as THREE.Material).dispose();
    }
    for (const bt of this.battles.values()) {
      bt.badgeTex.dispose();
      (bt.badgeSprite.material as THREE.Material).dispose();
    }
    this.haloGeo.dispose();
    this.selectRingGeo.dispose();
    this.fleetRingGeo.dispose();
    this.dotGeo.dispose();
    this.sparkGeo.dispose();
    this.laserGeo.dispose();
    this.colliderGeo.dispose();
    this.fleetColliderGeo.dispose();
    this.goldDysonMat.dispose();
    this.cyanGlowMat.dispose();
    this.agiCrystalMat.dispose();
    this.shipyardMat.dispose();
    this.selectRingMat.dispose();
    this.invisibleMat.dispose();
    this.sparkMat.dispose();
    this.laserMat.dispose();
    this.tier2BarrierMat.dispose();
    this.auraMatA.dispose();
    this.auraMatB.dispose();
  }
}

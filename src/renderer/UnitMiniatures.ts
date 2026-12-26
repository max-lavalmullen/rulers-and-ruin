// ============================================================================
// UnitMiniatures — Adorable 3D Chibi Armies, Wooden Toy Ships, Combat VFX,
// Siege VFX (Mini-Trebuchet + Progress Pie) & Animated Dotted Move Preview
// ============================================================================

import * as THREE from 'three';
import type {
  RenderArmyState,
  RenderBattleState,
  RenderFrameState,
  RenderNavyState,
  RenderSiegeState,
} from '../shared/protocol';
import type { WorldStaticData } from '../shared/types';
import {
  createCuteToonMaterial,
  drawRoundedRect,
  formatCompactNumber,
  getChibiFaceTexture,
  getLandTopY,
} from './ToonMaterials';

interface ArmyActor {
  id: string;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  selectionRing: THREE.Mesh;
  badgeSprite: THREE.Sprite;
  badgeCanvas: HTMLCanvasElement;
  badgeTex: THREE.CanvasTexture;
  pickCollider: THREE.Mesh;
  lastBadgeKey: string;
  targetPos: THREE.Vector3;
  facingYaw: number;
  isMoving: boolean;
  hopPhase: number;
  dustTimer: number;
}

interface NavyActor {
  id: string;
  root: THREE.Group;
  hullPivot: THREE.Group;
  selectionRing: THREE.Mesh;
  badgeSprite: THREE.Sprite;
  badgeCanvas: HTMLCanvasElement;
  badgeTex: THREE.CanvasTexture;
  pickCollider: THREE.Mesh;
  lastBadgeKey: string;
  targetPos: THREE.Vector3;
  facingYaw: number;
  isMoving: boolean;
  bobPhase: number;
}

interface BattleVfxActor {
  id: string;
  root: THREE.Group;
  clouds: THREE.Mesh[];
  swordsGroup: THREE.Group;
  sparks: THREE.Mesh[];
  badgeSprite: THREE.Sprite;
  badgeCanvas: HTMLCanvasElement;
  badgeTex: THREE.CanvasTexture;
  lastBadgeKey: string;
}

interface SiegeVfxActor {
  id: string;
  root: THREE.Group;
  armPivot: THREE.Group;
  smokePuffs: THREE.Mesh[];
  pieSprite: THREE.Sprite;
  pieCanvas: HTMLCanvasElement;
  pieTex: THREE.CanvasTexture;
  lastProgressKey: string;
}

interface DustPuff {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
}

export class UnitMiniatures {
  public readonly group = new THREE.Group();
  public readonly pickableUnitMeshes: THREE.Object3D[] = [];

  private worldStatic: WorldStaticData | null = null;
  private readonly armies = new Map<string, ArmyActor>();
  private readonly navies = new Map<string, NavyActor>();
  private readonly battles = new Map<string, BattleVfxActor>();
  private readonly sieges = new Map<string, SiegeVfxActor>();

  private selectedArmyId: string | null = null;
  private selectedNavyId: string | null = null;

  // Cartoon dust puffs spawned when chibi armies hop along paths
  private readonly dustGroup = new THREE.Group();
  private readonly dustPuffs: DustPuff[] = [];
  private readonly dustGeo = new THREE.IcosahedronGeometry(0.16, 0);
  private readonly dustMat = new THREE.MeshBasicMaterial({
    color: '#fff6e3',
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });

  // Animated right-click dotted movement arrow preview
  private readonly arrowGroup = new THREE.Group();
  private arrowDots: THREE.Mesh[] = [];
  private arrowHead: THREE.Mesh | null = null;
  private arrowTargetRing: THREE.Mesh | null = null;
  private arrowCurve: THREE.QuadraticBezierCurve3 | null = null;

  // Shared geometries & materials for chibi toys
  private readonly headGeo = new THREE.SphereGeometry(0.32, 12, 10);
  private readonly torsoGeo = new THREE.CapsuleGeometry(0.22, 0.24, 5, 10);
  private readonly helmetGeo = new THREE.SphereGeometry(0.34, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56);
  private readonly strawHatGeo = new THREE.ConeGeometry(0.45, 0.22, 10);
  private readonly plumeGeo = new THREE.SphereGeometry(0.12, 8, 6);
  private readonly shieldGeo = new THREE.CylinderGeometry(0.24, 0.2, 0.07, 10);
  private readonly capeGeo = new THREE.BoxGeometry(0.32, 0.36, 0.06);
  private readonly poleGeo = new THREE.CylinderGeometry(0.024, 0.024, 1.35, 6);
  private readonly bannerGeo = new THREE.PlaneGeometry(0.46, 0.28);
  private readonly selectRingGeo = new THREE.RingGeometry(0.48, 0.68, 24);
  private readonly colliderGeo = new THREE.CylinderGeometry(0.65, 0.65, 1.5, 8);

  private readonly faceMat: THREE.MeshToonMaterial;
  private readonly steelMat = createCuteToonMaterial('#d9e1e8');
  private readonly strawMat = createCuteToonMaterial('#ebd07c');
  private readonly woodMat = createCuteToonMaterial('#8a5a36');
  private readonly sailCreamMat = createCuteToonMaterial('#fff7e6', { side: THREE.DoubleSide });
  private readonly goldMat = createCuteToonMaterial('#ffd04a');
  private readonly selectRingMat = new THREE.MeshBasicMaterial({
    color: '#ffd94d',
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private readonly invisibleMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  // Ship & VFX shared geometries
  private readonly hullGeo = new THREE.BoxGeometry(0.62, 0.28, 1.12);
  private readonly bowGeo = new THREE.ConeGeometry(0.34, 0.45, 4);
  private readonly mastGeo = new THREE.CylinderGeometry(0.032, 0.04, 1.15, 6);
  private readonly sailGeo = new THREE.SphereGeometry(0.46, 10, 8, 0, Math.PI, 0.35, Math.PI * 0.58);
  private readonly battlePuffGeo = new THREE.IcosahedronGeometry(0.45, 1);
  private readonly battlePuffMat = createCuteToonMaterial('#fff6e5', { transparent: true, opacity: 0.92 });
  private readonly swordBladeGeo = new THREE.BoxGeometry(0.1, 0.92, 0.04);
  private readonly swordGuardGeo = new THREE.BoxGeometry(0.32, 0.08, 0.08);
  private readonly sparkGeo = new THREE.OctahedronGeometry(0.14, 0);
  private readonly sparkMat = new THREE.MeshBasicMaterial({ color: '#ffdd47' });
  private readonly smokeGeo = new THREE.IcosahedronGeometry(0.2, 0);
  private readonly smokeMat = new THREE.MeshBasicMaterial({
    color: '#e8e2d8',
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });

  constructor(scene: THREE.Scene) {
    this.group.name = 'UnitMiniatures';
    this.faceMat = createCuteToonMaterial('#ffffff', { map: getChibiFaceTexture() });
    this.selectRingGeo.rotateX(-Math.PI / 2);
    this.shieldGeo.rotateX(Math.PI / 2);
    this.bannerGeo.translate(0.23, 0, 0);
    this.bowGeo.rotateX(Math.PI / 2);

    this.group.add(this.dustGroup, this.arrowGroup);
    scene.add(this.group);
  }

  public setWorldData(worldStatic: WorldStaticData): void {
    this.worldStatic = worldStatic;
    this.clearAllActors();
  }

  public setSelectedArmy(armyId: string | null): void {
    this.selectedArmyId = armyId;
    for (const [id, actor] of this.armies.entries()) {
      actor.selectionRing.visible = id === armyId;
    }
  }

  public setSelectedNavy(navyId: string | null): void {
    this.selectedNavyId = navyId;
    for (const [id, actor] of this.navies.entries()) {
      actor.selectionRing.visible = id === navyId;
    }
  }

  public syncFrameState(renderFrame: RenderFrameState): void {
    if (!this.worldStatic) return;

    this.syncArmies(renderFrame.armies);
    this.syncNavies(renderFrame.navies);
    this.syncBattles(renderFrame.battles);
    this.syncSieges(renderFrame.sieges);
    this.rebuildPickables();
  }

  private getInterpolatedPos(
    locationId: string,
    nextLocationId: string | null,
    moveProgress: number,
    isNaval: boolean
  ): { pos: THREE.Vector3; yaw: number; moving: boolean } | null {
    const locA = this.worldStatic?.locations[locationId];
    if (!locA) return null;
    const yA = isNaval ? 0.14 : getLandTopY(locA);
    const pos = new THREE.Vector3(locA.centroid[0], yA, locA.centroid[1]);
    let yaw = 0;
    let moving = false;

    if (nextLocationId && this.worldStatic?.locations[nextLocationId]) {
      const locB = this.worldStatic.locations[nextLocationId];
      const yB = isNaval ? 0.14 : getLandTopY(locB);
      const t = THREE.MathUtils.clamp(moveProgress, 0, 1);
      pos.set(
        THREE.MathUtils.lerp(locA.centroid[0], locB.centroid[0], t),
        THREE.MathUtils.lerp(yA, yB, t),
        THREE.MathUtils.lerp(locA.centroid[1], locB.centroid[1], t)
      );
      const dx = locB.centroid[0] - locA.centroid[0];
      const dz = locB.centroid[1] - locA.centroid[1];
      if (Math.hypot(dx, dz) > 0.01) {
        yaw = Math.atan2(dx, dz);
        moving = true;
      }
    }
    return { pos, yaw, moving };
  }

  // --------------------------------------------------------------------------
  // Chibi Knights / Toy-Soldier Armies
  // --------------------------------------------------------------------------
  private syncArmies(list: RenderArmyState[]): void {
    const activeIds = new Set<string>();

    // Offset stacked armies in the same location so they stand side-by-side cleanly
    const stackIndexByLoc = new Map<string, number>();

    for (const army of list) {
      activeIds.add(army.id);
      const locInfo = this.getInterpolatedPos(army.locationId, army.nextLocationId, army.moveProgress, false);
      if (!locInfo) continue;

      const stackIdx = stackIndexByLoc.get(army.locationId) ?? 0;
      stackIndexByLoc.set(army.locationId, stackIdx + 1);
      if (!locInfo.moving && stackIdx > 0) {
        const a = stackIdx * 2.1;
        locInfo.pos.x += Math.cos(a) * 0.65;
        locInfo.pos.z += Math.sin(a) * 0.65;
      }

      let actor = this.armies.get(army.id);
      if (!actor) {
        actor = this.createChibiArmyActor(army);
        actor.root.position.copy(locInfo.pos);
        this.armies.set(army.id, actor);
        this.group.add(actor.root);
      }

      actor.targetPos.copy(locInfo.pos);
      if (locInfo.moving) {
        actor.facingYaw = locInfo.yaw;
      }
      actor.isMoving = locInfo.moving;
      actor.selectionRing.visible = army.id === this.selectedArmyId;

      this.updateArmyBadge(actor, army);
    }

    for (const [id, actor] of this.armies.entries()) {
      if (!activeIds.has(id)) {
        this.group.remove(actor.root);
        this.disposeArmyActor(actor);
        this.armies.delete(id);
      }
    }
  }

  private createChibiArmyActor(army: RenderArmyState): ArmyActor {
    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const nationMat = createCuteToonMaterial(army.color || '#e0584f');
    const bannerMat = createCuteToonMaterial(army.color || '#e0584f', { side: THREE.DoubleSide });

    // Chunky tunic/armor body
    const torso = new THREE.Mesh(this.torsoGeo, nationMat);
    torso.position.y = 0.36;
    torso.castShadow = true;
    bodyPivot.add(torso);

    // Adorable oversized round chibi head with eyes & rosy cheeks
    const head = new THREE.Mesh(this.headGeo, this.faceMat);
    head.position.y = 0.82;
    head.rotation.y = -Math.PI / 2; // Align sphere UV u=0.5 toward +Z facing
    head.castShadow = true;
    bodyPivot.add(head);

    if (army.isRaisedLevy) {
      // Cute peasant levy straw hat!
      const hat = new THREE.Mesh(this.strawHatGeo, this.strawMat);
      hat.position.y = 1.07;
      hat.castShadow = true;
      bodyPivot.add(hat);
    } else {
      // Shiny rounded knight helmet + bouncy nation-colored plume!
      const helmet = new THREE.Mesh(this.helmetGeo, this.steelMat);
      helmet.position.y = 0.84;
      helmet.castShadow = true;
      bodyPivot.add(helmet);

      const plume = new THREE.Mesh(this.plumeGeo, nationMat);
      plume.position.set(0, 1.24, -0.08);
      plume.scale.set(0.85, 1.15, 1.6);
      bodyPivot.add(plume);
    }

    // Round heraldic shield on front-left side
    const shield = new THREE.Mesh(this.shieldGeo, nationMat);
    shield.position.set(-0.28, 0.42, 0.16);
    shield.rotation.y = 0.4;
    const shieldBoss = new THREE.Mesh(this.plumeGeo, this.goldMat);
    shieldBoss.scale.setScalar(0.5);
    shieldBoss.position.z = 0.04;
    shield.add(shieldBoss);
    bodyPivot.add(shield);

    // Cute cape on back
    const cape = new THREE.Mesh(this.capeGeo, nationMat);
    cape.position.set(0, 0.4, -0.24);
    cape.rotation.x = 0.25;
    bodyPivot.add(cape);

    // Tall mini-banner pole on right side
    const pole = new THREE.Mesh(this.poleGeo, this.woodMat);
    pole.position.set(0.3, 0.68, 0.05);
    bodyPivot.add(pole);

    const banner = new THREE.Mesh(this.bannerGeo, bannerMat);
    banner.position.set(0.3, 1.18, 0.05);
    bodyPivot.add(banner);

    // Golden selection halo on the ground
    const selectionRing = new THREE.Mesh(this.selectRingGeo, this.selectRingMat);
    selectionRing.position.y = 0.06;
    selectionRing.visible = army.id === this.selectedArmyId;
    root.add(selectionRing);

    // Invisible generous click cylinder collider for effortless clicking
    const pickCollider = new THREE.Mesh(this.colliderGeo, this.invisibleMat);
    pickCollider.position.y = 0.75;
    pickCollider.userData = { armyId: army.id, locationId: army.locationId };
    root.add(pickCollider);

    // Floating crispy strength & morale pill sprite
    const badgeCanvas = document.createElement('canvas');
    badgeCanvas.width = 192;
    badgeCanvas.height = 72;
    const badgeTex = new THREE.CanvasTexture(badgeCanvas);
    badgeTex.colorSpace = THREE.SRGBColorSpace;
    const badgeSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: badgeTex,
        transparent: true,
        depthTest: false,
      })
    );
    badgeSprite.position.set(0, 1.95, 0);
    badgeSprite.scale.set(2.25, 0.84, 1);
    badgeSprite.renderOrder = 25;
    root.add(badgeSprite);

    return {
      id: army.id,
      root,
      bodyPivot,
      selectionRing,
      badgeSprite,
      badgeCanvas,
      badgeTex,
      pickCollider,
      lastBadgeKey: '',
      targetPos: new THREE.Vector3(),
      facingYaw: 0,
      isMoving: false,
      hopPhase: Math.random() * Math.PI * 2,
      dustTimer: 0,
    };
  }

  private updateArmyBadge(actor: ArmyActor, army: RenderArmyState): void {
    const strText = formatCompactNumber(army.totalStrength);
    const moraleBucket = Math.round(THREE.MathUtils.clamp(army.moraleRatio, 0, 1) * 20);
    const key = `${strText}|${moraleBucket}|${army.color}|${army.isRaisedLevy ? 1 : 0}|${army.isRetreating ? 1 : 0}`;
    if (key === actor.lastBadgeKey) return;
    actor.lastBadgeKey = key;
    actor.pickCollider.userData.locationId = army.locationId;

    const ctx = actor.badgeCanvas.getContext('2d')!;
    const w = actor.badgeCanvas.width;
    const h = actor.badgeCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Rounded buttercream storybook pill with cocoa outline
    drawRoundedRect(ctx, 8, 8, w - 16, h - 16, 18);
    ctx.fillStyle = '#fff8e8';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#4a3525';
    ctx.stroke();

    // Nation color emblem dot on left
    ctx.fillStyle = army.color || '#e0584f';
    ctx.beginPath();
    ctx.arc(34, h * 0.47, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#4a3525';
    ctx.stroke();

    // Tiny levy / regular icon indicator inside dot
    ctx.fillStyle = '#fff9eb';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(army.isRaisedLevy ? 'L' : '★', 34, h * 0.48);

    // Strength number
    ctx.fillStyle = army.isRetreating ? '#c4453c' : '#3d2817';
    ctx.font = '900 26px "Fredoka", "Nunito", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(strText, 58, h * 0.42);

    // Morale bar along bottom of pill
    const barX = 58;
    const barY = h - 22;
    const barW = w - 76;
    const barH = 8;
    drawRoundedRect(ctx, barX, barY, barW, barH, 4);
    ctx.fillStyle = '#dfd0b4';
    ctx.fill();

    const ratio = THREE.MathUtils.clamp(army.moraleRatio, 0, 1);
    drawRoundedRect(ctx, barX, barY, Math.max(4, barW * ratio), barH, 4);
    ctx.fillStyle = ratio > 0.55 ? '#58bd6e' : ratio > 0.25 ? '#e8b343' : '#de524c';
    ctx.fill();

    actor.badgeTex.needsUpdate = true;
  }

  // --------------------------------------------------------------------------
  // Cute Wooden Cog / Caravel Toy Ships
  // --------------------------------------------------------------------------
  private syncNavies(list: RenderNavyState[]): void {
    const activeIds = new Set<string>();

    for (const navy of list) {
      activeIds.add(navy.id);
      const locInfo = this.getInterpolatedPos(navy.locationId, navy.nextLocationId, navy.moveProgress, true);
      if (!locInfo) continue;

      let actor = this.navies.get(navy.id);
      if (!actor) {
        actor = this.createToyShipActor(navy);
        actor.root.position.copy(locInfo.pos);
        this.navies.set(navy.id, actor);
        this.group.add(actor.root);
      }

      actor.targetPos.copy(locInfo.pos);
      if (locInfo.moving) {
        actor.facingYaw = locInfo.yaw;
      }
      actor.isMoving = locInfo.moving;
      actor.selectionRing.visible = navy.id === this.selectedNavyId;

      this.updateNavyBadge(actor, navy);
    }

    for (const [id, actor] of this.navies.entries()) {
      if (!activeIds.has(id)) {
        this.group.remove(actor.root);
        this.disposeNavyActor(actor);
        this.navies.delete(id);
      }
    }
  }

  private createToyShipActor(navy: RenderNavyState): NavyActor {
    const root = new THREE.Group();
    const hullPivot = new THREE.Group();
    root.add(hullPivot);

    const nationMat = createCuteToonMaterial(navy.color || '#3e85c4', { side: THREE.DoubleSide });

    // Rounded walnut hull + prow + raised stern castle
    const hull = new THREE.Mesh(this.hullGeo, this.woodMat);
    hull.position.y = 0.16;
    hull.castShadow = true;
    hullPivot.add(hull);

    const bow = new THREE.Mesh(this.bowGeo, this.woodMat);
    bow.position.set(0, 0.16, 0.72);
    bow.rotation.z = Math.PI / 4;
    hullPivot.add(bow);

    const stern = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.34), this.woodMat);
    stern.position.set(0, 0.34, -0.36);
    hullPivot.add(stern);

    // Central wooden mast
    const mast = new THREE.Mesh(this.mastGeo, this.woodMat);
    mast.position.set(0, 0.72, 0.05);
    hullPivot.add(mast);

    // Puffy billowed cream sail!
    const sail = new THREE.Mesh(this.sailGeo, this.sailCreamMat);
    sail.position.set(0, 0.76, 0.14);
    sail.scale.set(1.05, 1.0, 0.55);
    sail.castShadow = true;
    hullPivot.add(sail);

    // Nation-colored sail stripe & top pennant
    const pennant = new THREE.Mesh(this.bannerGeo, nationMat);
    pennant.position.set(0, 1.24, 0.05);
    pennant.scale.set(0.85, 0.72, 1);
    hullPivot.add(pennant);

    const selectionRing = new THREE.Mesh(this.selectRingGeo, this.selectRingMat);
    selectionRing.position.y = 0.06;
    selectionRing.scale.setScalar(1.2);
    selectionRing.visible = navy.id === this.selectedNavyId;
    root.add(selectionRing);

    const pickCollider = new THREE.Mesh(this.colliderGeo, this.invisibleMat);
    pickCollider.position.y = 0.65;
    pickCollider.userData = { navyId: navy.id, locationId: navy.locationId };
    root.add(pickCollider);

    const badgeCanvas = document.createElement('canvas');
    badgeCanvas.width = 160;
    badgeCanvas.height = 60;
    const badgeTex = new THREE.CanvasTexture(badgeCanvas);
    badgeTex.colorSpace = THREE.SRGBColorSpace;
    const badgeSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false })
    );
    badgeSprite.position.set(0, 1.82, 0);
    badgeSprite.scale.set(1.9, 0.72, 1);
    badgeSprite.renderOrder = 25;
    root.add(badgeSprite);

    return {
      id: navy.id,
      root,
      hullPivot,
      selectionRing,
      badgeSprite,
      badgeCanvas,
      badgeTex,
      pickCollider,
      lastBadgeKey: '',
      targetPos: new THREE.Vector3(),
      facingYaw: 0,
      isMoving: false,
      bobPhase: Math.random() * Math.PI * 2,
    };
  }

  private updateNavyBadge(actor: NavyActor, navy: RenderNavyState): void {
    const key = `${navy.shipCount}|${navy.color}|${navy.mission}`;
    if (key === actor.lastBadgeKey) return;
    actor.lastBadgeKey = key;
    actor.pickCollider.userData.locationId = navy.locationId;

    const ctx = actor.badgeCanvas.getContext('2d')!;
    const w = actor.badgeCanvas.width;
    const h = actor.badgeCanvas.height;
    ctx.clearRect(0, 0, w, h);

    drawRoundedRect(ctx, 6, 6, w - 12, h - 12, 16);
    ctx.fillStyle = '#effaff';
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#2d4e66';
    ctx.stroke();

    ctx.fillStyle = navy.color || '#3e85c4';
    ctx.beginPath();
    ctx.arc(30, h / 2, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#243c4f';
    ctx.font = '900 24px "Fredoka", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`⚓ ${navy.shipCount}`, 52, h / 2 + 1);

    actor.badgeTex.needsUpdate = true;
  }

  // --------------------------------------------------------------------------
  // Cute Combat VFX (Tumbling Cartoon Cloud-Puff + Crossed Swords + Spark Pops)
  // --------------------------------------------------------------------------
  private syncBattles(list: RenderBattleState[]): void {
    const activeIds = new Set<string>();

    for (const battle of list) {
      activeIds.add(battle.id);
      const loc = this.worldStatic?.locations[battle.locationId];
      if (!loc) continue;
      const topY = getLandTopY(loc);

      let vfx = this.battles.get(battle.id);
      if (!vfx) {
        vfx = this.createBattleVfx(battle);
        this.battles.set(battle.id, vfx);
        this.group.add(vfx.root);
      }

      vfx.root.position.set(loc.centroid[0], topY + 0.15, loc.centroid[1]);
      this.updateBattleBadge(vfx, battle);
    }

    for (const [id, vfx] of this.battles.entries()) {
      if (!activeIds.has(id)) {
        this.group.remove(vfx.root);
        vfx.badgeTex.dispose();
        (vfx.badgeSprite.material as THREE.Material).dispose();
        this.battles.delete(id);
      }
    }
  }

  private createBattleVfx(battle: RenderBattleState): BattleVfxActor {
    const root = new THREE.Group();

    // 1. Tumbling puffy cartoon fight-cloud cluster
    const clouds: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(this.battlePuffGeo, this.battlePuffMat);
      clouds.push(m);
      root.add(m);
    }

    // 2. Bobbing crossed swords emblem above the cloud
    const swordsGroup = new THREE.Group();
    swordsGroup.position.y = 1.4;
    for (const sign of [-1, 1]) {
      const sword = new THREE.Group();
      const blade = new THREE.Mesh(this.swordBladeGeo, this.steelMat);
      blade.position.y = 0.25;
      const guard = new THREE.Mesh(this.swordGuardGeo, this.goldMat);
      guard.position.y = -0.18;
      sword.add(blade, guard);
      sword.rotation.z = sign * 0.68;
      swordsGroup.add(sword);
    }
    root.add(swordsGroup);

    // 3. Tiny golden spark pops flying outward
    const sparks: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(this.sparkGeo, this.sparkMat);
      sparks.push(s);
      root.add(s);
    }

    // 4. Floating Battle Strength + Morale Badge
    const badgeCanvas = document.createElement('canvas');
    badgeCanvas.width = 256;
    badgeCanvas.height = 84;
    const badgeTex = new THREE.CanvasTexture(badgeCanvas);
    badgeTex.colorSpace = THREE.SRGBColorSpace;
    const badgeSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false })
    );
    badgeSprite.position.set(0, 2.55, 0);
    badgeSprite.scale.set(3.1, 1.02, 1);
    badgeSprite.renderOrder = 30;
    root.add(badgeSprite);

    return {
      id: battle.id,
      root,
      clouds,
      swordsGroup,
      sparks,
      badgeSprite,
      badgeCanvas,
      badgeTex,
      lastBadgeKey: '',
    };
  }

  private updateBattleBadge(vfx: BattleVfxActor, battle: RenderBattleState): void {
    const aStr = formatCompactNumber(battle.attackerStrength);
    const dStr = formatCompactNumber(battle.defenderStrength);
    const aMor = Math.round(THREE.MathUtils.clamp(battle.attackerMorale / 3.5, 0, 1) * 16);
    const dMor = Math.round(THREE.MathUtils.clamp(battle.defenderMorale / 3.5, 0, 1) * 16);
    const key = `${aStr}|${dStr}|${aMor}|${dMor}|${battle.phase}`;
    if (key === vfx.lastBadgeKey) return;
    vfx.lastBadgeKey = key;

    const ctx = vfx.badgeCanvas.getContext('2d')!;
    const w = vfx.badgeCanvas.width;
    const h = vfx.badgeCanvas.height;
    ctx.clearRect(0, 0, w, h);

    drawRoundedRect(ctx, 6, 6, w - 12, h - 12, 18);
    ctx.fillStyle = '#fff5e0';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#99332b';
    ctx.stroke();

    // Attacker (left) vs Defender (right)
    ctx.fillStyle = battle.attackerColor || '#d9534f';
    ctx.fillRect(18, 16, 98, 28);
    ctx.fillStyle = battle.defenderColor || '#428bca';
    ctx.fillRect(w - 116, 16, 98, 28);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 20px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(aStr, 67, 31);
    ctx.fillText(dStr, w - 67, 31);

    ctx.fillStyle = '#4a3525';
    ctx.font = '900 20px sans-serif';
    ctx.fillText('⚔', w / 2, 31);

    // Dual morale bars
    const aRatio = THREE.MathUtils.clamp(battle.attackerMorale / 3.5, 0.05, 1);
    const dRatio = THREE.MathUtils.clamp(battle.defenderMorale / 3.5, 0.05, 1);
    drawRoundedRect(ctx, 18, 52, 98, 12, 5);
    ctx.fillStyle = '#dfd0b4';
    ctx.fill();
    drawRoundedRect(ctx, 18, 52, 98 * aRatio, 12, 5);
    ctx.fillStyle = '#58bd6e';
    ctx.fill();

    drawRoundedRect(ctx, w - 116, 52, 98, 12, 5);
    ctx.fillStyle = '#dfd0b4';
    ctx.fill();
    drawRoundedRect(ctx, w - 116, 52, 98 * dRatio, 12, 5);
    ctx.fillStyle = '#52a3de';
    ctx.fill();

    vfx.badgeTex.needsUpdate = true;
  }

  // --------------------------------------------------------------------------
  // Cute Siege VFX (Mini Wooden Trebuchet + Smoke Puffs + Circular Progress Pie)
  // --------------------------------------------------------------------------
  private syncSieges(list: RenderSiegeState[]): void {
    const activeIds = new Set<string>();

    for (const siege of list) {
      activeIds.add(siege.id);
      const loc = this.worldStatic?.locations[siege.locationId];
      if (!loc) continue;
      const topY = getLandTopY(loc);

      let vfx = this.sieges.get(siege.id);
      if (!vfx) {
        vfx = this.createSiegeVfx(siege);
        this.sieges.set(siege.id, vfx);
        this.group.add(vfx.root);
      }

      vfx.root.position.set(loc.centroid[0] + 0.55, topY, loc.centroid[1] + 0.45);
      this.updateSiegePie(vfx, siege);
    }

    for (const [id, vfx] of this.sieges.entries()) {
      if (!activeIds.has(id)) {
        this.group.remove(vfx.root);
        vfx.pieTex.dispose();
        (vfx.pieSprite.material as THREE.Material).dispose();
        this.sieges.delete(id);
      }
    }
  }

  private createSiegeVfx(siege: RenderSiegeState): SiegeVfxActor {
    const root = new THREE.Group();

    // Cute miniature wooden trebuchet frame
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 0.34), this.woodMat);
    base.position.y = 0.05;
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.08), this.woodMat);
    postL.position.set(0, 0.28, 0.14);
    const postR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.08), this.woodMat);
    postR.position.set(0, 0.28, -0.14);
    root.add(base, postL, postR);

    const armPivot = new THREE.Group();
    armPivot.position.set(0, 0.45, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.06, 0.06), this.woodMat);
    arm.position.x = 0.12;
    const counterweight = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.16), this.steelMat);
    counterweight.position.set(-0.24, -0.08, 0);
    armPivot.add(arm, counterweight);
    root.add(armPivot);

    // Rising cartoon smoke puffs
    const smokePuffs: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Mesh(this.smokeGeo, this.smokeMat);
      smokePuffs.push(p);
      root.add(p);
    }

    // Floating circular progress pie
    const pieCanvas = document.createElement('canvas');
    pieCanvas.width = 128;
    pieCanvas.height = 128;
    const pieTex = new THREE.CanvasTexture(pieCanvas);
    pieTex.colorSpace = THREE.SRGBColorSpace;
    const pieSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: pieTex, transparent: true, depthTest: false })
    );
    pieSprite.position.set(0, 1.85, 0);
    pieSprite.scale.set(1.25, 1.25, 1);
    pieSprite.renderOrder = 28;
    root.add(pieSprite);

    return {
      id: siege.id,
      root,
      armPivot,
      smokePuffs,
      pieSprite,
      pieCanvas,
      pieTex,
      lastProgressKey: '',
    };
  }

  private updateSiegePie(vfx: SiegeVfxActor, siege: RenderSiegeState): void {
    const pct = Math.round(THREE.MathUtils.clamp(siege.progress, 0, 100));
    const key = `${pct}|${siege.breach}|${siege.besiegerColor}`;
    if (key === vfx.lastProgressKey) return;
    vfx.lastProgressKey = key;

    const ctx = vfx.pieCanvas.getContext('2d')!;
    const cx = 64;
    const cy = 64;
    const r = 46;
    ctx.clearRect(0, 0, 128, 128);

    // Parchment background disc
    ctx.beginPath();
    ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
    ctx.fillStyle = '#fff6e0';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#4a3525';
    ctx.stroke();

    // Progress pie wedge
    if (pct > 0) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r - 2, -Math.PI / 2, -Math.PI / 2 + (pct / 100) * Math.PI * 2);
      ctx.closePath();
      ctx.fillStyle = siege.besiegerColor || '#e0664c';
      ctx.fill();
    }

    // Center cream cap with percentage text
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fillStyle = '#fff9eb';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#4a3525';
    ctx.stroke();

    ctx.fillStyle = '#3d2817';
    ctx.font = '900 22px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${pct}%`, cx, cy + 1);

    vfx.pieTex.needsUpdate = true;
  }

  // --------------------------------------------------------------------------
  // Animated Dotted Right-Click Movement Arrow Preview
  // --------------------------------------------------------------------------
  public setMovePreview(fromLocationId: string | null, toLocationId: string | null): void {
    this.clearMovePreview();
    if (!fromLocationId || !toLocationId || fromLocationId === toLocationId || !this.worldStatic) {
      return;
    }
    const locA = this.worldStatic.locations[fromLocationId];
    const locB = this.worldStatic.locations[toLocationId];
    if (!locA || !locB) return;

    const p0 = new THREE.Vector3(locA.centroid[0], getLandTopY(locA) + 0.35, locA.centroid[1]);
    const p2 = new THREE.Vector3(locB.centroid[0], getLandTopY(locB) + 0.35, locB.centroid[1]);
    const dist = p0.distanceTo(p2);
    const mid = p0.clone().lerp(p2, 0.5);
    mid.y += Math.min(4.2, Math.max(1.2, dist * 0.2));

    this.arrowCurve = new THREE.QuadraticBezierCurve3(p0, mid, p2);

    const dotCount = Math.max(6, Math.min(22, Math.round(dist * 1.4)));
    const dotGeo = new THREE.SphereGeometry(0.18, 8, 6);
    const dotMat = new THREE.MeshBasicMaterial({ color: '#ffe169' });

    for (let i = 0; i < dotCount; i++) {
      const dot = new THREE.Mesh(dotGeo, dotMat);
      this.arrowGroup.add(dot);
      this.arrowDots.push(dot);
    }

    const headGeo = new THREE.ConeGeometry(0.42, 0.78, 8);
    headGeo.rotateX(Math.PI / 2);
    const headMat = new THREE.MeshBasicMaterial({ color: '#ffbe3d' });
    this.arrowHead = new THREE.Mesh(headGeo, headMat);
    const dir = p2.clone().sub(mid).normalize();
    this.arrowHead.position.copy(p2).addScaledVector(dir, -0.2);
    this.arrowHead.lookAt(p2.clone().add(dir));
    this.arrowGroup.add(this.arrowHead);

    const ringGeo = new THREE.RingGeometry(0.55, 0.85, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#ffd64d',
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.arrowTargetRing = new THREE.Mesh(ringGeo, ringMat);
    this.arrowTargetRing.position.set(p2.x, getLandTopY(locB) + 0.14, p2.z);
    this.arrowGroup.add(this.arrowTargetRing);
  }

  private clearMovePreview(): void {
    while (this.arrowGroup.children.length > 0) {
      const c = this.arrowGroup.children[0];
      this.arrowGroup.remove(c);
      if (c instanceof THREE.Mesh) {
        c.geometry.dispose();
        if (c.material instanceof THREE.Material) c.material.dispose();
      }
    }
    this.arrowDots = [];
    this.arrowHead = null;
    this.arrowTargetRing = null;
    this.arrowCurve = null;
  }

  private spawnDustPuff(x: number, y: number, z: number): void {
    if (this.dustPuffs.length > 48) return;
    const mesh = new THREE.Mesh(this.dustGeo, this.dustMat);
    mesh.position.set(x + (Math.random() - 0.5) * 0.25, y + 0.12, z + (Math.random() - 0.5) * 0.25);
    mesh.scale.setScalar(0.65);
    this.dustGroup.add(mesh);
    this.dustPuffs.push({
      mesh,
      vx: (Math.random() - 0.5) * 0.4,
      vy: 0.45 + Math.random() * 0.35,
      vz: (Math.random() - 0.5) * 0.4,
      age: 0,
      maxAge: 0.65,
    });
  }

  // --------------------------------------------------------------------------
  // Per-Frame Playful Animations
  // --------------------------------------------------------------------------
  public update(elapsed: number, dt: number, zoomFraction: number): void {
    if (!this.group.visible) return;
    const smoothPos = Math.min(1, dt * 10);
    // Slightly boost miniature scale when zoomed out so armies remain 100% readable!
    const unitScale = THREE.MathUtils.lerp(0.95, 1.55, zoomFraction);

    // 1. Chibi Armies: playful bounce/hop along paths + dust puffs + gentle idle breathe
    for (const actor of this.armies.values()) {
      actor.root.position.lerp(actor.targetPos, smoothPos);
      actor.root.scale.setScalar(unitScale);

      // Smoothly turn to face marching direction
      const dYaw = Math.atan2(
        Math.sin(actor.facingYaw - actor.bodyPivot.rotation.y),
        Math.cos(actor.facingYaw - actor.bodyPivot.rotation.y)
      );
      actor.bodyPivot.rotation.y += dYaw * Math.min(1, dt * 10);

      if (actor.isMoving) {
        actor.hopPhase += dt * 10.5;
        const hop = Math.abs(Math.sin(actor.hopPhase));
        actor.bodyPivot.position.y = hop * 0.42;
        // Cute squash-and-stretch on hop!
        const stretch = 1 + (hop - 0.35) * 0.16;
        const squash = 1 / Math.sqrt(stretch);
        actor.bodyPivot.scale.set(squash, stretch, squash);
        actor.bodyPivot.rotation.z = Math.sin(actor.hopPhase) * 0.14;

        actor.dustTimer -= dt;
        if (actor.dustTimer <= 0 && hop < 0.25) {
          this.spawnDustPuff(actor.root.position.x, actor.root.position.y, actor.root.position.z);
          actor.dustTimer = 0.22;
        }
      } else {
        // Gentle cheerful idle breathing
        const idle = Math.sin(elapsed * 2.8 + actor.hopPhase) * 0.04;
        actor.bodyPivot.position.y = THREE.MathUtils.lerp(actor.bodyPivot.position.y, Math.max(0, idle), Math.min(1, dt * 10));
        actor.bodyPivot.scale.set(1 - idle * 0.4, 1 + idle * 0.7, 1 - idle * 0.4);
        actor.bodyPivot.rotation.z = THREE.MathUtils.lerp(actor.bodyPivot.rotation.z, 0, Math.min(1, dt * 10));
      }

      if (actor.selectionRing.visible) {
        const pulse = 1 + Math.sin(elapsed * 5) * 0.1;
        actor.selectionRing.scale.setScalar(pulse);
      }
    }

    // 2. Toy Ships: gentle wave bob & roll
    for (const actor of this.navies.values()) {
      actor.root.position.lerp(actor.targetPos, smoothPos);
      actor.root.scale.setScalar(unitScale);

      const dYaw = Math.atan2(
        Math.sin(actor.facingYaw - actor.hullPivot.rotation.y),
        Math.cos(actor.facingYaw - actor.hullPivot.rotation.y)
      );
      actor.hullPivot.rotation.y += dYaw * Math.min(1, dt * 8);
      actor.hullPivot.position.y = Math.sin(elapsed * 2.6 + actor.bobPhase) * 0.08;
      actor.hullPivot.rotation.z = Math.sin(elapsed * 2.1 + actor.bobPhase) * 0.12;
      actor.hullPivot.rotation.x = Math.cos(elapsed * 1.8 + actor.bobPhase) * 0.07;

      if (actor.selectionRing.visible) {
        actor.selectionRing.scale.setScalar(1.2 + Math.sin(elapsed * 5) * 0.1);
      }
    }

    // 3. Cartoon Dust Puffs
    for (let i = this.dustPuffs.length - 1; i >= 0; i--) {
      const p = this.dustPuffs[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        this.dustGroup.remove(p.mesh);
        this.dustPuffs.splice(i, 1);
        continue;
      }
      const frac = p.age / p.maxAge;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar((1 - frac) * 1.15);
    }

    // 4. Battle VFX: tumbling fight cloud + bouncing crossed swords + spark pops
    for (const vfx of this.battles.values()) {
      vfx.root.scale.setScalar(unitScale);
      for (let i = 0; i < vfx.clouds.length; i++) {
        const angle = elapsed * 4.2 + (i / vfx.clouds.length) * Math.PI * 2;
        const r = 0.42 + Math.sin(elapsed * 7 + i * 2) * 0.12;
        vfx.clouds[i].position.set(
          Math.cos(angle) * r,
          0.42 + Math.abs(Math.sin(elapsed * 6 + i)) * 0.28,
          Math.sin(angle) * r
        );
        vfx.clouds[i].scale.setScalar(0.8 + Math.sin(elapsed * 8 + i) * 0.25);
      }
      vfx.swordsGroup.position.y = 1.38 + Math.sin(elapsed * 6.5) * 0.14;
      vfx.swordsGroup.rotation.y = Math.sin(elapsed * 3.5) * 0.4;

      for (let i = 0; i < vfx.sparks.length; i++) {
        const life = (elapsed * 2.2 + i / vfx.sparks.length) % 1;
        const angle = i * 1.05 + elapsed * 1.5;
        const dist = 0.35 + life * 0.95;
        vfx.sparks[i].position.set(
          Math.cos(angle) * dist,
          0.55 + Math.sin(life * Math.PI) * 0.85,
          Math.sin(angle) * dist
        );
        vfx.sparks[i].scale.setScalar(Math.max(0.01, (1 - life) * 1.1));
      }
    }

    // 5. Siege VFX: trebuchet lobbing cycle + rising smoke puffs
    for (const vfx of this.sieges.values()) {
      vfx.root.scale.setScalar(unitScale);
      const lob = Math.sin(elapsed * 3.2);
      vfx.armPivot.rotation.z = lob > 0.6 ? (lob - 0.6) * 2.4 : -0.35;

      for (let i = 0; i < vfx.smokePuffs.length; i++) {
        const life = (elapsed * 0.75 + i / vfx.smokePuffs.length) % 1;
        vfx.smokePuffs[i].position.set(
          -0.35 + Math.sin(life * 5 + i) * 0.15,
          0.35 + life * 1.25,
          -0.25 + Math.cos(life * 4 + i) * 0.12
        );
        vfx.smokePuffs[i].scale.setScalar(Math.max(0.01, Math.sin(life * Math.PI) * 1.15));
      }
    }

    // 6. Animate Marching Dotted Move Preview Arrow
    if (this.arrowCurve && this.arrowDots.length > 0) {
      const n = this.arrowDots.length;
      const offset = (elapsed * 0.85) % 1;
      for (let i = 0; i < n; i++) {
        const t = ((i + offset) / n) * 0.92;
        const pt = this.arrowCurve.getPoint(t);
        this.arrowDots[i].position.copy(pt);
        const pulse = 0.78 + Math.sin(elapsed * 6 + i * 0.6) * 0.22;
        this.arrowDots[i].scale.setScalar(pulse);
      }
      if (this.arrowTargetRing) {
        const rp = 1 + Math.sin(elapsed * 5.5) * 0.14;
        this.arrowTargetRing.scale.setScalar(rp);
      }
    }
  }

  private rebuildPickables(): void {
    this.pickableUnitMeshes.length = 0;
    for (const a of this.armies.values()) {
      this.pickableUnitMeshes.push(a.pickCollider);
    }
    for (const n of this.navies.values()) {
      this.pickableUnitMeshes.push(n.pickCollider);
    }
  }

  private disposeArmyActor(actor: ArmyActor): void {
    actor.badgeTex.dispose();
    (actor.badgeSprite.material as THREE.Material).dispose();
  }

  private disposeNavyActor(actor: NavyActor): void {
    actor.badgeTex.dispose();
    (actor.badgeSprite.material as THREE.Material).dispose();
  }

  private clearAllActors(): void {
    for (const a of this.armies.values()) {
      this.group.remove(a.root);
      this.disposeArmyActor(a);
    }
    this.armies.clear();
    for (const n of this.navies.values()) {
      this.group.remove(n.root);
      this.disposeNavyActor(n);
    }
    this.navies.clear();
    for (const b of this.battles.values()) {
      this.group.remove(b.root);
      b.badgeTex.dispose();
    }
    this.battles.clear();
    for (const s of this.sieges.values()) {
      this.group.remove(s.root);
      s.pieTex.dispose();
    }
    this.sieges.clear();
    this.pickableUnitMeshes.length = 0;
  }

  public dispose(): void {
    this.clearAllActors();
    this.clearMovePreview();
    this.headGeo.dispose();
    this.torsoGeo.dispose();
    this.helmetGeo.dispose();
    this.strawHatGeo.dispose();
    this.plumeGeo.dispose();
    this.shieldGeo.dispose();
    this.capeGeo.dispose();
    this.poleGeo.dispose();
    this.bannerGeo.dispose();
    this.selectRingGeo.dispose();
    this.colliderGeo.dispose();
    this.hullGeo.dispose();
    this.bowGeo.dispose();
    this.mastGeo.dispose();
    this.sailGeo.dispose();
    this.battlePuffGeo.dispose();
    this.battlePuffMat.dispose();
    this.swordBladeGeo.dispose();
    this.swordGuardGeo.dispose();
    this.sparkGeo.dispose();
    this.sparkMat.dispose();
    this.smokeGeo.dispose();
    this.smokeMat.dispose();
    this.dustGeo.dispose();
    this.dustMat.dispose();
    this.faceMat.dispose();
    this.steelMat.dispose();
    this.strawMat.dispose();
    this.woodMat.dispose();
    this.sailCreamMat.dispose();
    this.goldMat.dispose();
    this.selectRingMat.dispose();
    this.invisibleMat.dispose();
  }
}

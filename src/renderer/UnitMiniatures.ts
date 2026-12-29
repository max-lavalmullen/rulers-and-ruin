// ============================================================================
// UnitMiniatures — Sleek Paradox-Style Military Unit Counters, Flat-Top
// Aircraft Carriers & Modern Warships, Chibi Armies, Wooden Toy Ships,
// Combat/Siege VFX, Animated 3D Nuclear Mushroom Clouds & Move Preview Arrows!
// ============================================================================

import * as THREE from 'three';
import type {
  RenderArmyState,
  RenderBattleState,
  RenderFrameState,
  RenderNavyState,
  RenderSiegeState,
  SimSnapshot,
} from '../shared/protocol';
import type {
  ArmyOrder,
  FlagSpec,
  MilitaryStrikeEvent,
  NukeStrikeEvent,
  UnitType,
  WorldStaticData,
} from '../shared/types';
import {
  createCuteToonMaterial,
  drawMiniFlagCanvas,
  drawRoundedRect,
  formatCompactNumber,
  getChibiFaceTexture,
  getLandTopY,
} from './ToonMaterials';

type NavalHullStyle = 'sail' | 'destroyer' | 'carrier';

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
  hullStyle: NavalHullStyle;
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

interface NukeCloudActor {
  id: string;
  root: THREE.Group;
  stem: THREE.Mesh;
  capGroup: THREE.Group;
  flashSphere: THREE.Mesh;
  shockwave: THREE.Mesh;
  age: number;
  maxAge: number;
}

interface MilitaryStrikeVfxActor {
  id: string;
  strikeType: MilitaryStrikeEvent['strikeType'];
  root: THREE.Group;
  actors: THREE.Object3D[];
  ring: THREE.Mesh;
  curve?: THREE.QuadraticBezierCurve3;
  age: number;
  maxAge: number;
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

  // Nuclear Mushroom Cloud & HOI4 Military Strike VFX registry
  private readonly nukeGroup = new THREE.Group();
  private readonly nukeClouds: NukeCloudActor[] = [];
  private readonly seenNukeIds = new Set<string>();
  private readonly strikeGroup = new THREE.Group();
  private readonly strikeVfxs: MilitaryStrikeVfxActor[] = [];
  private readonly seenStrikeIds = new Set<string>();

  private selectedArmyId: string | null = null;
  private selectedNavyId: string | null = null;

  // Cartoon dust puffs spawned when armies move
  private readonly dustGroup = new THREE.Group();
  private readonly dustPuffs: DustPuff[] = [];
  private readonly dustGeo = new THREE.IcosahedronGeometry(0.14, 0);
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

  // Shared geometries & materials for sleek chibi/tactical units
  private readonly headGeo = new THREE.SphereGeometry(0.24, 10, 8);
  private readonly torsoGeo = new THREE.CapsuleGeometry(0.18, 0.22, 5, 10);
  private readonly helmetGeo = new THREE.SphereGeometry(0.26, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56);
  private readonly strawHatGeo = new THREE.ConeGeometry(0.36, 0.18, 10);
  private readonly plumeGeo = new THREE.SphereGeometry(0.09, 8, 6);
  private readonly shieldGeo = new THREE.CylinderGeometry(0.2, 0.17, 0.06, 10);
  private readonly capeGeo = new THREE.BoxGeometry(0.26, 0.3, 0.05);
  private readonly poleGeo = new THREE.CylinderGeometry(0.02, 0.02, 1.15, 6);
  private readonly bannerGeo = new THREE.PlaneGeometry(0.38, 0.22);
  private readonly selectRingGeo = new THREE.RingGeometry(0.45, 0.64, 24);
  private readonly colliderGeo = new THREE.CylinderGeometry(0.7, 0.7, 1.5, 8);

  private readonly faceMat: THREE.MeshToonMaterial;
  private readonly steelMat = createCuteToonMaterial('#d9e1e8');
  private readonly navalGreyMat = createCuteToonMaterial('#6b7888');
  private readonly carrierDeckMat = createCuteToonMaterial('#3d4652');
  private readonly deckStripeMat = new THREE.MeshBasicMaterial({ color: '#f5f7fa' });
  private readonly jetMat = createCuteToonMaterial('#dce6f2');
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
  private readonly hullGeo = new THREE.BoxGeometry(0.56, 0.24, 1.04);
  private readonly bowGeo = new THREE.ConeGeometry(0.3, 0.42, 4);
  private readonly mastGeo = new THREE.CylinderGeometry(0.03, 0.038, 1.05, 6);
  private readonly sailGeo = new THREE.SphereGeometry(0.42, 10, 8, 0, Math.PI, 0.35, Math.PI * 0.58);
  private readonly battlePuffGeo = new THREE.IcosahedronGeometry(0.42, 1);
  private readonly battlePuffMat = createCuteToonMaterial('#fff6e5', { transparent: true, opacity: 0.92 });
  private readonly swordBladeGeo = new THREE.BoxGeometry(0.09, 0.85, 0.04);
  private readonly swordGuardGeo = new THREE.BoxGeometry(0.28, 0.07, 0.07);
  private readonly sparkGeo = new THREE.OctahedronGeometry(0.13, 0);
  private readonly sparkMat = new THREE.MeshBasicMaterial({ color: '#ffdd47' });
  private readonly smokeGeo = new THREE.IcosahedronGeometry(0.18, 0);
  private readonly smokeMat = new THREE.MeshBasicMaterial({
    color: '#e8e2d8',
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });

  // Nuclear Mushroom Cloud shared geometries
  private readonly nukeStemGeo = new THREE.CylinderGeometry(0.42, 0.78, 3.2, 12);
  private readonly nukeCapGeo = new THREE.SphereGeometry(1.45, 14, 10);
  private readonly nukeShockGeo = new THREE.RingGeometry(0.6, 1.25, 32);

  constructor(scene: THREE.Scene) {
    this.group.name = 'UnitMiniatures';
    this.faceMat = createCuteToonMaterial('#ffffff', { map: getChibiFaceTexture() });
    this.selectRingGeo.rotateX(-Math.PI / 2);
    this.shieldGeo.rotateX(Math.PI / 2);
    this.bannerGeo.translate(0.19, 0, 0);
    this.bowGeo.rotateX(Math.PI / 2);
    this.nukeStemGeo.translate(0, 1.6, 0);
    this.nukeShockGeo.rotateX(-Math.PI / 2);

    this.group.add(this.dustGroup, this.arrowGroup, this.nukeGroup, this.strikeGroup);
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

  public syncFrameState(renderFrame: RenderFrameState, snapshot: SimSnapshot | null = null): void {
    if (!this.worldStatic) return;

    this.syncArmies(renderFrame.armies, snapshot, renderFrame.countryFlags);
    this.syncNavies(renderFrame.navies, snapshot, renderFrame.date.year, renderFrame.countryFlags);
    this.syncBattles(renderFrame.battles);
    this.syncSieges(renderFrame.sieges);
    this.syncNukeStrikes(renderFrame.nukeStrikes ?? snapshot?.nukeStrikes ?? []);
    this.syncMilitaryStrikes(renderFrame.strikeEvents ?? snapshot?.strikeEvents ?? [], snapshot);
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
  // Sleeker Paradox-Style Military Armies & Tactical Counters
  // --------------------------------------------------------------------------
  private getDominantUnitIcon(army: RenderArmyState, snapshot: SimSnapshot | null): string {
    if (army.isRaisedLevy) return '🌾';
    const full = snapshot?.armies[army.id];
    if (!full || !full.regiments?.length) return '⚔';
    const counts: Partial<Record<UnitType, number>> = {};
    for (const r of full.regiments) {
      counts[r.unitType] = (counts[r.unitType] ?? 0) + r.strength;
    }
    if ((counts.mech ?? 0) > 0) return '🤖';
    if ((counts.aircraft ?? 0) > 0) return '✈';
    if ((counts.tank ?? 0) > 0) return '🛡';
    if ((counts.artillery ?? 0) > (counts.infantry ?? 0)) return '💣';
    if ((counts.cavalry ?? 0) > (counts.infantry ?? 0)) return '🐎';
    return '⚔';
  }

  private syncArmies(
    list: RenderArmyState[],
    snapshot: SimSnapshot | null,
    countryFlags?: Record<string, FlagSpec>
  ): void {
    const activeIds = new Set<string>();
    const stackIndexByLoc = new Map<string, number>();

    for (const army of list) {
      activeIds.add(army.id);
      const locInfo = this.getInterpolatedPos(army.locationId, army.nextLocationId, army.moveProgress, false);
      if (!locInfo) continue;

      const stackIdx = stackIndexByLoc.get(army.locationId) ?? 0;
      stackIndexByLoc.set(army.locationId, stackIdx + 1);
      if (!locInfo.moving && stackIdx > 0) {
        const a = stackIdx * 2.1;
        locInfo.pos.x += Math.cos(a) * 0.58;
        locInfo.pos.z += Math.sin(a) * 0.58;
      }

      let actor = this.armies.get(army.id);
      if (!actor) {
        actor = this.createChibiArmyActor(army);
        actor.root.position.copy(locInfo.pos);
        this.armies.set(army.id, actor);
        this.group.add(actor.root);
      }

      actor.targetPos.copy(locInfo.pos);
      if (locInfo.moving) actor.facingYaw = locInfo.yaw;
      actor.isMoving = locInfo.moving;
      actor.selectionRing.visible = army.id === this.selectedArmyId;

      const icon = this.getDominantUnitIcon(army, snapshot);
      const order = snapshot?.armies[army.id]?.order;
      const flagSpec = countryFlags?.[army.ownerId] ?? snapshot?.countries[army.ownerId]?.flagSpec;
      this.updateArmyBadge(actor, army, icon, flagSpec, order);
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

    const torso = new THREE.Mesh(this.torsoGeo, nationMat);
    torso.position.y = 0.3;
    torso.castShadow = true;
    bodyPivot.add(torso);

    const head = new THREE.Mesh(this.headGeo, this.faceMat);
    head.position.y = 0.66;
    head.rotation.y = -Math.PI / 2;
    head.castShadow = true;
    bodyPivot.add(head);

    if (army.isRaisedLevy) {
      const hat = new THREE.Mesh(this.strawHatGeo, this.strawMat);
      hat.position.y = 0.86;
      hat.castShadow = true;
      bodyPivot.add(hat);
    } else {
      const helmet = new THREE.Mesh(this.helmetGeo, this.steelMat);
      helmet.position.y = 0.68;
      helmet.castShadow = true;
      bodyPivot.add(helmet);

      const plume = new THREE.Mesh(this.plumeGeo, nationMat);
      plume.position.set(0, 0.99, -0.06);
      plume.scale.set(0.8, 1.05, 1.45);
      bodyPivot.add(plume);
    }

    const shield = new THREE.Mesh(this.shieldGeo, nationMat);
    shield.position.set(-0.23, 0.35, 0.13);
    shield.rotation.y = 0.4;
    const shieldBoss = new THREE.Mesh(this.plumeGeo, this.goldMat);
    shieldBoss.scale.setScalar(0.45);
    shieldBoss.position.z = 0.035;
    shield.add(shieldBoss);
    bodyPivot.add(shield);

    const cape = new THREE.Mesh(this.capeGeo, nationMat);
    cape.position.set(0, 0.34, -0.2);
    cape.rotation.x = 0.25;
    bodyPivot.add(cape);

    const pole = new THREE.Mesh(this.poleGeo, this.woodMat);
    pole.position.set(0.24, 0.56, 0.04);
    bodyPivot.add(pole);

    const banner = new THREE.Mesh(this.bannerGeo, bannerMat);
    banner.position.set(0.24, 0.98, 0.04);
    bodyPivot.add(banner);

    const selectionRing = new THREE.Mesh(this.selectRingGeo, this.selectRingMat);
    selectionRing.position.y = 0.06;
    selectionRing.visible = army.id === this.selectedArmyId;
    root.add(selectionRing);

    const pickCollider = new THREE.Mesh(this.colliderGeo, this.invisibleMat);
    pickCollider.position.y = 0.7;
    pickCollider.userData = { armyId: army.id, locationId: army.locationId };
    root.add(pickCollider);

    // Sleek Paradox-style tactical military counter badge
    const badgeCanvas = document.createElement('canvas');
    badgeCanvas.width = 208;
    badgeCanvas.height = 64;
    const badgeTex = new THREE.CanvasTexture(badgeCanvas);
    badgeTex.colorSpace = THREE.SRGBColorSpace;
    const badgeSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: badgeTex,
        transparent: true,
        depthTest: false,
      })
    );
    badgeSprite.position.set(0, 1.58, 0);
    badgeSprite.scale.set(2.15, 0.66, 1);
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

  private updateArmyBadge(
    actor: ArmyActor,
    army: RenderArmyState,
    icon: string,
    flagSpec?: FlagSpec,
    order?: ArmyOrder
  ): void {
    const strText = formatCompactNumber(army.totalStrength);
    const moraleBucket = Math.round(THREE.MathUtils.clamp(army.moraleRatio, 0, 1) * 20);
    const flagKey = flagSpec ? `${flagSpec.iso2 ?? ''}:${flagSpec.layout}:${flagSpec.useModernFlag ? 1 : 0}` : 'none';
    const orderKey = order ?? 'idle';
    const key = `${strText}|${moraleBucket}|${army.color}|${icon}|${flagKey}|${orderKey}|${army.isRetreating ? 1 : 0}|${army.inBattle ? 1 : 0}`;
    if (key === actor.lastBadgeKey) return;
    actor.lastBadgeKey = key;
    actor.pickCollider.userData.locationId = army.locationId;

    const ctx = actor.badgeCanvas.getContext('2d')!;
    const w = actor.badgeCanvas.width;
    const h = actor.badgeCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Sleek Paradox rectangular counter with crisp dark frame (blue/gold tint when entrenched or spearheading!)
    drawRoundedRect(ctx, 4, 4, w - 8, h - 8, 12);
    ctx.fillStyle = '#fff9ec';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = army.inBattle
      ? '#d93829'
      : order === 'spearhead'
        ? '#e07a24'
        : order === 'entrench_defense'
          ? '#3278b8'
          : '#3d2817';
    ctx.stroke();

    // Real National Flag on left side (falls back to nation heraldic color in medieval eras)
    if (flagSpec?.useModernFlag) {
      drawMiniFlagCanvas(ctx, 10, 13, 52, 36, flagSpec, army.color || '#e0584f');
    } else {
      ctx.save();
      drawRoundedRect(ctx, 10, 10, 48, h - 20, 8);
      ctx.fillStyle = army.color || '#e0584f';
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(icon, 34, h / 2 + 1);
    }

    // Crisp strength + tiny unit glyph when using modern flag
    ctx.fillStyle = army.isRetreating ? '#c4453c' : '#2e1d10';
    ctx.font = '900 24px "Fredoka", "Nunito", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const orderGlyph =
      order === 'spearhead'
        ? '⚡'
        : order === 'entrench_defense'
          ? '🛡'
          : order === 'frontline_attack'
            ? '»'
            : '';
    const displayText = flagSpec?.useModernFlag
      ? `${icon}${strText}${orderGlyph}`
      : `${strText}${orderGlyph}`;
    ctx.fillText(displayText, 68, h * 0.41);

    // Sleek morale bar along lower strip
    const barX = 68;
    const barY = h - 18;
    const barW = w - 82;
    const barH = 7;
    drawRoundedRect(ctx, barX, barY, barW, barH, 3);
    ctx.fillStyle = '#dfd0b4';
    ctx.fill();

    const ratio = THREE.MathUtils.clamp(army.moraleRatio, 0, 1);
    drawRoundedRect(ctx, barX, barY, Math.max(4, barW * ratio), barH, 3);
    ctx.fillStyle = ratio > 0.55 ? '#48b865' : ratio > 0.25 ? '#e8b343' : '#de4c45';
    ctx.fill();

    actor.badgeTex.needsUpdate = true;
  }

  // --------------------------------------------------------------------------
  // Flat-Top Aircraft Carriers, Modern Warships & Wooden Toy Sailing Ships
  // --------------------------------------------------------------------------
  private detectNavalHullStyle(
    navy: RenderNavyState,
    snapshot: SimSnapshot | null,
    year: number
  ): { style: NavalHullStyle; carriers: number } {
    const full = snapshot?.navies[navy.id];
    let carriers = 0;
    let modernShips = 0;
    if (full?.ships) {
      for (const grp of full.ships) {
        if (grp.type === 'carrier' && grp.count > 0) carriers += grp.count;
        if ((grp.type === 'destroyer' || grp.type === 'submarine') && grp.count > 0) {
          modernShips += grp.count;
        }
      }
    }
    if (carriers > 0) return { style: 'carrier', carriers };
    if (modernShips > 0 || year >= 1914) return { style: 'destroyer', carriers: 0 };
    return { style: 'sail', carriers: 0 };
  }

  private syncNavies(
    list: RenderNavyState[],
    snapshot: SimSnapshot | null,
    year: number,
    countryFlags?: Record<string, FlagSpec>
  ): void {
    const activeIds = new Set<string>();

    for (const navy of list) {
      activeIds.add(navy.id);
      const locInfo = this.getInterpolatedPos(navy.locationId, navy.nextLocationId, navy.moveProgress, true);
      if (!locInfo) continue;

      const { style, carriers } = this.detectNavalHullStyle(navy, snapshot, year);
      let actor = this.navies.get(navy.id);

      // Rebuild miniature if fleet upgrades from wooden cog -> destroyer -> Aircraft Carrier!
      if (actor && actor.hullStyle !== style) {
        this.group.remove(actor.root);
        this.disposeNavyActor(actor);
        this.navies.delete(navy.id);
        actor = undefined;
      }

      if (!actor) {
        actor = this.createNavalActor(navy, style);
        actor.root.position.copy(locInfo.pos);
        this.navies.set(navy.id, actor);
        this.group.add(actor.root);
      }

      actor.targetPos.copy(locInfo.pos);
      if (locInfo.moving) actor.facingYaw = locInfo.yaw;
      actor.isMoving = locInfo.moving;
      actor.selectionRing.visible = navy.id === this.selectedNavyId;

      const flagSpec = countryFlags?.[navy.ownerId] ?? snapshot?.countries[navy.ownerId]?.flagSpec;
      this.updateNavyBadge(actor, navy, carriers, style, flagSpec);
    }

    for (const [id, actor] of this.navies.entries()) {
      if (!activeIds.has(id)) {
        this.group.remove(actor.root);
        this.disposeNavyActor(actor);
        this.navies.delete(id);
      }
    }
  }

  private createNavalActor(navy: RenderNavyState, style: NavalHullStyle): NavyActor {
    const root = new THREE.Group();
    const hullPivot = new THREE.Group();
    root.add(hullPivot);

    const nationMat = createCuteToonMaterial(navy.color || '#3e85c4', { side: THREE.DoubleSide });

    if (style === 'carrier') {
      // Unmistakable Sleek Flat-Top Aircraft Carrier Miniature!
      const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.24, 1.85), this.navalGreyMat);
      lowerHull.position.y = 0.14;
      lowerHull.castShadow = true;

      // Angled flat-top flight deck
      const deck = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 2.08), this.carrierDeckMat);
      deck.position.y = 0.3;
      deck.castShadow = true;

      // White runway centerline & angled landing stripes
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 1.85), this.deckStripeMat);
      stripe.position.set(-0.08, 0.35, 0);
      const angledStripe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 1.15), this.deckStripeMat);
      angledStripe.position.set(-0.18, 0.35, -0.1);
      angledStripe.rotation.y = 0.22;

      // Starboard Island superstructure + radar mast + nation flag
      const island = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.36, 0.44), this.navalGreyMat);
      island.position.set(0.32, 0.5, -0.18);
      const radar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.32, 6), this.steelMat);
      radar.position.set(0.32, 0.8, -0.18);
      const flag = new THREE.Mesh(this.bannerGeo, nationMat);
      flag.position.set(0.32, 0.88, -0.18);
      flag.scale.set(0.7, 0.65, 1);

      // 3 adorable tiny parked delta-wing fighter jets on deck!
      const jetGeo = new THREE.ConeGeometry(0.11, 0.28, 3);
      jetGeo.rotateX(Math.PI / 2);
      for (let j = 0; j < 3; j++) {
        const jet = new THREE.Mesh(jetGeo, this.jetMat);
        jet.position.set(0.14, 0.38, 0.52 - j * 0.38);
        jet.rotation.y = -0.35;
        hullPivot.add(jet);
      }

      hullPivot.add(lowerHull, deck, stripe, angledStripe, island, radar, flag);
    } else if (style === 'destroyer') {
      // Sleek Modern Steel Naval Cruiser / Destroyer
      const hull = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 1.48), this.navalGreyMat);
      hull.position.y = 0.12;
      hull.castShadow = true;
      const prow = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.46, 4).rotateX(Math.PI / 2), this.navalGreyMat);
      prow.position.set(0, 0.13, 0.92);
      prow.rotation.z = Math.PI / 4;
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.42), this.steelMat);
      bridge.position.set(0, 0.36, 0.05);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.42, 6), this.steelMat);
      mast.position.set(0, 0.68, 0.05);
      const flag = new THREE.Mesh(this.bannerGeo, nationMat);
      flag.position.set(0, 0.78, 0.05);
      flag.scale.set(0.7, 0.62, 1);

      hullPivot.add(hull, prow, bridge, mast, flag);
    } else {
      // Classic Cute Wooden Cog / Caravel Toy Ship
      const hull = new THREE.Mesh(this.hullGeo, this.woodMat);
      hull.position.y = 0.15;
      hull.castShadow = true;
      const bow = new THREE.Mesh(this.bowGeo, this.woodMat);
      bow.position.set(0, 0.15, 0.68);
      bow.rotation.z = Math.PI / 4;
      const stern = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.32), this.woodMat);
      stern.position.set(0, 0.3, -0.34);
      const mast = new THREE.Mesh(this.mastGeo, this.woodMat);
      mast.position.set(0, 0.66, 0.04);
      const sail = new THREE.Mesh(this.sailGeo, this.sailCreamMat);
      sail.position.set(0, 0.7, 0.12);
      sail.scale.set(1.0, 0.95, 0.55);
      sail.castShadow = true;
      const pennant = new THREE.Mesh(this.bannerGeo, nationMat);
      pennant.position.set(0, 1.15, 0.04);
      pennant.scale.set(0.8, 0.68, 1);

      hullPivot.add(hull, bow, stern, mast, sail, pennant);
    }

    const selectionRing = new THREE.Mesh(this.selectRingGeo, this.selectRingMat);
    selectionRing.position.y = 0.06;
    selectionRing.scale.setScalar(style === 'carrier' ? 1.55 : 1.15);
    selectionRing.visible = navy.id === this.selectedNavyId;
    root.add(selectionRing);

    const pickCollider = new THREE.Mesh(this.colliderGeo, this.invisibleMat);
    pickCollider.position.y = 0.65;
    pickCollider.scale.setScalar(style === 'carrier' ? 1.35 : 1.0);
    pickCollider.userData = { navyId: navy.id, locationId: navy.locationId };
    root.add(pickCollider);

    const badgeCanvas = document.createElement('canvas');
    badgeCanvas.width = 176;
    badgeCanvas.height = 56;
    const badgeTex = new THREE.CanvasTexture(badgeCanvas);
    badgeTex.colorSpace = THREE.SRGBColorSpace;
    const badgeSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false })
    );
    badgeSprite.position.set(0, style === 'carrier' ? 1.55 : 1.62, 0);
    badgeSprite.scale.set(1.95, 0.62, 1);
    badgeSprite.renderOrder = 25;
    root.add(badgeSprite);

    return {
      id: navy.id,
      hullStyle: style,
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

  private updateNavyBadge(
    actor: NavyActor,
    navy: RenderNavyState,
    carriers: number,
    style: NavalHullStyle,
    flagSpec?: FlagSpec
  ): void {
    const flagKey = flagSpec ? `${flagSpec.iso2 ?? ''}:${flagSpec.layout}:${flagSpec.useModernFlag ? 1 : 0}` : 'none';
    const key = `${navy.shipCount}|${carriers}|${style}|${navy.color}|${flagKey}|${navy.mission}`;
    if (key === actor.lastBadgeKey) return;
    actor.lastBadgeKey = key;
    actor.pickCollider.userData.locationId = navy.locationId;

    const ctx = actor.badgeCanvas.getContext('2d')!;
    const w = actor.badgeCanvas.width;
    const h = actor.badgeCanvas.height;
    ctx.clearRect(0, 0, w, h);

    drawRoundedRect(ctx, 4, 4, w - 8, h - 8, 12);
    ctx.fillStyle = style === 'carrier' ? '#1c2b3d' : '#effaff';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = style === 'carrier' ? '#7ec8f2' : '#2d4e66';
    ctx.stroke();

    if (flagSpec?.useModernFlag) {
      drawMiniFlagCanvas(ctx, 10, 12, 44, 32, flagSpec, navy.color || '#3e85c4');
    } else {
      drawRoundedRect(ctx, 6, 6, 40, h - 12, 8);
      ctx.fillStyle = navy.color || '#3e85c4';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 21px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(style === 'carrier' ? '✈' : '⚓', 26, h / 2 + 1);
    }

    ctx.fillStyle = style === 'carrier' ? '#fff7e0' : '#243c4f';
    ctx.font = '900 20px "Fredoka", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const label =
      carriers > 0
        ? `✈ ${carriers} (${navy.shipCount})`
        : flagSpec?.useModernFlag
          ? `⚓ ${navy.shipCount}`
          : `${navy.shipCount}`;
    ctx.fillText(label, 60, h / 2 + 1);

    actor.badgeTex.needsUpdate = true;
  }

  // --------------------------------------------------------------------------
  // Animated 3D Nuclear Mushroom Cloud + Ground Shockwave VFX!
  // --------------------------------------------------------------------------
  private syncNukeStrikes(strikes: NukeStrikeEvent[]): void {
    for (const strike of strikes) {
      if (this.seenNukeIds.has(strike.id)) continue;
      this.seenNukeIds.add(strike.id);
      this.spawnNuclearMushroomCloud(strike);
    }
  }

  private spawnNuclearMushroomCloud(strike: NukeStrikeEvent): void {
    const loc = this.worldStatic?.locations[strike.targetLocationId];
    const x = loc ? loc.centroid[0] : strike.x;
    const z = loc ? loc.centroid[1] : strike.z;
    const y = loc ? getLandTopY(loc) : 0.6;

    const root = new THREE.Group();
    root.position.set(x, y, z);

    // Incandescent flash core
    const flashMat = new THREE.MeshBasicMaterial({
      color: '#fff8c9',
      transparent: true,
      opacity: 1,
      depthWrite: false,
    });
    const flashSphere = new THREE.Mesh(new THREE.SphereGeometry(1.4, 14, 10), flashMat);
    flashSphere.position.y = 0.8;
    root.add(flashSphere);

    // Glowing fiery stem column
    const stemMat = createCuteToonMaterial('#ff943b', {
      emissive: new THREE.Color('#ff5514'),
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.95,
    });
    const stem = new THREE.Mesh(this.nukeStemGeo, stemMat);
    root.add(stem);

    // Billowing multi-lobe mushroom cap
    const capGroup = new THREE.Group();
    capGroup.position.y = 3.2;
    const capMat = createCuteToonMaterial('#ffbd59', {
      emissive: new THREE.Color('#e64d19'),
      emissiveIntensity: 0.6,
      transparent: true,
      opacity: 0.96,
    });
    const mainCap = new THREE.Mesh(this.nukeCapGeo, capMat);
    mainCap.scale.set(1.25, 0.72, 1.25);
    capGroup.add(mainCap);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const lobe = new THREE.Mesh(this.nukeCapGeo, capMat);
      lobe.scale.setScalar(0.56);
      lobe.position.set(Math.cos(a) * 1.25, -0.25, Math.sin(a) * 1.25);
      capGroup.add(lobe);
    }
    root.add(capGroup);

    // Expanding ground shockwave ring
    const shockMat = new THREE.MeshBasicMaterial({
      color: '#ffe89c',
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const shockwave = new THREE.Mesh(this.nukeShockGeo, shockMat);
    shockwave.position.y = 0.18;
    root.add(shockwave);

    this.nukeGroup.add(root);
    this.nukeClouds.push({
      id: strike.id,
      root,
      stem,
      capGroup,
      flashSphere,
      shockwave,
      age: 0,
      maxAge: 14,
    });
  }

  // --------------------------------------------------------------------------
  // HOI4-Style 3D Military Strike VFX (Airstrikes, Cruise Missiles, Drones,
  // Carrier Strikes, Cyber EMP Pulses & Strategic Bombing!)
  // --------------------------------------------------------------------------
  private syncMilitaryStrikes(strikes: MilitaryStrikeEvent[], snapshot: SimSnapshot | null): void {
    for (const ev of strikes) {
      if (this.seenStrikeIds.has(ev.id)) continue;
      this.seenStrikeIds.add(ev.id);

      if (ev.strikeType === 'nuclear_strike') {
        // Dedup if already spawned via nukeStrikes
        if (!this.seenNukeIds.has(ev.id)) {
          this.seenNukeIds.add(ev.id);
          this.spawnNuclearMushroomCloud({
            id: ev.id,
            attackerId: ev.attackerId,
            targetLocationId: ev.targetLocationId,
            x: ev.x,
            z: ev.z,
            dayCount: ev.dayCount,
            casualties: ev.casualties,
          });
        }
        continue;
      }

      this.spawnMilitaryStrikeVfx(ev, snapshot);
    }
  }

  private spawnMilitaryStrikeVfx(ev: MilitaryStrikeEvent, snapshot: SimSnapshot | null): void {
    const loc = this.worldStatic?.locations[ev.targetLocationId];
    const tx = loc ? loc.centroid[0] : ev.x;
    const tz = loc ? loc.centroid[1] : ev.z;
    const ty = loc ? getLandTopY(loc) : 0.6;

    const root = new THREE.Group();
    root.position.set(tx, ty, tz);
    root.scale.setScalar(1.4);

    const actors: THREE.Object3D[] = [];
    const ringColor =
      ev.strikeType === 'cyber_strike'
        ? '#5ef2ff'
        : ev.strikeType === 'drone_swarm'
          ? '#ffd24a'
          : '#ff7043';
    const ring = new THREE.Mesh(
      this.nukeShockGeo,
      new THREE.MeshBasicMaterial({
        color: ringColor,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ring.position.y = 0.2;
    root.add(ring);

    let curve: THREE.QuadraticBezierCurve3 | undefined;

    if (ev.strikeType === 'cruise_missile') {
      // Parabolic blazing missile from attacker capital (or offset direction) into target!
      const capId = snapshot?.countries[ev.attackerId]?.capitalLocationId;
      const capLoc = capId ? this.worldStatic?.locations[capId] : undefined;
      const dx = capLoc ? capLoc.centroid[0] - tx : -12;
      const dz = capLoc ? capLoc.centroid[1] - tz : -8;
      const dist = Math.max(4, Math.min(28, Math.hypot(dx, dz)));
      const dirX = dx / Math.max(0.1, Math.hypot(dx, dz));
      const dirZ = dz / Math.max(0.1, Math.hypot(dx, dz));
      const p0 = new THREE.Vector3(dirX * dist, 1.4, dirZ * dist);
      const p2 = new THREE.Vector3(0, 0.25, 0);
      const mid = p0.clone().lerp(p2, 0.5);
      mid.y += Math.max(4.5, dist * 0.35);
      curve = new THREE.QuadraticBezierCurve3(p0, mid, p2);

      const missile = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.9, 6).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: '#fff2cc' })
      );
      const flame = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 8, 6),
        new THREE.MeshBasicMaterial({ color: '#ff6a26' })
      );
      flame.position.z = -0.5;
      missile.add(flame);
      root.add(missile);
      actors.push(missile);
    } else if (ev.strikeType === 'drone_swarm') {
      // 10 tiny zippy autonomous drones buzzing in a vortex!
      const droneGeo = new THREE.OctahedronGeometry(0.16, 0);
      const droneMat = new THREE.MeshBasicMaterial({ color: '#ffe066' });
      for (let i = 0; i < 10; i++) {
        const d = new THREE.Mesh(droneGeo, droneMat);
        root.add(d);
        actors.push(d);
      }
    } else if (ev.strikeType === 'cyber_strike') {
      // Rising pulsing cyan/violet cyber cubes + EMP ring!
      const cubeGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
      const cubeMat = new THREE.MeshBasicMaterial({
        color: '#64f5ff',
        transparent: true,
        opacity: 0.9,
      });
      for (let i = 0; i < 8; i++) {
        const c = new THREE.Mesh(cubeGeo, cubeMat);
        root.add(c);
        actors.push(c);
      }
    } else {
      // airstrike / carrier_strike / strategic_bombing: swooping jet squadron + bomb bursts!
      const count = ev.strikeType === 'strategic_bombing' ? 5 : 3;
      const jetGeo = new THREE.ConeGeometry(0.22, 0.72, 3).rotateX(Math.PI / 2);
      for (let i = 0; i < count; i++) {
        const jet = new THREE.Mesh(jetGeo, this.jetMat);
        root.add(jet);
        actors.push(jet);
      }
    }

    this.strikeGroup.add(root);
    this.strikeVfxs.push({
      id: ev.id,
      strikeType: ev.strikeType,
      root,
      actors,
      ring,
      curve,
      age: 0,
      maxAge: ev.strikeType === 'strategic_bombing' ? 6.5 : 5.0,
    });
  }

  // --------------------------------------------------------------------------
  // Cute Combat & Siege VFX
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

    const clouds: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(this.battlePuffGeo, this.battlePuffMat);
      clouds.push(m);
      root.add(m);
    }

    const swordsGroup = new THREE.Group();
    swordsGroup.position.y = 1.35;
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

    const sparks: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(this.sparkGeo, this.sparkMat);
      sparks.push(s);
      root.add(s);
    }

    const badgeCanvas = document.createElement('canvas');
    badgeCanvas.width = 256;
    badgeCanvas.height = 84;
    const badgeTex = new THREE.CanvasTexture(badgeCanvas);
    badgeTex.colorSpace = THREE.SRGBColorSpace;
    const badgeSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false })
    );
    badgeSprite.position.set(0, 2.35, 0);
    badgeSprite.scale.set(2.85, 0.94, 1);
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

    drawRoundedRect(ctx, 6, 6, w - 12, h - 12, 16);
    ctx.fillStyle = '#fff5e0';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#99332b';
    ctx.stroke();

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

      vfx.root.position.set(loc.centroid[0] + 0.52, topY, loc.centroid[1] + 0.42);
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

    const smokePuffs: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Mesh(this.smokeGeo, this.smokeMat);
      smokePuffs.push(p);
      root.add(p);
    }

    const pieCanvas = document.createElement('canvas');
    pieCanvas.width = 128;
    pieCanvas.height = 128;
    const pieTex = new THREE.CanvasTexture(pieCanvas);
    pieTex.colorSpace = THREE.SRGBColorSpace;
    const pieSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: pieTex, transparent: true, depthTest: false })
    );
    pieSprite.position.set(0, 1.75, 0);
    pieSprite.scale.set(1.15, 1.15, 1);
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

    ctx.beginPath();
    ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
    ctx.fillStyle = '#fff6e0';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#4a3525';
    ctx.stroke();

    if (pct > 0) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r - 2, -Math.PI / 2, -Math.PI / 2 + (pct / 100) * Math.PI * 2);
      ctx.closePath();
      ctx.fillStyle = siege.besiegerColor || '#e0664c';
      ctx.fill();
    }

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
  // Per-Frame Animations
  // --------------------------------------------------------------------------
  public update(elapsed: number, dt: number, zoomFraction: number): void {
    if (!this.group.visible) return;
    const smoothPos = Math.min(1, dt * 10);
    // Sleek Paradox-proportioned unit scaling (never oversized bobbleheads!)
    const unitScale = THREE.MathUtils.lerp(0.76, 1.24, zoomFraction);

    for (const actor of this.armies.values()) {
      actor.root.position.lerp(actor.targetPos, smoothPos);
      actor.root.scale.setScalar(unitScale);

      const dYaw = Math.atan2(
        Math.sin(actor.facingYaw - actor.bodyPivot.rotation.y),
        Math.cos(actor.facingYaw - actor.bodyPivot.rotation.y)
      );
      actor.bodyPivot.rotation.y += dYaw * Math.min(1, dt * 10);

      if (actor.isMoving) {
        actor.hopPhase += dt * 10.5;
        const hop = Math.abs(Math.sin(actor.hopPhase));
        actor.bodyPivot.position.y = hop * 0.34;
        const stretch = 1 + (hop - 0.35) * 0.14;
        const squash = 1 / Math.sqrt(stretch);
        actor.bodyPivot.scale.set(squash, stretch, squash);
        actor.bodyPivot.rotation.z = Math.sin(actor.hopPhase) * 0.12;

        actor.dustTimer -= dt;
        if (actor.dustTimer <= 0 && hop < 0.25) {
          this.spawnDustPuff(actor.root.position.x, actor.root.position.y, actor.root.position.z);
          actor.dustTimer = 0.24;
        }
      } else {
        const idle = Math.sin(elapsed * 2.8 + actor.hopPhase) * 0.03;
        actor.bodyPivot.position.y = THREE.MathUtils.lerp(
          actor.bodyPivot.position.y,
          Math.max(0, idle),
          Math.min(1, dt * 10)
        );
        actor.bodyPivot.scale.set(1 - idle * 0.35, 1 + idle * 0.6, 1 - idle * 0.35);
        actor.bodyPivot.rotation.z = THREE.MathUtils.lerp(actor.bodyPivot.rotation.z, 0, Math.min(1, dt * 10));
      }

      if (actor.selectionRing.visible) {
        actor.selectionRing.scale.setScalar(1 + Math.sin(elapsed * 5) * 0.1);
      }
    }

    for (const actor of this.navies.values()) {
      actor.root.position.lerp(actor.targetPos, smoothPos);
      actor.root.scale.setScalar(actor.hullStyle === 'carrier' ? unitScale * 1.15 : unitScale);

      const dYaw = Math.atan2(
        Math.sin(actor.facingYaw - actor.hullPivot.rotation.y),
        Math.cos(actor.facingYaw - actor.hullPivot.rotation.y)
      );
      actor.hullPivot.rotation.y += dYaw * Math.min(1, dt * 8);
      const bobAmp = actor.hullStyle === 'carrier' ? 0.04 : 0.075;
      actor.hullPivot.position.y = Math.sin(elapsed * 2.4 + actor.bobPhase) * bobAmp;
      actor.hullPivot.rotation.z = Math.sin(elapsed * 2.0 + actor.bobPhase) * (actor.hullStyle === 'carrier' ? 0.05 : 0.11);
      actor.hullPivot.rotation.x = Math.cos(elapsed * 1.7 + actor.bobPhase) * 0.04;

      if (actor.selectionRing.visible) {
        const baseR = actor.hullStyle === 'carrier' ? 1.55 : 1.15;
        actor.selectionRing.scale.setScalar(baseR + Math.sin(elapsed * 5) * 0.1);
      }
    }

    // Update Nuclear Mushroom Clouds & Shockwaves!
    for (let i = this.nukeClouds.length - 1; i >= 0; i--) {
      const n = this.nukeClouds[i];
      n.age += dt;
      if (n.age >= n.maxAge) {
        this.nukeGroup.remove(n.root);
        this.nukeClouds.splice(i, 1);
        continue;
      }

      const frac = n.age / n.maxAge;
      const rise = THREE.MathUtils.clamp(n.age / 2.2, 0, 1);
      const easedRise = 1 - (1 - rise) ** 3;

      // Blinding flash fades out over first 1.2s
      const flashAlpha = THREE.MathUtils.clamp(1 - n.age / 1.2, 0, 1);
      n.flashSphere.visible = flashAlpha > 0.01;
      n.flashSphere.scale.setScalar(1 + n.age * 2.4);
      (n.flashSphere.material as THREE.MeshBasicMaterial).opacity = flashAlpha;

      // Stem & mushroom cap grow rapidly, billow upward, then drift & fade cleanly
      const fadeOut = frac > 0.65 ? 1 - (frac - 0.65) / 0.35 : 1;
      n.stem.scale.set(0.65 + easedRise * 0.55, 0.25 + easedRise * 1.15, 0.65 + easedRise * 0.55);
      (n.stem.material as THREE.MeshToonMaterial).opacity = 0.92 * fadeOut;

      n.capGroup.position.y = 0.9 + easedRise * 3.2 + frac * 1.2;
      n.capGroup.scale.setScalar(0.35 + easedRise * 1.05 + frac * 0.35);
      n.capGroup.rotation.y = elapsed * 0.35;
      n.capGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshToonMaterial) {
          obj.material.opacity = 0.95 * fadeOut;
          // Shift from fiery incandescent orange -> smoky ash-amber as cloud cools
          obj.material.emissiveIntensity = Math.max(0.08, 0.72 * (1 - frac * 1.2));
        }
      });

      // Ground shockwave ring blasts outward over first 2.6 seconds
      const shockFrac = THREE.MathUtils.clamp(n.age / 2.6, 0, 1);
      n.shockwave.visible = shockFrac < 1;
      n.shockwave.scale.setScalar(0.8 + shockFrac * 7.5);
      (n.shockwave.material as THREE.MeshBasicMaterial).opacity = (1 - shockFrac) * 0.9;
    }

    // Update HOI4 Military Strike VFX (Airstrikes, Cruise Missiles, Drone Swarms, Cyber EMP!)
    for (let i = this.strikeVfxs.length - 1; i >= 0; i--) {
      const sv = this.strikeVfxs[i];
      sv.age += dt;
      if (sv.age >= sv.maxAge) {
        this.strikeGroup.remove(sv.root);
        this.strikeVfxs.splice(i, 1);
        continue;
      }
      const frac = sv.age / sv.maxAge;
      const ringMat = sv.ring.material as THREE.MeshBasicMaterial;

      if (sv.strikeType === 'cruise_missile' && sv.curve && sv.actors[0]) {
        const flight = THREE.MathUtils.clamp(sv.age / 1.8, 0, 1);
        const missile = sv.actors[0];
        missile.visible = flight < 1;
        if (flight < 1) {
          const pos = sv.curve.getPoint(flight);
          const next = sv.curve.getPoint(Math.min(1, flight + 0.03));
          missile.position.copy(pos);
          missile.lookAt(sv.root.position.clone().add(next));
          sv.ring.visible = false;
        } else {
          const blast = THREE.MathUtils.clamp((sv.age - 1.8) / 1.8, 0, 1);
          sv.ring.visible = blast < 1;
          sv.ring.scale.setScalar(0.6 + blast * 4.2);
          ringMat.opacity = (1 - blast) * 0.92;
        }
      } else if (sv.strikeType === 'drone_swarm') {
        sv.ring.scale.setScalar(0.7 + frac * 2.8);
        ringMat.opacity = Math.sin(frac * Math.PI) * 0.72;
        for (let k = 0; k < sv.actors.length; k++) {
          const a = elapsed * 5.8 + (k / sv.actors.length) * Math.PI * 2;
          const r = 0.55 + Math.sin(elapsed * 4 + k) * 0.65;
          sv.actors[k].position.set(
            Math.cos(a) * r,
            0.7 + Math.sin(elapsed * 7 + k * 1.4) * 0.45,
            Math.sin(a) * r
          );
          sv.actors[k].scale.setScalar(Math.max(0.05, Math.sin(frac * Math.PI) * 1.1));
        }
      } else if (sv.strikeType === 'cyber_strike') {
        sv.ring.scale.setScalar(0.6 + ((sv.age * 1.2) % 1) * 4.4);
        ringMat.opacity = (1 - ((sv.age * 1.2) % 1)) * 0.9;
        for (let k = 0; k < sv.actors.length; k++) {
          const a = (k / sv.actors.length) * Math.PI * 2 + elapsed * 1.8;
          const lift = ((sv.age * 0.9 + k * 0.14) % 1) * 2.6;
          sv.actors[k].position.set(Math.cos(a) * 1.2, 0.35 + lift, Math.sin(a) * 1.2);
          sv.actors[k].rotation.set(elapsed * 3, elapsed * 2.5, 0);
          sv.actors[k].scale.setScalar(Math.max(0.05, (1 - frac) * 1.1));
        }
      } else {
        // Airstrike / Carrier Strike / Strategic Bombing jet swoop pass
        sv.ring.scale.setScalar(0.6 + frac * 3.8);
        ringMat.opacity = Math.sin(frac * Math.PI) * 0.85;
        for (let k = 0; k < sv.actors.length; k++) {
          const offset = (k - (sv.actors.length - 1) / 2) * 0.72;
          const sweep = (frac - 0.5) * 14;
          const alt = 1.65 + Math.abs(frac - 0.5) * 2.8;
          sv.actors[k].position.set(sweep, alt, offset);
          sv.actors[k].rotation.y = Math.PI / 2;
        }
      }
    }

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
      p.mesh.scale.setScalar((1 - frac) * 1.1);
    }

    for (const vfx of this.battles.values()) {
      vfx.root.scale.setScalar(unitScale);
      for (let i = 0; i < vfx.clouds.length; i++) {
        const angle = elapsed * 4.2 + (i / vfx.clouds.length) * Math.PI * 2;
        const r = 0.4 + Math.sin(elapsed * 7 + i * 2) * 0.12;
        vfx.clouds[i].position.set(
          Math.cos(angle) * r,
          0.4 + Math.abs(Math.sin(elapsed * 6 + i)) * 0.25,
          Math.sin(angle) * r
        );
        vfx.clouds[i].scale.setScalar(0.75 + Math.sin(elapsed * 8 + i) * 0.24);
      }
      vfx.swordsGroup.position.y = 1.32 + Math.sin(elapsed * 6.5) * 0.14;
      vfx.swordsGroup.rotation.y = Math.sin(elapsed * 3.5) * 0.4;

      for (let i = 0; i < vfx.sparks.length; i++) {
        const life = (elapsed * 2.2 + i / vfx.sparks.length) % 1;
        const angle = i * 1.05 + elapsed * 1.5;
        const dist = 0.35 + life * 0.92;
        vfx.sparks[i].position.set(
          Math.cos(angle) * dist,
          0.52 + Math.sin(life * Math.PI) * 0.8,
          Math.sin(angle) * dist
        );
        vfx.sparks[i].scale.setScalar(Math.max(0.01, (1 - life) * 1.05));
      }
    }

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
        vfx.smokePuffs[i].scale.setScalar(Math.max(0.01, Math.sin(life * Math.PI) * 1.1));
      }
    }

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
        this.arrowTargetRing.scale.setScalar(1 + Math.sin(elapsed * 5.5) * 0.14);
      }
    }
  }

  private rebuildPickables(): void {
    this.pickableUnitMeshes.length = 0;
    for (const a of this.armies.values()) this.pickableUnitMeshes.push(a.pickCollider);
    for (const n of this.navies.values()) this.pickableUnitMeshes.push(n.pickCollider);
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
    for (const nk of this.nukeClouds) {
      this.nukeGroup.remove(nk.root);
    }
    this.nukeClouds.length = 0;
    this.seenNukeIds.clear();
    for (const sv of this.strikeVfxs) {
      this.strikeGroup.remove(sv.root);
    }
    this.strikeVfxs.length = 0;
    this.seenStrikeIds.clear();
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
    this.nukeStemGeo.dispose();
    this.nukeCapGeo.dispose();
    this.nukeShockGeo.dispose();
    this.dustGeo.dispose();
    this.dustMat.dispose();
    this.faceMat.dispose();
    this.steelMat.dispose();
    this.navalGreyMat.dispose();
    this.carrierDeckMat.dispose();
    this.deckStripeMat.dispose();
    this.jetMat.dispose();
    this.strawMat.dispose();
    this.woodMat.dispose();
    this.sailCreamMat.dispose();
    this.goldMat.dispose();
    this.selectRingMat.dispose();
    this.invisibleMat.dispose();
  }
}

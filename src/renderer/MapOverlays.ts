// ============================================================================
// MapOverlays — All 12 EU5 Mapmodes + Animated 3D Trade Arcs & Merchants,
// Floating RGO Good Badges, Fort ZoC Rings & Spooky-Cute Black Death Miasma!
// ============================================================================

import * as THREE from 'three';
import type { RenderFrameState, RenderTradeArc, SimSnapshot } from '../shared/protocol';
import type { MapMode, WorldStaticData } from '../shared/types';
import {
  createCuteToonMaterial,
  drawRoundedRect,
  getLandTopY,
  getSeasonalTerrainColor,
} from './ToonMaterials';
import type { WorldTerrain } from './WorldTerrain';

interface TradeArcActor {
  curve: THREE.QuadraticBezierCurve3;
  dots: THREE.Mesh[];
  merchant: THREE.Group;
  speed: number;
  phase: number;
}

interface DiseaseBubble {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  speed: number;
  scale: number;
}

export class MapOverlays {
  public readonly group = new THREE.Group();

  private readonly tradeGroup = new THREE.Group();
  private readonly goodsGroup = new THREE.Group();
  private readonly fortsGroup = new THREE.Group();
  private readonly diseaseGroup = new THREE.Group();

  private worldStatic: WorldStaticData | null = null;
  private currentMode: MapMode = 'political';
  private focusCountryId: string | null = null;

  private tradeArcs: TradeArcActor[] = [];
  private lastTradeHash = '';

  private diseaseBubbles: DiseaseBubble[] = [];
  private lastDiseaseHash = '';

  private lastFortHash = '';
  private goodsBadgesBuilt = false;
  private readonly goodsTexCache = new Map<string, THREE.CanvasTexture>();

  // Reusable colors
  private readonly tmpColor = new THREE.Color();
  private readonly cEmerald = new THREE.Color('#3ec98c');
  private readonly cGold = new THREE.Color('#f0cc5b');
  private readonly cCoral = new THREE.Color('#e0635a');
  private readonly cPeach = new THREE.Color('#fae2c8');
  private readonly cRose = new THREE.Color('#df7995');
  private readonly cMagenta = new THREE.Color('#8c2f6e');
  private readonly cNeutral = new THREE.Color('#d8cfbe');
  private readonly cHealthy = new THREE.Color('#b6d694');
  private readonly cPlagueMid = new THREE.Color('#a466cc');
  private readonly cPlagueHigh = new THREE.Color('#5c1f87');

  // Shared geometries & materials for overlays
  private readonly dotGeo = new THREE.SphereGeometry(0.14, 7, 6);
  private readonly bubbleGeo = new THREE.SphereGeometry(0.24, 10, 8);
  private readonly bubbleMat = new THREE.MeshToonMaterial({
    color: '#b05ce6',
    emissive: new THREE.Color('#6a2299'),
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.82,
  });
  private readonly fortRingGeo = new THREE.RingGeometry(0.68, 0.96, 24);
  private readonly zocRingGeo = new THREE.RingGeometry(0.92, 1.12, 24);
  private readonly fortRingMat = new THREE.MeshBasicMaterial({
    color: '#ffd04a',
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private readonly zocRingMat = new THREE.MeshBasicMaterial({
    color: '#4dc9b8',
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Market hub coin medallion geometry
  private readonly coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16);
  private readonly coinMat = createCuteToonMaterial('#ffd147', {
    emissive: new THREE.Color('#b87c14'),
    emissiveIntensity: 0.25,
  });

  constructor(scene: THREE.Scene) {
    this.group.name = 'MapOverlays';
    this.fortRingGeo.rotateX(-Math.PI / 2);
    this.zocRingGeo.rotateX(-Math.PI / 2);
    this.coinGeo.rotateX(Math.PI / 2);

    this.group.add(this.tradeGroup, this.goodsGroup, this.fortsGroup, this.diseaseGroup);
    scene.add(this.group);
    this.syncOverlayVisibility();
  }

  public setWorldData(worldStatic: WorldStaticData): void {
    this.worldStatic = worldStatic;
    this.clearAllOverlays();
    this.goodsBadgesBuilt = false;
    this.lastTradeHash = '';
    this.lastFortHash = '';
    this.lastDiseaseHash = '';
  }

  public setMapMode(mode: MapMode): void {
    this.currentMode = mode;
    this.syncOverlayVisibility();
  }

  public setFocusCountry(countryId: string | null): void {
    this.focusCountryId = countryId;
  }

  private syncOverlayVisibility(): void {
    this.tradeGroup.visible = this.currentMode === 'markets';
    this.goodsGroup.visible = this.currentMode === 'goods';
    this.fortsGroup.visible = this.currentMode === 'forts';
    this.diseaseGroup.visible = this.currentMode === 'disease';
  }

  public applyMapModeColors(
    terrain: WorldTerrain,
    renderFrame: RenderFrameState,
    snapshot: SimSnapshot | null
  ): void {
    if (!this.worldStatic) return;

    // Show storybook country names on political, diplomacy, control, terrain (subtle)
    terrain.setLabelsVisible(
      this.currentMode === 'political' ||
        this.currentMode === 'diplomacy' ||
        this.currentMode === 'terrain' ||
        this.currentMode === 'forts'
    );

    const activeCountryId = this.focusCountryId ?? snapshot?.playerCountryId ?? null;
    const focusCountry = activeCountryId ? snapshot?.countries[activeCountryId] : undefined;

    // Build war enemy set for diplomacy mapmode
    const warEnemies = new Set<string>();
    if (this.currentMode === 'diplomacy' && activeCountryId && snapshot) {
      for (const war of Object.values(snapshot.wars)) {
        if (war.attackers.includes(activeCountryId)) {
          for (const d of war.defenders) warEnemies.add(d);
        } else if (war.defenders.includes(activeCountryId)) {
          for (const a of war.attackers) warEnemies.add(a);
        }
      }
    }

    // Build Zone of Control set for forts mapmode
    const zocLocations = new Set<string>();
    if (this.currentMode === 'forts') {
      for (const locId of this.worldStatic.locationOrder) {
        const st = renderFrame.locations[locId];
        const loc = this.worldStatic.locations[locId];
        if (st && loc && !loc.isSea && (st.fortLevel > 0 || st.hasCastle)) {
          for (const adj of loc.adjacentIds) {
            const adjLoc = this.worldStatic.locations[adj];
            const adjSt = renderFrame.locations[adj];
            if (adjLoc && !adjLoc.isSea && adjSt?.ownerId === st.ownerId) {
              zocLocations.add(adj);
            }
          }
        }
      }
    }

    // Compute per-location color across all 12 EU5 mapmodes
    for (const locId of this.worldStatic.locationOrder) {
      const loc = this.worldStatic.locations[locId];
      const st = renderFrame.locations[locId];
      if (!loc || loc.isSea || !st) continue;

      switch (this.currentMode) {
        case 'political': {
          if (st.ownerId && renderFrame.countryColors[st.ownerId]) {
            this.tmpColor.set(renderFrame.countryColors[st.ownerId]);
            // Subtle elevation shading so highlands still read as 3D diorama relief
            const elevTint = THREE.MathUtils.clamp((loc.elevation - 0.35) * 0.14, -0.05, 0.08);
            this.tmpColor.offsetHSL(0, 0, elevTint);
          } else {
            this.tmpColor.set('#d9d0bd');
          }
          break;
        }

        case 'terrain': {
          getSeasonalTerrainColor(loc.terrain, renderFrame.season, loc.centroid[1], loc.elevation, this.tmpColor);
          break;
        }

        case 'markets': {
          const market = snapshot?.markets[st.marketId];
          if (market?.color) {
            this.tmpColor.set(market.color);
            if (st.isMarketCenter) {
              this.tmpColor.lerp(this.cGold, 0.35);
            }
          } else {
            this.tmpColor.set('#d4c49e');
          }
          break;
        }

        case 'control': {
          const isOwn = !activeCountryId || st.ownerId === activeCountryId;
          const ctrl = THREE.MathUtils.clamp(st.control / 100, 0, 1);
          if (ctrl >= 0.5) {
            this.tmpColor.copy(this.cGold).lerp(this.cEmerald, (ctrl - 0.5) * 2);
          } else {
            this.tmpColor.copy(this.cCoral).lerp(this.cGold, ctrl * 2);
          }
          if (!isOwn) {
            this.tmpColor.lerp(this.cNeutral, 0.62);
          }
          break;
        }

        case 'population': {
          const popNorm = THREE.MathUtils.clamp(Math.log10(Math.max(1000, st.totalPopulation)) - 3, 0, 2.2) / 2.2;
          if (popNorm < 0.5) {
            this.tmpColor.copy(this.cPeach).lerp(this.cRose, popNorm * 2);
          } else {
            this.tmpColor.copy(this.cRose).lerp(this.cMagenta, (popNorm - 0.5) * 2);
          }
          break;
        }

        case 'religion': {
          const rel = this.worldStatic.religions[st.dominantReligionId];
          this.tmpColor.set(rel?.color ?? '#c8b8d6');
          break;
        }

        case 'culture': {
          const cul = this.worldStatic.cultures[st.dominantCultureId];
          this.tmpColor.set(cul?.color ?? '#9bb8d6');
          break;
        }

        case 'diplomacy': {
          const owner = st.ownerId;
          if (!owner || !activeCountryId) {
            this.tmpColor.copy(this.cNeutral);
          } else if (owner === activeCountryId) {
            this.tmpColor.set('#52c47c'); // Own realm vibrant emerald
          } else if (warEnemies.has(owner)) {
            this.tmpColor.set('#e35959'); // At war crimson-coral
          } else if (focusCountry?.subjects.includes(owner) || focusCountry?.overlordId === owner) {
            this.tmpColor.set('#4cc9c9'); // Subjects / overlord cyan
          } else if (focusCountry?.allies.includes(owner)) {
            this.tmpColor.set('#5298e8'); // Allies sky blue
          } else if (focusCountry?.rivals.includes(owner)) {
            this.tmpColor.set('#e89a4a'); // Rivals amber
          } else {
            this.tmpColor.copy(this.cNeutral);
          }
          break;
        }

        case 'goods': {
          const good = this.worldStatic.goods[st.rgoGoodId];
          this.tmpColor.set(good?.color ?? '#c9b38c');
          break;
        }

        case 'food': {
          const fb = st.foodBalance;
          if (fb > 1.5) {
            const t = THREE.MathUtils.clamp((fb - 1.5) / 14, 0, 1);
            this.tmpColor.set('#b8d977').lerp(this.cEmerald, t);
          } else if (fb >= -1.0) {
            this.tmpColor.set('#ebd586');
          } else {
            const t = THREE.MathUtils.clamp((-fb - 1.0) / 10, 0, 1);
            this.tmpColor.set('#ebaa67').lerp(this.cCoral, t);
          }
          break;
        }

        case 'forts': {
          if (st.fortLevel > 0 || st.hasCastle) {
            this.tmpColor.set(st.fortLevel >= 2 ? '#e6a83c' : '#d6ba67');
          } else if (zocLocations.has(locId)) {
            this.tmpColor.set('#7ec9b8');
          } else {
            this.tmpColor.set('#cdc5b4');
          }
          break;
        }

        case 'disease': {
          const d = THREE.MathUtils.clamp(st.diseaseIntensity / 100, 0, 1);
          if (d <= 0.02) {
            this.tmpColor.copy(this.cHealthy);
          } else if (d < 0.45) {
            this.tmpColor.copy(this.cHealthy).lerp(this.cPlagueMid, d / 0.45);
          } else {
            this.tmpColor.copy(this.cPlagueMid).lerp(this.cPlagueHigh, (d - 0.45) / 0.55);
          }
          break;
        }
      }

      terrain.setLocationTargetColor(locId, this.tmpColor);
    }

    // Update mode-specific 3D overlays
    if (this.currentMode === 'markets') {
      this.syncTradeArcs(renderFrame);
    } else if (this.currentMode === 'goods' && !this.goodsBadgesBuilt) {
      this.buildGoodsBadges();
    } else if (this.currentMode === 'forts') {
      this.syncFortRings(renderFrame, zocLocations);
    } else if (this.currentMode === 'disease') {
      this.syncDiseaseBubbles(renderFrame);
    }
  }

  // --------------------------------------------------------------------------
  // Markets Overlay: Animated 3D Curved Dotted Trade Arcs + Tiny Moving Merchants!
  // --------------------------------------------------------------------------
  private syncTradeArcs(renderFrame: RenderFrameState): void {
    if (!this.worldStatic) return;

    const hash =
      renderFrame.tradeArcs.map((a) => `${a.fromLocationId}->${a.toLocationId}:${a.goodId}`).join('|') +
      '#' +
      Object.values(renderFrame.locations)
        .filter((l) => l.isMarketCenter)
        .map((l) => l.id)
        .join(',');

    if (hash === this.lastTradeHash) return;
    this.lastTradeHash = hash;

    this.clearGroup(this.tradeGroup);
    this.tradeArcs = [];

    // 1. Place floating golden Market Hub medallions at every market center
    for (const st of Object.values(renderFrame.locations)) {
      if (!st.isMarketCenter) continue;
      const loc = this.worldStatic.locations[st.id];
      if (!loc) continue;
      const coin = new THREE.Mesh(this.coinGeo, this.coinMat);
      coin.position.set(loc.centroid[0], getLandTopY(loc) + 1.55, loc.centroid[1]);
      coin.userData.isMarketCoin = true;
      this.tradeGroup.add(coin);
    }

    // 2. Build glowing curved dotted trade arcs + tiny cute merchant carts/boats
    const arcs: RenderTradeArc[] = renderFrame.tradeArcs;
    const cartMat = createCuteToonMaterial('#f5d78e');
    const canopyMat = createCuteToonMaterial('#e85f4c');

    for (let idx = 0; idx < arcs.length; idx++) {
      const arc = arcs[idx];
      const locA = this.worldStatic.locations[arc.fromLocationId];
      const locB = this.worldStatic.locations[arc.toLocationId];
      if (!locA || !locB) continue;

      const p0 = new THREE.Vector3(locA.centroid[0], getLandTopY(locA) + 0.65, locA.centroid[1]);
      const p2 = new THREE.Vector3(locB.centroid[0], getLandTopY(locB) + 0.65, locB.centroid[1]);
      const dist = p0.distanceTo(p2);
      const mid = p0.clone().lerp(p2, 0.5);
      mid.y += Math.min(7.5, Math.max(2.2, dist * 0.24));

      const curve = new THREE.QuadraticBezierCurve3(p0, mid, p2);
      const dotMat = new THREE.MeshBasicMaterial({
        color: arc.color || '#ffd65c',
        transparent: true,
        opacity: 0.9,
      });

      const dotCount = Math.max(8, Math.min(20, Math.round(dist * 0.8)));
      const dots: THREE.Mesh[] = [];
      for (let d = 0; d < dotCount; d++) {
        const dot = new THREE.Mesh(this.dotGeo, dotMat);
        dot.position.copy(curve.getPoint(d / dotCount));
        this.tradeGroup.add(dot);
        dots.push(dot);
      }

      // Cute miniature merchant wagon / boat traveling smoothly along the arc!
      const merchant = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.62), cartMat);
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.56, 8, 1, false, 0, Math.PI), canopyMat);
      roof.rotation.z = Math.PI / 2;
      roof.rotation.y = Math.PI / 2;
      roof.position.y = 0.14;
      merchant.add(body, roof);
      this.tradeGroup.add(merchant);

      this.tradeArcs.push({
        curve,
        dots,
        merchant,
        speed: 0.16 + (idx % 4) * 0.03,
        phase: (idx * 0.37) % 1,
      });
    }
  }

  // --------------------------------------------------------------------------
  // Goods Overlay: Crisp Floating RGO Good Badges
  // --------------------------------------------------------------------------
  private buildGoodsBadges(): void {
    if (!this.worldStatic) return;
    this.clearGroup(this.goodsGroup);
    this.goodsBadgesBuilt = true;

    for (const locId of this.worldStatic.locationOrder) {
      const loc = this.worldStatic.locations[locId];
      if (!loc || loc.isSea) continue;
      const good = this.worldStatic.goods[loc.rgoGoodId];
      if (!good) continue;

      let tex = this.goodsTexCache.get(good.id);
      if (!tex) {
        const canvas = document.createElement('canvas');
        canvas.width = 160;
        canvas.height = 56;
        const ctx = canvas.getContext('2d')!;
        drawRoundedRect(ctx, 4, 4, 152, 48, 16);
        ctx.fillStyle = '#fff9eb';
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#4a3525';
        ctx.stroke();

        ctx.fillStyle = good.color;
        ctx.beginPath();
        ctx.arc(26, 28, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#4a3525';
        ctx.stroke();

        ctx.fillStyle = '#3d2817';
        ctx.font = '800 18px "Fredoka", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const label = good.name.length > 9 ? good.name.slice(0, 8) + '.' : good.name;
        ctx.fillText(label, 45, 29);

        tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        this.goodsTexCache.set(good.id, tex);
      }

      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
      );
      sprite.position.set(loc.centroid[0], getLandTopY(loc) + 1.05, loc.centroid[1]);
      sprite.scale.set(1.9, 0.66, 1);
      sprite.renderOrder = 18;
      this.goodsGroup.add(sprite);
    }
  }

  // --------------------------------------------------------------------------
  // Forts Overlay: Glowing Fort & Zone of Control Rings
  // --------------------------------------------------------------------------
  private syncFortRings(renderFrame: RenderFrameState, zocLocations: Set<string>): void {
    if (!this.worldStatic) return;

    let hash = '';
    for (const locId of this.worldStatic.locationOrder) {
      const st = renderFrame.locations[locId];
      if (st && (st.fortLevel > 0 || st.hasCastle)) hash += `${locId}:${st.fortLevel}|`;
    }
    if (hash === this.lastFortHash) return;
    this.lastFortHash = hash;

    this.clearGroup(this.fortsGroup);

    for (const locId of this.worldStatic.locationOrder) {
      const loc = this.worldStatic.locations[locId];
      const st = renderFrame.locations[locId];
      if (!loc || loc.isSea || !st) continue;

      const topY = getLandTopY(loc) + 0.14;
      if (st.fortLevel > 0 || st.hasCastle) {
        const ring = new THREE.Mesh(this.fortRingGeo, this.fortRingMat);
        ring.position.set(loc.centroid[0], topY, loc.centroid[1]);
        ring.scale.setScalar(1 + st.fortLevel * 0.15);
        this.fortsGroup.add(ring);
      } else if (zocLocations.has(locId)) {
        const ring = new THREE.Mesh(this.zocRingGeo, this.zocRingMat);
        ring.position.set(loc.centroid[0], topY, loc.centroid[1]);
        this.fortsGroup.add(ring);
      }
    }
  }

  // --------------------------------------------------------------------------
  // Disease Overlay: Spooky-Cute Purple Miasma Bubbles (Black Death!)
  // --------------------------------------------------------------------------
  private syncDiseaseBubbles(renderFrame: RenderFrameState): void {
    if (!this.worldStatic) return;

    let hash = '';
    const infected: Array<{ locId: string; intensity: number }> = [];
    for (const locId of this.worldStatic.locationOrder) {
      const st = renderFrame.locations[locId];
      if (st && st.diseaseIntensity >= 8) {
        const bucket = Math.round(st.diseaseIntensity / 15);
        hash += `${locId}:${bucket}|`;
        infected.push({ locId, intensity: st.diseaseIntensity });
      }
    }
    if (hash === this.lastDiseaseHash) return;
    this.lastDiseaseHash = hash;

    this.clearGroup(this.diseaseGroup);
    this.diseaseBubbles = [];

    for (const item of infected) {
      const loc = this.worldStatic.locations[item.locId];
      if (!loc || loc.isSea) continue;
      const topY = getLandTopY(loc);
      const count = item.intensity > 55 ? 4 : item.intensity > 25 ? 3 : 2;

      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(this.bubbleGeo, this.bubbleMat);
        const angle = (i / count) * Math.PI * 2;
        const r = 0.25 + (i % 2) * 0.35;
        this.diseaseGroup.add(mesh);
        this.diseaseBubbles.push({
          mesh,
          baseX: loc.centroid[0] + Math.cos(angle) * r,
          baseY: topY + 0.2,
          baseZ: loc.centroid[1] + Math.sin(angle) * r,
          phase: i * 1.6 + loc.centroid[0] * 0.2,
          speed: 0.55 + (i % 3) * 0.22,
          scale: 0.65 + (item.intensity / 100) * 0.85,
        });
      }
    }
  }

  // --------------------------------------------------------------------------
  // Per-Frame Animations for Trade Arcs, Market Coins & Plague Miasma Bubbles
  // --------------------------------------------------------------------------
  public update(elapsed: number, zoomFraction: number): void {
    // 1. Animate Markets overlay: marching dots, gliding merchant carts & spinning gold coins
    if (this.tradeGroup.visible) {
      for (const child of this.tradeGroup.children) {
        if (child.userData.isMarketCoin) {
          child.rotation.y = elapsed * 2.2;
          child.position.y += Math.sin(elapsed * 3.5 + child.position.x) * 0.004;
        }
      }

      for (const arc of this.tradeArcs) {
        const n = arc.dots.length;
        const shift = (elapsed * 0.32) % 1;
        for (let i = 0; i < n; i++) {
          const t = (i / n + shift) % 1;
          arc.dots[i].position.copy(arc.curve.getPoint(t));
        }

        const mt = (elapsed * arc.speed + arc.phase) % 1;
        const pos = arc.curve.getPoint(mt);
        const ahead = arc.curve.getPoint(Math.min(1, mt + 0.02));
        arc.merchant.position.copy(pos);
        arc.merchant.lookAt(ahead);
      }
    }

    // 2. Goods overlay: gently fade badges when zoomed super far out so the map stays clean
    if (this.goodsGroup.visible) {
      const badgeScale = THREE.MathUtils.lerp(1.0, 0.72, zoomFraction);
      for (const child of this.goodsGroup.children) {
        if (child instanceof THREE.Sprite) {
          child.scale.set(1.9 * badgeScale, 0.66 * badgeScale, 1);
          child.visible = zoomFraction < 0.72;
        }
      }
    }

    // 3. Disease overlay: rising & popping spooky-cute purple miasma bubbles
    if (this.diseaseGroup.visible) {
      for (const b of this.diseaseBubbles) {
        const life = (elapsed * b.speed + b.phase) % 1;
        b.mesh.position.set(
          b.baseX + Math.sin(elapsed * 2.4 + b.phase) * 0.22,
          b.baseY + life * 1.9,
          b.baseZ + Math.cos(elapsed * 2.1 + b.phase) * 0.22
        );
        const popScale = Math.sin(life * Math.PI) * b.scale;
        b.mesh.scale.setScalar(Math.max(0.01, popScale));
      }
    }
  }

  private clearGroup(grp: THREE.Group): void {
    while (grp.children.length > 0) {
      const child = grp.children[0];
      grp.remove(child);
      if (child instanceof THREE.Mesh && child.geometry !== this.dotGeo && child.geometry !== this.bubbleGeo && child.geometry !== this.fortRingGeo && child.geometry !== this.zocRingGeo && child.geometry !== this.coinGeo) {
        child.geometry.dispose();
      }
      if (child instanceof THREE.Sprite) {
        (child.material as THREE.SpriteMaterial).dispose();
      }
    }
  }

  private clearAllOverlays(): void {
    this.clearGroup(this.tradeGroup);
    this.clearGroup(this.goodsGroup);
    this.clearGroup(this.fortsGroup);
    this.clearGroup(this.diseaseGroup);
    this.tradeArcs = [];
    this.diseaseBubbles = [];
  }

  public dispose(): void {
    this.clearAllOverlays();
    for (const tex of this.goodsTexCache.values()) {
      tex.dispose();
    }
    this.goodsTexCache.clear();
    this.dotGeo.dispose();
    this.bubbleGeo.dispose();
    this.bubbleMat.dispose();
    this.fortRingGeo.dispose();
    this.zocRingGeo.dispose();
    this.fortRingMat.dispose();
    this.zocRingMat.dispose();
    this.coinGeo.dispose();
    this.coinMat.dispose();
  }
}

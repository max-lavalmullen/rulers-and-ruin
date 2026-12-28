// ============================================================================
// MapEngine — Cute Cartoonish 3D WebGPU / WebGL2 Global Earth + Solaris Space
// Diorama Engine. Uses Three.js WebGPURenderer (three/webgpu) with graceful
// automatic fallback to WebGL2 (THREE.WebGLRenderer).
// ============================================================================

import * as THREE from 'three';
import type { RenderFrameState, SimSnapshot } from '../shared/protocol';
import type { MapMode, ViewLayer, WorldStaticData } from '../shared/types';
import { Atmosphere } from './Atmosphere';
import { CameraController } from './CameraController';
import { DioramaProps } from './DioramaProps';
import { MapOverlays } from './MapOverlays';
import { SpaceScene } from './SpaceScene';
import { UnitMiniatures } from './UnitMiniatures';
import { WorldTerrain } from './WorldTerrain';

export type RendererBackend = 'webgpu' | 'webgl2';

export interface MapEngineCallbacks {
  onHoverLocation?: (locationId: string | null) => void;
  onSelectLocation?: (locationId: string | null) => void;
  onSelectCountry?: (countryId: string | null) => void;
  onSelectArmy?: (armyId: string | null) => void;
  onSelectNavy?: (navyId: string | null) => void;
  onMoveOrder?: (armyId: string, targetLocationId: string) => void;
  onMoveNavyOrder?: (navyId: string, targetLocationId: string) => void;
  // Solaris Space callbacks
  onSelectSpaceBody?: (bodyId: string | null) => void;
  onSelectSpaceFleet?: (fleetId: string | null) => void;
  onMoveSpaceFleet?: (fleetId: string, targetBodyId: string) => void;
  onStats?: (backend: RendererBackend, fps: number) => void;
}

interface GenericRenderer {
  domElement: HTMLCanvasElement;
  setPixelRatio(ratio: number): void;
  setSize(width: number, height: number, updateStyle?: boolean): void;
  render(scene: THREE.Scene, camera: THREE.Camera): void;
  dispose(): void;
}

export class MapEngine {
  public rendererBackend: RendererBackend = 'webgl2';

  private readonly callbacks: MapEngineCallbacks;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;

  private container: HTMLElement | null = null;
  private renderer: GenericRenderer | null = null;
  private cameraController: CameraController | null = null;
  private resizeObserver: ResizeObserver | null = null;

  // Modular 3D diorama & space subsystems
  private readonly atmosphere: Atmosphere;
  private readonly terrain: WorldTerrain;
  private readonly props: DioramaProps;
  private readonly units: UnitMiniatures;
  private readonly overlays: MapOverlays;
  private readonly spaceScene: SpaceScene;

  // Cached state (handles calls before async GPU init completes cleanly)
  private worldStatic: WorldStaticData | null = null;
  private latestRenderFrame: RenderFrameState | null = null;
  private latestSnapshot: SimSnapshot | null = null;
  private viewLayer: ViewLayer = 'earth';
  private currentMapMode: MapMode = 'political';
  private selectedLocationId: string | null = null;
  private selectedCountryId: string | null = null;
  private selectedArmyId: string | null = null;
  private selectedNavyId: string | null = null;
  private selectedSpaceBodyId: string | null = null;
  private selectedSpaceFleetId: string | null = null;
  private hoveredLocationId: string | null = null;
  private hoveredSpaceBodyId: string | null = null;

  // Picking & pointer state
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private lastHoverCheck = 0;

  // Animation & FPS loop
  private rafId: number | null = null;
  private lastFrameTime = 0;
  private elapsedTime = 0;
  private fpsFrames = 0;
  private fpsAccum = 0;
  private disposed = false;
  private mountGeneration = 0;

  constructor(callbacks: MapEngineCallbacks = {}) {
    this.callbacks = callbacks;
    this.camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.5, 950);

    this.atmosphere = new Atmosphere(this.scene);
    this.terrain = new WorldTerrain(this.scene);
    this.props = new DioramaProps(this.scene);
    this.units = new UnitMiniatures(this.scene);
    this.overlays = new MapOverlays(this.scene);
    this.spaceScene = new SpaceScene(this.scene);
  }

  public getBackend(): RendererBackend {
    return this.rendererBackend;
  }

  public getViewLayer(): ViewLayer {
    return this.viewLayer;
  }

  public mount(container: HTMLElement): void {
    this.disposed = false;
    this.container = container;
    const gen = ++this.mountGeneration;

    void this.initRenderer(container, gen);
  }

  private async initRenderer(container: HTMLElement, gen: number): Promise<void> {
    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    let activeRenderer: GenericRenderer | null = null;
    let backend: RendererBackend = 'webgl2';

    // 1. Attempt Three.js WebGPU backend if browser has a real WebGPU adapter
    const navGpu =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown | null> } }).gpu
        : undefined;
    if (navGpu && typeof navGpu.requestAdapter === 'function') {
      try {
        const adapter = await navGpu.requestAdapter();
        if (adapter && !this.disposed && gen === this.mountGeneration) {
          const webgpuMod = await import('three/webgpu');
          const webgpuRenderer = new webgpuMod.WebGPURenderer({
            antialias: true,
            powerPreference: 'high-performance',
          });
          webgpuRenderer.shadowMap.enabled = true;
          webgpuRenderer.shadowMap.type = THREE.PCFShadowMap;
          webgpuRenderer.outputColorSpace = THREE.SRGBColorSpace;
          webgpuRenderer.toneMapping = THREE.NoToneMapping;
          webgpuRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
          webgpuRenderer.setSize(width, height, false);

          await webgpuRenderer.init();

          if (this.disposed || gen !== this.mountGeneration) {
            webgpuRenderer.dispose();
            return;
          }

          const backendObj = (webgpuRenderer as unknown as { backend?: { isWebGPUBackend?: boolean } }).backend;
          if (backendObj?.isWebGPUBackend) {
            activeRenderer = webgpuRenderer as unknown as GenericRenderer;
            backend = 'webgpu';
          } else {
            webgpuRenderer.dispose();
          }
        }
      } catch {
        // Gracefully fall back to WebGL2 below
      }
    }

    if (this.disposed || gen !== this.mountGeneration) return;

    // 2. Graceful automatic fallback to WebGL2 (THREE.WebGLRenderer)
    if (!activeRenderer) {
      const glRenderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
      glRenderer.shadowMap.enabled = true;
      glRenderer.shadowMap.type = THREE.PCFShadowMap;
      glRenderer.outputColorSpace = THREE.SRGBColorSpace;
      glRenderer.toneMapping = THREE.NoToneMapping;
      glRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      glRenderer.setSize(width, height, false);
      activeRenderer = glRenderer;
      backend = 'webgl2';
    }

    this.renderer = activeRenderer;
    this.rendererBackend = backend;

    const canvas = activeRenderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.outline = 'none';
    canvas.style.cursor = 'grab';
    canvas.dataset.rendererBackend = backend;

    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }
    container.appendChild(canvas);

    this.cameraController = new CameraController(this.camera, canvas);
    this.cameraController.setViewLayer(this.viewLayer);
    this.bindCanvasEvents(canvas);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    window.addEventListener('resize', this.handleResize);

    this.callbacks.onStats?.(this.rendererBackend, 60);

    this.lastFrameTime = performance.now();
    this.fpsFrames = 0;
    this.fpsAccum = 0;
    this.loop(this.lastFrameTime);
  }

  public setWorldData(worldStatic: WorldStaticData): void {
    this.worldStatic = worldStatic;
    this.terrain.setWorldData(worldStatic);
    this.props.setWorldData(worldStatic);
    this.units.setWorldData(worldStatic);
    this.overlays.setWorldData(worldStatic);

    if (this.latestRenderFrame) {
      this.applyLatestState();
    }
  }

  public updateSnapshot(renderFrame: RenderFrameState, snapshot: SimSnapshot | null = null): void {
    this.latestRenderFrame = renderFrame;
    if (snapshot !== undefined) {
      this.latestSnapshot = snapshot;
    }
    this.applyLatestState();
  }

  private applyLatestState(): void {
    if (!this.latestRenderFrame) return;

    this.spaceScene.syncFrameState(this.latestRenderFrame);

    if (!this.worldStatic) return;
    this.atmosphere.setSeason(this.latestRenderFrame.season);
    this.props.setSeason(this.latestRenderFrame.season);
    this.terrain.syncFrameState(this.latestRenderFrame, this.latestSnapshot);
    this.props.syncBuildings(this.latestRenderFrame);
    this.units.syncFrameState(this.latestRenderFrame, this.latestSnapshot);
    this.overlays.applyMapModeColors(this.terrain, this.latestRenderFrame, this.latestSnapshot);
  }

  public setViewLayer(layer: ViewLayer): void {
    if (this.viewLayer === layer) return;
    this.viewLayer = layer;

    const isEarth = layer === 'earth';
    this.terrain.group.visible = isEarth;
    this.props.group.visible = isEarth;
    this.units.group.visible = isEarth;
    this.overlays.group.visible = isEarth;
    this.spaceScene.group.visible = !isEarth;

    this.atmosphere.setViewLayer(layer, this.scene);
    this.cameraController?.setViewLayer(layer);

    if (!isEarth) {
      this.hoveredLocationId = null;
      this.callbacks.onHoverLocation?.(null);
      this.units.setMovePreview(null, null);
    } else {
      this.hoveredSpaceBodyId = null;
      this.spaceScene.setWarpPreview(null, null);
    }
  }

  public setMapMode(mode: MapMode): void {
    const prevMode = this.currentMapMode;
    this.currentMapMode = mode;

    if (mode === 'space') {
      this.setViewLayer('space');
      return;
    }

    if (this.viewLayer === 'space') {
      this.setViewLayer('earth');
    }

    if (prevMode === mode) return;
    this.overlays.setMapMode(mode);
    if (this.worldStatic && this.latestRenderFrame) {
      this.overlays.applyMapModeColors(this.terrain, this.latestRenderFrame, this.latestSnapshot);
    }
  }

  public selectLocation(locationId: string | null): void {
    this.selectedLocationId = locationId;
    this.terrain.setSelectLocation(locationId);
  }

  public selectCountry(countryId: string | null): void {
    this.selectedCountryId = countryId;
    this.overlays.setFocusCountry(countryId);
    if (
      this.worldStatic &&
      this.latestRenderFrame &&
      (this.currentMapMode === 'diplomacy' ||
        this.currentMapMode === 'control' ||
        this.currentMapMode === 'colonization')
    ) {
      this.overlays.applyMapModeColors(this.terrain, this.latestRenderFrame, this.latestSnapshot);
    }
  }

  public selectArmy(armyId: string | null): void {
    this.selectedArmyId = armyId;
    if (armyId) this.selectedNavyId = null;
    this.units.setSelectedArmy(armyId);
    this.units.setSelectedNavy(this.selectedNavyId);
    this.refreshMovePreview();
  }

  public selectNavy(navyId: string | null): void {
    this.selectedNavyId = navyId;
    if (navyId) this.selectedArmyId = null;
    this.units.setSelectedNavy(navyId);
    this.units.setSelectedArmy(this.selectedArmyId);
    this.refreshMovePreview();
  }

  public selectSpaceBody(bodyId: string | null): void {
    this.selectedSpaceBodyId = bodyId;
    this.spaceScene.setSelectedBody(bodyId);
  }

  public selectSpaceFleet(fleetId: string | null): void {
    this.selectedSpaceFleetId = fleetId;
    this.spaceScene.setSelectedFleet(fleetId);
    this.refreshSpaceWarpPreview();
  }

  public focusLocation(locationId: string, distance = 42): void {
    if (this.viewLayer === 'space') {
      this.setViewLayer('earth');
    }
    const loc = this.worldStatic?.locations[locationId];
    if (!loc || !this.cameraController) return;
    this.cameraController.focusOn(loc.centroid[0], loc.centroid[1], distance);
  }

  public focusSpaceBody(bodyId: string, distance = 60): void {
    if (this.viewLayer !== 'space') {
      this.setViewLayer('space');
    }
    const pos = this.spaceScene.getBodyPosition(bodyId);
    if (!pos || !this.cameraController) return;
    this.cameraController.focusOn(pos.x, pos.z, distance);
  }

  public resetCamera(): void {
    this.cameraController?.reset();
  }

  // --------------------------------------------------------------------------
  // Raycasting & Mouse Picking (Earth & Space layers!)
  // --------------------------------------------------------------------------
  private updateNdc(clientX: number, clientY: number): boolean {
    if (!this.renderer) return false;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    return true;
  }

  private pickLocationAt(clientX: number, clientY: number): string | null {
    if (!this.updateNdc(clientX, clientY)) return null;
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.terrain.pickableMeshes, false);
    if (hits.length === 0) return null;
    return (hits[0].object.userData?.locationId as string | undefined) ?? null;
  }

  private pickUnitAt(clientX: number, clientY: number): { armyId?: string; navyId?: string } | null {
    if (!this.updateNdc(clientX, clientY)) return null;
    if (this.units.pickableUnitMeshes.length === 0) return null;
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.units.pickableUnitMeshes, false);
    if (hits.length === 0) return null;
    const ud = hits[0].object.userData;
    if (ud?.armyId) return { armyId: ud.armyId as string };
    if (ud?.navyId) return { navyId: ud.navyId as string };
    return null;
  }

  private pickSpaceBodyAt(clientX: number, clientY: number): string | null {
    if (!this.updateNdc(clientX, clientY)) return null;
    if (this.spaceScene.pickableBodyMeshes.length === 0) return null;
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.spaceScene.pickableBodyMeshes, false);
    if (hits.length === 0) return null;
    return (hits[0].object.userData?.spaceBodyId as string | undefined) ?? null;
  }

  private pickSpaceFleetAt(clientX: number, clientY: number): string | null {
    if (!this.updateNdc(clientX, clientY)) return null;
    if (this.spaceScene.pickableFleetMeshes.length === 0) return null;
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.spaceScene.pickableFleetMeshes, false);
    if (hits.length === 0) return null;
    return (hits[0].object.userData?.spaceFleetId as string | undefined) ?? null;
  }

  private refreshMovePreview(): void {
    if (this.viewLayer !== 'earth' || !this.latestRenderFrame || !this.hoveredLocationId) {
      this.units.setMovePreview(null, null);
      return;
    }

    if (this.selectedArmyId) {
      const army = this.latestRenderFrame.armies.find((a) => a.id === this.selectedArmyId);
      const targetLoc = this.worldStatic?.locations[this.hoveredLocationId];
      if (army && targetLoc && !targetLoc.isSea) {
        this.units.setMovePreview(army.locationId, this.hoveredLocationId);
        return;
      }
    } else if (this.selectedNavyId) {
      const navy = this.latestRenderFrame.navies.find((n) => n.id === this.selectedNavyId);
      const targetLoc = this.worldStatic?.locations[this.hoveredLocationId];
      if (navy && targetLoc && (targetLoc.isSea || targetLoc.isCoastal)) {
        this.units.setMovePreview(navy.locationId, this.hoveredLocationId);
        return;
      }
    }

    this.units.setMovePreview(null, null);
  }

  private refreshSpaceWarpPreview(): void {
    if (
      this.viewLayer !== 'space' ||
      !this.selectedSpaceFleetId ||
      !this.hoveredSpaceBodyId ||
      !this.latestRenderFrame?.spaceFleets
    ) {
      this.spaceScene.setWarpPreview(null, null);
      return;
    }
    const fleet = this.latestRenderFrame.spaceFleets[this.selectedSpaceFleetId];
    if (fleet) {
      this.spaceScene.setWarpPreview(fleet.bodyId, this.hoveredSpaceBodyId);
    } else {
      this.spaceScene.setWarpPreview(null, null);
    }
  }

  private onCanvasPointerMove = (e: PointerEvent): void => {
    const now = performance.now();
    if (now - this.lastHoverCheck < 24) return;
    this.lastHoverCheck = now;

    if (this.viewLayer === 'space') {
      const bodyId = this.pickSpaceBodyAt(e.clientX, e.clientY);
      if (bodyId !== this.hoveredSpaceBodyId) {
        this.hoveredSpaceBodyId = bodyId;
        this.refreshSpaceWarpPreview();
      }
      return;
    }

    const locId = this.pickLocationAt(e.clientX, e.clientY);
    if (locId !== this.hoveredLocationId) {
      this.hoveredLocationId = locId;
      this.terrain.setHoverLocation(locId);
      this.callbacks.onHoverLocation?.(locId);
      this.refreshMovePreview();
    }
  };

  private onCanvasPointerDown = (e: PointerEvent): void => {
    if (e.button === 0 && this.renderer) {
      this.renderer.domElement.style.cursor = 'grabbing';
    }
  };

  private onCanvasPointerUp = (): void => {
    if (this.renderer) {
      this.renderer.domElement.style.cursor = 'grab';
    }
  };

  private onCanvasClick = (e: MouseEvent): void => {
    if (e.button !== 0) return;
    if (this.cameraController?.wasDragged()) return;

    // Solaris Space Layer picking
    if (this.viewLayer === 'space') {
      const fleetId = this.pickSpaceFleetAt(e.clientX, e.clientY);
      if (fleetId) {
        this.selectSpaceFleet(fleetId);
        this.callbacks.onSelectSpaceFleet?.(fleetId);
        return;
      }
      const bodyId = this.pickSpaceBodyAt(e.clientX, e.clientY);
      if (bodyId) {
        this.selectSpaceBody(bodyId);
        this.callbacks.onSelectSpaceBody?.(bodyId);
        return;
      }
      this.selectSpaceBody(null);
      this.selectSpaceFleet(null);
      this.callbacks.onSelectSpaceBody?.(null);
      this.callbacks.onSelectSpaceFleet?.(null);
      return;
    }

    // Earth Diorama Layer picking
    const unitHit = this.pickUnitAt(e.clientX, e.clientY);
    if (unitHit?.armyId) {
      this.selectArmy(unitHit.armyId);
      this.callbacks.onSelectArmy?.(unitHit.armyId);
      return;
    }
    if (unitHit?.navyId) {
      this.selectNavy(unitHit.navyId);
      this.callbacks.onSelectNavy?.(unitHit.navyId);
      return;
    }

    const locId = this.pickLocationAt(e.clientX, e.clientY);
    if (locId) {
      this.selectLocation(locId);
      this.callbacks.onSelectLocation?.(locId);
      const ownerId = this.latestRenderFrame?.locations[locId]?.ownerId ?? null;
      if (ownerId) {
        this.selectCountry(ownerId);
      }
    } else {
      this.selectLocation(null);
      this.selectArmy(null);
      this.selectNavy(null);
      this.callbacks.onSelectLocation?.(null);
      this.callbacks.onSelectArmy?.(null);
      this.callbacks.onSelectNavy?.(null);
    }
  };

  private onCanvasContextMenu = (e: MouseEvent): void => {
    e.preventDefault();

    if (this.viewLayer === 'space') {
      if (!this.selectedSpaceFleetId) return;
      const targetBodyId = this.pickSpaceBodyAt(e.clientX, e.clientY);
      if (!targetBodyId) return;
      this.callbacks.onMoveSpaceFleet?.(this.selectedSpaceFleetId, targetBodyId);
      const fleet = this.latestRenderFrame?.spaceFleets?.[this.selectedSpaceFleetId];
      if (fleet) {
        this.spaceScene.setWarpPreview(fleet.bodyId, targetBodyId);
      }
      return;
    }

    const targetLocationId = this.pickLocationAt(e.clientX, e.clientY);
    if (!targetLocationId) return;

    if (this.selectedArmyId) {
      const targetLoc = this.worldStatic?.locations[targetLocationId];
      if (targetLoc && !targetLoc.isSea) {
        this.callbacks.onMoveOrder?.(this.selectedArmyId, targetLocationId);
        const army = this.latestRenderFrame?.armies.find((a) => a.id === this.selectedArmyId);
        if (army) {
          this.units.setMovePreview(army.locationId, targetLocationId);
        }
      }
    } else if (this.selectedNavyId) {
      const targetLoc = this.worldStatic?.locations[targetLocationId];
      if (targetLoc && (targetLoc.isSea || targetLoc.isCoastal)) {
        this.callbacks.onMoveNavyOrder?.(this.selectedNavyId, targetLocationId);
      }
    }
  };

  private bindCanvasEvents(canvas: HTMLCanvasElement): void {
    canvas.addEventListener('pointermove', this.onCanvasPointerMove);
    canvas.addEventListener('pointerdown', this.onCanvasPointerDown);
    window.addEventListener('pointerup', this.onCanvasPointerUp);
    canvas.addEventListener('click', this.onCanvasClick);
    canvas.addEventListener('contextmenu', this.onCanvasContextMenu);
  }

  private unbindCanvasEvents(canvas: HTMLCanvasElement): void {
    canvas.removeEventListener('pointermove', this.onCanvasPointerMove);
    canvas.removeEventListener('pointerdown', this.onCanvasPointerDown);
    window.removeEventListener('pointerup', this.onCanvasPointerUp);
    canvas.removeEventListener('click', this.onCanvasClick);
    canvas.removeEventListener('contextmenu', this.onCanvasContextMenu);
  }

  private handleResize = (): void => {
    if (!this.container || !this.renderer) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  };

  // --------------------------------------------------------------------------
  // 60fps Main Render Loop
  // --------------------------------------------------------------------------
  private loop = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;
    this.elapsedTime += dt;

    this.fpsFrames += 1;
    this.fpsAccum += dt;
    if (this.fpsAccum >= 0.5) {
      const fps = Math.max(1, Math.round(this.fpsFrames / this.fpsAccum));
      this.callbacks.onStats?.(this.rendererBackend, fps);
      this.fpsFrames = 0;
      this.fpsAccum = 0;
    }

    this.cameraController?.update(dt);
    const zoomFrac = this.cameraController?.getZoomFraction() ?? 0.5;
    this.atmosphere.update(this.elapsedTime, dt, zoomFrac, this.scene);

    if (this.viewLayer === 'space') {
      this.spaceScene.update(this.elapsedTime, dt, zoomFrac);
    } else {
      this.terrain.update(this.elapsedTime, dt, zoomFrac);
      this.props.update(this.elapsedTime);
      this.units.update(this.elapsedTime, dt, zoomFrac);
      this.overlays.update(this.elapsedTime, zoomFrac);
    }

    if (this.renderer) {
      this.renderer.render(this.scene, this.camera);
    }
  };

  public dispose(): void {
    this.disposed = true;
    this.mountGeneration++;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    if (this.renderer) {
      this.unbindCanvasEvents(this.renderer.domElement);
      if (this.renderer.domElement.parentElement) {
        this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
      }
      this.renderer.dispose();
      this.renderer = null;
    }

    this.cameraController?.dispose();
    this.cameraController = null;

    this.atmosphere.dispose();
    this.terrain.dispose();
    this.props.dispose();
    this.units.dispose();
    this.overlays.dispose();
    this.spaceScene.dispose();
    this.container = null;
  }
}

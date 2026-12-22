// ============================================================================
// MapEngine — Cute Cartoonish 3D WebGPU / WebGL2 Diorama Map Engine
// Uses Three.js WebGPURenderer (three/webgpu) with graceful automatic fallback
// to WebGL2 (THREE.WebGLRenderer), exposing a clean React-friendly lifecycle.
// ============================================================================

import * as THREE from 'three';
import type { RenderFrameState, SimSnapshot } from '../shared/protocol';
import type { MapMode, WorldStaticData } from '../shared/types';
import { Atmosphere } from './Atmosphere';
import { CameraController } from './CameraController';
import { DioramaProps } from './DioramaProps';
import { MapOverlays } from './MapOverlays';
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

  // Modular 3D diorama subsystems
  private readonly atmosphere: Atmosphere;
  private readonly terrain: WorldTerrain;
  private readonly props: DioramaProps;
  private readonly units: UnitMiniatures;
  private readonly overlays: MapOverlays;

  // Cached state (handles calls before async GPU init completes cleanly)
  private worldStatic: WorldStaticData | null = null;
  private latestRenderFrame: RenderFrameState | null = null;
  private latestSnapshot: SimSnapshot | null = null;
  private currentMapMode: MapMode = 'political';
  private selectedLocationId: string | null = null;
  private selectedCountryId: string | null = null;
  private selectedArmyId: string | null = null;
  private selectedNavyId: string | null = null;
  private hoveredLocationId: string | null = null;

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
    this.camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.5, 420);

    this.atmosphere = new Atmosphere(this.scene);
    this.terrain = new WorldTerrain(this.scene);
    this.props = new DioramaProps(this.scene);
    this.units = new UnitMiniatures(this.scene);
    this.overlays = new MapOverlays(this.scene);
  }

  public getBackend(): RendererBackend {
    return this.rendererBackend;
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
            // If WebGPURenderer silently fell back internally, prefer classic rock-solid WebGLRenderer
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

    // Clear container before attaching canvas (safe under React StrictMode)
    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }
    container.appendChild(canvas);

    // Camera controls & input listeners
    this.cameraController = new CameraController(this.camera, canvas);
    this.bindCanvasEvents(canvas);

    // Observe container resize
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    window.addEventListener('resize', this.handleResize);

    // Report active GPU backend immediately
    this.callbacks.onStats?.(this.rendererBackend, 60);

    // Start smooth animation loop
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
    if (!this.worldStatic || !this.latestRenderFrame) return;

    this.atmosphere.setSeason(this.latestRenderFrame.season);
    this.props.setSeason(this.latestRenderFrame.season);
    this.terrain.syncFrameState(this.latestRenderFrame);
    this.props.syncBuildings(this.latestRenderFrame);
    this.units.syncFrameState(this.latestRenderFrame);
    this.overlays.applyMapModeColors(this.terrain, this.latestRenderFrame, this.latestSnapshot);
  }

  public setMapMode(mode: MapMode): void {
    if (this.currentMapMode === mode) return;
    this.currentMapMode = mode;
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
      (this.currentMapMode === 'diplomacy' || this.currentMapMode === 'control')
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

  public focusLocation(locationId: string, distance = 34): void {
    const loc = this.worldStatic?.locations[locationId];
    if (!loc || !this.cameraController) return;
    this.cameraController.focusOn(loc.centroid[0], loc.centroid[1], distance);
  }

  public resetCamera(): void {
    this.cameraController?.reset();
  }

  // --------------------------------------------------------------------------
  // Raycasting & Mouse Picking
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
    const locId = hits[0].object.userData?.locationId as string | undefined;
    return locId ?? null;
  }

  private pickUnitAt(
    clientX: number,
    clientY: number
  ): { armyId?: string; navyId?: string } | null {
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

  private refreshMovePreview(): void {
    if (!this.latestRenderFrame || !this.hoveredLocationId) {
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

  private onCanvasPointerMove = (e: PointerEvent): void => {
    const now = performance.now();
    if (now - this.lastHoverCheck < 24) return;
    this.lastHoverCheck = now;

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

    // 1. Check chibi armies & toy ships first for effortless unit selection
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

    // 2. Otherwise select location (store.selectLocation handles selectedCountryId without hijacking camera)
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

    // Update FPS tracker every 0.5s
    this.fpsFrames += 1;
    this.fpsAccum += dt;
    if (this.fpsAccum >= 0.5) {
      const fps = Math.max(1, Math.round(this.fpsFrames / this.fpsAccum));
      this.callbacks.onStats?.(this.rendererBackend, fps);
      this.fpsFrames = 0;
      this.fpsAccum = 0;
    }

    // Update subsystems
    this.cameraController?.update(dt);
    const zoomFrac = this.cameraController?.getZoomFraction() ?? 0.5;
    this.atmosphere.update(this.elapsedTime, dt, zoomFrac, this.scene);
    this.terrain.update(this.elapsedTime, dt, zoomFrac);
    this.props.update(this.elapsedTime);
    this.units.update(this.elapsedTime, dt, zoomFrac);
    this.overlays.update(this.elapsedTime, zoomFrac);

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
    this.container = null;
  }
}

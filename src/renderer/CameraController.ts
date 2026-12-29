// ============================================================================
// CameraController — Smooth Critically-Damped Global Earth + Space Camera
// Supports full 360x160 Earth (all 6 continents!) AND Solaris Space View!
// ============================================================================

import * as THREE from 'three';
import { MAP_BOUNDS } from '../shared/constants';
import type { ViewLayer } from '../shared/types';

export interface CameraState {
  targetX: number;
  targetZ: number;
  distance: number;
  yaw: number;
}

export class CameraController {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly domElement: HTMLElement;

  private viewLayer: ViewLayer = 'earth';

  // Default Earth view centered nicely over Europe/Med/North Africa (x=lon, z=-lat)
  private desiredTarget = new THREE.Vector3(10, 0, -40);
  private currentTarget = new THREE.Vector3(10, 0, -40);
  private desiredDistance = 88;
  private currentDistance = 88;
  private desiredYaw = 0;
  private currentYaw = 0;

  // Saved camera states when switching between Earth <-> Space
  private savedEarthState: CameraState = { targetX: 10, targetZ: -40, distance: 88, yaw: 0 };
  private savedSpaceState: CameraState = { targetX: 0, targetZ: 0, distance: 175, yaw: 0 };

  // Dynamic zoom limits per view layer
  private minDistance = 14;
  private maxDistance = 285;

  // Drag & input tracking
  private isDragging = false;
  private dragButton = -1;
  private dragStartX = 0;
  private dragStartY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private dragMoved = false;

  // Edge scroll & keyboard state
  private keysDown = new Set<string>();
  private pointerInside = false;
  private pointerNdcX = 0;
  private pointerNdcY = 0;
  private edgeScrollEnabled = true;

  // Reusable math objects
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly hitPoint = new THREE.Vector3();

  constructor(camera: THREE.PerspectiveCamera, domElement: HTMLElement) {
    this.camera = camera;
    this.domElement = domElement;

    this.applyCameraTransform();
    this.bindEvents();
  }

  public setViewLayer(layer: ViewLayer): void {
    if (this.viewLayer === layer) return;

    // Save outgoing view state
    if (this.viewLayer === 'earth') {
      this.savedEarthState = {
        targetX: this.desiredTarget.x,
        targetZ: this.desiredTarget.z,
        distance: this.desiredDistance,
        yaw: this.desiredYaw,
      };
    } else {
      this.savedSpaceState = {
        targetX: this.desiredTarget.x,
        targetZ: this.desiredTarget.z,
        distance: this.desiredDistance,
        yaw: this.desiredYaw,
      };
    }

    this.viewLayer = layer;

    if (layer === 'space') {
      this.minDistance = 26;
      this.maxDistance = 360;
      this.desiredTarget.set(this.savedSpaceState.targetX, 0, this.savedSpaceState.targetZ);
      this.desiredDistance = this.savedSpaceState.distance;
      this.desiredYaw = this.savedSpaceState.yaw;
      // Snap halfway for crisp transition without disorienting long travel from Earth coords
      this.currentTarget.lerp(this.desiredTarget, 0.85);
      this.currentDistance = THREE.MathUtils.lerp(this.currentDistance, this.desiredDistance, 0.85);
    } else {
      this.minDistance = 14;
      this.maxDistance = 285;
      this.desiredTarget.set(this.savedEarthState.targetX, 0, this.savedEarthState.targetZ);
      this.desiredDistance = this.savedEarthState.distance;
      this.desiredYaw = this.savedEarthState.yaw;
      this.currentTarget.lerp(this.desiredTarget, 0.85);
      this.currentDistance = THREE.MathUtils.lerp(this.currentDistance, this.desiredDistance, 0.85);
    }
    this.applyCameraTransform();
  }

  public getDistance(): number {
    return this.currentDistance;
  }

  public getZoomFraction(): number {
    return THREE.MathUtils.clamp(
      (this.currentDistance - this.minDistance) / Math.max(1, this.maxDistance - this.minDistance),
      0,
      1
    );
  }

  public wasDragged(): boolean {
    return this.dragMoved;
  }

  public focusOn(x: number, z: number, distance?: number): void {
    if (this.viewLayer === 'space') {
      this.desiredTarget.x = THREE.MathUtils.clamp(x, -210, 210);
      this.desiredTarget.z = THREE.MathUtils.clamp(z, -190, 190);
    } else {
      this.desiredTarget.x = THREE.MathUtils.clamp(x, MAP_BOUNDS.minX + 6, MAP_BOUNDS.maxX - 6);
      this.desiredTarget.z = THREE.MathUtils.clamp(z, MAP_BOUNDS.minZ + 6, MAP_BOUNDS.maxZ - 6);
    }
    if (distance !== undefined) {
      this.desiredDistance = THREE.MathUtils.clamp(distance, this.minDistance, this.maxDistance);
    }
  }

  public reset(): void {
    if (this.viewLayer === 'space') {
      this.desiredTarget.set(0, 0, 0);
      this.desiredDistance = 175;
      this.desiredYaw = 0;
    } else {
      this.desiredTarget.set(10, 0, -28);
      this.desiredDistance = 155;
      this.desiredYaw = 0;
    }
  }

  public setEdgeScrollEnabled(enabled: boolean): void {
    this.edgeScrollEnabled = enabled;
  }

  public update(dt: number): void {
    const clampedDt = Math.min(dt, 0.05);

    let moveX = 0;
    let moveZ = 0;
    if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) moveZ -= 1;
    if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) moveZ += 1;
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) moveX -= 1;
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) moveX += 1;

    if (this.edgeScrollEnabled && this.pointerInside && !this.isDragging) {
      const margin = 0.95;
      if (this.pointerNdcX < -margin) moveX -= (-this.pointerNdcX - margin) / (1 - margin);
      if (this.pointerNdcX > margin) moveX += (this.pointerNdcX - margin) / (1 - margin);
      if (this.pointerNdcY > margin) moveZ -= (this.pointerNdcY - margin) / (1 - margin);
      if (this.pointerNdcY < -margin) moveZ += (-this.pointerNdcY - margin) / (1 - margin);
    }

    if (moveX !== 0 || moveZ !== 0) {
      const len = Math.hypot(moveX, moveZ);
      const scale = Math.min(1, len);
      const nx = (moveX / len) * scale;
      const nz = (moveZ / len) * scale;

      const panSpeed = (24 + this.currentDistance * 0.78) * clampedDt;
      const cosY = Math.cos(this.currentYaw);
      const sinY = Math.sin(this.currentYaw);

      this.desiredTarget.x += (nx * cosY - nz * sinY) * panSpeed;
      this.desiredTarget.z += (nx * sinY + nz * cosY) * panSpeed;
    }

    this.desiredYaw = THREE.MathUtils.clamp(this.desiredYaw, -0.62, 0.62);

    if (this.viewLayer === 'space') {
      this.desiredTarget.x = THREE.MathUtils.clamp(this.desiredTarget.x, -210, 210);
      this.desiredTarget.z = THREE.MathUtils.clamp(this.desiredTarget.z, -190, 190);
    } else {
      // Generous global framing so Pacific Hawaii (-156), Alaska (-162), and New Zealand (+174) are never clipped!
      const padX = Math.max(2, 10 - this.currentDistance * 0.03);
      const padZ = Math.max(3, 10 - this.currentDistance * 0.03);
      this.desiredTarget.x = THREE.MathUtils.clamp(
        this.desiredTarget.x,
        MAP_BOUNDS.minX + padX,
        MAP_BOUNDS.maxX - padX
      );
      this.desiredTarget.z = THREE.MathUtils.clamp(
        this.desiredTarget.z,
        MAP_BOUNDS.minZ + padZ,
        MAP_BOUNDS.maxZ - padZ
      );
    }

    const smooth = 1 - Math.exp(-11 * clampedDt);
    this.currentTarget.lerp(this.desiredTarget, smooth);
    this.currentDistance = THREE.MathUtils.lerp(this.currentDistance, this.desiredDistance, smooth);
    this.currentYaw = THREE.MathUtils.lerp(this.currentYaw, this.desiredYaw, smooth);

    this.applyCameraTransform();
  }

  private applyCameraTransform(): void {
    const zoomFrac = this.getZoomFraction();
    const eased = zoomFrac * zoomFrac * (3 - 2 * zoomFrac);
    const pitchDeg =
      this.viewLayer === 'space'
        ? THREE.MathUtils.lerp(36, 62, eased)
        : THREE.MathUtils.lerp(42, 76, eased);
    const pitchRad = THREE.MathUtils.degToRad(pitchDeg);

    const horizDist = Math.cos(pitchRad) * this.currentDistance;
    const height = Math.sin(pitchRad) * this.currentDistance;

    const offsetX = Math.sin(this.currentYaw) * horizDist;
    const offsetZ = Math.cos(this.currentYaw) * horizDist;

    this.camera.position.set(
      this.currentTarget.x + offsetX,
      Math.max(5, height),
      this.currentTarget.z + offsetZ
    );
    this.camera.lookAt(this.currentTarget.x, 0.4, this.currentTarget.z);
  }

  private getGroundPointFromClient(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, this.hitPoint);
    return hit ? this.hitPoint.clone() : null;
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 && e.button !== 1) return;
    this.isDragging = true;
    this.dragButton = e.button;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.dragMoved = false;
  };

  private onPointerMove = (e: PointerEvent): void => {
    const rect = this.domElement.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      this.pointerNdcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    }

    if (!this.isDragging) return;

    const totalDist = Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY);
    if (totalDist > 5) {
      this.dragMoved = true;
    }

    if (this.dragMoved) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;

      if (this.dragButton === 1 && e.shiftKey) {
        this.desiredYaw -= dx * 0.005;
      } else {
        const panFactor = this.currentDistance * 0.00145;
        const cosY = Math.cos(this.currentYaw);
        const sinY = Math.sin(this.currentYaw);
        const rightX = cosY;
        const rightZ = sinY;
        const fwdX = -sinY;
        const fwdZ = cosY;

        this.desiredTarget.x -= (dx * rightX + dy * fwdX) * panFactor;
        this.desiredTarget.z -= (dx * rightZ + dy * fwdZ) * panFactor;
      }
    }

    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerUp = (): void => {
    this.isDragging = false;
    this.dragButton = -1;
  };

  private onPointerEnter = (): void => {
    this.pointerInside = true;
  };

  private onPointerLeave = (): void => {
    this.pointerInside = false;
    this.isDragging = false;
    this.dragButton = -1;
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const before = this.getGroundPointFromClient(e.clientX, e.clientY);

    const zoomDelta = Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 120) * 0.085;
    const prevDist = this.desiredDistance;
    this.desiredDistance = THREE.MathUtils.clamp(
      this.desiredDistance * (1 + zoomDelta * 0.022),
      this.minDistance,
      this.maxDistance
    );

    if (before && Math.abs(this.desiredDistance - prevDist) > 0.05) {
      const pull = (1 - this.desiredDistance / prevDist) * 0.42;
      this.desiredTarget.x += (before.x - this.desiredTarget.x) * pull;
      this.desiredTarget.z += (before.z - this.desiredTarget.z) * pull;
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    this.keysDown.add(e.code);
    if (e.code === 'Home') {
      this.reset();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code);
  };

  private onWindowBlur = (): void => {
    this.keysDown.clear();
    this.isDragging = false;
    this.pointerInside = false;
  };

  private bindEvents(): void {
    this.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    this.domElement.addEventListener('pointerenter', this.onPointerEnter);
    this.domElement.addEventListener('pointerleave', this.onPointerLeave);
    this.domElement.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
  }

  public dispose(): void {
    this.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.domElement.removeEventListener('pointerenter', this.onPointerEnter);
    this.domElement.removeEventListener('pointerleave', this.onPointerLeave);
    this.domElement.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
  }
}

// ============================================================================
// Atmosphere — Storybook Golden-Hour Lighting, Drifting Fluffy Low-Poly Clouds
// & Seasonal Weather Particles (Spring Blossoms, Autumn Leaves, Winter Snow)
// ============================================================================

import * as THREE from 'three';
import { MAP_BOUNDS } from '../shared/constants';
import type { Season } from '../shared/types';
import { createCuteToonMaterial, createRng } from './ToonMaterials';

interface CloudActor {
  group: THREE.Group;
  speed: number;
  baseY: number;
  phase: number;
}

interface WeatherParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  phase: number;
  scale: number;
}

export class Atmosphere {
  public readonly group = new THREE.Group();

  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly fillLight: THREE.DirectionalLight;

  private readonly clouds: CloudActor[] = [];
  private readonly cloudMaterial: THREE.MeshToonMaterial;

  // Seasonal particles (instanced tiny floating petals / leaves / snowflakes / sun motes)
  private readonly particleMesh: THREE.InstancedMesh;
  private readonly particleMaterial: THREE.MeshBasicMaterial;
  private readonly particles: WeatherParticle[] = [];
  private readonly dummy = new THREE.Object3D();

  private currentSeason: Season = 'spring';
  private readonly targetSunColor = new THREE.Color('#fff5dc');
  private readonly targetSkyColor = new THREE.Color('#c8ecff');

  constructor(scene: THREE.Scene) {
    this.group.name = 'Atmosphere';

    // Warm sunlit sky background & subtle atmospheric horizon tint
    scene.background = new THREE.Color('#b8e4f7');
    scene.fog = new THREE.Fog('#c8ebfa', 120, 260);

    // 1. Golden-hour Storybook Key Sun Light with soft shadows
    this.sunLight = new THREE.DirectionalLight('#fff5dc', 1.85);
    this.sunLight.position.set(54, 78, 42);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 15;
    this.sunLight.shadow.camera.far = 210;
    this.sunLight.shadow.camera.left = -92;
    this.sunLight.shadow.camera.right = 92;
    this.sunLight.shadow.camera.top = 64;
    this.sunLight.shadow.camera.bottom = -64;
    this.sunLight.shadow.bias = -0.0005;
    this.group.add(this.sunLight);

    // 2. Cozy Hemisphere Sky + Buttercream Ground Bounce Light
    this.hemiLight = new THREE.HemisphereLight('#d6f1ff', '#f7dfb8', 1.08);
    this.group.add(this.hemiLight);

    // 3. Soft Cool-Lavender Rim Fill Light so shadow sides stay pastel & cheerful
    this.fillLight = new THREE.DirectionalLight('#d8e6ff', 0.48);
    this.fillLight.position.set(-55, 36, -42);
    this.group.add(this.fillLight);

    // 4. Drifting Fluffy Low-Poly Clouds casting gentle shadows on the diorama
    this.cloudMaterial = createCuteToonMaterial('#ffffff', {
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.buildFluffyClouds();

    // 5. Seasonal Ambient Particles (120 gentle floating motes/petals/leaves/snowflakes)
    const particleGeo = new THREE.IcosahedronGeometry(0.16, 0);
    this.particleMaterial = new THREE.MeshBasicMaterial({
      color: '#ffd4e2',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const particleCount = 120;
    this.particleMesh = new THREE.InstancedMesh(particleGeo, this.particleMaterial, particleCount);
    this.particleMesh.frustumCulled = false;

    const rng = createRng(40499);
    for (let i = 0; i < particleCount; i++) {
      this.particles.push({
        x: MAP_BOUNDS.minX + rng() * MAP_BOUNDS.width,
        y: 1.8 + rng() * 14,
        z: MAP_BOUNDS.minZ + rng() * MAP_BOUNDS.height,
        vx: 0.7 + rng() * 0.9,
        vy: -(0.35 + rng() * 0.55),
        vz: (rng() - 0.5) * 0.5,
        phase: rng() * Math.PI * 2,
        scale: 0.65 + rng() * 0.75,
      });
    }
    this.group.add(this.particleMesh);
    scene.add(this.group);
  }

  private buildFluffyClouds(): void {
    const rng = createRng(771337);
    const puffGeo = new THREE.IcosahedronGeometry(1, 1);

    const cloudCount = 20;
    for (let i = 0; i < cloudCount; i++) {
      const cloud = new THREE.Group();
      const puffCount = 4 + Math.floor(rng() * 3);

      for (let p = 0; p < puffCount; p++) {
        const mesh = new THREE.Mesh(puffGeo, this.cloudMaterial);
        const radius = p === 0 ? 1.85 + rng() * 0.7 : 1.05 + rng() * 0.85;
        const spread = p === 0 ? 0 : 1.5 + rng() * 1.6;
        const angle = (p / puffCount) * Math.PI * 2 + rng() * 0.5;
        mesh.position.set(
          Math.cos(angle) * spread,
          (rng() - 0.35) * 0.55,
          Math.sin(angle) * spread * 0.65
        );
        mesh.scale.set(radius * 1.25, radius * 0.68, radius * 0.95);
        mesh.castShadow = true;
        mesh.receiveShadow = false;
        cloud.add(mesh);
      }

      const overallScale = 1.0 + rng() * 0.85;
      cloud.scale.setScalar(overallScale);

      const baseY = 12.5 + rng() * 6.5;
      cloud.position.set(
        MAP_BOUNDS.minX - 10 + rng() * (MAP_BOUNDS.width + 20),
        baseY,
        MAP_BOUNDS.minZ + 6 + rng() * (MAP_BOUNDS.height - 12)
      );

      this.group.add(cloud);
      this.clouds.push({
        group: cloud,
        speed: 0.65 + rng() * 0.85,
        baseY,
        phase: rng() * Math.PI * 2,
      });
    }
  }

  public setSeason(season: Season): void {
    if (this.currentSeason === season) return;
    this.currentSeason = season;

    if (season === 'spring') {
      this.targetSunColor.set('#fff5dc');
      this.targetSkyColor.set('#bfeaff');
      this.particleMaterial.color.set('#ffc9dc'); // Cherry blossom petals!
      this.particleMaterial.opacity = 0.72;
    } else if (season === 'summer') {
      this.targetSunColor.set('#fff7d4');
      this.targetSkyColor.set('#a8e2ff');
      this.particleMaterial.color.set('#fff2a6'); // Warm sunlit pollen/motes
      this.particleMaterial.opacity = 0.45;
    } else if (season === 'autumn') {
      this.targetSunColor.set('#ffe2b8');
      this.targetSkyColor.set('#d4e8f5');
      this.particleMaterial.color.set('#eb8846'); // Drifting autumn leaves
      this.particleMaterial.opacity = 0.76;
    } else {
      this.targetSunColor.set('#eef5ff');
      this.targetSkyColor.set('#d9ecf7');
      this.particleMaterial.color.set('#ffffff'); // Soft winter snow!
      this.particleMaterial.opacity = 0.85;
    }
  }

  public update(elapsed: number, dt: number, zoomFraction: number, scene: THREE.Scene): void {
    // Smooth seasonal lighting transition
    const lerpRate = Math.min(1, dt * 2.2);
    this.sunLight.color.lerp(this.targetSunColor, lerpRate);
    if (scene.background instanceof THREE.Color) {
      scene.background.lerp(this.targetSkyColor, lerpRate);
    }
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.lerp(this.targetSkyColor, lerpRate);
    }

    // Fade clouds gently when zoomed very close so they never obstruct clicking cities
    const cloudOpacity = THREE.MathUtils.clamp(THREE.MathUtils.mapLinear(zoomFraction, 0.05, 0.35, 0.22, 0.88), 0.18, 0.88);
    this.cloudMaterial.opacity = cloudOpacity;

    // Drift clouds serenely west -> east
    const minX = MAP_BOUNDS.minX - 18;
    const maxX = MAP_BOUNDS.maxX + 18;
    for (const c of this.clouds) {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > maxX) {
        c.group.position.x = minX;
      }
      c.group.position.y = c.baseY + Math.sin(elapsed * 0.55 + c.phase) * 0.45;
    }

    // Update seasonal weather particles (more visible when zoomed in to diorama level)
    const showParticles = zoomFraction < 0.75;
    this.particleMesh.visible = showParticles;
    if (showParticles) {
      const speedMult = this.currentSeason === 'winter' ? 1.35 : this.currentSeason === 'summer' ? 0.45 : 0.9;
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        p.x += (p.vx * speedMult + Math.sin(elapsed * 1.4 + p.phase) * 0.4) * dt;
        p.y += p.vy * speedMult * dt;
        p.z += (p.vz + Math.cos(elapsed * 1.1 + p.phase) * 0.35) * dt;

        if (p.y < 0.9) {
          p.y = 14 + (i % 5);
        }
        if (p.x > MAP_BOUNDS.maxX) p.x = MAP_BOUNDS.minX;
        if (p.z > MAP_BOUNDS.maxZ) p.z = MAP_BOUNDS.minZ;
        if (p.z < MAP_BOUNDS.minZ) p.z = MAP_BOUNDS.maxZ;

        this.dummy.position.set(p.x, p.y, p.z);
        this.dummy.rotation.set(elapsed * 1.2 + p.phase, elapsed * 0.9 + p.phase, 0);
        const s = p.scale * (this.currentSeason === 'autumn' ? 1.2 : 1.0);
        this.dummy.scale.set(s, s * 0.55, s);
        this.dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.cloudMaterial.dispose();
    this.particleMaterial.dispose();
    this.particleMesh.geometry.dispose();
    const disposed = new Set<THREE.BufferGeometry>();
    for (const c of this.clouds) {
      c.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh && !disposed.has(obj.geometry)) {
          obj.geometry.dispose();
          disposed.add(obj.geometry);
        }
      });
    }
  }
}

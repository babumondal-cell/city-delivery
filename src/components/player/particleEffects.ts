import * as THREE from "three";
import { ProceduralTexturePack } from "@/components/environment/proceduralTextures";
import { ResourceTracker } from "@/utils/textures";

interface Particle {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  active: boolean;
  age: number;
  life: number;
  vx: number;
  vy: number;
  vz: number;
  startScale: number;
  endScale: number;
  startOpacity: number;
}

const MAX_PARTICLES = 96;
const MAX_SKIDS = 110;

/**
 * Lightweight pooled billboard particles (smoke, sparks, dust) and instanced drift skid marks.
 */
export class ScooterParticleEffects {
  readonly group = new THREE.Group();
  private particles: Particle[] = [];
  private particleCursor = 0;

  private skidInst: THREE.InstancedMesh;
  private skidCursor = 0;
  private skidCount = 0;
  private dummy = new THREE.Object3D();

  constructor(textures: ProceduralTexturePack, tracker: ResourceTracker) {
    // Pool sprite particles
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const mat = tracker.trackMaterial(
        new THREE.SpriteMaterial({
          map: textures.smokePuff,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        })
      );
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.group.add(sprite);
      this.particles.push({
        sprite,
        mat,
        active: false,
        age: 0,
        life: 0.4,
        vx: 0,
        vy: 0,
        vz: 0,
        startScale: 0.3,
        endScale: 0.8,
        startOpacity: 0.6,
      });
    }

    // Instanced tire skid mark quads laid flat on asphalt
    const skidGeo = tracker.trackGeometry(new THREE.PlaneGeometry(0.24, 0.72));
    const skidMat = tracker.trackMaterial(
      new THREE.MeshBasicMaterial({
        color: "#1b2029",
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    );
    this.skidInst = new THREE.InstancedMesh(skidGeo, skidMat, MAX_SKIDS);
    this.skidInst.count = 0;
    this.skidInst.frustumCulled = false;
    this.group.add(this.skidInst);
  }

  emit(opts: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    color: string;
    life: number;
    startScale: number;
    endScale: number;
    opacity?: number;
  }): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;

    p.active = true;
    p.age = 0;
    p.life = opts.life;
    p.vx = opts.vx;
    p.vy = opts.vy;
    p.vz = opts.vz;
    p.startScale = opts.startScale;
    p.endScale = opts.endScale;
    p.startOpacity = opts.opacity ?? 0.65;

    p.mat.color.set(opts.color);
    p.mat.opacity = p.startOpacity;
    p.sprite.position.set(opts.x, opts.y, opts.z);
    p.sprite.scale.setScalar(opts.startScale);
    p.sprite.visible = true;
  }

  addSkidMark(x: number, y: number, z: number, yaw: number): void {
    this.dummy.position.set(x, y + 0.032, z);
    this.dummy.rotation.set(-Math.PI * 0.5, 0, yaw);
    this.dummy.scale.set(1, 1, 1);
    this.dummy.updateMatrix();
    this.skidInst.setMatrixAt(this.skidCursor, this.dummy.matrix);
    this.skidCursor = (this.skidCursor + 1) % MAX_SKIDS;
    this.skidCount = Math.min(MAX_SKIDS, this.skidCount + 1);
    this.skidInst.count = this.skidCount;
    this.skidInst.instanceMatrix.needsUpdate = true;
  }

  clearSkids(): void {
    this.skidCount = 0;
    this.skidCursor = 0;
    this.skidInst.count = 0;
    this.skidInst.instanceMatrix.needsUpdate = true;
  }

  update(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const t = p.age / p.life;
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      p.vx *= 0.94;
      p.vz *= 0.94;
      const s = p.startScale + (p.endScale - p.startScale) * t;
      p.sprite.scale.setScalar(s);
      p.mat.opacity = p.startOpacity * (1 - t);
    }
  }
}

import * as THREE from "three";
import { RiderRig } from "@/components/player/riderModel";
import { ScooterRig } from "@/components/player/scooterModel";
import { AABBCollider, testCircleAABB } from "@/utils/collision";
import { clamp, damp, dampAngle, wrapAngle } from "@/utils/math";

export type CrashState =
  | "riding"
  | "ejected"
  | "airborne"
  | "falling"
  | "grounded"
  | "recovering"
  | "returning_to_scooter"
  | "mounting"
  | "riding_again";

export type GroundHeightSampler = (x: number, z: number) => { height: number; surface: string };

export interface CrashTriggerOptions {
  /** World-space scooter position at impact */
  scooterX: number;
  scooterY: number;
  scooterZ: number;
  scooterYaw: number;
  /** Scooter horizontal velocity right BEFORE bounce */
  velX: number;
  velZ: number;
  /** Unit normal pointing away from obstacle/vehicle toward scooter */
  impactNormalX: number;
  impactNormalZ: number;
  /** Effective impact speed (m/s) */
  impactSpeed: number;
  /** Obstacle kind (affects funny tumble energy & sparks) */
  kind: "wall" | "car" | "taxi" | "bus" | "auto" | "bike" | "rider";
}

export interface CrashUpdateResult {
  state: CrashState;
  justLanded: boolean;
  justFinished: boolean;
  /** True while player driving controls must be disabled */
  controlsLocked: boolean;
  /** Rider world position (valid whenever detached) */
  riderX: number;
  riderY: number;
  riderZ: number;
  /** Scooter world position & tip state (valid whenever detached) */
  scooterX: number;
  scooterY: number;
  scooterZ: number;
  scooterYaw: number;
  scooterTipRoll: number;
  scooterSlideSpeed: number;
  /** True while scooter metal body is sliding on road (sparks!) */
  scooterScraping: boolean;
  /** True while rider is sliding along road (dust!) */
  riderSliding: boolean;
  /** Camera focus point for smooth crash tracking */
  focusActive: boolean;
  focusX: number;
  focusY: number;
  focusZ: number;
  focusYaw: number;
}

const GRAVITY = 21.5;
const RIDER_RADIUS = 0.42;
const LYING_CLEARANCE = 0.34;
/** Matches RiderRig exact straight-leg drop: thigh (0.34) + shin (0.34) + foot sole (0.095) */
const STANDING_HIP_HEIGHT = 0.775;
// Seated riding leg angles (matching riderModel.ts!)
const RIDE_HIP_X = -1.32;
const RIDE_KNEE_X = 1.46;
const RIDE_ANKLE_X = -0.14;

/**
 * Reusable zero-allocation arcade rider ejection, articulated ragdoll tumble,
 * tipped scooter slide, stand-up recovery, walk-back, and remount state machine.
 *
 * Works identically for BOTH the player (with stylized RiderRig OR custom GLB)
 * and all 6 AI competitors — keeping rider & scooter physically separate objects
 * in Three.js during the crash!
 */
export class RiderCrashController {
  state: CrashState = "riding";
  private stateTimer = 0;
  private immunityTimer = 0;

  // Detached object currently moved into `worldParent` (rider.root OR custom GLB scene)
  private detachedObj: THREE.Object3D | null = null;
  private activeRig: RiderRig | null = null;
  private worldParent: THREE.Object3D | null = null;
  private scooter: ScooterRig | null = null;

  // Rider world kinematics
  private rx = 0;
  private ry = 0;
  private rz = 0;
  private rvx = 0;
  private rvy = 0;
  private rvz = 0;
  private rRotX = 0;
  private rRotY = 0;
  private rRotZ = 0;
  private rAngX = 0;
  private rAngY = 0;
  private rAngZ = 0;
  private bounces = 0;

  // Scooter post-crash slide kinematics
  private sx = 0;
  private sy = 0;
  private sz = 0;
  private svx = 0;
  private svz = 0;
  private sYaw = 0;
  private sWheelSpin = 0;
  private sTipRoll = 0;
  private sTargetTip = 1.22;

  // Mounting blend snapshot
  private mountStartX = 0;
  private mountStartY = 0;
  private mountStartZ = 0;
  private mountStartRotY = 0;
  private origLocalPos = new THREE.Vector3();
  private origLocalRot = new THREE.Euler();

  // Reusable scratch objects (zero per-frame GC!)
  private tmpPos = new THREE.Vector3();
  private tmpQuat = new THREE.Quaternion();
  private tmpEuler = new THREE.Euler(0, 0, 0, "YXZ");
  private mountTargetWorld = new THREE.Vector3();
  private zeroVec = new THREE.Vector3();

  get isActive(): boolean {
    return this.state !== "riding" && this.state !== "riding_again";
  }

  get canEject(): boolean {
    return this.state === "riding" && this.immunityTimer <= 0;
  }

  /**
   * Check whether a collision impact should trigger full rider ejection.
   * Low-speed bumps stay safely on the scooter!
   */
  static shouldEject(kind: CrashTriggerOptions["kind"], impactSpeed: number): boolean {
    switch (kind) {
      case "bus":
        return impactSpeed >= 8.0;
      case "car":
      case "taxi":
        return impactSpeed >= 9.6;
      case "auto":
        return impactSpeed >= 10.8;
      case "wall":
        return impactSpeed >= 11.2;
      case "bike":
      case "rider":
        return impactSpeed >= 12.0;
      default:
        return impactSpeed >= 11.2;
    }
  }

  /**
   * Physically detaches the rider from `scooter.riderMount` into `worldParent`
   * and launches them forward/upward with tumble momentum.
   */
  triggerEjection(
    opts: CrashTriggerOptions,
    worldParent: THREE.Object3D,
    scooter: ScooterRig,
    riderObj: THREE.Object3D,
    rig: RiderRig | null
  ): boolean {
    if (!this.canEject) return false;

    this.worldParent = worldParent;
    this.scooter = scooter;
    this.detachedObj = riderObj;
    this.activeRig = rig;

    // Preserve local seat offset (crucial for custom uploaded .GLB avatars!)
    this.origLocalPos.copy(riderObj.position);
    this.origLocalRot.copy(riderObj.rotation);

    // Capture exact world position & orientation right BEFORE detaching (zero pop/teleport!)
    riderObj.updateWorldMatrix(true, false);
    riderObj.getWorldPosition(this.tmpPos);
    riderObj.getWorldQuaternion(this.tmpQuat);
    this.tmpEuler.setFromQuaternion(this.tmpQuat, "YXZ");

    // Reparent rider directly into the scene graph as an independent physical object!
    worldParent.add(riderObj);
    riderObj.position.copy(this.tmpPos);
    riderObj.rotation.set(this.tmpEuler.x, this.tmpEuler.y, this.tmpEuler.z, "YXZ");

    this.rx = this.tmpPos.x;
    this.ry = this.tmpPos.y;
    this.rz = this.tmpPos.z;
    this.rRotX = this.tmpEuler.x;
    this.rRotY = this.tmpEuler.y;
    this.rRotZ = this.tmpEuler.z;

    // Compute comical arcade ejection trajectory along travel direction + away from wall normal
    const vLen = Math.hypot(opts.velX, opts.velZ);
    const dirX = vLen > 0.5 ? opts.velX / vLen : Math.sin(opts.scooterYaw);
    const dirZ = vLen > 0.5 ? opts.velZ / vLen : Math.cos(opts.scooterYaw);
    const launchSpeed = clamp(vLen * 0.88 + 2.8, 7.5, 16.5);

    this.rvx = dirX * launchSpeed * 0.82 + opts.impactNormalX * 2.4;
    this.rvz = dirZ * launchSpeed * 0.82 + opts.impactNormalZ * 2.4;
    this.rvy = clamp(5.0 + opts.impactSpeed * 0.22, 5.4, 9.6);

    // Dynamic somersault + helicopter spin scaled by impact
    const spinScale = clamp(opts.impactSpeed / 14, 0.75, 1.45);
    const sideSign = opts.impactNormalX * dirZ - opts.impactNormalZ * dirX >= 0 ? 1 : -1;
    this.rAngX = (5.4 + Math.random() * 2.2) * spinScale;
    this.rAngY = sideSign * (2.6 + Math.random() * 2.4) * spinScale;
    this.rAngZ = sideSign * (3.2 + Math.random() * 2.2) * spinScale;
    this.bounces = 0;

    // Scooter tips over and slides briefly with reduced momentum
    this.sx = opts.scooterX;
    this.sy = opts.scooterY;
    this.sz = opts.scooterZ;
    this.sYaw = opts.scooterYaw;
    this.svx = dirX * clamp(vLen * 0.55, 2.2, 8.8) + opts.impactNormalX * 1.8;
    this.svz = dirZ * clamp(vLen * 0.55, 2.2, 8.8) + opts.impactNormalZ * 1.8;
    this.sTipRoll = 0;
    this.sTargetTip = sideSign * 1.24; // ~71° side-lay on road
    this.sWheelSpin = scooter.frontWheelSpin.rotation.x;

    this.state = "ejected";
    this.stateTimer = 0;
    return true;
  }

  /**
   * Immediately re-attaches the rider onto `scooter.riderMount` (used on Reset `R`, city switch, or disposal).
   */
  forceRemount(): void {
    if (this.detachedObj && this.scooter) {
      this.scooter.riderMount.add(this.detachedObj);
      this.detachedObj.position.copy(this.origLocalPos);
      this.detachedObj.rotation.copy(this.origLocalRot);
      if (this.activeRig) {
        this.activeRig.root.position.set(0, 0, 0);
        this.activeRig.root.rotation.set(0, 0, 0);
      }
    }
    if (this.scooter) {
      this.scooter.bodyPivot.rotation.z = 0;
      this.scooter.bodyPivot.position.y = 0;
    }
    this.detachedObj = null;
    this.activeRig = null;
    this.scooter = null;
    this.state = "riding";
    this.stateTimer = 0;
    this.sTipRoll = 0;
    this.immunityTimer = 0.6;
  }

  /** If active rider mesh is replaced (e.g., player swapped character in Garage mid-crash), recover cleanly first. */
  swapSafe(): void {
    if (this.isActive || this.detachedObj) {
      this.forceRemount();
    }
  }

  update(
    dt: number,
    elapsed: number,
    colliders: AABBCollider[],
    sampleHeight: GroundHeightSampler
  ): CrashUpdateResult {
    this.immunityTimer = Math.max(0, this.immunityTimer - dt);

    const out: CrashUpdateResult = {
      state: this.state,
      justLanded: false,
      justFinished: false,
      controlsLocked: this.isActive,
      riderX: this.rx,
      riderY: this.ry,
      riderZ: this.rz,
      scooterX: this.sx,
      scooterY: this.sy,
      scooterZ: this.sz,
      scooterYaw: this.sYaw,
      scooterTipRoll: this.sTipRoll,
      scooterSlideSpeed: Math.hypot(this.svx, this.svz),
      scooterScraping: false,
      riderSliding: false,
      focusActive: false,
      focusX: this.rx,
      focusY: this.ry,
      focusZ: this.rz,
      focusYaw: this.sYaw,
    };

    if (this.state === "riding") {
      return out;
    }

    if (this.state === "riding_again") {
      this.stateTimer += dt;
      if (this.stateTimer >= 0.25) {
        this.state = "riding";
        this.stateTimer = 0;
      }
      out.state = this.state;
      out.controlsLocked = false;
      return out;
    }

    if (!this.detachedObj || !this.scooter) {
      this.forceRemount();
      return out;
    }

    this.stateTimer += dt;

    // --- 1. Scooter post-crash sliding & tipping ---
    const sSpeed = Math.hypot(this.svx, this.svz);
    if (sSpeed > 0.05) {
      const decel = Math.min(sSpeed, 6.2 * dt);
      const scale = (sSpeed - decel) / sSpeed;
      this.svx *= scale;
      this.svz *= scale;
      this.sx += this.svx * dt;
      this.sz += this.svz * dt;
      this.sYaw = wrapAngle(this.sYaw + this.sTargetTip * 0.42 * (sSpeed / 8) * dt);
      this.sWheelSpin += (sSpeed / 0.275) * dt;
      out.scooterScraping = sSpeed > 1.8 && Math.abs(this.sTipRoll) > 0.5;

      // Resolve walls so tipped scooter never clips inside buildings
      for (let i = 0; i < colliders.length; i++) {
        const hit = testCircleAABB(this.sx, this.sz, this.sy, 0.72, colliders[i], 1.7);
        if (!hit) continue;
        this.sx += hit.normalX * hit.penetration;
        this.sz += hit.normalZ * hit.penetration;
        const vn = this.svx * hit.normalX + this.svz * hit.normalZ;
        if (vn < 0) {
          this.svx -= 1.35 * vn * hit.normalX;
          this.svz -= 1.35 * vn * hit.normalZ;
        }
      }
    } else {
      this.svx = 0;
      this.svz = 0;
    }

    const sg = sampleHeight(this.sx, this.sz);
    this.sy = sg.surface === "water" ? this.sy : sg.height;

    const scooterShouldUpright =
      this.state === "recovering" || this.state === "returning_to_scooter" || this.state === "mounting";
    this.sTipRoll = damp(
      this.sTipRoll,
      scooterShouldUpright ? 0 : this.sTargetTip,
      scooterShouldUpright ? 7.5 : 8.2,
      dt
    );

    // Sync tipped scooter visual transform
    this.scooter.root.position.set(this.sx, this.sy, this.sz);
    this.scooter.root.rotation.y = this.sYaw;
    this.scooter.bodyPivot.rotation.set(0, 0, this.sTipRoll);
    this.scooter.bodyPivot.position.y = Math.abs(Math.sin(this.sTipRoll)) * 0.24;
    this.scooter.frontWheelSpin.rotation.x = this.sWheelSpin;
    this.scooter.rearWheelSpin.rotation.x = this.sWheelSpin;
    this.scooter.contactShadowMesh.position.y = sg.height - this.sy + 0.03;

    // --- 2. Rider state machine ---
    if (this.state === "ejected") {
      if (this.stateTimer >= 0.06) {
        this.state = "airborne";
        this.stateTimer = 0;
      }
    }

    if (this.state === "ejected" || this.state === "airborne" || this.state === "falling") {
      this.rvy -= GRAVITY * dt;
      this.rx += this.rvx * dt;
      this.ry += this.rvy * dt;
      this.rz += this.rvz * dt;

      // Air drag
      this.rvx *= 1 - 0.35 * dt;
      this.rvz *= 1 - 0.35 * dt;

      // Somersault & helicopter tumble
      this.rRotX += this.rAngX * dt;
      this.rRotY += this.rAngY * dt;
      this.rRotZ += this.rAngZ * dt;

      // Building/wall bounce so flying rider never clips into buildings
      for (let i = 0; i < colliders.length; i++) {
        const hit = testCircleAABB(this.rx, this.rz, this.ry, RIDER_RADIUS, colliders[i], 1.7);
        if (!hit) continue;
        this.rx += hit.normalX * hit.penetration;
        this.rz += hit.normalZ * hit.penetration;
        const vn = this.rvx * hit.normalX + this.rvz * hit.normalZ;
        if (vn < 0) {
          this.rvx -= 1.45 * vn * hit.normalX;
          this.rvz -= 1.45 * vn * hit.normalZ;
          this.rvx *= 0.65;
          this.rvz *= 0.65;
          this.rAngX *= -0.6;
        }
      }

      if (this.state === "airborne" && this.rvy <= 0.15) {
        this.state = "falling";
        this.stateTimer = 0;
      }

      // Ground bounce & slide transition
      const rg = sampleHeight(this.rx, this.rz);
      const minY = (rg.surface === "water" ? 0.2 : rg.height) + LYING_CLEARANCE;
      if (this.ry <= minY) {
        this.ry = minY;
        out.justLanded = this.bounces === 0;
        if (this.bounces < 2 && Math.abs(this.rvy) > 2.8) {
          this.rvy = Math.abs(this.rvy) * (this.bounces === 0 ? 0.36 : 0.16);
          this.rvx *= 0.64;
          this.rvz *= 0.64;
          this.rAngX *= 0.55;
          this.rAngY *= 0.5;
          this.rAngZ *= 0.5;
          this.bounces++;
          this.state = "falling";
        } else {
          this.rvy = 0;
          this.state = "grounded";
          this.stateTimer = 0;
        }
      }

      this.detachedObj.position.set(this.rx, this.ry, this.rz);
      this.detachedObj.rotation.set(this.rRotX, this.rRotY, this.rRotZ, "YXZ");
      this.applyRagdollLimbPose(elapsed, "air");
    } else if (this.state === "grounded") {
      // Short funny slide along asphalt while settling flat on the back/front
      const spd = Math.hypot(this.rvx, this.rvz);
      if (spd > 0.08) {
        const drop = Math.min(spd, 9.2 * dt);
        this.rvx *= (spd - drop) / spd;
        this.rvz *= (spd - drop) / spd;
        this.rx += this.rvx * dt;
        this.rz += this.rvz * dt;
        out.riderSliding = spd > 1.2;
        for (let i = 0; i < colliders.length; i++) {
          const hit = testCircleAABB(this.rx, this.rz, this.ry, RIDER_RADIUS, colliders[i], 1.7);
          if (!hit) continue;
          this.rx += hit.normalX * hit.penetration;
          this.rz += hit.normalZ * hit.penetration;
          this.rvx *= 0.3;
          this.rvz *= 0.3;
        }
      } else {
        this.rvx = 0;
        this.rvz = 0;
      }

      const rg = sampleHeight(this.rx, this.rz);
      this.ry = (rg.surface === "water" ? 0.2 : rg.height) + LYING_CLEARANCE;
      // Settle body cleanly onto flat horizontal tumble pose (face-up or face-down nearest PI/2)
      const targetFlatX = Math.PI * 0.48;
      this.rRotX = dampAngle(this.rRotX, targetFlatX, 9.5, dt);
      this.rRotZ = dampAngle(this.rRotZ, 0, 8.5, dt);
      this.detachedObj.position.set(this.rx, this.ry, this.rz);
      this.detachedObj.rotation.set(this.rRotX, this.rRotY, this.rRotZ, "YXZ");
      this.applyRagdollLimbPose(elapsed, "grounded");

      if (this.stateTimer >= 0.72) {
        // Safety rescue: if scooter flew crazy far (>18m) or into river, bring scooter cleanly near rider!
        const distScooter = Math.hypot(this.sx - this.rx, this.sz - this.rz);
        if (distScooter > 18 || sg.surface === "water") {
          const offX = Math.sin(this.sYaw) * 3.8;
          const offZ = Math.cos(this.sYaw) * 3.8;
          this.sx = this.rx + offX;
          this.sz = this.rz + offZ;
          this.sy = Math.max(0, sampleHeight(this.sx, this.sz).height);
          this.svx = 0;
          this.svz = 0;
        }
        this.state = "recovering";
        this.stateTimer = 0;
      }
    } else if (this.state === "recovering") {
      // Rider pushes up off the road to full upright standing height & clears ALL riding pose rotations!
      const p = clamp(this.stateTimer / 0.78, 0, 1);
      const rg = sampleHeight(this.rx, this.rz);
      const targetStandY = Math.max(0, rg.height) + (this.activeRig?.standingHipHeight ?? STANDING_HIP_HEIGHT);
      this.ry = damp(this.ry, targetStandY, 9.5, dt);
      this.rRotX = dampAngle(this.rRotX, 0, 10, dt);
      this.rRotZ = dampAngle(this.rRotZ, 0, 10, dt);

      const toScootYaw = Math.atan2(this.sx - this.rx, this.sz - this.rz);
      this.rRotY = dampAngle(this.rRotY, toScootYaw, 7.5, dt);

      this.detachedObj.position.set(this.rx, this.ry, this.rz);
      this.detachedObj.rotation.set(this.rRotX, this.rRotY, this.rRotZ, "YXZ");
      this.applyRagdollLimbPose(elapsed, "recover", p);

      if (this.stateTimer >= 0.78) {
        this.state = "returning_to_scooter";
        this.stateTimer = 0;
      }
    } else if (this.state === "returning_to_scooter") {
      // Walk/jog smoothly upright back to the left side of the upright scooter (feet grounded!)
      const sideX = this.sx + Math.cos(this.sYaw) * 0.95;
      const sideZ = this.sz - Math.sin(this.sYaw) * 0.95;
      const dx = sideX - this.rx;
      const dz = sideZ - this.rz;
      const dist = Math.hypot(dx, dz);

      const walkSpeed = 5.0;
      if (dist > 0.28 && this.stateTimer < 3.2) {
        const step = Math.min(dist, walkSpeed * dt);
        this.rx += (dx / dist) * step;
        this.rz += (dz / dist) * step;
        this.rRotY = dampAngle(this.rRotY, Math.atan2(dx, dz), 12, dt);
      }

      const rg = sampleHeight(this.rx, this.rz);
      const bob = Math.abs(Math.sin(elapsed * 10.5)) * 0.032;
      this.ry = Math.max(0, rg.height) + (this.activeRig?.standingHipHeight ?? STANDING_HIP_HEIGHT) + bob;
      this.rRotX = 0;
      this.rRotZ = 0;
      this.detachedObj.position.set(this.rx, this.ry, this.rz);
      this.detachedObj.rotation.set(0, this.rRotY, 0, "YXZ");
      this.applyRagdollLimbPose(elapsed, "walk");

      if (dist <= 0.42 || this.stateTimer >= 3.2) {
        this.mountStartX = this.rx;
        this.mountStartY = this.ry;
        this.mountStartZ = this.rz;
        this.mountStartRotY = this.rRotY;
        this.state = "mounting";
        this.stateTimer = 0;
      }
    } else if (this.state === "mounting") {
      const p = clamp(this.stateTimer / 0.46, 0, 1);
      const ease = 1 - Math.pow(1 - p, 3);

      this.scooter.root.updateMatrixWorld(true);
      this.scooter.riderMount.getWorldPosition(this.mountTargetWorld);
      const hopArc = Math.sin(p * Math.PI) * 0.34;

      this.rx = THREE.MathUtils.lerp(this.mountStartX, this.mountTargetWorld.x, ease);
      this.ry = THREE.MathUtils.lerp(this.mountStartY, this.mountTargetWorld.y, ease) + hopArc;
      this.rz = THREE.MathUtils.lerp(this.mountStartZ, this.mountTargetWorld.z, ease);
      this.rRotY = dampAngle(this.mountStartRotY, this.sYaw, 10 * ease + 2, dt);

      this.detachedObj.position.set(this.rx, this.ry, this.rz);
      this.detachedObj.rotation.set(0, this.rRotY, 0, "YXZ");
      this.applyRagdollLimbPose(elapsed, "mount", p);

      if (p >= 1) {
        // Re-attach rider cleanly to scooter seat & restore normal controls!
        this.scooter.riderMount.add(this.detachedObj);
        this.detachedObj.position.copy(this.origLocalPos);
        this.detachedObj.rotation.copy(this.origLocalRot);
        if (this.activeRig) {
          this.activeRig.root.position.set(0, 0, 0);
          this.activeRig.root.rotation.set(0, 0, 0);
        }
        this.scooter.bodyPivot.rotation.z = 0;
        this.scooter.bodyPivot.position.y = 0;
        this.detachedObj = null;
        this.activeRig = null;
        this.scooter = null;
        this.state = "riding_again";
        this.stateTimer = 0;
        this.immunityTimer = 1.6;
        out.justFinished = true;
      }
    }

    // Populate live output coordinates & camera focus
    out.state = this.state;
    out.controlsLocked = this.state !== "riding_again";
    out.riderX = this.rx;
    out.riderY = this.ry;
    out.riderZ = this.rz;
    out.scooterX = this.sx;
    out.scooterY = this.sy;
    out.scooterZ = this.sz;
    out.scooterYaw = this.sYaw;
    out.scooterTipRoll = this.sTipRoll;
    out.scooterSlideSpeed = Math.hypot(this.svx, this.svz);
    out.focusActive = true;
    // Frame rider prominently with a subtle blend toward scooter during recovery
    const scBlend = this.state === "returning_to_scooter" || this.state === "mounting" ? 0.35 : 0.14;
    out.focusX = this.rx + (this.sx - this.rx) * scBlend;
    out.focusY = Math.max(this.ry, this.sy + 0.6);
    out.focusZ = this.rz + (this.sz - this.rz) * scBlend;
    out.focusYaw = this.sYaw;

    return out;
  }

  private applyRagdollLimbPose(
    t: number,
    phase: "air" | "grounded" | "recover" | "walk" | "mount",
    progress = 0
  ): void {
    const rig = this.activeRig;
    if (!rig) return;

    if (phase === "air") {
      // Floppy airborne ragdoll flailing (true hip, knee & ankle articulation!)
      rig.torsoPivot.position.set(0, 0.09, 0.02);
      rig.torsoPivot.rotation.set(Math.sin(t * 14) * 0.25, Math.cos(t * 11) * 0.22, Math.sin(t * 13) * 0.2);
      rig.headPivot.rotation.set(Math.cos(t * 18) * 0.28, Math.sin(t * 15) * 0.3, 0);
      rig.leftShoulder.rotation.set(-2.3 + Math.sin(t * 17) * 0.55, 0.3, -0.75 + Math.cos(t * 14) * 0.3);
      rig.rightShoulder.rotation.set(-2.1 + Math.cos(t * 16) * 0.55, -0.3, 0.75 + Math.sin(t * 13) * 0.3);
      rig.leftElbow.rotation.set(-0.3 + Math.sin(t * 20) * 0.3, 0, 0);
      rig.rightElbow.rotation.set(-0.3 + Math.cos(t * 19) * 0.3, 0, 0);
      rig.leftLeg.position.set(0.145, 0, 0);
      rig.rightLeg.position.set(-0.145, 0, 0);
      rig.leftLeg.rotation.set(-0.45 + Math.sin(t * 16) * 0.48, 0, -0.22);
      rig.rightLeg.rotation.set(0.25 + Math.cos(t * 15) * 0.48, 0, 0.22);
      rig.leftKnee.rotation.set(0.55 + Math.sin(t * 14) * 0.35, 0, 0);
      rig.rightKnee.rotation.set(0.45 + Math.cos(t * 13) * 0.35, 0, 0);
      rig.leftAnkle.rotation.set(0.1, 0, 0);
      rig.rightAnkle.rotation.set(0.1, 0, 0);
    } else if (phase === "grounded") {
      // Spread-eagle sprawled flat on road with dizzy head shake
      rig.torsoPivot.position.set(0, 0.09, 0.02);
      rig.torsoPivot.rotation.set(-0.08, 0, 0.06);
      rig.headPivot.rotation.set(0.12, Math.sin(t * 9) * 0.35, 0);
      rig.leftShoulder.rotation.set(-0.5, 0.25, -1.15);
      rig.rightShoulder.rotation.set(-0.4, -0.25, 1.2);
      rig.leftElbow.rotation.set(-0.35, 0, 0);
      rig.rightElbow.rotation.set(-0.45, 0, 0);
      rig.leftLeg.position.set(0.15, 0, 0);
      rig.rightLeg.position.set(-0.15, 0, 0);
      rig.leftLeg.rotation.set(-0.12, 0, -0.24);
      rig.rightLeg.rotation.set(0.08, 0, 0.26);
      rig.leftKnee.rotation.set(0.28, 0, 0);
      rig.rightKnee.rotation.set(0.18, 0, 0);
      rig.leftAnkle.rotation.set(0.12, 0, 0);
      rig.rightAnkle.rotation.set(0.12, 0, 0);
    } else if (phase === "recover") {
      // Smoothly push up & straighten hips, knees, ankles, spine, head & arms into neutral standing human pose!
      const ease = 1 - Math.pow(1 - progress, 3);
      const shake = (1 - ease) * Math.sin(t * 16) * 0.25;
      rig.torsoPivot.position.set(0, 0.09, 0.02);
      rig.torsoPivot.rotation.set(0.45 * (1 - ease), 0, 0);
      rig.headPivot.rotation.set(0.18 * (1 - ease), shake, 0);
      rig.leftShoulder.rotation.set(THREE.MathUtils.lerp(0.55, 1.48, ease), 0.06, THREE.MathUtils.lerp(-0.4, -0.14, ease));
      rig.rightShoulder.rotation.set(THREE.MathUtils.lerp(0.55, 1.48, ease), -0.06, THREE.MathUtils.lerp(0.4, 0.14, ease));
      rig.leftElbow.rotation.set(THREE.MathUtils.lerp(-0.6, -0.18, ease), 0, 0);
      rig.rightElbow.rotation.set(THREE.MathUtils.lerp(-0.6, -0.18, ease), 0, 0);
      rig.leftLeg.position.set(0.145, 0, 0);
      rig.rightLeg.position.set(-0.145, 0, 0);
      // Bend knees gently mid-rise, ending 100% straight (0, 0, 0)!
      const kneeRise = Math.sin(progress * Math.PI) * 0.55;
      rig.leftLeg.rotation.set(-kneeRise * 0.55, 0, 0);
      rig.rightLeg.rotation.set(-kneeRise * 0.55, 0, 0);
      rig.leftKnee.rotation.set(kneeRise, 0, 0);
      rig.rightKnee.rotation.set(kneeRise, 0, 0);
      rig.leftAnkle.rotation.set(-kneeRise * 0.45, 0, 0);
      rig.rightAnkle.rotation.set(-kneeRise * 0.45, 0, 0);
    } else if (phase === "walk") {
      // Genuine upright human walking cycle: straight spine, hip stride, real backward knee bend, flat grounded feet!
      const swing = Math.sin(t * 10.5);
      const lHipX = -swing * 0.42;
      const rHipX = swing * 0.42;
      // Knee bends positively (+X = backward) naturally when each leg lifts/swings forward
      const lKneeX = Math.max(0, swing) * 0.56 + 0.04;
      const rKneeX = Math.max(0, -swing) * 0.56 + 0.04;
      // Ankle counter-rotates so shoe stays horizontal to ground
      const lAnkleX = -(lHipX + lKneeX) * 0.72;
      const rAnkleX = -(rHipX + rKneeX) * 0.72;

      rig.torsoPivot.position.set(0, 0.09, 0.02);
      rig.torsoPivot.rotation.set(0.05, -swing * 0.1, swing * 0.025);
      rig.headPivot.rotation.set(-0.04, swing * 0.08, 0);

      rig.leftLeg.position.set(0.145, 0, 0);
      rig.rightLeg.position.set(-0.145, 0, 0);
      rig.leftLeg.rotation.set(lHipX, 0, 0);
      rig.rightLeg.rotation.set(rHipX, 0, 0);
      rig.leftKnee.rotation.set(lKneeX, 0, 0);
      rig.rightKnee.rotation.set(rKneeX, 0, 0);
      rig.leftAnkle.rotation.set(lAnkleX, 0, 0);
      rig.rightAnkle.rotation.set(rAnkleX, 0, 0);

      // Natural opposite arm swing hanging straight down from shoulders
      rig.leftShoulder.rotation.set(1.48 + swing * 0.44, 0.05, -0.14);
      rig.rightShoulder.rotation.set(1.48 - swing * 0.44, -0.05, 0.14);
      rig.leftElbow.rotation.set(-0.34 - Math.max(0, -swing) * 0.22, 0, 0);
      rig.rightElbow.rotation.set(-0.34 - Math.max(0, swing) * 0.22, 0, 0);
    } else {
      // Mounting: smoothly transition from upright standing straight legs into seated scooter riding pose!
      const ease = 1 - Math.pow(1 - progress, 3);
      rig.leftLeg.position.set(THREE.MathUtils.lerp(0.145, 0.175, ease), 0, THREE.MathUtils.lerp(0, 0.04, ease));
      rig.rightLeg.position.set(THREE.MathUtils.lerp(-0.145, -0.175, ease), 0, THREE.MathUtils.lerp(0, 0.04, ease));
      rig.leftLeg.rotation.set(THREE.MathUtils.lerp(0, RIDE_HIP_X, ease), 0, 0);
      rig.rightLeg.rotation.set(THREE.MathUtils.lerp(0, RIDE_HIP_X, ease), 0, 0);
      rig.leftKnee.rotation.set(THREE.MathUtils.lerp(0, RIDE_KNEE_X, ease), 0, 0);
      rig.rightKnee.rotation.set(THREE.MathUtils.lerp(0, RIDE_KNEE_X, ease), 0, 0);
      rig.leftAnkle.rotation.set(THREE.MathUtils.lerp(0, RIDE_ANKLE_X, ease), 0, 0);
      rig.rightAnkle.rotation.set(THREE.MathUtils.lerp(0, RIDE_ANKLE_X, ease), 0, 0);
      rig.torsoPivot.position.set(0, 0.09, 0.02);
      rig.torsoPivot.rotation.set(THREE.MathUtils.lerp(0, 0.18, ease), 0, 0);
      rig.headPivot.rotation.set(THREE.MathUtils.lerp(0, -0.1, ease), 0, 0);
      rig.leftShoulder.rotation.set(THREE.MathUtils.lerp(1.48, 0.1, ease), 0, 0);
      rig.rightShoulder.rotation.set(THREE.MathUtils.lerp(1.48, 0.1, ease), 0, 0);
      rig.leftElbow.rotation.set(-0.25, 0, 0);
      rig.rightElbow.rotation.set(-0.25, 0, 0);
      void this.zeroVec;
    }
  }
}

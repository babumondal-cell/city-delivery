import * as THREE from "three";
import { CAMERA_PRESETS, CameraPresetId, SCOOTER_PHYSICS } from "@/data/scooterConfig";
import { sampleGround } from "@/data/testArenaConfig";
import { ScooterState } from "@/systems/vehicle/scooterPhysics";
import { AABBCollider, intersectSegmentAABB } from "@/utils/collision";
import { clamp, damp, dampAngle } from "@/utils/math";

/**
 * Smooth third-person arcade chase camera with:
 * - Smooth follow & turn anticipation lag
 * - Speed-based FOV & micro-shake
 * - Adjustable distance + zoom presets (`V`)
 * - Smooth ray-vs-AABB collision so zero building/wall clipping
 * - Mouse-drag orbit peek that re-centers when driving
 * - Live showcase orbit while on the main menu
 */
export interface CrashCameraFocus {
  active: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export class ChaseCameraController {
  private currentYaw = 0;
  private currentDist = CAMERA_PRESETS.medium.distance;
  private currentCollisionDist = CAMERA_PRESETS.medium.distance;
  private currentPos = new THREE.Vector3(0, 3.5, -36);
  private currentLook = new THREE.Vector3(0, 1.3, -25);
  private orbitYawOffset = 0;
  private orbitPitchOffset = 0;
  private orbitReleaseTimer = 0;
  private shakeIntensity = 0;
  private menuAngle = 0.55;
  private initialized = false;

  addOrbitDelta(dx: number, dy: number): void {
    this.orbitYawOffset -= dx * 0.0055;
    this.orbitPitchOffset = clamp(this.orbitPitchOffset + dy * 0.0038, -0.18, 0.52);
    this.orbitReleaseTimer = 1.6;
  }

  addShake(amount: number): void {
    this.shakeIntensity = clamp(this.shakeIntensity + amount, 0, 1);
  }

  snapBehind(state: ScooterState, presetId: CameraPresetId, targetDistance: number): void {
    const preset = CAMERA_PRESETS[presetId];
    this.currentYaw = state.yaw;
    this.currentDist = targetDistance;
    this.currentCollisionDist = targetDistance;
    this.orbitYawOffset = 0;
    this.orbitPitchOffset = 0;
    const fx = Math.sin(state.yaw);
    const fz = Math.cos(state.yaw);
    this.currentPos.set(
      state.x - fx * targetDistance,
      state.y + preset.height,
      state.z - fz * targetDistance
    );
    this.currentLook.set(
      state.x + fx * preset.lookAhead,
      state.y + 1.25,
      state.z + fz * preset.lookAhead
    );
    this.initialized = true;
  }

  update(
    camera: THREE.PerspectiveCamera,
    state: ScooterState,
    colliders: AABBCollider[],
    presetId: CameraPresetId,
    targetDistance: number,
    isMenu: boolean,
    isDragging: boolean,
    dt: number,
    elapsed: number,
    crashFocus?: CrashCameraFocus
  ): void {
    const preset = CAMERA_PRESETS[presetId];

    // Live sweeping showcase orbit around the sunlit scooter on the start menu
    if (isMenu) {
      this.menuAngle += dt * 0.28;
      const orbitR = 5.4;
      const cx = state.x + Math.sin(this.menuAngle) * orbitR;
      const cz = state.z - Math.cos(this.menuAngle) * orbitR;
      const cy = state.y + 2.35 + Math.sin(elapsed * 0.6) * 0.14;

      const desiredPos = new THREE.Vector3(cx, cy, cz);
      const desiredLook = new THREE.Vector3(state.x, state.y + 1.05, state.z + 0.6);

      if (!this.initialized) {
        this.currentPos.copy(desiredPos);
        this.currentLook.copy(desiredLook);
        this.initialized = true;
      } else {
        this.currentPos.lerp(desiredPos, 1 - Math.exp(-3.5 * dt));
        this.currentLook.lerp(desiredLook, 1 - Math.exp(-4.5 * dt));
      }

      camera.position.copy(this.currentPos);
      camera.lookAt(this.currentLook);
      camera.fov = damp(camera.fov, 50, 5, dt);
      camera.updateProjectionMatrix();
      this.currentYaw = state.yaw;
      return;
    }

    // Re-center manual orbit peek smoothly once the player drives off
    if (!isDragging) {
      if (this.orbitReleaseTimer > 0) {
        this.orbitReleaseTimer -= dt;
      } else if (state.speed > 1.5) {
        this.orbitYawOffset = damp(this.orbitYawOffset, 0, 3.8, dt);
        this.orbitPitchOffset = damp(this.orbitPitchOffset, 0, 3.8, dt);
      }
    }

    // Smooth yaw follow (slightly tighter when moving fast or drifting)
    const isCrash = Boolean(crashFocus?.active);
    const speedRatio = isCrash ? 0 : clamp(state.speed / SCOOTER_PHYSICS.maxSpeed, 0, 1.3);
    const yawLambda = isCrash ? 2.4 : state.isDrifting ? 4.8 : 5.6 + speedRatio * 2.2;
    this.currentYaw = dampAngle(
      this.currentYaw,
      isCrash ? crashFocus!.yaw : state.yaw + state.driftSlipVisual * 0.35,
      yawLambda,
      dt
    );

    const viewYaw = this.currentYaw + this.orbitYawOffset;
    const fx = Math.sin(viewYaw);
    const fz = Math.cos(viewYaw);

    // Distance smoothly follows slider/preset + gentle speed pull-back (pulls slightly wider during crashes!)
    const dynamicTargetDist = isCrash
      ? Math.max(targetDistance + 2.2, 8.6)
      : targetDistance + speedRatio * 0.55 + (state.boostTimer > 0 ? 0.45 : 0);
    this.currentDist = damp(this.currentDist, dynamicTargetDist, isCrash ? 4.2 : 6.5, dt);

    // Pivot inside rider shoulders (or flying/recovering rider during crashes!)
    const pivotX = isCrash ? crashFocus!.x : state.x;
    const pivotY = isCrash ? crashFocus!.y + 0.9 : state.y + 1.48;
    const pivotZ = isCrash ? crashFocus!.z : state.z;

    // Height rises slightly with distance & pitch orbit
    const distScale = this.currentDist / Math.max(1, preset.distance);
    const rawHeight = isCrash
      ? preset.height * 1.18 + 0.9
      : preset.height * (0.65 + distScale * 0.35) + this.orbitPitchOffset * 4.2;

    const idealX = pivotX - fx * this.currentDist;
    const idealZ = pivotZ - fz * this.currentDist;
    const idealY = Math.max(sampleGround(idealX, idealZ).height + 0.85, (isCrash ? crashFocus!.y : state.y) + rawHeight);

    // Ray-segment check against solid buildings/walls to avoid clipping!
    let closestT = 1.0;
    for (let i = 0; i < colliders.length; i++) {
      const box = colliders[i];
      if (box.kind === "barrier" || box.kind === "prop") continue;
      const t = intersectSegmentAABB(pivotX, pivotY, pivotZ, idealX, idealY, idealZ, box, 0.42);
      if (t !== null && t < closestT) {
        closestT = t;
      }
    }

    // Fast pull-in when wall blocks view, gentle ease-out when clear
    const targetSafeDist = Math.max(1.85, this.currentDist * closestT);
    const colLambda = targetSafeDist < this.currentCollisionDist ? 22 : 5.5;
    this.currentCollisionDist = damp(this.currentCollisionDist, targetSafeDist, colLambda, dt);
    const safeFraction = this.currentDist > 0.001 ? this.currentCollisionDist / this.currentDist : 1;

    const finalX = pivotX + (idealX - pivotX) * safeFraction;
    const finalZ = pivotZ + (idealZ - pivotZ) * safeFraction;
    const finalY = Math.max(
      sampleGround(finalX, finalZ).height + 0.72,
      pivotY + (idealY - pivotY) * Math.max(0.45, safeFraction)
    );

    // Smooth position follow
    this.currentPos.x = damp(this.currentPos.x, finalX, 14, dt);
    this.currentPos.y = damp(this.currentPos.y, finalY, 10, dt);
    this.currentPos.z = damp(this.currentPos.z, finalZ, 14, dt);

    // Look slightly ahead along heading so roads and turns stay super readable (or directly at rider during crash!)
    const headFx = Math.sin(state.yaw);
    const headFz = Math.cos(state.yaw);
    const lookX = isCrash ? crashFocus!.x : state.x + headFx * (preset.lookAhead + speedRatio * 1.4);
    const lookZ = isCrash ? crashFocus!.z : state.z + headFz * (preset.lookAhead + speedRatio * 1.4);
    const lookY = isCrash ? crashFocus!.y + 0.55 : state.y + 1.25 + (state.grounded ? 0 : 0.15);

    this.currentLook.x = damp(this.currentLook.x, lookX, isCrash ? 7.5 : 12, dt);
    this.currentLook.y = damp(this.currentLook.y, lookY, isCrash ? 7.5 : 10, dt);
    this.currentLook.z = damp(this.currentLook.z, lookZ, isCrash ? 7.5 : 12, dt);

    // Subtle speed road-buzz & impact shake
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.8);
    const roadBuzz = (speedRatio > 0.65 ? (speedRatio - 0.65) * 0.04 : 0) + (state.boostTimer > 0 ? 0.045 : 0);
    const shakeAmp = this.shakeIntensity * 0.22 + roadBuzz;
    const shakeX = Math.sin(elapsed * 53) * shakeAmp;
    const shakeY = Math.cos(elapsed * 67) * shakeAmp * 0.7;

    camera.position.set(this.currentPos.x + shakeX, this.currentPos.y + shakeY, this.currentPos.z);
    camera.lookAt(this.currentLook);

    // Dynamic arcade FOV kick based on speed and mini-turbo boost
    const boostFov = state.boostTimer > 0 ? 6.5 : 0;
    const targetFov = preset.baseFov + (preset.maxFov - preset.baseFov) * clamp(speedRatio, 0, 1.1) + boostFov;
    camera.fov = damp(camera.fov, targetFov, 7, dt);
    camera.updateProjectionMatrix();
  }
}

import { SCOOTER_PHYSICS } from "@/data/scooterConfig";
import { SPAWN_POINT, sampleGround } from "@/data/testArenaConfig";
import { DynamicCone } from "@/components/environment/testArena";
import { AABBCollider, testCircleAABB } from "@/utils/collision";
import { clamp, damp, forwardFromYaw, leftFromYaw, wrapAngle } from "@/utils/math";

export interface VehicleInput {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  drift: boolean;
  actionPressed: boolean;
}

export interface PhysicsEvents {
  bumpStrength: number;
  bumpSpeed: number;
  bumpNormalX: number;
  bumpNormalZ: number;
  preBumpVX: number;
  preBumpVZ: number;
  coneBonked: boolean;
  boostTriggered: boolean;
  landedStrength: number;
  actionTriggered: boolean;
}

export interface ScooterState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  /** Signed forward speed along heading (m/s) */
  forwardSpeed: number;
  /** Lateral speed along local left (m/s) */
  lateralSpeed: number;
  /** Absolute speed magnitude (m/s) */
  speed: number;
  /** Wheel spin angle (rad) */
  wheelSpinAngle: number;
  /** Current smoothed front fork steer angle (rad, +left, -right) */
  steerAngle: number;
  /** Smoothed chassis lean roll (rad, -left) */
  leanRoll: number;
  /** Smoothed chassis pitch (rad, -noseUp) */
  chassisPitch: number;
  /** Suspension vertical offset & velocity */
  suspensionY: number;
  suspensionVY: number;
  grounded: boolean;

  /** Arcade drift & mini-turbo state */
  isDrifting: boolean;
  driftDir: number; // +1 left, -1 right, 0 none
  driftCharge: number; // seconds held while sliding
  driftTier: 0 | 1 | 2;
  driftSlipVisual: number;
  boostTimer: number;

  /** Action pulse timer (horn wave & rider wave) */
  actionTimer: number;
  actionCooldown: number;

  /** Current ground surface */
  surface: "asphalt" | "bridge" | "plaza" | "sidewalk" | "ramp" | "turf" | "water";
  isBraking: boolean;
  isReversing: boolean;
}

export function createInitialScooterState(): ScooterState {
  return {
    x: SPAWN_POINT.x,
    y: 0,
    z: SPAWN_POINT.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: SPAWN_POINT.yaw,
    forwardSpeed: 0,
    lateralSpeed: 0,
    speed: 0,
    wheelSpinAngle: 0,
    steerAngle: 0,
    leanRoll: 0,
    chassisPitch: 0,
    suspensionY: 0,
    suspensionVY: 0,
    grounded: true,
    isDrifting: false,
    driftDir: 0,
    driftCharge: 0,
    driftTier: 0,
    driftSlipVisual: 0,
    boostTimer: 0,
    actionTimer: 0,
    actionCooldown: 0,
    surface: "asphalt",
    isBraking: false,
    isReversing: false,
  };
}

export function resetScooterState(state: ScooterState): void {
  Object.assign(state, createInitialScooterState());
}

/**
 * Arcade fixed-timestep scooter physics step.
 * Responsive, forgiving, snappy steering, joyful drift mini-turbo, ramp hops, wall sliding.
 */
export interface VehicleStatModifiers {
  speedBonus?: number; // m/s
  accelBonus?: number; // m/s^2
  turnBonus?: number; // multiplier addition e.g. 0.12
  driftBonus?: number; // mini-turbo speed bonus
}

export function stepScooterPhysics(
  state: ScooterState,
  input: VehicleInput,
  colliders: AABBCollider[],
  cones: DynamicCone[],
  dt: number,
  mods?: VehicleStatModifiers
): PhysicsEvents {
  const cfg = SCOOTER_PHYSICS;
  const events: PhysicsEvents = {
    bumpStrength: 0,
    bumpSpeed: 0,
    bumpNormalX: 0,
    bumpNormalZ: 0,
    preBumpVX: 0,
    preBumpVZ: 0,
    coneBonked: false,
    boostTriggered: false,
    landedStrength: 0,
    actionTriggered: false,
  };

  // --- Action trigger (Space / Action button: Horn + wave pulse) ---
  state.actionCooldown = Math.max(0, state.actionCooldown - dt);
  state.actionTimer = Math.max(0, state.actionTimer - dt);
  if (input.actionPressed && state.actionCooldown <= 0) {
    state.actionTimer = 0.72;
    state.actionCooldown = 0.85;
    events.actionTriggered = true;
  }

  // --- Boost timer decay ---
  state.boostTimer = Math.max(0, state.boostTimer - dt);
  const isBoosting = state.boostTimer > 0;

  // --- Steering input smoothing (+1 left, -1 right) ---
  const steerRaw = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  const targetSteerAngle = steerRaw * cfg.maxSteerVisualAngle;
  state.steerAngle = damp(state.steerAngle, targetSteerAngle, 12, dt);

  // Decompose current velocity into scooter local basis
  let fwd = forwardFromYaw(state.yaw);
  let left = leftFromYaw(state.yaw);
  let vFwd = state.vx * fwd.x + state.vz * fwd.z;
  let vLat = state.vx * left.x + state.vz * left.z;

  // --- Surface query ---
  const ground = sampleGround(state.x, state.z);
  state.surface = ground.surface;
  const onGrassFactor = ground.surface === "turf" ? 0.88 : 1.0;

  // --- Acceleration / Braking / Reverse ---
  const speedBonus = mods?.speedBonus ?? 0;
  const accelBonus = mods?.accelBonus ?? 0;
  const turnMult = 1 + (mods?.turnBonus ?? 0);
  const driftBonus = mods?.driftBonus ?? 0;
  const effectiveMaxSpeed =
    ((isBoosting ? cfg.boostMaxSpeed : cfg.maxSpeed) + speedBonus) * onGrassFactor;
  state.isBraking = false;
  state.isReversing = false;

  if (input.throttle) {
    const accel = (isBoosting ? cfg.boostAcceleration : cfg.acceleration) + accelBonus;
    // Slight torque taper near top speed for natural punch off the line
    const ratio = clamp(vFwd / Math.max(1, effectiveMaxSpeed), 0, 1);
    const torque = 1 - ratio * 0.42;
    if (vFwd < 0) {
      vFwd += cfg.brakeDecel * dt;
    } else {
      vFwd += accel * torque * dt;
    }
  } else if (input.brake) {
    if (vFwd > 0.75) {
      vFwd -= cfg.brakeDecel * dt;
      state.isBraking = true;
    } else {
      vFwd -= cfg.reverseAccel * dt;
      state.isReversing = true;
    }
  } else {
    // Natural rolling drag / engine braking
    const drag = cfg.coastDrag * (ground.surface === "turf" ? 1.45 : 1.0);
    if (Math.abs(vFwd) <= drag * dt) vFwd = 0;
    else vFwd -= Math.sign(vFwd) * drag * dt;
  }

  // Clamp forward / reverse speeds (allow brief gentle overshoot on boost decay)
  if (vFwd > effectiveMaxSpeed) {
    vFwd = damp(vFwd, effectiveMaxSpeed, 4.5, dt);
  }
  if (vFwd < -cfg.maxReverseSpeed) {
    vFwd = -cfg.maxReverseSpeed;
  }

  // --- Drift Entry / Charge / Mini-Turbo Release ---
  const canDrift = state.grounded && vFwd > cfg.driftMinSpeed && input.drift;
  if (canDrift && (state.isDrifting || Math.abs(steerRaw) > 0.1)) {
    if (!state.isDrifting) {
      state.isDrifting = true;
      state.driftDir = steerRaw > 0 ? 1 : -1;
      state.driftCharge = 0;
      state.driftTier = 0;
    }
    // Build drift charge faster when steering deeper into the drift!
    const intoBonus = steerRaw * state.driftDir > 0 ? 1.35 : 0.72;
    state.driftCharge += dt * intoBonus;
    if (state.driftCharge >= cfg.driftChargeTier2) state.driftTier = 2;
    else if (state.driftCharge >= cfg.driftChargeTier1) state.driftTier = 1;
  } else if (state.isDrifting) {
    // Releasing drift awards crisp arcade mini-turbo if charged!
    if (state.driftTier === 2) {
      state.boostTimer = Math.max(state.boostTimer, cfg.miniTurboTier2Duration);
      vFwd = Math.min(cfg.boostMaxSpeed + speedBonus, vFwd + cfg.miniTurboSpeedBonus + driftBonus * 2.2);
      events.boostTriggered = true;
    } else if (state.driftTier === 1) {
      state.boostTimer = Math.max(state.boostTimer, cfg.miniTurboTier1Duration);
      vFwd = Math.min(cfg.boostMaxSpeed + speedBonus, vFwd + cfg.miniTurboSpeedBonus * 0.65 + driftBonus * 1.4);
      events.boostTriggered = true;
    }
    state.isDrifting = false;
    state.driftDir = 0;
    state.driftCharge = 0;
    state.driftTier = 0;
  }

  // --- Yaw Steering Rate ---
  const absSpeed = Math.abs(vFwd);
  const speedRatio = clamp(absSpeed / cfg.maxSpeed, 0, 1.3);
  const lowSpeedRamp = clamp(absSpeed / 3.4, 0, 1);
  const highSpeedScale = 1 - clamp(speedRatio, 0, 1) * (1 - cfg.highSpeedTurnFactor);
  const reverseSign = vFwd >= -0.05 ? 1 : -1;

  let turnRate = 0;
  if (state.isDrifting) {
    // While drifting: blend locked drift direction with player modulation (tight inside or wide slide)
    const mod = 0.68 + steerRaw * state.driftDir * 0.56;
    turnRate = state.driftDir * cfg.baseTurnRate * turnMult * cfg.driftTurnBoost * clamp(mod, 0.25, 1.45) * highSpeedScale;
  } else {
    turnRate = steerRaw * cfg.baseTurnRate * turnMult * lowSpeedRamp * highSpeedScale * reverseSign;
  }
  state.yaw = wrapAngle(state.yaw + turnRate * dt);

  // Re-evaluate local basis after turning; lateral grip removes sideways velocity naturally
  fwd = forwardFromYaw(state.yaw);
  left = leftFromYaw(state.yaw);
  const grip = state.isDrifting ? cfg.driftLateralGrip : cfg.lateralGrip;
  vLat = damp(vLat, 0, grip, dt);

  // Gently bleed slight forward speed during tight drifts (arcade balance)
  if (state.isDrifting) {
    vFwd *= 1 - 0.14 * dt;
  }

  // Reconstruct world velocity
  state.vx = fwd.x * vFwd + left.x * vLat;
  state.vz = fwd.z * vFwd + left.z * vLat;

  // --- Horizontal Integration ---
  state.x += state.vx * dt;
  state.z += state.vz * dt;

  // --- Static AABB Collision Resolution (smooth wall sliding + arcade bounce) ---
  for (let i = 0; i < colliders.length; i++) {
    const hit = testCircleAABB(state.x, state.z, state.y, cfg.colliderRadius, colliders[i], 1.7);
    if (!hit) continue;

    state.x += hit.normalX * hit.penetration;
    state.z += hit.normalZ * hit.penetration;

    const vn = state.vx * hit.normalX + state.vz * hit.normalZ;
    if (vn < 0) {
      const impact = -vn;
      const preVX = state.vx;
      const preVZ = state.vz;
      // Reflect normal component modestly, keep tangential sliding velocity smooth
      const bounce = impact > 4 ? 0.34 : 0.12;
      state.vx -= (1 + bounce) * vn * hit.normalX;
      state.vz -= (1 + bounce) * vn * hit.normalZ;
      // Light scrub on scrape
      state.vx *= 0.88;
      state.vz *= 0.88;

      if (impact > 2.2) {
        events.bumpStrength = Math.max(events.bumpStrength, clamp(impact / 22, 0.2, 1));
        if (impact > events.bumpSpeed) {
          events.bumpSpeed = impact;
          events.bumpNormalX = hit.normalX;
          events.bumpNormalZ = hit.normalZ;
          events.preBumpVX = preVX;
          events.preBumpVZ = preVZ;
        }
        state.suspensionVY -= clamp(impact * 0.12, 0.2, 1.4);
      }
    }
  }

  // --- Interactive Slalom Cone Collisions ---
  for (let i = 0; i < cones.length; i++) {
    const c = cones[i];
    const dx = c.x - state.x;
    const dz = c.z - state.z;
    const dist = Math.hypot(dx, dz);
    const minDist = cfg.colliderRadius + 0.3;
    if (dist < minDist && dist > 1e-4 && state.y < 1.1) {
      const nx = dx / dist;
      const nz = dz / dist;
      const impulse = clamp(state.speed * 0.9, 3.5, 16);
      c.vx += nx * impulse;
      c.vz += nz * impulse;
      // Tip cone away from impact!
      c.tiltVX += nz * impulse * 0.95;
      c.tiltVZ -= nx * impulse * 0.95;
      // Tiny playful feedback on scooter
      state.vx *= 0.985;
      state.vz *= 0.985;
      events.coneBonked = true;
    }
  }

  // --- Vertical Physics, Driveable Ramps & Landing Suspension ---
  const postGround = sampleGround(state.x, state.z);
  const wasGrounded = state.grounded;
  const slopeDotFwd = postGround.slopeX * fwd.x + postGround.slopeZ * fwd.z;

  if (state.grounded) {
    // Follow ramp upward smoothly; if cresting a launch lip fast, launch into air!
    const groundDeltaY = postGround.height - state.y;
    if (groundDeltaY < -0.22 && state.speed > 5.5) {
      // Launched off ramp lip!
      state.grounded = false;
      state.vy = Math.max(2.6, Math.abs(vFwd) * 0.29);
    } else {
      state.y = postGround.height;
      // Match upward velocity to ramp slope so crossing lip retains smooth arc
      state.vy = Math.max(0, slopeDotFwd * vFwd);
    }
  } else {
    state.vy -= cfg.gravity * dt;
    state.y += state.vy * dt;
    if (state.y <= postGround.height) {
      const landImpact = -state.vy;
      state.y = postGround.height;
      state.vy = 0;
      state.grounded = true;
      if (!wasGrounded && landImpact > 2.5) {
        events.landedStrength = clamp(landImpact / 14, 0.2, 1);
        state.suspensionVY -= clamp(landImpact * 0.42, 0.6, 3.2);
      }
    }
  }

  // Suspension spring-damper
  const suspK = 72;
  const suspD = 10.5;
  state.suspensionVY += (-state.suspensionY * suspK - state.suspensionVY * suspD) * dt;
  state.suspensionY = clamp(state.suspensionY + state.suspensionVY * dt, -0.18, 0.14);

  // Subtle road-bump buzz on grass
  if (state.grounded && postGround.surface === "turf" && absSpeed > 3) {
    state.suspensionY += Math.sin(performance.now() * 0.03) * 0.008;
  }

  // Update derived velocities
  state.forwardSpeed = state.vx * fwd.x + state.vz * fwd.z;
  state.lateralSpeed = state.vx * left.x + state.vz * left.z;
  state.speed = Math.hypot(state.vx, state.vz);

  // Wheel spin rotation (+rotation.x rolls top forward toward +Z)
  state.wheelSpinAngle += (state.forwardSpeed / cfg.wheelRadius) * dt;

  // Drift visual tail swing (local rear swings outward while yaw turns inside)
  const targetSlip = state.isDrifting ? -state.driftDir * clamp(speedRatio * 0.34, 0.08, cfg.driftMaxSlipAngle) : 0;
  state.driftSlipVisual = damp(state.driftSlipVisual, targetSlip, 8.5, dt);

  // Chassis lean roll (-rotation.z leans LEFT toward +X!)
  const targetLean =
    -(state.steerAngle / cfg.maxSteerVisualAngle) * cfg.maxLeanRoll * clamp(speedRatio * 1.15, 0.15, 1) -
    (state.isDrifting ? state.driftDir * cfg.driftExtraLean : 0);
  state.leanRoll = damp(state.leanRoll, targetLean, 9.5, dt);

  // Chassis pitch (-rotation.x raises nose UP on ramp/accel, +rotation.x dives on brake)
  const slopePitch = state.grounded ? -Math.atan(slopeDotFwd) : clamp(-state.vy * 0.035, -0.26, 0.22);
  const accelPitch = input.throttle ? cfg.accelPitch * (isBoosting ? 1.75 : 1.0) : state.isBraking ? cfg.brakePitch : 0;
  state.chassisPitch = damp(state.chassisPitch, slopePitch + accelPitch, 9.5, dt);

  return events;
}

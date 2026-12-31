export interface ScooterPalette {
  body: string;
  bodyAccent: string;
  cream: string;
  seat: string;
  helmet: string;
  vest: string;
  shirt: string;
  pants: string;
  skin: string;
  boxPrimary: string;
  boxAccent: string;
  rim: string;
}

export interface ScooterPhysicsConfig {
  /** Collision horizontal radius (m) */
  colliderRadius: number;
  /** Wheel radius for spin calculation (m) */
  wheelRadius: number;
  /** Wheelbase distance between rear and front axles (m) */
  wheelbase: number;

  /** Arcade speed limits (m/s) */
  maxSpeed: number;
  boostMaxSpeed: number;
  maxReverseSpeed: number;

  /** Acceleration & braking (m/s^2) */
  acceleration: number;
  boostAcceleration: number;
  brakeDecel: number;
  coastDrag: number;
  reverseAccel: number;

  /** Steering feel */
  maxSteerVisualAngle: number;
  baseTurnRate: number;
  highSpeedTurnFactor: number;
  lateralGrip: number;

  /** Drift feel */
  driftMinSpeed: number;
  driftTurnBoost: number;
  driftLateralGrip: number;
  driftMaxSlipAngle: number;
  driftChargeTier1: number;
  driftChargeTier2: number;
  miniTurboTier1Duration: number;
  miniTurboTier2Duration: number;
  miniTurboSpeedBonus: number;

  /** Body visual dynamics */
  maxLeanRoll: number;
  driftExtraLean: number;
  accelPitch: number;
  brakePitch: number;

  /** Vertical physics */
  gravity: number;
  hopImpulse: number;
}

/** Palette inspired by vibrant Indian delivery arcade concept art */
export const DEFAULT_SCOOTER_PALETTE: ScooterPalette = {
  body: "#e53935", // Glossy cherry red scooter
  bodyAccent: "#ff5c4d",
  cream: "#fff4df",
  seat: "#2d2321",
  helmet: "#39c94a", // Crisp bright green helmet
  vest: "#ff9f1c", // Saffron puffer vest
  shirt: "#f7f5f0",
  pants: "#2c3d7f",
  skin: "#c98a5b",
  boxPrimary: "#f4511e", // Bright insulated delivery box
  boxAccent: "#ffca28",
  rim: "#cfd6e0",
};

export const SCOOTER_PHYSICS: ScooterPhysicsConfig = {
  colliderRadius: 0.72,
  wheelRadius: 0.275,
  wheelbase: 1.38,

  // Crisp arcade speed (display km/h scales nicely: 28 m/s -> ~100 km/h!)
  maxSpeed: 28,
  boostMaxSpeed: 35,
  maxReverseSpeed: 8.5,

  acceleration: 19.5,
  boostAcceleration: 32,
  brakeDecel: 34,
  coastDrag: 8.5,
  reverseAccel: 13,

  maxSteerVisualAngle: 0.56,
  baseTurnRate: 2.65,
  highSpeedTurnFactor: 0.62,
  lateralGrip: 11.5,

  driftMinSpeed: 7.5,
  driftTurnBoost: 1.48,
  driftLateralGrip: 2.35,
  driftMaxSlipAngle: 0.44,
  driftChargeTier1: 0.85,
  driftChargeTier2: 2.0,
  miniTurboTier1Duration: 0.9,
  miniTurboTier2Duration: 1.55,
  miniTurboSpeedBonus: 6.8,

  maxLeanRoll: 0.36,
  driftExtraLean: 0.14,
  accelPitch: -0.055, // Negative rotation.x lifts nose slightly on launch
  brakePitch: 0.085, // Positive rotation.x dives nose under braking

  gravity: 27,
  hopImpulse: 5.4,
};

/** Camera presets cycled with `V` */
export type CameraPresetId = "close" | "medium" | "wide";

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  distance: number;
  height: number;
  lookAhead: number;
  baseFov: number;
  maxFov: number;
}

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  close: {
    id: "close",
    label: "Close",
    distance: 4.9,
    height: 2.35,
    lookAhead: 3.4,
    baseFov: 56,
    maxFov: 74,
  },
  medium: {
    id: "medium",
    label: "Medium",
    distance: 6.8,
    height: 3.15,
    lookAhead: 3.8,
    baseFov: 54,
    maxFov: 71,
  },
  wide: {
    id: "wide",
    label: "Wide",
    distance: 9.8,
    height: 4.55,
    lookAhead: 4.2,
    baseFov: 52,
    maxFov: 68,
  },
};

export const CAMERA_PRESET_ORDER: CameraPresetId[] = ["close", "medium", "wide"];
export const CAMERA_MIN_DISTANCE = 3.6;
export const CAMERA_MAX_DISTANCE = 13.5;

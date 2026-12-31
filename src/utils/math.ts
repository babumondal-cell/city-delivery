/**
 * Shared coordinate & math helpers.
 *
 * Coordinate convention (right-handed, Y-up):
 * - Scooter local forward = +Z
 * - Scooter local left    = +X
 * - Scooter local right   = -X
 * - Yaw (+rotation.y):    +yaw turns forward (+Z) toward left (+X)
 * - Lean roll (rotation.z): -roll leans top (+Y) toward left (+X)
 * - Pitch (rotation.x):   -pitch raises nose (+Z) upward toward +Y
 * - Wheel spin (rotation.x): +spin rolls top (+Y) forward toward +Z
 */

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Frame-rate independent exponential smoothing toward `target`. */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Wrap angle in radians to [-PI, PI]. */
export function wrapAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** Shortest signed angle delta from `from` to `to` in [-PI, PI]. */
export function angleDiff(from: number, to: number): number {
  return wrapAngle(to - from);
}

/** Frame-rate independent angle damping. */
export function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  return wrapAngle(current + angleDiff(current, target) * (1 - Math.exp(-lambda * dt)));
}

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/** Forward unit vector on XZ plane for a Y-rotation `yaw`. */
export function forwardFromYaw(yaw: number): { x: number; z: number } {
  return { x: Math.sin(yaw), z: Math.cos(yaw) };
}

/** Left unit vector on XZ plane for a Y-rotation `yaw`. */
export function leftFromYaw(yaw: number): { x: number; z: number } {
  return { x: Math.cos(yaw), z: -Math.sin(yaw) };
}

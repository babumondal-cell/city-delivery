import { AABBCollider, createBoxCollider } from "@/utils/collision";

export interface RampSpec {
  id: string;
  /** Center position on XZ */
  x: number;
  z: number;
  /** Half-width perpendicular to travel direction */
  width: number;
  /** Length along travel direction */
  length: number;
  /** Peak height */
  height: number;
  /** Travel axis along which height rises from -length/2 to +length/2 */
  direction: "posZ" | "negZ" | "posX" | "negX";
  /** "bump" goes smoothly up and back down; "launch" ramps up to lip and drops off */
  kind: "bump" | "launch";
}

export interface ConeSpec {
  id: string;
  x: number;
  z: number;
}

export const ARENA_HALF_SIZE = 74;
export const LOOP_HALF_EXTENT = 48;
export const LOOP_CORNER_RADIUS = 18;
export const LOOP_ROAD_WIDTH = 16;
export const CROSS_ROAD_WIDTH = 14;
export const PLAZA_RADIUS = 12.5;

export const SPAWN_POINT = {
  x: 0,
  z: -29,
  yaw: 0, // Faces +Z straight through the Bazaar Arch into Central Delivery Plaza
};

/**
 * Analytic driveable ramps & speed bumps evaluated both by Three.js visuals and physics.
 */
export const TEST_RAMPS: RampSpec[] = [
  {
    id: "plaza-launch-north",
    x: 0,
    z: 27,
    width: 6.8,
    length: 11,
    height: 1.55,
    direction: "posZ",
    kind: "launch",
  },
  {
    id: "east-loop-launch",
    x: 48,
    z: 0,
    width: 7.4,
    length: 12,
    height: 1.65,
    direction: "posZ",
    kind: "launch",
  },
  {
    id: "west-bump-1",
    x: -48,
    z: -10,
    width: 13.5,
    length: 3.4,
    height: 0.34,
    direction: "posZ",
    kind: "bump",
  },
  {
    id: "west-bump-2",
    x: -48,
    z: 10,
    width: 13.5,
    length: 3.4,
    height: 0.34,
    direction: "posZ",
    kind: "bump",
  },
  {
    id: "se-yard-bump",
    x: 24,
    z: -24,
    width: 8.2,
    length: 3.6,
    height: 0.42,
    direction: "posX",
    kind: "bump",
  },
];

/** Slalom traffic cones (knockable/wobbly interactive props!) */
export const TEST_CONES: ConeSpec[] = [
  // NW Quadrant slalom curve
  { id: "cone-1", x: -29, z: 16 },
  { id: "cone-2", x: -22, z: 20 },
  { id: "cone-3", x: -27, z: 25 },
  { id: "cone-4", x: -21, z: 30 },
  { id: "cone-5", x: -28, z: 35 },
  // SE Practice chicane cones
  { id: "cone-6", x: 18, z: -18 },
  { id: "cone-7", x: 30, z: -18 },
  { id: "cone-8", x: 18, z: -30 },
  { id: "cone-9", x: 30, z: -30 },
];

export interface GroundSample {
  height: number;
  slopeX: number; // dh/dx
  slopeZ: number; // dh/dz
  surface: "asphalt" | "bridge" | "plaza" | "sidewalk" | "ramp" | "turf" | "water";
}

type GroundSamplerFn = (x: number, z: number) => GroundSample;
let customGroundSampler: GroundSamplerFn | null = null;

/** Allows active open-world city maps (like Kolkata with Howrah Bridge) to plug in analytic elevation. */
export function setActiveGroundSampler(fn: GroundSamplerFn | null): void {
  customGroundSampler = fn;
}

function sampleSingleRamp(
  x: number,
  z: number,
  ramp: RampSpec
): { height: number; slopeX: number; slopeZ: number } | null {
  let u = 0; // along travel direction [-length/2, +length/2]
  let v = 0; // across [-width/2, +width/2]
  let ux = 0;
  let uz = 1;

  if (ramp.direction === "posZ") {
    u = z - ramp.z;
    v = x - ramp.x;
    ux = 0;
    uz = 1;
  } else if (ramp.direction === "negZ") {
    u = -(z - ramp.z);
    v = -(x - ramp.x);
    ux = 0;
    uz = -1;
  } else if (ramp.direction === "posX") {
    u = x - ramp.x;
    v = -(z - ramp.z);
    ux = 1;
    uz = 0;
  } else {
    u = -(x - ramp.x);
    v = z - ramp.z;
    ux = -1;
    uz = 0;
  }

  const halfL = ramp.length * 0.5;
  const halfW = ramp.width * 0.5;
  if (Math.abs(v) > halfW || u < -halfL || u > halfL) return null;

  const t = (u + halfL) / ramp.length; // 0..1
  if (ramp.kind === "bump") {
    // Smooth cosine hump: h = H * 0.5 * (1 - cos(2*pi*t))
    const h = ramp.height * 0.5 * (1 - Math.cos(t * Math.PI * 2));
    const dhdu =
      (ramp.height * Math.PI * Math.sin(t * Math.PI * 2)) / ramp.length;
    return { height: h, slopeX: dhdu * ux, slopeZ: dhdu * uz };
  } else {
    // Gentle concave arcade launch ramp: h = H * t^1.35 (with tiny flat lip at end)
    const exp = 1.3;
    const h = ramp.height * Math.pow(t, exp);
    const dhdu =
      t > 0.01
        ? (ramp.height * exp * Math.pow(t, exp - 1)) / ramp.length
        : 0;
    return { height: h, slopeX: dhdu * ux, slopeZ: dhdu * uz };
  }
}

/**
 * Signed distance from the rounded rectangle centerline of the outer loop road.
 */
function distToLoopCenterline(x: number, z: number): number {
  const straight = LOOP_HALF_EXTENT - LOOP_CORNER_RADIUS; // 30
  const ax = Math.max(0, Math.abs(x) - straight);
  const az = Math.max(0, Math.abs(z) - straight);
  const outsideCorner = Math.hypot(ax, az) - LOOP_CORNER_RADIUS;
  const inside = Math.min(
    Math.max(Math.abs(x) - LOOP_HALF_EXTENT, Math.abs(z) - LOOP_HALF_EXTENT),
    0
  );
  return Math.abs(outsideCorner + inside);
}

/** Fast analytic height + surface query used by physics, wheels, shadows, and camera. */
export function sampleGround(x: number, z: number): GroundSample {
  if (customGroundSampler) return customGroundSampler(x, z);
  let height = 0;
  let slopeX = 0;
  let slopeZ = 0;
  let surface: GroundSample["surface"] = "turf";

  // Check driveable ramps first
  for (let i = 0; i < TEST_RAMPS.length; i++) {
    const hit = sampleSingleRamp(x, z, TEST_RAMPS[i]);
    if (hit && hit.height >= height) {
      height = hit.height;
      slopeX = hit.slopeX;
      slopeZ = hit.slopeZ;
      surface = "ramp";
    }
  }

  if (surface === "ramp") {
    return { height, slopeX, slopeZ, surface };
  }

  const distPlaza = Math.hypot(x, z);
  if (distPlaza <= PLAZA_RADIUS) {
    return { height: 0, slopeX: 0, slopeZ: 0, surface: "plaza" };
  }

  const loopDist = distToLoopCenterline(x, z);
  const onCrossNS = Math.abs(x) <= CROSS_ROAD_WIDTH * 0.5 && Math.abs(z) <= LOOP_HALF_EXTENT + 2;
  const onCrossEW = Math.abs(z) <= CROSS_ROAD_WIDTH * 0.5 && Math.abs(x) <= LOOP_HALF_EXTENT + 2;

  if (loopDist <= LOOP_ROAD_WIDTH * 0.5 || onCrossNS || onCrossEW) {
    return { height: 0, slopeX: 0, slopeZ: 0, surface: "asphalt" };
  }

  if (Math.max(Math.abs(x), Math.abs(z)) >= 56) {
    return { height: 0.14, slopeX: 0, slopeZ: 0, surface: "sidewalk" };
  }

  return { height: 0, slopeX: 0, slopeZ: 0, surface: "turf" };
}

/**
 * Shared perimeter walls and interior decorative landmark colliders.
 * Visual meshes in `testArena.ts` read directly from these bounds so physics and visuals never drift apart.
 */
export function buildInitialColliders(): AABBCollider[] {
  const c: AABBCollider[] = [];
  const wallH = 11;
  const wallT = 4;

  // Outer perimeter safety walls right behind building facades
  c.push(createBoxCollider("wall-north", 0, ARENA_HALF_SIZE - 9, ARENA_HALF_SIZE * 2, wallT, wallH, 0, "wall"));
  c.push(createBoxCollider("wall-south", 0, -(ARENA_HALF_SIZE - 9), ARENA_HALF_SIZE * 2, wallT, wallH, 0, "wall"));
  c.push(createBoxCollider("wall-east", ARENA_HALF_SIZE - 9, 0, wallT, ARENA_HALF_SIZE * 2, wallH, 0, "wall"));
  c.push(createBoxCollider("wall-west", -(ARENA_HALF_SIZE - 9), 0, wallT, ARENA_HALF_SIZE * 2, wallH, 0, "wall"));

  // Bazaar Welcome Arch twin pillars on N-S boulevard at z = -17
  c.push(createBoxCollider("arch-pillar-l", 9.0, -17, 2.2, 2.2, 7.6, 0, "pillar"));
  c.push(createBoxCollider("arch-pillar-r", -9.0, -17, 2.2, 2.2, 7.6, 0, "pillar"));

  // NE Heritage Chhatri Pavilion raised platform (center x=25, z=25, size 10x10)
  c.push(createBoxCollider("chhatri-plinth", 25, 25, 10.6, 10.6, 7.5, 0, "building"));

  // SW Tea Stall Kiosk (x=-26, z=-22)
  c.push(createBoxCollider("tea-stall", -26, -22, 6.2, 4.6, 4.4, 0, "building"));

  // SW Parked Auto-Rickshaw Bay (x=-17.5, z=-26.5, facing +X)
  c.push(createBoxCollider("parked-rickshaw", -17.5, -26.5, 3.0, 1.85, 2.0, 0, "prop"));

  // SE Road Barriers forming a gentle practice wall off the boulevard
  c.push(createBoxCollider("barrier-se-1", 24, -34, 6.4, 1.0, 1.2, 0, "barrier"));
  c.push(createBoxCollider("barrier-se-2", 34, -24, 1.0, 6.4, 1.2, 0, "barrier"));

  // Inner corner planters/trees so players have clear landmark silhouettes without blocking roads
  c.push(createBoxCollider("tree-sw-corner", -32, -31, 2.2, 2.2, 5.2, 0, "prop"));
  c.push(createBoxCollider("tree-se-corner", 15.5, -34, 2.0, 2.0, 5.0, 0, "prop"));
  c.push(createBoxCollider("tree-nw-corner", -14.5, 34, 2.0, 2.0, 5.0, 0, "prop"));
  c.push(createBoxCollider("tree-ne-corner", 34, 15.5, 2.0, 2.0, 5.0, 0, "prop"));

  return c;
}

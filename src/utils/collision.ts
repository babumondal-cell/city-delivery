export interface AABBCollider {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  /** Optional tag for bounce/audio tuning */
  kind?: "building" | "wall" | "barrier" | "pillar" | "prop";
}

export interface CircleCollisionHit {
  collider: AABBCollider;
  normalX: number;
  normalZ: number;
  penetration: number;
}

/**
 * Resolve a horizontal circle (cx, cz, radius) against an AABB collider if overlapping vertically.
 */
export function testCircleAABB(
  cx: number,
  cz: number,
  cy: number,
  radius: number,
  box: AABBCollider,
  height = 1.6
): CircleCollisionHit | null {
  if (cy + height < box.minY || cy > box.maxY) return null;

  const closestX = Math.max(box.minX, Math.min(cx, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(cz, box.maxZ));

  const dx = cx - closestX;
  const dz = cz - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) return null;

  // Center is outside box perimeter (normal case)
  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    return {
      collider: box,
      normalX: dx / dist,
      normalZ: dz / dist,
      penetration: radius - dist,
    };
  }

  // Center is inside the box; push out along shallowest axis
  const penLeft = Math.abs(cx - box.minX);
  const penRight = Math.abs(box.maxX - cx);
  const penBack = Math.abs(cz - box.minZ);
  const penFront = Math.abs(box.maxZ - cz);
  const minPen = Math.min(penLeft, penRight, penBack, penFront);

  if (minPen === penLeft) {
    return { collider: box, normalX: -1, normalZ: 0, penetration: penLeft + radius };
  }
  if (minPen === penRight) {
    return { collider: box, normalX: 1, normalZ: 0, penetration: penRight + radius };
  }
  if (minPen === penBack) {
    return { collider: box, normalX: 0, normalZ: -1, penetration: penBack + radius };
  }
  return { collider: box, normalX: 0, normalZ: 1, penetration: penFront + radius };
}

/**
 * Slab-method ray segment vs AABB intersection for smooth camera wall avoidance.
 * Returns normalized hit distance t in [0, 1], or null if no hit.
 */
export function intersectSegmentAABB(
  ox: number,
  oy: number,
  oz: number,
  ex: number,
  ey: number,
  ez: number,
  box: AABBCollider,
  padding = 0.25
): number | null {
  const minX = box.minX - padding;
  const maxX = box.maxX + padding;
  const minY = box.minY - padding * 0.5;
  const maxY = box.maxY + padding;
  const minZ = box.minZ - padding;
  const maxZ = box.maxZ + padding;

  const dx = ex - ox;
  const dy = ey - oy;
  const dz = ez - oz;

  let tMin = 0;
  let tMax = 1;

  // X slab
  if (Math.abs(dx) < 1e-8) {
    if (ox < minX || ox > maxX) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - ox) * inv;
    let t2 = (maxX - ox) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  // Y slab
  if (Math.abs(dy) < 1e-8) {
    if (oy < minY || oy > maxY) return null;
  } else {
    const inv = 1 / dy;
    let t1 = (minY - oy) * inv;
    let t2 = (maxY - oy) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  // Z slab
  if (Math.abs(dz) < 1e-8) {
    if (oz < minZ || oz > maxZ) return null;
  } else {
    const inv = 1 / dz;
    let t1 = (minZ - oz) * inv;
    let t2 = (maxZ - oz) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  return tMin >= 0 && tMin <= 1 ? tMin : null;
}

export function createBoxCollider(
  id: string,
  centerX: number,
  centerZ: number,
  width: number,
  depth: number,
  height: number,
  baseY = 0,
  kind: AABBCollider["kind"] = "building"
): AABBCollider {
  return {
    id,
    minX: centerX - width * 0.5,
    maxX: centerX + width * 0.5,
    minY: baseY,
    maxY: baseY + height,
    minZ: centerZ - depth * 0.5,
    maxZ: centerZ + depth * 0.5,
    kind,
  };
}

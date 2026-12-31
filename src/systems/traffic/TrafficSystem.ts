import * as THREE from "three";
import { CitySpec } from "@/data/cities/types";
import { sampleCityHeight } from "@/data/cities/allPlayableSpecs";
import { CityGraph, isSignalGreen } from "@/systems/city/cityNavigation";
import { SignalLightMesh } from "@/components/environment/kolkataCity";
import { ScooterState } from "@/systems/vehicle/scooterPhysics";
import { clamp, wrapAngle } from "@/utils/math";
import { ResourceTracker } from "@/utils/textures";

export type TrafficVehicleKind =
  | "taxi"
  | "car"
  | "auto"
  | "bus"
  | "motorcycle"
  | "delivery_scooter";

export interface TrafficAgent {
  id: number;
  kind: TrafficVehicleKind;
  mesh: THREE.Group;
  fromId: string;
  toId: string;
  progress: number; // 0..1 along edge
  laneOffset: number; // left-hand Indian lane offset
  speed: number;
  baseSpeed: number;
  halfLen: number;
  halfWid: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hitCooldown: number;
  nearMissCooldown: number;
}

export interface AICrashTrafficHit {
  riderId: string;
  kind: TrafficVehicleKind;
  impactSpeed: number;
  normalX: number;
  normalZ: number;
}

export interface TrafficEvents {
  collisionStrength: number;
  collisionSpeed: number;
  collisionKind: TrafficVehicleKind | null;
  collisionNormalX: number;
  collisionNormalZ: number;
  preImpactVX: number;
  preImpactVZ: number;
  nearMiss: boolean;
  aiHits: AICrashTrafficHit[];
}

const VEHICLE_COUNT = 28;

function buildTrafficMesh(
  kind: TrafficVehicleKind,
  spec: CitySpec,
  tracker: ResourceTracker
): { group: THREE.Group; halfLen: number; halfWid: number } {
  const g = new THREE.Group();
  const tg = <T extends THREE.BufferGeometry>(geo: T) => tracker.trackGeometry(geo);
  const tm = <T extends THREE.Material>(m: T) => tracker.trackMaterial(m);

  const blackMat = tm(new THREE.MeshStandardMaterial({ color: "#1f242d", roughness: 0.85 }));
  const glassMat = tm(new THREE.MeshStandardMaterial({ color: "#8ecae6", roughness: 0.16, metalness: 0.45 }));
  const lightMat = tm(new THREE.MeshBasicMaterial({ color: "#fff5b8" }));

  const addWheel = (x: number, y: number, z: number, r: number) => {
    const w = new THREE.Mesh(tg(new THREE.CylinderGeometry(r, r, 0.24, 10)), blackMat);
    w.rotation.z = Math.PI * 0.5;
    w.position.set(x, y, z);
    g.add(w);
  };

  if (kind === "bus") {
    const body = new THREE.Mesh(
      tg(new THREE.BoxGeometry(2.6, 2.55, 8.8)),
      tm(new THREE.MeshStandardMaterial({ color: spec.palette.busColor, roughness: 0.45 }))
    );
    body.position.y = 1.65;
    body.castShadow = true;
    g.add(body);
    const band = new THREE.Mesh(
      tg(new THREE.BoxGeometry(2.64, 0.72, 8.84)),
      tm(new THREE.MeshStandardMaterial({ color: spec.palette.busStripe, roughness: 0.45 }))
    );
    band.position.y = 1.05;
    g.add(band);
    const win = new THREE.Mesh(tg(new THREE.BoxGeometry(2.64, 0.82, 7.6)), glassMat);
    win.position.y = 2.18;
    g.add(win);
    [[-1.26, -2.6], [1.26, -2.6], [-1.26, 2.6], [1.26, 2.6]].forEach(([wx, wz]) => addWheel(wx, 0.5, wz, 0.5));
    return { group: g, halfLen: 4.55, halfWid: 1.4 };
  }

  if (kind === "taxi" || kind === "car") {
    const carColors = ["#38bdf8", "#f43f5e", "#f8fafc", "#a855f7", "#34d399"];
    const bodyColor = kind === "taxi" ? spec.palette.taxiColor : carColors[Math.floor(Math.random() * carColors.length)];
    const bodyMat = tm(new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.34, metalness: 0.2 }));
    const lower = new THREE.Mesh(tg(new THREE.BoxGeometry(1.85, 0.72, 3.85)), bodyMat);
    lower.position.y = 0.68;
    lower.castShadow = true;
    g.add(lower);
    const cabin = new THREE.Mesh(tg(new THREE.BoxGeometry(1.62, 0.64, 1.95)), bodyMat);
    cabin.position.set(0, 1.32, -0.2);
    g.add(cabin);
    const glass = new THREE.Mesh(tg(new THREE.BoxGeometry(1.65, 0.48, 1.72)), glassMat);
    glass.position.set(0, 1.32, -0.2);
    g.add(glass);
    if (kind === "taxi") {
      // Mumbai kaali-peeli gets yellow roof/band; Kolkata yellow taxi gets black side trim!
      const stripeCol = spec.id === "mumbai" ? "#facc15" : "#1f242d";
      const strip = new THREE.Mesh(
        tg(new THREE.BoxGeometry(1.88, 0.16, 3.88)),
        tm(new THREE.MeshStandardMaterial({ color: stripeCol, roughness: 0.4 }))
      );
      strip.position.y = 0.85;
      g.add(strip);
      const top = new THREE.Mesh(tg(new THREE.BoxGeometry(0.55, 0.22, 0.28)), lightMat);
      top.position.set(0, 1.72, 0);
      g.add(top);
    }
    [[-0.92, -1.2], [0.92, -1.2], [-0.92, 1.2], [0.92, 1.2]].forEach(([wx, wz]) => addWheel(wx, 0.36, wz, 0.36));
    return { group: g, halfLen: 2.05, halfWid: 1.05 };
  }

  if (kind === "auto") {
    const lower = tm(new THREE.MeshStandardMaterial({ color: spec.palette.autoColor, roughness: 0.36 }));
    const yellow = tm(new THREE.MeshStandardMaterial({ color: "#ffd000", roughness: 0.36 }));
    const base = new THREE.Mesh(tg(new THREE.BoxGeometry(1.36, 0.64, 2.35)), lower);
    base.position.y = 0.58;
    base.castShadow = true;
    g.add(base);
    const roof = new THREE.Mesh(tg(new THREE.BoxGeometry(1.34, 0.72, 2.15)), yellow);
    roof.position.set(0, 1.48, -0.08);
    g.add(roof);
    [[0, 1.02], [-0.66, -0.78], [0.66, -0.78]].forEach(([wx, wz]) => addWheel(wx, 0.27, wz, 0.27));
    return { group: g, halfLen: 1.35, halfWid: 0.82 };
  }

  // Motorcycle or delivery scooter
  const bikeColor = kind === "delivery_scooter" ? "#ff5722" : "#334155";
  const body = new THREE.Mesh(
    tg(new THREE.BoxGeometry(0.56, 0.72, 1.65)),
    tm(new THREE.MeshStandardMaterial({ color: bikeColor, roughness: 0.35 }))
  );
  body.position.y = 0.64;
  body.castShadow = true;
  g.add(body);
  const rider = new THREE.Mesh(
    tg(new THREE.BoxGeometry(0.46, 0.82, 0.42)),
    tm(new THREE.MeshStandardMaterial({ color: kind === "delivery_scooter" ? "#facc15" : "#475569", roughness: 0.6 }))
  );
  rider.position.set(0, 1.32, -0.15);
  g.add(rider);
  if (kind === "delivery_scooter") {
    const box = new THREE.Mesh(
      tg(new THREE.BoxGeometry(0.48, 0.45, 0.42)),
      tm(new THREE.MeshStandardMaterial({ color: "#ff9f1c", roughness: 0.4 }))
    );
    box.position.set(0, 1.24, -0.68);
    g.add(box);
  }
  addWheel(0, 0.28, 0.65, 0.28);
  addWheel(0, 0.28, -0.62, 0.28);
  return { group: g, halfLen: 1.05, halfWid: 0.55 };
}

/**
 * Manages Kolkata normal city traffic:
 * yellow taxis, buses, auto-rickshaws, cars, motorcycles, and delivery scooters.
 * Follows Indian left-hand lane discipline, respects traffic lights, maintains spacing,
 * resolves collisions against the player, and fires near-miss events!
 */
export class TrafficSystem {
  readonly group = new THREE.Group();
  readonly agents: TrafficAgent[] = [];
  private graph: CityGraph;
  private spec: CitySpec;
  private signals: Map<string, SignalLightMesh>;

  constructor(
    spec: CitySpec,
    graph: CityGraph,
    signals: Map<string, SignalLightMesh>,
    tracker: ResourceTracker
  ) {
    this.spec = spec;
    this.graph = graph;
    this.signals = signals;

    const allNodes = Array.from(graph.nodeMap.keys());
    const kinds: TrafficVehicleKind[] = [
      "taxi",
      "taxi",
      "taxi",
      "car",
      "auto",
      "auto",
      "bus",
      "motorcycle",
      "delivery_scooter",
    ];

    for (let i = 0; i < VEHICLE_COUNT; i++) {
      const fromId = allNodes[i % allNodes.length];
      const edges = graph.adj.get(fromId) ?? [];
      if (edges.length === 0) continue;
      const edge = edges[i % edges.length];
      const kind = kinds[i % kinds.length];
      const { group, halfLen, halfWid } = buildTrafficMesh(kind, spec, tracker);
      this.group.add(group);

      const baseSpeed =
        kind === "bus" ? 8.5 : kind === "auto" ? 9.5 : kind === "motorcycle" ? 13 : 11.2;

      this.agents.push({
        id: i,
        kind,
        mesh: group,
        fromId,
        toId: edge.toId,
        progress: (i * 0.17) % 0.85,
        // Left-hand Indian lane offset (~3.8m from center road divider)
        laneOffset: kind === "bus" ? 4.4 : kind === "motorcycle" ? 2.6 : 3.6,
        speed: baseSpeed,
        baseSpeed: baseSpeed + (Math.random() - 0.5) * 2.2,
        halfLen,
        halfWid,
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        hitCooldown: 0,
        nearMissCooldown: 0,
      });
    }
  }

  update(
    dt: number,
    elapsed: number,
    player: ScooterState,
    aiRiders: Array<{ id: string; x: number; y: number; z: number; speed: number; crashing: boolean }> = [],
    playerProtected = false
  ): TrafficEvents {
    const events: TrafficEvents = {
      collisionStrength: 0,
      collisionSpeed: 0,
      collisionKind: null,
      collisionNormalX: 0,
      collisionNormalZ: 0,
      preImpactVX: 0,
      preImpactVZ: 0,
      nearMiss: false,
      aiHits: [],
    };

    // Update traffic signal emissive colors once per frame
    this.signals.forEach((sig, id) => {
      const ewGo = isSignalGreen(id, "ew", elapsed);
      sig.ewGreen.color.set(ewGo ? "#22c55e" : "#052e16");
      sig.ewRed.color.set(ewGo ? "#450a0a" : "#ef4444");
      sig.nsGreen.color.set(ewGo ? "#052e16" : "#22c55e");
      sig.nsRed.color.set(ewGo ? "#ef4444" : "#450a0a");
    });

    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      a.hitCooldown = Math.max(0, a.hitCooldown - dt);
      a.nearMissCooldown = Math.max(0, a.nearMissCooldown - dt);

      const nA = this.graph.nodeMap.get(a.fromId);
      const nB = this.graph.nodeMap.get(a.toId);
      if (!nA || !nB) continue;

      const dx = nB.x - nA.x;
      const dz = nB.z - nA.z;
      const segLen = Math.max(1, Math.hypot(dx, dz));
      const dirX = dx / segLen;
      const dirZ = dz / segLen;

      // Left-hand traffic lane vector (perpendicular LEFT of travel direction = (dz, -dx))
      const leftX = dirZ;
      const leftZ = -dirX;

      let targetSpeed = a.baseSpeed;

      // Check traffic light before entering target intersection
      if (this.graph.signalSet.has(a.toId) && a.progress > 0.78 && a.progress < 0.92) {
        const axis: "ew" | "ns" = Math.abs(dirX) > Math.abs(dirZ) ? "ew" : "ns";
        if (!isSignalGreen(a.toId, axis, elapsed)) {
          targetSpeed = 0;
        }
      }

      // Simple ahead-vehicle spacing check (keeps traffic flowing like real convoys!)
      const distPlayer = Math.hypot(player.x - a.x, player.z - a.z);
      if (distPlayer < 160) {
        for (let j = 0; j < this.agents.length; j++) {
          if (i === j) continue;
          const b = this.agents[j];
          const relX = b.x - a.x;
          const relZ = b.z - a.z;
          const forwardDot = relX * dirX + relZ * dirZ;
          const lateralDist = Math.abs(relX * leftX + relZ * leftZ);
          if (forwardDot > 0 && forwardDot < a.halfLen + b.halfLen + 5.5 && lateralDist < 2.2) {
            targetSpeed = Math.min(targetSpeed, forwardDot < a.halfLen + b.halfLen + 2 ? 0 : b.speed * 0.7);
          }
        }
      }

      // Smooth accel / brake
      a.speed += (targetSpeed - a.speed) * Math.min(1, dt * 4.5);
      a.progress += (a.speed * dt) / segLen;

      // Choose next connected edge smoothly at intersection (prefer continuing straight or turning, avoid U-turns!)
      if (a.progress >= 1) {
        const prevFrom = a.fromId;
        a.fromId = a.toId;
        const choices = (this.graph.adj.get(a.fromId) ?? []).filter((e) => e.toId !== prevFrom);
        const pick = choices.length > 0 ? choices[Math.floor(Math.random() * choices.length)] : (this.graph.adj.get(a.fromId) ?? [])[0];
        if (pick) a.toId = pick.toId;
        a.progress = 0;
      }

      const cx = nA.x + dx * a.progress + leftX * a.laneOffset;
      const cz = nA.z + dz * a.progress + leftZ * a.laneOffset;
      const sample = sampleCityHeight(this.spec.id, cx, cz);
      a.x = cx;
      a.y = Math.max(0, sample.height);
      a.z = cz;
      a.yaw = Math.atan2(dirX, dirZ);

      a.mesh.position.set(a.x, a.y, a.z);
      a.mesh.rotation.y = wrapAngle(a.yaw);

      // Player collision & high-speed near-miss detection!
      if (!playerProtected && distPlayer < a.halfLen + 5.2 && Math.abs(player.y - a.y) < 2.4) {
        // Transform player relative to vehicle heading
        const px = player.x - a.x;
        const pz = player.z - a.z;
        const hitR = Math.max(a.halfWid, a.halfLen * 0.78) + 0.65;
        const dist = Math.hypot(px, pz);

        if (dist < hitR && dist > 0.001) {
          const nx = px / dist;
          const nz = pz / dist;
          const push = hitR - dist;
          const preVX = player.vx;
          const preVZ = player.vz;
          const vehVx = Math.sin(a.yaw) * a.speed;
          const vehVz = Math.cos(a.yaw) * a.speed;
          const relVn = (preVX - vehVx) * nx + (preVZ - vehVz) * nz;
          const impactSpeed = Math.max(player.speed * 0.72, -relVn);

          player.x += nx * push;
          player.z += nz * push;
          const vn = player.vx * nx + player.vz * nz;
          if (vn < 0) {
            player.vx -= 1.38 * vn * nx;
            player.vz -= 1.38 * vn * nz;
          } else {
            player.vx += nx * 4;
            player.vz += nz * 4;
          }
          a.speed *= 0.3;
          if (a.hitCooldown <= 0) {
            a.hitCooldown = 0.7;
            const strength = clamp(impactSpeed / 18, 0.35, 1);
            events.collisionStrength = Math.max(events.collisionStrength, strength);
            if (impactSpeed > events.collisionSpeed) {
              events.collisionSpeed = impactSpeed;
              events.collisionKind = a.kind;
              events.collisionNormalX = nx;
              events.collisionNormalZ = nz;
              events.preImpactVX = preVX;
              events.preImpactVZ = preVZ;
            }
          }
        } else if (
          dist < hitR + 2.35 &&
          player.speed > 13 &&
          a.nearMissCooldown <= 0 &&
          a.hitCooldown <= 0
        ) {
          a.nearMissCooldown = 3.2;
          events.nearMiss = true;
        }
      }

      // Check AI rival scooter hits against city traffic (so AI riders can crash & recover too!)
      if (aiRiders.length > 0 && a.hitCooldown <= 0) {
        const hitR = Math.max(a.halfWid, a.halfLen * 0.72) + 0.55;
        for (let rIdx = 0; rIdx < aiRiders.length; rIdx++) {
          const r = aiRiders[rIdx];
          if (r.crashing || Math.abs(r.y - a.y) > 2.2) continue;
          const rx = r.x - a.x;
          const rz = r.z - a.z;
          const d = Math.hypot(rx, rz);
          if (d < hitR && d > 0.001 && r.speed > 10.5) {
            a.hitCooldown = 1.4;
            events.aiHits.push({
              riderId: r.id,
              kind: a.kind,
              impactSpeed: r.speed,
              normalX: rx / d,
              normalZ: rz / d,
            });
            break;
          }
        }
      }
    }

    return events;
  }
}

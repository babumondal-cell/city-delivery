import * as THREE from "three";
import { CHARACTER_MAP, CharacterId } from "@/data/characters";
import { DEFAULT_SCOOTER_PALETTE } from "@/data/scooterConfig";
import { CitySpec } from "@/data/cities/types";
import { sampleCityHeight } from "@/data/cities/allPlayableSpecs";
import { CityGraph, findNearestNode, findRoute } from "@/systems/city/cityNavigation";
import { CrashTriggerOptions, RiderCrashController } from "@/systems/crash/RiderCrashSystem";
import { AABBCollider } from "@/utils/collision";
import { ProceduralTexturePack } from "@/components/environment/proceduralTextures";
import { buildScooterRig, ScooterRig } from "@/components/player/scooterModel";
import { buildCharacterRig, RiderRig } from "@/components/player/riderModel";
import { ScooterState } from "@/systems/vehicle/scooterPhysics";
import { clamp, dampAngle } from "@/utils/math";
import { ResourceTracker } from "@/utils/textures";

export interface AIRider {
  id: string;
  name: string;
  color: string;
  charId: CharacterId;
  scooter: ScooterRig;
  rider: RiderRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  maxSpeed: number;
  aggressiveness: number;
  route: Array<{ x: number; z: number }>;
  routeRefreshTimer: number;
  wheelAngle: number;
  overtakeCooldown: number;
  hitCooldown: number;
  /** True if player was behind this rider recently (used for overtake detection!) */
  playerWasBehind: boolean;
  /** Independent crash / ejection / recovery state machine for this AI rival */
  crash: RiderCrashController;
  crashing: boolean;
}

export interface RacerAIEvents {
  overtook: boolean;
  bumpedRiderId: string | null;
  bumpedImpactSpeed: number;
  bumpedNormalX: number;
  bumpedNormalZ: number;
  bumpedPreVX: number;
  bumpedPreVZ: number;
  rivalOvertookId: string | null;
  ejectedRiderIds: string[];
}

const AI_ROSTER: Array<{ id: string; charId: CharacterId; color: string; maxSpeed: number; aggro: number }> = [
  { id: "ai_bhaijaan", charId: "bhaijaan_action", color: "#1e293b", maxSpeed: 19.5, aggro: 0.9 },
  { id: "ai_officer", charId: "singham_stare", color: "#475569", maxSpeed: 18.0, aggro: 0.72 },
  { id: "ai_neta", charId: "neta_chacha", color: "#ff9f1c", maxSpeed: 16.5, aggro: 0.55 },
  { id: "ai_baba", charId: "baba_bulldozer", color: "#facc15", maxSpeed: 17.4, aggro: 0.78 },
  { id: "ai_didi", charId: "didi_hawa", color: "#16a34a", maxSpeed: 18.8, aggro: 0.85 },
  { id: "ai_pinky", charId: "pinky_turbo", color: "#ec4899", maxSpeed: 20.2, aggro: 0.82 },
];

/**
 * 6 Competitive AI Delivery Riders racing across the real Kolkata road network
 * using the actual customizable 3D scooter & articulated character rigs!
 */
export class RacerAISystem {
  readonly group = new THREE.Group();
  readonly riders: AIRider[] = [];
  private graph: CityGraph;
  private spec: CitySpec;
  private gripL = new THREE.Vector3();
  private gripR = new THREE.Vector3();
  private gripLLocal = new THREE.Vector3();
  private gripRLocal = new THREE.Vector3();

  constructor(
    spec: CitySpec,
    graph: CityGraph,
    textures: ProceduralTexturePack,
    tracker: ResourceTracker
  ) {
    this.spec = spec;
    this.graph = graph;
    const baseSpawn = spec.spawn;
    const spawns: Array<[number, number]> = [
      [baseSpawn.x - 4.5, baseSpawn.z + 12],
      [baseSpawn.x + 4.5, baseSpawn.z + 24],
      [baseSpawn.x - 3.5, baseSpawn.z + 48],
      [spec.nodes[Math.min(2, spec.nodes.length - 1)]?.x ?? 45, spec.nodes[Math.min(2, spec.nodes.length - 1)]?.z ?? 0],
      [spec.nodes[Math.min(7, spec.nodes.length - 1)]?.x ?? -45, spec.nodes[Math.min(7, spec.nodes.length - 1)]?.z ?? 45],
      [spec.nodes[Math.min(12, spec.nodes.length - 1)]?.x ?? 90, spec.nodes[Math.min(12, spec.nodes.length - 1)]?.z ?? -45],
    ];

    AI_ROSTER.forEach((def, idx) => {
      const spec = CHARACTER_MAP[def.charId];
      const scooter = buildScooterRig(DEFAULT_SCOOTER_PALETTE, textures, tracker);
      scooter.setColors(def.color, "#fff8eb", "#ffd166");
      const rider = buildCharacterRig(spec, { ...spec.defaults, scooterColor: def.color }, tracker);
      scooter.riderMount.add(rider.root);
      this.group.add(scooter.root);

      const [sx, sz] = spawns[idx];
      this.riders.push({
        id: def.id,
        name: spec.name,
        color: def.color,
        charId: def.charId,
        scooter,
        rider,
        x: sx,
        y: 0,
        z: sz,
        yaw: 0,
        speed: 12,
        maxSpeed: def.maxSpeed,
        aggressiveness: def.aggro,
        route: [],
        routeRefreshTimer: idx * 0.25,
        wheelAngle: 0,
        overtakeCooldown: 0,
        hitCooldown: 0,
        playerWasBehind: false,
        crash: new RiderCrashController(),
        crashing: false,
      });
    });
  }

  /** Ejects a specific AI competitor off their scooter into ragdoll recovery! */
  ejectRider(
    riderId: string,
    kind: CrashTriggerOptions["kind"],
    impactSpeed: number,
    normalX: number,
    normalZ: number
  ): boolean {
    const r = this.riders.find((x) => x.id === riderId);
    if (!r || !r.crash.canEject) return false;
    const vx = Math.sin(r.yaw) * r.speed;
    const vz = Math.cos(r.yaw) * r.speed;
    const ok = r.crash.triggerEjection(
      {
        scooterX: r.x,
        scooterY: r.y,
        scooterZ: r.z,
        scooterYaw: r.yaw,
        velX: vx,
        velZ: vz,
        impactNormalX: normalX,
        impactNormalZ: normalZ,
        impactSpeed,
        kind,
      },
      this.group,
      r.scooter,
      r.rider.root,
      r.rider
    );
    if (ok) {
      r.crashing = true;
      r.speed = 0;
    }
    return ok;
  }

  forceRecoverAll(): void {
    this.riders.forEach((r) => {
      r.crash.forceRemount();
      r.crashing = false;
    });
  }

  update(
    dt: number,
    elapsed: number,
    player: ScooterState,
    parcelTarget: { x: number; z: number },
    colliders: AABBCollider[] = [],
    playerCrashing = false
  ): RacerAIEvents {
    const events: RacerAIEvents = {
      overtook: false,
      bumpedRiderId: null,
      bumpedImpactSpeed: 0,
      bumpedNormalX: 0,
      bumpedNormalZ: 0,
      bumpedPreVX: 0,
      bumpedPreVZ: 0,
      rivalOvertookId: null,
      ejectedRiderIds: [],
    };

    for (let i = 0; i < this.riders.length; i++) {
      const r = this.riders[i];
      r.routeRefreshTimer -= dt;
      r.overtakeCooldown = Math.max(0, r.overtakeCooldown - dt);
      r.hitCooldown = Math.max(0, r.hitCooldown - dt);

      // Update active AI ejection / ragdoll / walk-back / remount recovery!
      if (r.crash.isActive) {
        const res = r.crash.update(dt, elapsed + i, colliders, (x, z) =>
          sampleCityHeight(this.spec.id, x, z)
        );
        r.x = res.scooterX;
        r.y = res.scooterY;
        r.z = res.scooterZ;
        r.yaw = res.scooterYaw;
        r.crashing = res.controlsLocked;
        if (res.justFinished) {
          r.speed = 6;
          r.routeRefreshTimer = 0;
        }
        continue;
      }
      // Keep ticking immunity timer while riding so rivals can crash again later!
      r.crash.update(dt, elapsed + i, colliders, (x, z) =>
        sampleCityHeight(this.spec.id, x, z)
      );
      r.crashing = false;

      // Recompute shortest road route toward the active parcel/destination periodically
      if (r.routeRefreshTimer <= 0 || r.route.length === 0) {
        r.routeRefreshTimer = 2.4 + (i % 3) * 0.4;
        const start = findNearestNode(this.graph, r.x, r.z);
        const goal = findNearestNode(this.graph, parcelTarget.x, parcelTarget.z);
        if (start && goal) {
          const nodes = findRoute(this.graph, start.id, goal.id);
          // Slight random lane offset so riders race side-by-side instead of forming a single line!
          const laneSign = i % 2 === 0 ? 1 : -1;
          r.route = nodes.map((n) => ({
            x: n.x + laneSign * (2.6 + (i % 3) * 1.1),
            z: n.z + laneSign * (1.8 + (i % 2) * 1.0),
          }));
          // Append exact parcel target at end so AI actually grabs/delivers!
          r.route.push({ x: parcelTarget.x, z: parcelTarget.z });
        }
      }

      const wp = r.route[0];
      if (wp) {
        const dx = wp.x - r.x;
        const dz = wp.z - r.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 10 && r.route.length > 1) {
          r.route.shift();
        }
        const desiredYaw = Math.atan2(dx, dz);
        r.yaw = dampAngle(r.yaw, desiredYaw, 4.2, dt);
      }

      r.speed += (r.maxSpeed - r.speed) * Math.min(1, dt * 1.8);
      const fx = Math.sin(r.yaw);
      const fz = Math.cos(r.yaw);
      r.x += fx * r.speed * dt;
      r.z += fz * r.speed * dt;

      const ground = sampleCityHeight(this.spec.id, r.x, r.z);
      r.y = ground.surface === "water" ? 0 : ground.height;
      r.wheelAngle += (r.speed / 0.275) * dt;

      // Sync 3D scooter & articulated rider (skip expensive arm IK for very distant riders!)
      r.scooter.root.position.set(r.x, r.y, r.z);
      r.scooter.root.rotation.y = r.yaw;
      r.scooter.frontWheelSpin.rotation.x = r.wheelAngle;
      r.scooter.rearWheelSpin.rotation.x = r.wheelAngle;

      const distToPlayer = Math.hypot(player.x - r.x, player.z - r.z);
      if (distToPlayer < 130) {
        r.scooter.bodyPivot.updateMatrixWorld(true);
        r.scooter.leftGripAnchor.getWorldPosition(this.gripL);
        r.scooter.rightGripAnchor.getWorldPosition(this.gripR);
        this.gripLLocal.copy(this.gripL);
        this.gripRLocal.copy(this.gripR);
        r.scooter.bodyPivot.worldToLocal(this.gripLLocal);
        r.scooter.bodyPivot.worldToLocal(this.gripRLocal);
        r.rider.updatePose({
          steerRatio: 0,
          speedRatio: clamp(r.speed / 24, 0, 1),
          isDrifting: false,
          accelInput: 1,
          brakeInput: false,
          bumpOffset: 0,
          time: elapsed + i,
          actionTimer: 0,
          leftGripInBody: this.gripLLocal,
          rightGripInBody: this.gripRLocal,
        });
      }

      // Player & rival overtaking detection
      if (distToPlayer < 16) {
        const relX = player.x - r.x;
        const relZ = player.z - r.z;
        const along = relX * fx + relZ * fz; // + when player is ahead of AI rider
        if (along < -2.2) {
          if (!r.playerWasBehind && r.speed > player.speed + 2 && r.overtakeCooldown <= 0) {
            r.overtakeCooldown = 9.0;
            events.rivalOvertookId = r.id;
          }
          r.playerWasBehind = true;
        } else if (along > 3.2 && r.playerWasBehind && player.speed > r.speed + 2 && r.overtakeCooldown <= 0) {
          r.playerWasBehind = false;
          r.overtakeCooldown = 6.0;
          events.overtook = true;
        }
      } else {
        r.playerWasBehind = false;
      }

      // Solid bump / parcel-steal / high-speed rider ejection collision!
      if (!playerCrashing && distToPlayer < 1.55 && distToPlayer > 0.001) {
        const nx = (player.x - r.x) / distToPlayer;
        const nz = (player.z - r.z) / distToPlayer;
        const overlap = 1.55 - distToPlayer;
        const preVX = player.vx;
        const preVZ = player.vz;
        const relImpact = Math.hypot(preVX - fx * r.speed, preVZ - fz * r.speed);
        player.x += nx * overlap * 0.55;
        player.z += nz * overlap * 0.55;
        r.x -= nx * overlap * 0.45;
        r.z -= nz * overlap * 0.45;
        if (r.hitCooldown <= 0) {
          r.hitCooldown = 0.9;
          events.bumpedRiderId = r.id;
          if (relImpact > events.bumpedImpactSpeed) {
            events.bumpedImpactSpeed = relImpact;
            events.bumpedNormalX = nx;
            events.bumpedNormalZ = nz;
            events.bumpedPreVX = preVX;
            events.bumpedPreVZ = preVZ;
          }
          // High-speed scooter-to-scooter collision ejects the AI rival too!
          if (relImpact >= 11.5) {
            if (this.ejectRider(r.id, "rider", relImpact, -nx, -nz)) {
              events.ejectedRiderIds.push(r.id);
            }
          }
        }
      }
    }

    return events;
  }
}

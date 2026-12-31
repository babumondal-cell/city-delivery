import * as THREE from "three";
import { CityLandmark } from "@/data/cities/types";
import { ResourceTracker } from "@/utils/textures";

export interface ParcelEvents {
  pickedUpBy: "player" | string | null;
  stolenFrom: "player" | string | null;
  stolenBy: "player" | string | null;
  deliveredBy: "player" | string | null;
  droppedBy: "player" | string | null;
  cupWon: boolean;
  cupLost: boolean;
}

export interface ParcelSnapshot {
  holder: "none" | "player" | string;
  holderName: string;
  pickupLandmark: CityLandmark;
  dropLandmark: CityLandmark;
  playerDeliveries: number;
  targetDeliveries: number;
  distanceToGoalM: number;
}

/**
 * Open-World Parcel Rush system:
 * - Spawns a glowing golden delivery parcel at Kolkata landmarks.
 * - Picking up transfers it cleanly onto the holder's scooter.
 * - Bumping the parcel holder STEALS the parcel (firing `parcel_stolen` Hindi MP3!).
 * - Delivering awards +150 Coins (3 deliveries wins the cup & fires `winning` Hindi MP3!).
 */
export class ParcelSystem {
  readonly group = new THREE.Group();
  private landmarks: CityLandmark[];
  private pickupIdx = 0;
  private dropIdx = 1;
  private holder: "none" | "player" | string = "none";
  private playerDeliveries = 0;
  private aiDeliveries = 0;
  private targetDeliveries = 3;
  private stealCooldown = 0;
  /** When dropped mid-road during a crash, overrides pickup landmark coordinates until picked up */
  private droppedPos: { x: number; z: number } | null = null;
  private pickupBlockTimer = 0;
  private lastDropperId: string | null = null;

  private parcelMesh: THREE.Group;
  private dropBeacon: THREE.Group;
  private waypointBeam: THREE.Mesh;

  constructor(landmarks: CityLandmark[], tracker: ResourceTracker) {
    this.landmarks = landmarks;

    // Floating golden parcel crate
    this.parcelMesh = new THREE.Group();
    const box = new THREE.Mesh(
      tracker.trackGeometry(new THREE.BoxGeometry(1.75, 1.55, 1.75)),
      tracker.trackMaterial(
        new THREE.MeshStandardMaterial({
          color: "#ff9f1c",
          emissive: "#ff8c00",
          emissiveIntensity: 0.45,
          roughness: 0.25,
        })
      )
    );
    box.castShadow = true;
    this.parcelMesh.add(box);

    const ribbon = new THREE.Mesh(
      tracker.trackGeometry(new THREE.BoxGeometry(1.85, 0.32, 1.85)),
      tracker.trackMaterial(new THREE.MeshBasicMaterial({ color: "#e53935" }))
    );
    this.parcelMesh.add(ribbon);

    const beam = new THREE.Mesh(
      tracker.trackGeometry(new THREE.CylinderGeometry(0.45, 1.6, 26, 12, 1, true)),
      tracker.trackMaterial(
        new THREE.MeshBasicMaterial({
          color: "#ffd166",
          transparent: true,
          opacity: 0.26,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    beam.position.y = 13;
    this.parcelMesh.add(beam);
    this.group.add(this.parcelMesh);

    // Delivery Destination glowing ring beacon
    this.dropBeacon = new THREE.Group();
    const ring = new THREE.Mesh(
      tracker.trackGeometry(new THREE.TorusGeometry(4.4, 0.35, 10, 32)),
      tracker.trackMaterial(new THREE.MeshBasicMaterial({ color: "#22c55e" }))
    );
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = 0.25;
    this.dropBeacon.add(ring);

    const dropCol = new THREE.Mesh(
      tracker.trackGeometry(new THREE.CylinderGeometry(1.1, 3.8, 34, 16, 1, true)),
      tracker.trackMaterial(
        new THREE.MeshBasicMaterial({
          color: "#22c55e",
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    dropCol.position.y = 17;
    this.dropBeacon.add(dropCol);
    this.group.add(this.dropBeacon);

    // Optional manual GPS waypoint beam (separate from parcel)
    this.waypointBeam = new THREE.Mesh(
      tracker.trackGeometry(new THREE.CylinderGeometry(0.7, 2.2, 48, 12, 1, true)),
      tracker.trackMaterial(
        new THREE.MeshBasicMaterial({
          color: "#38bdf8",
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    this.waypointBeam.visible = false;
    this.group.add(this.waypointBeam);

    // Start first parcel right near Park Street / Esplanade so player sees it fast!
    this.pickupIdx = Math.max(0, landmarks.findIndex((l) => l.id === "esplanade"));
    this.dropIdx = Math.max(1, landmarks.findIndex((l) => l.id === "howrah_bridge"));
  }

  get currentTarget(): { x: number; z: number } {
    if (this.holder === "none") {
      if (this.droppedPos) return this.droppedPos;
      const lm = this.landmarks[this.pickupIdx];
      return { x: lm.dropX, z: lm.dropZ };
    }
    const lm = this.landmarks[this.dropIdx];
    return { x: lm.dropX, z: lm.dropZ };
  }

  get currentHolder(): "none" | "player" | string {
    return this.holder;
  }

  /** Drops the active parcel onto the road during a crash so anyone can collect/steal it! */
  dropFromCrash(who: "player" | string, x: number, z: number): boolean {
    if (this.holder !== who) return false;
    this.holder = "none";
    this.droppedPos = { x, z };
    this.pickupBlockTimer = 1.6;
    this.lastDropperId = who;
    this.parcelMesh.scale.setScalar(1);
    this.parcelMesh.position.set(x, 1.85, z);
    return true;
  }

  get parcelPosition(): { x: number; z: number } {
    return { x: this.parcelMesh.position.x, z: this.parcelMesh.position.z };
  }

  setWaypoint(lm: CityLandmark | null): void {
    if (!lm) {
      this.waypointBeam.visible = false;
      return;
    }
    this.waypointBeam.position.set(lm.dropX, 24, lm.dropZ);
    this.waypointBeam.visible = true;
  }

  private rollNextPair(): void {
    this.pickupIdx = Math.floor(Math.random() * this.landmarks.length);
    this.dropIdx = (this.pickupIdx + 1 + Math.floor(Math.random() * (this.landmarks.length - 1))) % this.landmarks.length;
    this.holder = "none";
    this.droppedPos = null;
    this.lastDropperId = null;
  }

  update(
    dt: number,
    elapsed: number,
    playerPos: { x: number; y: number; z: number },
    riders: Array<{ id: string; name: string; x: number; y: number; z: number; crashing?: boolean }>,
    bumpedRiderId: string | null,
    playerCrashing = false
  ): { events: ParcelEvents; snapshot: ParcelSnapshot } {
    this.stealCooldown = Math.max(0, this.stealCooldown - dt);
    this.pickupBlockTimer = Math.max(0, this.pickupBlockTimer - dt);
    const events: ParcelEvents = {
      pickedUpBy: null,
      stolenFrom: null,
      stolenBy: null,
      deliveredBy: null,
      droppedBy: null,
      cupWon: false,
      cupLost: false,
    };

    const pickupLm = this.landmarks[this.pickupIdx];
    const dropLm = this.landmarks[this.dropIdx];

    if (this.holder === "none") {
      const px = this.droppedPos ? this.droppedPos.x : pickupLm.dropX;
      const pz = this.droppedPos ? this.droppedPos.z : pickupLm.dropZ;
      this.parcelMesh.visible = true;
      this.dropBeacon.visible = false;
      this.parcelMesh.position.set(px, 1.85 + Math.sin(elapsed * 3.4) * 0.45, pz);
      this.parcelMesh.rotation.y = elapsed * 1.4;

      const playerBlocked = playerCrashing || (this.pickupBlockTimer > 0 && this.lastDropperId === "player");
      if (!playerBlocked && Math.hypot(playerPos.x - px, playerPos.z - pz) < 5.2) {
        this.holder = "player";
        this.droppedPos = null;
        this.lastDropperId = null;
        events.pickedUpBy = "player";
      } else {
        for (const r of riders) {
          if (r.crashing) continue;
          if (this.pickupBlockTimer > 0 && this.lastDropperId === r.id) continue;
          if (Math.hypot(r.x - px, r.z - pz) < 5.5) {
            this.holder = r.id;
            this.droppedPos = null;
            this.lastDropperId = null;
            events.pickedUpBy = r.id;
            break;
          }
        }
      }
    } else {
      this.dropBeacon.visible = true;
      this.dropBeacon.position.set(dropLm.dropX, 0.1, dropLm.dropZ);
      this.dropBeacon.rotation.y = elapsed * 0.9;

      // Float compact golden parcel marker cleanly above the active holder!
      if (this.holder === "player") {
        this.parcelMesh.position.set(playerPos.x, playerPos.y + 3.0 + Math.sin(elapsed * 5) * 0.15, playerPos.z);
        this.parcelMesh.scale.setScalar(0.58);
        this.parcelMesh.rotation.y = elapsed * 2.2;

        // Check if AI stole from player!
        if (bumpedRiderId && this.stealCooldown <= 0) {
          this.stealCooldown = 2.6;
          this.holder = bumpedRiderId;
          events.stolenFrom = "player";
          events.stolenBy = bumpedRiderId;
        } else if (Math.hypot(playerPos.x - dropLm.dropX, playerPos.z - dropLm.dropZ) < 6.4) {
          events.deliveredBy = "player";
          this.playerDeliveries++;
          if (this.playerDeliveries % this.targetDeliveries === 0) {
            events.cupWon = true;
          }
          this.parcelMesh.scale.setScalar(1);
          this.rollNextPair();
        }
      } else {
        const ai = riders.find((r) => r.id === this.holder);
        if (!ai) {
          this.holder = "none";
        } else {
          this.parcelMesh.position.set(ai.x, ai.y + 3.0 + Math.sin(elapsed * 5) * 0.15, ai.z);
          this.parcelMesh.scale.setScalar(0.58);
          this.parcelMesh.rotation.y = elapsed * 2.2;

          // Check if player steals from AI!
          if (bumpedRiderId === ai.id && this.stealCooldown <= 0) {
            this.stealCooldown = 2.6;
            events.stolenFrom = ai.id;
            events.stolenBy = "player";
            this.holder = "player";
          } else if (Math.hypot(ai.x - dropLm.dropX, ai.z - dropLm.dropZ) < 6.2) {
            events.deliveredBy = ai.id;
            this.aiDeliveries++;
            if (this.aiDeliveries % this.targetDeliveries === 0) {
              events.cupLost = true;
            }
            this.parcelMesh.scale.setScalar(1);
            this.rollNextPair();
          }
        }
      }
    }

    const holderName =
      this.holder === "none"
        ? "Unclaimed"
        : this.holder === "player"
        ? "You!"
        : riders.find((r) => r.id === this.holder)?.name ?? "Rival";

    const goal = this.currentTarget;
    return {
      events,
      snapshot: {
        holder: this.holder,
        holderName,
        pickupLandmark: this.landmarks[this.pickupIdx],
        dropLandmark: this.landmarks[this.dropIdx],
        playerDeliveries: this.playerDeliveries,
        targetDeliveries: this.targetDeliveries,
        distanceToGoalM: Math.round(Math.hypot(playerPos.x - goal.x, playerPos.z - goal.z)),
      },
    };
  }
}

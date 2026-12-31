import * as THREE from "three";
import { DEFAULT_SCOOTER_PALETTE, SCOOTER_PHYSICS } from "@/data/scooterConfig";
import { CHARACTER_MAP, SCOOTER_MODEL_MAP } from "@/data/characters";
import { DialogueEventId, SoundEffectId } from "@/data/audio/dialogueDefinitions";
import { VoicePackId } from "@/data/audio/voicePacks";
import { buildInitialColliders, sampleGround } from "@/data/testArenaConfig";
import { createProceduralTextures } from "@/components/environment/proceduralTextures";
import { buildTestArena, TestArenaHandle } from "@/components/environment/testArena";
import { buildScooterRig, ScooterRig } from "@/components/player/scooterModel";
import { buildCharacterRig, RiderRig } from "@/components/player/riderModel";
import { ScooterParticleEffects } from "@/components/player/particleEffects";
import { ChaseCameraController } from "@/systems/camera/chaseCamera";
import { InputManager, TouchInputState } from "@/systems/input/inputManager";
import { AudioManager } from "@/systems/audio/AudioManager";
import { DialogueController, SubtitlePayload } from "@/systems/audio/DialogueController";
import { ScooterAudio } from "@/systems/audio/scooterAudio";
import {
  createInitialScooterState,
  resetScooterState,
  ScooterState,
  stepScooterPhysics,
  VehicleStatModifiers,
} from "@/systems/vehicle/scooterPhysics";
import { getEffectiveCustomization, useGameStore } from "@/store/gameStore";
import { loadCustomModel } from "@/utils/assetStorage";
import { LoadedCustomModel, parseAndInspectModel } from "@/utils/uploadValidator";
import { ResourceTracker } from "@/utils/textures";
import { clamp } from "@/utils/math";

export interface HudSnapshot {
  speedKmh: number;
  speedRatio: number;
  isDrifting: boolean;
  driftTier: 0 | 1 | 2;
  driftProgress: number; // 0..1
  isBoosting: boolean;
  isReversing: boolean;
  isBraking: boolean;
  grounded: boolean;
  surface: ScooterState["surface"];
  actionActive: boolean;
  fps: number;
}

export interface AudioSystemStatus {
  unlocked: boolean;
  installedFiles: number;
  installedMusicTracks: number;
  voiceSource: string;
  speechVoiceName: string | null;
  hasIndianSpeechVoice: boolean;
}

const FIXED_DT = 1 / 60;

/**
 * Self-contained Three.js game runtime for City Delivery Rush.
 * Decouples the 60fps loop completely from React re-renders and routes all
 * gameplay audio events through AudioManager + DialogueController.
 */
export class CityDeliveryEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private tracker = new ResourceTracker();

  private arena: TestArenaHandle;
  private scooter: ScooterRig;
  private rider: RiderRig | null = null;
  private riderTracker = new ResourceTracker();
  private customModelRef: LoadedCustomModel | null = null;
  private activeLoadoutKey = "";
  private loadoutLoadToken = 0;
  private particles: ScooterParticleEffects;
  private cameraCtrl = new ChaseCameraController();

  readonly audioManager = new AudioManager();
  readonly dialogue: DialogueController;
  private scooterAudio: ScooterAudio;
  private input: InputManager;

  private colliders = buildInitialColliders();
  private state = createInitialScooterState();
  private wasGrounded = true;
  private wasDrifting = false;
  private driftPeakTier: 0 | 1 | 2 = 0;

  private rafId: number | null = null;
  private lastTime = 0;
  private accumulator = 0;
  private elapsed = 0;
  private lastHudPush = 0;
  private frameCounter = 0;
  private fpsTimer = 0;
  private currentFps = 60;
  private smokeTimer = 0;
  private skidTimer = 0;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onAudioStatus?: (status: AudioSystemStatus) => void;

  // Scratch vectors reused every frame (zero GC pressure)
  private exhaustPos = new THREE.Vector3();
  private tirePos = new THREE.Vector3();
  private leftGripWorld = new THREE.Vector3();
  private rightGripWorld = new THREE.Vector3();
  private leftGripLocal = new THREE.Vector3();
  private rightGripLocal = new THREE.Vector3();

  private resizeObserver: ResizeObserver;
  private unsubStore: () => void;
  private unsubAudioStatus: () => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onSubtitle?: (payload: SubtitlePayload | null) => void,
    onAudioStatus?: (status: AudioSystemStatus) => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onAudioStatus = onAudioStatus;

    // Initialize centralized audio system
    this.dialogue = new DialogueController(this.audioManager, onSubtitle);
    this.scooterAudio = new ScooterAudio(this.audioManager);

    // Hydrate saved preferences from store
    const s = useGameStore.getState();
    this.audioManager.updateSettings({
      audioEnabled: s.audioEnabled,
      voiceEnabled: s.voiceEnabled,
      muted: s.muted,
      masterVolume: s.masterVolume,
      dialogueVolume: s.dialogueVolume,
      sfxVolume: s.sfxVolume,
      musicVolume: s.musicVolume,
    });
    this.dialogue.configure({
      packId: s.voicePackId,
      useSpeechFallback: s.useSpeechFallback,
      subtitlesEnabled: s.subtitlesEnabled,
    });
    void this.audioManager.loadManifest().then(() => {
      this.dialogue.preloadInitial();
      this.pushAudioStatus();
    });
    this.unsubAudioStatus = this.audioManager.onStatusChange(() => this.pushAudioStatus());

    // Renderer tuned for bright crisp low-poly arcade look & strong mobile FPS
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.renderer.domElement.style.touchAction = "none";
    container.appendChild(this.renderer.domElement);

    // Scene + soft sunny atmospheric distance fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#6bc5ff");
    this.scene.fog = new THREE.Fog("#dbeeff", 95, 225);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(54, w / h, 0.25, 340);
    this.renderer.setSize(w, h, false);

    // Sunny hemisphere fill + crisp warm directional sun shadow following player
    const hemi = new THREE.HemisphereLight("#8ed1ff", "#d4a373", 1.15);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight("#fff5dc", 2.15);
    this.sunLight.position.set(28, 42, 34);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 140;
    const shadowHalf = 44;
    this.sunLight.shadow.camera.left = -shadowHalf;
    this.sunLight.shadow.camera.right = shadowHalf;
    this.sunLight.shadow.camera.top = shadowHalf;
    this.sunLight.shadow.camera.bottom = -shadowHalf;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Procedural canvas textures & world
    const textures = createProceduralTextures(this.tracker);
    this.arena = buildTestArena(textures, this.tracker);
    this.scene.add(this.arena.group);

    // Player Scooter & Active Customizable Rider
    this.scooter = buildScooterRig(DEFAULT_SCOOTER_PALETTE, textures, this.tracker);
    this.scene.add(this.scooter.root);
    this.applyActiveLoadout();

    // Pooled VFX particles + drift skid marks
    this.particles = new ScooterParticleEffects(textures, this.tracker);
    this.scene.add(this.particles.group);

    // Input wiring
    this.input = new InputManager(
      {
        onFirstInteraction: () => this.unlockAudio(),
        onCameraPreset: () => useGameStore.getState().cycleCameraPreset(),
        onReset: () => this.resetVehicle(),
        onStartFromMenu: () => this.startGame(),
        onWheelZoom: (delta) => useGameStore.getState().nudgeCameraDistance(delta),
        onOrbitDrag: (dx, dy) => this.cameraCtrl.addOrbitDelta(dx, dy),
      },
      () => useGameStore.getState().mode === "menu",
      () => useGameStore.getState().showGarage || useGameStore.getState().showAudioSettings
    );
    this.input.attach(this.renderer.domElement);

    // Sync Zustand audio settings into AudioManager & DialogueController
    this.unsubStore = useGameStore.subscribe((state, prev) => {
      if (
        state.audioEnabled !== prev.audioEnabled ||
        state.voiceEnabled !== prev.voiceEnabled ||
        state.muted !== prev.muted ||
        state.masterVolume !== prev.masterVolume ||
        state.dialogueVolume !== prev.dialogueVolume ||
        state.sfxVolume !== prev.sfxVolume ||
        state.musicVolume !== prev.musicVolume
      ) {
        this.audioManager.updateSettings({
          audioEnabled: state.audioEnabled,
          voiceEnabled: state.voiceEnabled,
          muted: state.muted,
          masterVolume: state.masterVolume,
          dialogueVolume: state.dialogueVolume,
          sfxVolume: state.sfxVolume,
          musicVolume: state.musicVolume,
        });
      }

      if (
        state.voicePackId !== prev.voicePackId ||
        state.useSpeechFallback !== prev.useSpeechFallback ||
        state.subtitlesEnabled !== prev.subtitlesEnabled
      ) {
        this.dialogue.configure({
          packId: state.voicePackId,
          useSpeechFallback: state.useSpeechFallback,
          subtitlesEnabled: state.subtitlesEnabled,
        });
      }

      if (
        state.selectedCharacterId !== prev.selectedCharacterId ||
        state.customizations !== prev.customizations ||
        state.customModelRevision !== prev.customModelRevision ||
        state.useCustomModelInRace !== prev.useCustomModelInRace
      ) {
        this.applyActiveLoadout();
      }

      if (state.mode === "playing" && prev.mode === "menu") {
        this.unlockAudio();
      }
    });

    // Responsive container resize
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // Initial visual placement before first frame
    this.syncVisuals(0);
    this.cameraCtrl.update(
      this.camera,
      this.state,
      this.colliders,
      useGameStore.getState().cameraPreset,
      useGameStore.getState().cameraDistance,
      true,
      false,
      FIXED_DT,
      0
    );

    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private clearRiderMount(): void {
    while (this.scooter.riderMount.children.length > 0) {
      this.scooter.riderMount.remove(this.scooter.riderMount.children[0]);
    }
    this.rider = null;
    this.riderTracker.dispose();
    this.riderTracker = new ResourceTracker();
    if (this.customModelRef) {
      this.customModelRef.dispose();
      this.customModelRef = null;
    }
  }

  /**
   * Live-swaps the active player character, outfit cosmetics, scooter paint,
   * or uploaded GLB/GLTF avatar directly inside the running 3D race scene.
   */
  applyActiveLoadout(): void {
    const s = useGameStore.getState();
    const spec = CHARACTER_MAP[s.selectedCharacterId] ?? CHARACTER_MAP.raju_rush;
    const custom = getEffectiveCustomization(spec.id, s.customizations);
    const scooterModel = SCOOTER_MODEL_MAP[custom.scooterModelId] ?? SCOOTER_MODEL_MAP.city_classic;

    // Live scooter paint update (zero rebuild!)
    this.scooter.setColors(custom.scooterColor, scooterModel.accentCream, scooterModel.boxAccent);

    const wantsCustomGlb =
      spec.id === "custom_user" && s.useCustomModelInRace && Boolean(s.customModelMeta);
    const nextKey = `${spec.id}|${JSON.stringify(custom)}|${wantsCustomGlb ? s.customModelRevision : "rig"}`;
    if (nextKey === this.activeLoadoutKey) return;
    this.activeLoadoutKey = nextKey;

    const myToken = ++this.loadoutLoadToken;
    this.clearRiderMount();

    // Build stylized articulated rig immediately so there's never an empty scooter
    this.rider = buildCharacterRig(spec, custom, this.riderTracker);
    this.scooter.riderMount.add(this.rider.root);

    if (wantsCustomGlb) {
      void (async () => {
        const stored = await loadCustomModel();
        if (!stored || myToken !== this.loadoutLoadToken) return;
        try {
          const parsed = await parseAndInspectModel(stored.buffer, stored.filename);
          if (myToken !== this.loadoutLoadToken) {
            parsed.dispose();
            return;
          }
          // Swap in validated uploaded GLB/GLTF scaled naturally onto scooter seat
          this.clearRiderMount();
          this.customModelRef = parsed;
          const sc = parsed.report.recommendedScale * 0.92;
          parsed.scene.scale.setScalar(sc);
          parsed.scene.position.set(0, -0.5, -0.02);
          this.scooter.riderMount.add(parsed.scene);
        } catch {
          // Keep stylized fallback rig cleanly on parse failure
        }
      })();
    }
  }

  private getStatModifiers(): VehicleStatModifiers {
    const s = useGameStore.getState();
    const custom = getEffectiveCustomization(s.selectedCharacterId, s.customizations);
    const model = SCOOTER_MODEL_MAP[custom.scooterModelId] ?? SCOOTER_MODEL_MAP.city_classic;
    const upg = s.upgrades[model.id] ?? { engine: 0, handling: 0, drift: 0 };
    return {
      speedBonus: model.speedBonus + upg.engine * 1.4,
      accelBonus: model.accelBonus + upg.engine * 1.6,
      turnBonus: upg.handling * 0.08,
      driftBonus: model.driftBonus + upg.drift * 0.45,
    };
  }

  private pushAudioStatus(): void {
    this.onAudioStatus?.({
      unlocked: this.audioManager.isUnlocked,
      installedFiles: this.audioManager.installedFileCount,
      installedMusicTracks: this.audioManager.installedMusicCount,
      voiceSource: this.audioManager.voiceSource,
      speechVoiceName: this.dialogue.voice.speechVoiceName,
      hasIndianSpeechVoice: this.dialogue.voice.hasIndianSpeechVoice,
    });
  }

  unlockAudio(): void {
    this.audioManager.unlock();
    this.pushAudioStatus();
  }

  startGame(): void {
    this.unlockAudio();
    const store = useGameStore.getState();
    store.setMode("playing");
    void this.audioManager.playMusic();
    // Play energetic desi race start dialogue + festive dhol hit!
    this.dialogue.triggerEvent("race_start", { force: true });
  }

  /** Exposed for UI audition buttons and future Phase 2-6 gameplay systems */
  triggerDialogueEvent(eventId: DialogueEventId, opts?: { force?: boolean; packId?: VoicePackId }): void {
    this.unlockAudio();
    this.dialogue.triggerEvent(eventId, { force: opts?.force ?? true, packId: opts?.packId });
  }

  previewSfx(id: SoundEffectId): void {
    this.unlockAudio();
    this.dialogue.playSfx(id, 1);
  }

  resetVehicle(): void {
    resetScooterState(this.state);
    this.wasGrounded = true;
    this.wasDrifting = false;
    this.driftPeakTier = 0;
    this.particles.clearSkids();
    for (let i = 0; i < this.arena.cones.length; i++) {
      const c = this.arena.cones[i];
      c.x = c.homeX;
      c.z = c.homeZ;
      c.vx = 0;
      c.vz = 0;
      c.tiltX = 0;
      c.tiltZ = 0;
      c.tiltVX = 0;
      c.tiltVZ = 0;
    }
    const store = useGameStore.getState();
    this.cameraCtrl.snapBehind(this.state, store.cameraPreset, store.cameraDistance);
  }

  setTouchControl(key: keyof TouchInputState, pressed: boolean): void {
    this.input.setTouchControl(key, pressed);
  }

  triggerHorn(): void {
    this.unlockAudio();
    this.input.setTouchControl("action", true);
    setTimeout(() => this.input.setTouchControl("action", false), 60);
  }

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private loop = (now: number) => {
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const frameDt = Math.min(rawDt, 0.05);
    this.elapsed += frameDt;

    // FPS tracking
    this.frameCounter++;
    this.fpsTimer += rawDt;
    if (this.fpsTimer >= 0.4) {
      this.currentFps = Math.round(this.frameCounter / this.fpsTimer);
      this.frameCounter = 0;
      this.fpsTimer = 0;
    }

    const store = useGameStore.getState();
    const isMenu = store.mode === "menu";

    // Fixed-timestep physics accumulator
    this.accumulator += frameDt;
    let frameThrottle = false;
    while (this.accumulator >= FIXED_DT) {
      this.accumulator -= FIXED_DT;

      if (!isMenu && !store.showGarage && !store.showAudioSettings) {
        const input = this.input.getVehicleInput();
        frameThrottle = input.throttle;
        const events = stepScooterPhysics(
          this.state,
          input,
          this.colliders,
          this.arena.cones,
          FIXED_DT,
          this.getStatModifiers()
        );

        // Track drift peak for rewarding exit audio
        if (this.state.isDrifting) {
          this.driftPeakTier = Math.max(this.driftPeakTier, this.state.driftTier) as 0 | 1 | 2;
        }

        if (events.actionTriggered) {
          this.dialogue.triggerEvent("horn_action");
        }
        if (events.boostTriggered) {
          this.dialogue.triggerEvent("acceleration_boost");
          this.cameraCtrl.addShake(0.32);
          this.spawnBoostBurst();
        } else if (this.wasDrifting && !this.state.isDrifting && this.driftPeakTier >= 1) {
          this.dialogue.triggerEvent("drift_release");
        }
        if (this.wasDrifting && !this.state.isDrifting) {
          this.driftPeakTier = 0;
        }

        // Launch air-time reaction when leaving ramp lip at speed!
        if (this.wasGrounded && !this.state.grounded && this.state.vy > 3.0) {
          this.dialogue.triggerEvent("air_time");
        }

        if (events.bumpStrength > 0) {
          this.dialogue.triggerEvent("collision", {
            intensity: events.bumpStrength,
            sfxOnly: events.bumpStrength < 0.28,
          });
          this.cameraCtrl.addShake(events.bumpStrength * 0.55);
          this.spawnImpactSparks(events.bumpStrength);
        }
        if (events.coneBonked) {
          this.dialogue.playSfx("cone_bonk", 0.9);
        }
        if (events.landedStrength > 0.25) {
          this.cameraCtrl.addShake(events.landedStrength * 0.28);
          this.spawnLandingDust();
        }

        this.wasGrounded = this.state.grounded;
        this.wasDrifting = this.state.isDrifting;
      }

      this.arena.update(FIXED_DT, this.elapsed);
      this.particles.update(FIXED_DT);
    }

    // Sync 3D rigs, particles, shadows, audio, camera
    this.syncVisuals(frameDt);
    this.emitContinuousParticles(frameDt, frameThrottle, isMenu);

    const speedRatio = this.state.speed / SCOOTER_PHYSICS.maxSpeed;
    this.scooterAudio.update(
      speedRatio,
      frameThrottle,
      this.state.isDrifting,
      this.state.boostTimer > 0,
      !isMenu
    );

    // Keep shadow frustum centered near scooter for sharp crisp contact shadows everywhere
    this.sunLight.position.set(this.state.x + 28, this.state.y + 44, this.state.z + 32);
    this.sunLight.target.position.set(this.state.x, this.state.y, this.state.z);
    this.sunLight.target.updateMatrixWorld();

    this.cameraCtrl.update(
      this.camera,
      this.state,
      this.colliders,
      store.cameraPreset,
      store.cameraDistance,
      isMenu,
      this.input.isDragging,
      frameDt,
      this.elapsed
    );

    this.renderer.render(this.scene, this.camera);

    // Throttled HUD update (~20 Hz) to keep React ultra light
    if (now - this.lastHudPush > 50) {
      this.lastHudPush = now;
      const chargeNorm = clamp(this.state.driftCharge / SCOOTER_PHYSICS.driftChargeTier2, 0, 1);
      this.onHudUpdate({
        speedKmh: Math.round(Math.abs(this.state.forwardSpeed) * 3.55),
        speedRatio: clamp(speedRatio, 0, 1.35),
        isDrifting: this.state.isDrifting,
        driftTier: this.state.driftTier,
        driftProgress: chargeNorm,
        isBoosting: this.state.boostTimer > 0,
        isReversing: this.state.isReversing,
        isBraking: this.state.isBraking,
        grounded: this.state.grounded,
        surface: this.state.surface,
        actionActive: this.state.actionTimer > 0.05,
        fps: this.currentFps,
      });
    }
  };

  private syncVisuals(dt: number): void {
    const s = this.state;
    const speedRatio = clamp(s.speed / SCOOTER_PHYSICS.maxSpeed, 0, 1.2);

    this.scooter.root.position.set(s.x, s.y, s.z);
    this.scooter.root.rotation.y = s.yaw + s.driftSlipVisual;

    this.scooter.bodyPivot.position.y = s.suspensionY;
    this.scooter.bodyPivot.rotation.set(s.chassisPitch, 0, s.leanRoll);

    this.scooter.steerPivot.rotation.y = s.steerAngle;
    this.scooter.frontWheelSpin.rotation.x = s.wheelSpinAngle;
    this.scooter.rearWheelSpin.rotation.x = s.wheelSpinAngle;

    this.scooter.deliveryBoxGroup.rotation.z =
      -s.leanRoll * 0.16 + Math.sin(this.elapsed * 16) * 0.012 * speedRatio;
    this.scooter.deliveryBoxGroup.rotation.x = s.suspensionY * 0.4;

    this.scooter.brakeLightMat.emissiveIntensity = s.isBraking || s.isReversing ? 3.2 : 0.65;

    const groundY = sampleGround(s.x, s.z).height;
    const airH = Math.max(0, s.y - groundY);
    this.scooter.contactShadowMesh.position.y = groundY - s.y + 0.03;
    this.scooter.contactShadowMesh.scale.setScalar(clamp(1 - airH * 0.18, 0.55, 1.0));

    if (s.actionTimer > 0.01) {
      const p = 1 - s.actionTimer / 0.72;
      this.scooter.hornRing.visible = true;
      this.scooter.hornRing.scale.setScalar(0.8 + p * 3.8);
      this.scooter.hornRingMat.opacity = (1 - p) * 0.85;
    } else {
      this.scooter.hornRing.visible = false;
    }

    this.scooter.bodyPivot.updateMatrixWorld(true);
    this.scooter.leftGripAnchor.getWorldPosition(this.leftGripWorld);
    this.scooter.rightGripAnchor.getWorldPosition(this.rightGripWorld);
    this.leftGripLocal.copy(this.leftGripWorld);
    this.rightGripLocal.copy(this.rightGripWorld);
    this.scooter.bodyPivot.worldToLocal(this.leftGripLocal);
    this.scooter.bodyPivot.worldToLocal(this.rightGripLocal);

    this.rider?.updatePose({
      steerRatio: s.steerAngle / SCOOTER_PHYSICS.maxSteerVisualAngle,
      speedRatio,
      isDrifting: s.isDrifting,
      accelInput: s.forwardSpeed > 1 && !s.isBraking ? 1 : 0,
      brakeInput: s.isBraking,
      bumpOffset: s.suspensionY,
      time: this.elapsed,
      actionTimer: s.actionTimer,
      leftGripInBody: this.leftGripLocal,
      rightGripInBody: this.rightGripLocal,
    });

    if (this.customModelRef) {
      // Gentle lean & bounce for uploaded static/custom 3D character mounted on scooter
      this.customModelRef.scene.rotation.z = -(s.steerAngle / SCOOTER_PHYSICS.maxSteerVisualAngle) * 0.14;
      this.customModelRef.scene.rotation.x = 0.08 + speedRatio * 0.14;
    }

    void dt;
  }

  private emitContinuousParticles(dt: number, throttle: boolean, isMenu: boolean): void {
    const s = this.state;
    if (isMenu) return;

    this.smokeTimer -= dt;
    this.skidTimer -= dt;

    if (this.smokeTimer <= 0) {
      this.scooter.exhaustTip.getWorldPosition(this.exhaustPos);
      const isBoost = s.boostTimer > 0;
      const interval = isBoost ? 0.025 : throttle ? 0.07 : 0.22;
      this.smokeTimer = interval;

      this.particles.emit({
        x: this.exhaustPos.x,
        y: this.exhaustPos.y,
        z: this.exhaustPos.z,
        vx: (Math.random() - 0.5) * 0.7 - Math.sin(s.yaw) * 1.4,
        vy: 0.4 + Math.random() * 0.4,
        vz: (Math.random() - 0.5) * 0.7 - Math.cos(s.yaw) * 1.4,
        color: isBoost ? (Math.random() > 0.45 ? "#ffca28" : "#ff5722") : "#f4f6fa",
        life: isBoost ? 0.3 : 0.42,
        startScale: isBoost ? 0.28 : 0.16,
        endScale: isBoost ? 0.85 : 0.52,
        opacity: isBoost ? 0.85 : throttle ? 0.42 : 0.22,
      });
    }

    if ((s.isDrifting || (s.isBraking && s.speed > 10)) && s.grounded) {
      this.scooter.rearTireContact.getWorldPosition(this.tirePos);

      if (this.skidTimer <= 0) {
        this.skidTimer = 0.025;
        this.particles.addSkidMark(
          this.tirePos.x,
          sampleGround(this.tirePos.x, this.tirePos.z).height,
          this.tirePos.z,
          s.yaw + s.driftSlipVisual
        );

        this.particles.emit({
          x: this.tirePos.x + (Math.random() - 0.5) * 0.2,
          y: this.tirePos.y + 0.12,
          z: this.tirePos.z + (Math.random() - 0.5) * 0.2,
          vx: (Math.random() - 0.5) * 1.4,
          vy: 0.7 + Math.random() * 0.5,
          vz: (Math.random() - 0.5) * 1.4,
          color: "#ffffff",
          life: 0.48,
          startScale: 0.26,
          endScale: 0.82,
          opacity: 0.55,
        });

        if (s.isDrifting && s.driftTier > 0) {
          const sparkColor = s.driftTier === 2 ? "#00f5ff" : "#ffb703";
          this.particles.emit({
            x: this.tirePos.x,
            y: this.tirePos.y + 0.14,
            z: this.tirePos.z,
            vx: (Math.random() - 0.5) * 3.8,
            vy: 1.4 + Math.random() * 1.6,
            vz: (Math.random() - 0.5) * 3.8,
            color: sparkColor,
            life: 0.22,
            startScale: 0.22,
            endScale: 0.05,
            opacity: 0.95,
          });
        }
      }
    }
  }

  private spawnBoostBurst(): void {
    this.scooter.exhaustTip.getWorldPosition(this.exhaustPos);
    for (let i = 0; i < 8; i++) {
      this.particles.emit({
        x: this.exhaustPos.x,
        y: this.exhaustPos.y,
        z: this.exhaustPos.z,
        vx: (Math.random() - 0.5) * 3.2 - Math.sin(this.state.yaw) * 3.5,
        vy: 0.4 + Math.random() * 1.4,
        vz: (Math.random() - 0.5) * 3.2 - Math.cos(this.state.yaw) * 3.5,
        color: i % 2 === 0 ? "#ffd166" : "#00f5ff",
        life: 0.36,
        startScale: 0.32,
        endScale: 0.92,
        opacity: 0.9,
      });
    }
  }

  private spawnImpactSparks(strength: number): void {
    const count = Math.ceil(4 + strength * 6);
    for (let i = 0; i < count; i++) {
      this.particles.emit({
        x: this.state.x,
        y: this.state.y + 0.65,
        z: this.state.z,
        vx: (Math.random() - 0.5) * 6,
        vy: 1.5 + Math.random() * 3.2,
        vz: (Math.random() - 0.5) * 6,
        color: "#ffd166",
        life: 0.28,
        startScale: 0.25,
        endScale: 0.06,
        opacity: 0.95,
      });
    }
  }

  private spawnLandingDust(): void {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      this.particles.emit({
        x: this.state.x + Math.cos(a) * 0.4,
        y: this.state.y + 0.14,
        z: this.state.z + Math.sin(a) * 0.4,
        vx: Math.cos(a) * 2.2,
        vy: 0.6 + Math.random() * 0.5,
        vz: Math.sin(a) * 2.2,
        color: "#f2e8cf",
        life: 0.42,
        startScale: 0.32,
        endScale: 0.9,
        opacity: 0.6,
      });
    }
  }

  dispose(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.input.detach();
    this.resizeObserver.disconnect();
    this.unsubStore();
    this.unsubAudioStatus();
    this.scooterAudio.dispose();
    this.dialogue.dispose();
    this.audioManager.dispose();
    this.clearRiderMount();
    this.tracker.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

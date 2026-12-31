import * as THREE from "three";
import { DEFAULT_SCOOTER_PALETTE, SCOOTER_PHYSICS } from "@/data/scooterConfig";
import { CHARACTER_MAP, SCOOTER_MODEL_MAP } from "@/data/characters";
import { CITY_MAP } from "@/data/cities/registry";
import { sampleCityHeight } from "@/data/cities/allPlayableSpecs";
import { CityId, CityLandmark, CitySpec } from "@/data/cities/types";
import { DialogueEventId, SoundEffectId } from "@/data/audio/dialogueDefinitions";
import { VoicePackId } from "@/data/audio/voicePacks";
import { setActiveGroundSampler } from "@/data/testArenaConfig";
import { createProceduralTextures, ProceduralTexturePack } from "@/components/environment/proceduralTextures";
import { buildCityWorld, BuiltCityWorld } from "@/components/environment/cityBuilder";
import { buildScooterRig, ScooterRig } from "@/components/player/scooterModel";
import { buildCharacterRig, RiderRig } from "@/components/player/riderModel";
import { ScooterParticleEffects } from "@/components/player/particleEffects";
import { MinimapFrameData } from "@/components/city/CityMinimap";
import { ChaseCameraController } from "@/systems/camera/chaseCamera";
import { InputManager, TouchInputState } from "@/systems/input/inputManager";
import { AudioManager } from "@/systems/audio/AudioManager";
import { DialogueController, SubtitlePayload } from "@/systems/audio/DialogueController";
import { ScooterAudio } from "@/systems/audio/scooterAudio";
import { buildCityGraph, CityGraph, findNearestNode, findRoute } from "@/systems/city/cityNavigation";
import { TrafficSystem } from "@/systems/traffic/TrafficSystem";
import { RacerAISystem } from "@/systems/racing/RacerAISystem";
import { ParcelSnapshot, ParcelSystem } from "@/systems/parcel/ParcelSystem";
import {
  CrashState,
  CrashTriggerOptions,
  RiderCrashController,
} from "@/systems/crash/RiderCrashSystem";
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
  driftProgress: number;
  isBoosting: boolean;
  isReversing: boolean;
  isBraking: boolean;
  grounded: boolean;
  surface: ScooterState["surface"];
  actionActive: boolean;
  fps: number;
  parcel: ParcelSnapshot;
  cityId: CityId;
  cityName: string;
  crashState: CrashState;
  parcelNotice: string | null;
}

export interface DiscoveryToast {
  id: number;
  name: string;
  localName?: string;
  description: string;
  rewardCoins: number;
}

export interface AudioErrorToast {
  id: number;
  filename: string;
  message: string;
}

export interface AudioSystemStatus {
  unlocked: boolean;
  installedFiles: number;
  installedMusicTracks: number;
  voiceSource: string;
  speechVoiceName: string | null;
  hasIndianSpeechVoice: boolean;
  activeRecordingId: string | null;
  lastError: { filename: string; message: string } | null;
}

const FIXED_DT = 1 / 60;

/**
 * Self-contained Three.js runtime supporting ALL 7 playable Indian cities!
 * Dynamically disposes & loads only ONE active city at a time for crisp mobile FPS.
 */
export class CityDeliveryEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private sharedTracker = new ResourceTracker();
  private cityTracker = new ResourceTracker();
  private riderTracker = new ResourceTracker();
  private textures: ProceduralTexturePack;

  private activeCitySpec: CitySpec;
  private cityWorld!: BuiltCityWorld;
  private cityGraph!: CityGraph;
  private traffic!: TrafficSystem;
  private aiRacers!: RacerAISystem;
  private parcelSys!: ParcelSystem;

  private scooter: ScooterRig;
  private rider: RiderRig | null = null;
  private customModelRef: LoadedCustomModel | null = null;
  private activeLoadoutKey = "";
  private loadoutLoadToken = 0;
  private particles: ScooterParticleEffects;
  private cameraCtrl = new ChaseCameraController();
  private playerCrash = new RiderCrashController();
  private slowMoTimer = 0;
  private parcelNotice: string | null = null;
  private parcelNoticeTimer = 0;
  private scrapeSparkTimer = 0;
  private slideDustTimer = 0;
  private lastCrashFocus = { active: false, x: 0, y: 0, z: 0, yaw: 0 };

  readonly audioManager = new AudioManager();
  readonly dialogue: DialogueController;
  private scooterAudio: ScooterAudio;
  private input: InputManager;

  private state = createInitialScooterState();
  private wasGrounded = true;
  private wasDrifting = false;
  private driftPeakTier: 0 | 1 | 2 = 0;
  private manualWaypoint: CityLandmark | null = null;
  private routePoints: Array<{ x: number; z: number }> = [];
  private routeTimer = 0;
  private tramBellCooldown = 0;
  private ambientWaveCooldown = 0;
  private discoverySeq = 0;
  private lastParcelSnap!: ParcelSnapshot;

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
  private onSubtitle?: (payload: SubtitlePayload | null) => void;
  private onAudioStatus?: (status: AudioSystemStatus) => void;
  private onAudioError?: (err: AudioErrorToast | null) => void;
  private onDiscovery?: (toast: DiscoveryToast | null) => void;
  private onMinimapRef?: React.MutableRefObject<MinimapFrameData>;
  private discoveryTimer: number | null = null;
  private audioErrorTimer: number | null = null;
  private audioErrorSeq = 0;

  private exhaustPos = new THREE.Vector3();
  private tirePos = new THREE.Vector3();
  private leftGripWorld = new THREE.Vector3();
  private rightGripWorld = new THREE.Vector3();
  private leftGripLocal = new THREE.Vector3();
  private rightGripLocal = new THREE.Vector3();

  private resizeObserver: ResizeObserver;
  private unsubStore: () => void;
  private unsubAudioStatus: () => void;
  private unsubActiveRec: () => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onSubtitle?: (payload: SubtitlePayload | null) => void,
    onAudioStatus?: (status: AudioSystemStatus) => void,
    onDiscovery?: (toast: DiscoveryToast | null) => void,
    minimapRef?: React.MutableRefObject<MinimapFrameData>,
    onAudioError?: (err: AudioErrorToast | null) => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onSubtitle = onSubtitle;
    this.onAudioStatus = onAudioStatus;
    this.onAudioError = onAudioError;
    this.onDiscovery = onDiscovery;
    this.onMinimapRef = minimapRef;

    const initialCityId = useGameStore.getState().selectedCityId;
    this.activeCitySpec = CITY_MAP[initialCityId] ?? CITY_MAP.kolkata;

    this.dialogue = new DialogueController(
      this.audioManager,
      this.onSubtitle,
      (filename, message) => this.emitAudioError(filename, message)
    );
    this.scooterAudio = new ScooterAudio(this.audioManager);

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
      characterId: s.selectedCharacterId,
      memeAssignments: s.voiceAssignments,
      useSpeechFallback: false,
      subtitlesEnabled: s.subtitlesEnabled,
    });
    void this.audioManager.loadManifest().then(() => {
      this.dialogue.preloadInitial();
      this.pushAudioStatus();
    });
    this.unsubAudioStatus = this.audioManager.onStatusChange(() => this.pushAudioStatus());
    this.unsubActiveRec = this.dialogue.voice.onActiveRecordingChange(() => this.pushAudioStatus());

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

    this.scene = new THREE.Scene();
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(55, w / h, 0.3, 680);
    this.renderer.setSize(w, h, false);

    this.scene.add(new THREE.HemisphereLight("#9cd5ff", "#d4a373", 1.2));
    this.sunLight = new THREE.DirectionalLight("#fff5dc", 2.1);
    this.sunLight.position.set(32, 48, 36);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 8;
    this.sunLight.shadow.camera.far = 160;
    const shadowHalf = 46;
    this.sunLight.shadow.camera.left = -shadowHalf;
    this.sunLight.shadow.camera.right = shadowHalf;
    this.sunLight.shadow.camera.top = shadowHalf;
    this.sunLight.shadow.camera.bottom = -shadowHalf;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.textures = createProceduralTextures(this.sharedTracker);

    // Player Scooter & Customizable Rider (persists across city switches!)
    this.scooter = buildScooterRig(DEFAULT_SCOOTER_PALETTE, this.textures, this.sharedTracker);
    this.scene.add(this.scooter.root);
    this.applyActiveLoadout();

    // Pooled VFX particles + skid marks
    this.particles = new ScooterParticleEffects(this.textures, this.sharedTracker);
    this.scene.add(this.particles.group);

    // Load the active city (Kolkata, Delhi, Mumbai, Bengaluru, Chennai, Hyderabad, or Jaipur!)
    this.loadCity(this.activeCitySpec.id);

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
      () => {
        const st = useGameStore.getState();
        return st.showGarage || st.showAudioSettings || st.showCitySelection;
      }
    );
    this.input.attach(this.renderer.domElement);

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
        state.selectedCharacterId !== prev.selectedCharacterId ||
        state.voiceAssignments !== prev.voiceAssignments ||
        state.useSpeechFallback !== prev.useSpeechFallback ||
        state.subtitlesEnabled !== prev.subtitlesEnabled
      ) {
        this.dialogue.configure({
          packId: state.voicePackId,
          characterId: state.selectedCharacterId,
          memeAssignments: state.voiceAssignments,
          useSpeechFallback: false,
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

      if (state.selectedCityId !== prev.selectedCityId) {
        this.loadCity(state.selectedCityId);
      }

      if (state.mode === "playing" && prev.mode === "menu") {
        this.unlockAudio();
      }
    });

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  /**
   * Atomically builds ONLY the selected city into a fresh ResourceTracker,
   * then swaps & disposes the previous city so a failed build never leaves an empty world.
   */
  loadCity(cityId: CityId): void {
    const spec = CITY_MAP[cityId] ?? CITY_MAP.kolkata;
    const nextTracker = new ResourceTracker();

    try {
      const nextGraph = buildCityGraph(spec);
      const nextWorld = buildCityWorld(spec, this.textures, nextTracker);
      const nextTraffic = new TrafficSystem(spec, nextGraph, nextWorld.signals, nextTracker);
      const nextRacers = new RacerAISystem(spec, nextGraph, this.textures, nextTracker);
      const nextParcel = new ParcelSystem(spec.landmarks, nextTracker);

      // Swap succeeded! Now cleanly remove & dispose old city resources
      this.playerCrash.forceRemount();
      if (this.cityWorld) this.scene.remove(this.cityWorld.group);
      if (this.traffic) this.scene.remove(this.traffic.group);
      if (this.aiRacers) {
        this.aiRacers.forceRecoverAll();
        this.scene.remove(this.aiRacers.group);
      }
      if (this.parcelSys) this.scene.remove(this.parcelSys.group);
      this.cityTracker.dispose();

      this.activeCitySpec = spec;
      this.cityTracker = nextTracker;
      this.cityGraph = nextGraph;
      this.cityWorld = nextWorld;
      this.traffic = nextTraffic;
      this.aiRacers = nextRacers;
      this.parcelSys = nextParcel;

      setActiveGroundSampler((x, z) => sampleCityHeight(spec.id, x, z));
      this.scene.background = new THREE.Color(spec.palette.skyMid);
      this.scene.fog = new THREE.Fog(spec.palette.fogColor, 175, 490);

      this.scene.add(this.cityWorld.group);
      this.scene.add(this.traffic.group);
      this.scene.add(this.aiRacers.group);
      this.scene.add(this.parcelSys.group);

      this.manualWaypoint = null;
      this.routePoints = [];
      this.routeTimer = 0;

      this.lastParcelSnap = {
        holder: "none",
        holderName: "Unclaimed",
        pickupLandmark: spec.landmarks[0],
        dropLandmark: spec.landmarks[Math.min(1, spec.landmarks.length - 1)],
        playerDeliveries: 0,
        targetDeliveries: 3,
        distanceToGoalM: 90,
      };

      this.resetVehicle();
      // Step traffic & AI once immediately so vehicles are visible on roads on frame 1!
      this.traffic.update(0, 0, this.state, [], false);
      this.aiRacers.update(0, 0, this.state, this.parcelSys.currentTarget, this.cityWorld.colliders, false);
      this.cityWorld.update(0, 0);
      this.syncVisuals(0);
      const store = useGameStore.getState();
      this.cameraCtrl.snapBehind(this.state, store.cameraPreset, store.cameraDistance);
    } catch (err) {
      nextTracker.dispose();
      console.error(`[CityDeliveryEngine] Failed to load city "${cityId}":`, err);
    }
  }

  private clearRiderMount(): void {
    this.playerCrash.swapSafe();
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

  applyActiveLoadout(): void {
    const s = useGameStore.getState();
    const spec = CHARACTER_MAP[s.selectedCharacterId] ?? CHARACTER_MAP.raju_rush;
    const custom = getEffectiveCustomization(spec.id, s.customizations);
    const scooterModel = SCOOTER_MODEL_MAP[custom.scooterModelId] ?? SCOOTER_MODEL_MAP.city_classic;

    this.scooter.setColors(custom.scooterColor, scooterModel.accentCream, scooterModel.boxAccent);

    const wantsCustomGlb =
      spec.id === "custom_user" && s.useCustomModelInRace && Boolean(s.customModelMeta);
    const nextKey = `${spec.id}|${JSON.stringify(custom)}|${wantsCustomGlb ? s.customModelRevision : "rig"}`;
    if (nextKey === this.activeLoadoutKey) return;
    this.activeLoadoutKey = nextKey;

    const myToken = ++this.loadoutLoadToken;
    this.clearRiderMount();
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
          this.clearRiderMount();
          this.customModelRef = parsed;
          const sc = parsed.report.recommendedScale * 0.92;
          parsed.scene.scale.setScalar(sc);
          parsed.scene.position.set(0, -0.5, -0.02);
          this.scooter.riderMount.add(parsed.scene);
        } catch {
          // Keep stylized fallback rig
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

  setWaypoint(lm: CityLandmark | null): void {
    this.manualWaypoint = lm;
    this.parcelSys.setWaypoint(lm);
    this.routeTimer = 0;
  }

  private emitAudioError(filename: string, message: string): void {
    if (this.audioErrorTimer !== null) window.clearTimeout(this.audioErrorTimer);
    this.onAudioError?.({ id: ++this.audioErrorSeq, filename, message });
    this.audioErrorTimer = window.setTimeout(() => {
      this.onAudioError?.(null);
      this.audioErrorTimer = null;
    }, 6500);
  }

  private pushAudioStatus(): void {
    const err = this.audioManager.lastError;
    this.onAudioStatus?.({
      unlocked: this.audioManager.isUnlocked,
      installedFiles: this.audioManager.installedFileCount,
      installedMusicTracks: this.audioManager.installedMusicCount,
      voiceSource: this.audioManager.voiceSource,
      speechVoiceName: this.dialogue.voice.speechVoiceName,
      hasIndianSpeechVoice: this.dialogue.voice.hasIndianSpeechVoice,
      activeRecordingId: this.dialogue.voice.currentRecordingId,
      lastError: err ? { filename: err.filename, message: err.message } : null,
    });
  }

  private hasPreloadedAfterUnlock = false;

  unlockAudio(): void {
    this.audioManager.unlock();
    if (!this.hasPreloadedAfterUnlock && this.audioManager.context) {
      this.hasPreloadedAfterUnlock = true;
      this.dialogue.preloadInitial();
    }
    this.pushAudioStatus();
  }

  startGame(): void {
    this.unlockAudio();
    useGameStore.getState().setMode("playing");
    void this.audioManager.playMusic();
    this.dialogue.triggerEvent("race_start", { force: true });
  }

  triggerDialogueEvent(eventId: DialogueEventId, opts?: { force?: boolean; packId?: VoicePackId; characterId?: string }): void {
    this.unlockAudio();
    this.dialogue.triggerEvent(eventId, {
      force: opts?.force ?? true,
      packId: opts?.packId,
      characterId: opts?.characterId,
    });
  }

  previewVoicePack(packId: VoicePackId, characterId?: string): void {
    this.unlockAudio();
    this.dialogue.previewPackOrCharacter(packId, characterId);
  }

  previewMemeRecording(recordingId: string): void {
    this.unlockAudio();
    this.dialogue.previewRecording(recordingId);
  }

  stopVoice(): void {
    this.dialogue.stopVoice();
  }

  previewSfx(id: SoundEffectId): void {
    this.unlockAudio();
    this.dialogue.playSfx(id, 1);
  }

  resetVehicle(): void {
    this.playerCrash.forceRemount();
    this.slowMoTimer = 0;
    this.lastCrashFocus.active = false;
    resetScooterState(this.state);
    this.state.x = this.activeCitySpec.spawn.x;
    this.state.y = 0;
    this.state.z = this.activeCitySpec.spawn.z;
    this.state.yaw = this.activeCitySpec.spawn.yaw;
    this.wasGrounded = true;
    this.wasDrifting = false;
    this.driftPeakTier = 0;
    this.particles.clearSkids();
    const store = useGameStore.getState();
    this.cameraCtrl.snapBehind(this.state, store.cameraPreset, store.cameraDistance);
  }

  private setParcelNotice(text: string): void {
    this.parcelNotice = text;
    this.parcelNoticeTimer = 3.6;
  }

  private tryEjectPlayer(
    kind: CrashTriggerOptions["kind"],
    impactSpeed: number,
    nx: number,
    nz: number,
    preVX: number,
    preVZ: number
  ): boolean {
    if (!RiderCrashController.shouldEject(kind, impactSpeed) || !this.playerCrash.canEject) {
      return false;
    }
    const riderObj = this.customModelRef ? this.customModelRef.scene : this.rider?.root;
    if (!riderObj) return false;

    const ok = this.playerCrash.triggerEjection(
      {
        scooterX: this.state.x,
        scooterY: this.state.y,
        scooterZ: this.state.z,
        scooterYaw: this.state.yaw,
        velX: preVX,
        velZ: preVZ,
        impactNormalX: nx,
        impactNormalZ: nz,
        impactSpeed,
        kind,
      },
      this.scene,
      this.scooter,
      riderObj,
      this.customModelRef ? null : this.rider
    );
    if (!ok) return false;

    // Brief comedic slow-motion on major crashes (bus hit or very high speed)
    if (impactSpeed >= 13.2 || kind === "bus") {
      this.slowMoTimer = 0.42;
    }
    this.state.vx = 0;
    this.state.vz = 0;
    this.state.forwardSpeed = 0;
    this.state.isDrifting = false;
    this.state.boostTimer = 0;

    // Drop parcel onto the road if player was carrying it!
    if (
      useGameStore.getState().playMode !== "free_ride" &&
      this.parcelSys.dropFromCrash("player", this.state.x + nx * 1.4, this.state.z + nz * 1.4)
    ) {
      this.setParcelNotice("PARCEL DROPPED! Grab it before rivals steal it!");
    }

    this.cameraCtrl.addShake(0.85);
    this.spawnImpactSparks(1.0);
    this.dialogue.playSfx("unexpected_collision", 1);
    this.dialogue.triggerEvent("fall_scooter", { force: true });
    return true;
  }

  setTouchControl(key: keyof TouchInputState, pressed: boolean): void {
    this.input.setTouchControl(key, pressed);
  }

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private ringTramBell(): void {
    const ctx = this.audioManager.context;
    const bus = this.audioManager.sfxBus;
    const st = this.audioManager.getSettings();
    if (!ctx || !bus || ctx.state !== "running" || !st.audioEnabled || st.muted) return;
    const now = ctx.currentTime;
    [0, 0.22].forEach((off) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(1480, now + off);
      g.gain.setValueAtTime(0.001, now + off);
      g.gain.linearRampToValueAtTime(0.11, now + off + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.45);
      o.connect(g);
      g.connect(bus);
      o.start(now + off);
      o.stop(now + off + 0.48);
    });
  }

  private playCoastalWaveSwell(): void {
    const ctx = this.audioManager.context;
    const bus = this.audioManager.sfxBus;
    const nb = this.audioManager.sharedNoiseBuffer;
    const st = this.audioManager.getSettings();
    if (!ctx || !bus || !nb || ctx.state !== "running" || !st.audioEnabled || st.muted) return;
    const src = ctx.createBufferSource();
    src.buffer = nb;
    const filt = ctx.createBiquadFilter();
    filt.type = "lowpass";
    filt.frequency.value = 340;
    const g = ctx.createGain();
    const now = ctx.currentTime;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.055, now + 0.9);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.4);
    src.connect(filt);
    filt.connect(g);
    g.connect(bus);
    src.start(now);
    src.stop(now + 2.5);
  }

  private loop = (now: number) => {
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const frameDt = Math.min(rawDt, 0.05);
    // Brief Bollywood-style slow-motion effect on major crashes
    let timeScale = 1.0;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - frameDt);
      timeScale = this.slowMoTimer > 0.16 ? 0.36 : 0.36 + (1 - this.slowMoTimer / 0.16) * 0.64;
    }
    const simDt = frameDt * timeScale;
    this.elapsed += simDt;
    if (this.parcelNoticeTimer > 0) {
      this.parcelNoticeTimer = Math.max(0, this.parcelNoticeTimer - frameDt);
      if (this.parcelNoticeTimer <= 0) this.parcelNotice = null;
    }

    this.frameCounter++;
    this.fpsTimer += rawDt;
    if (this.fpsTimer >= 0.4) {
      this.currentFps = Math.round(this.frameCounter / this.fpsTimer);
      this.frameCounter = 0;
      this.fpsTimer = 0;
    }

    const store = useGameStore.getState();
    const isMenu = store.mode === "menu";
    const isFreeRide = store.playMode === "free_ride";
    const blocked = store.showGarage || store.showAudioSettings || store.showCitySelection;

    this.accumulator += simDt;
    let frameThrottle = false;
    while (this.accumulator >= FIXED_DT) {
      this.accumulator -= FIXED_DT;

      this.cityWorld.update(FIXED_DT, this.elapsed);
      const tEvents = this.traffic.update(
        FIXED_DT,
        this.elapsed,
        this.state,
        isFreeRide
          ? []
          : this.aiRacers.riders.map((r) => ({
              id: r.id,
              x: r.x,
              y: r.y,
              z: r.z,
              speed: r.speed,
              crashing: r.crashing,
            })),
        this.playerCrash.isActive
      );

      // Hide rival race pressure in Free Ride mode!
      this.aiRacers.group.visible = !isFreeRide;
      this.parcelSys.group.visible = !isFreeRide || Boolean(this.manualWaypoint);

      const rEvents = isFreeRide
        ? {
            overtook: false,
            bumpedRiderId: null,
            bumpedImpactSpeed: 0,
            bumpedNormalX: 0,
            bumpedNormalZ: 0,
            bumpedPreVX: 0,
            bumpedPreVZ: 0,
            rivalOvertookId: null,
            ejectedRiderIds: [] as string[],
          }
        : this.aiRacers.update(
            FIXED_DT,
            this.elapsed,
            this.state,
            this.parcelSys.currentTarget,
            this.cityWorld.colliders,
            this.playerCrash.isActive
          );

      // Eject AI competitors who slammed into city traffic!
      if (!isFreeRide && tEvents.aiHits.length > 0) {
        for (const ah of tEvents.aiHits) {
          const kind: CrashTriggerOptions["kind"] =
            ah.kind === "bus"
              ? "bus"
              : ah.kind === "taxi"
              ? "taxi"
              : ah.kind === "car"
              ? "car"
              : ah.kind === "auto"
              ? "auto"
              : "bike";
          if (this.aiRacers.ejectRider(ah.riderId, kind, ah.impactSpeed, ah.normalX, ah.normalZ)) {
            rEvents.ejectedRiderIds.push(ah.riderId);
          }
        }
      }

      // Drop parcel onto the road whenever an AI rider crashes while holding it!
      if (!isFreeRide && rEvents.ejectedRiderIds.length > 0) {
        for (const eid of rEvents.ejectedRiderIds) {
          const crashedAi = this.aiRacers.riders.find((r) => r.id === eid);
          if (crashedAi && this.parcelSys.dropFromCrash(eid, crashedAi.x, crashedAi.z)) {
            this.setParcelNotice(`${crashedAi.name} CRASHED! Grab the dropped parcel!`);
          }
        }
      }

      if (!isMenu && !blocked) {
        if (this.playerCrash.isActive) {
          // Rider is physically detached: run ragdoll tumble, scooter slide, recovery, walk-back & remount!
          const cRes = this.playerCrash.update(FIXED_DT, this.elapsed, this.cityWorld.colliders, (x, z) =>
            sampleCityHeight(this.activeCitySpec.id, x, z)
          );
          this.state.x = cRes.scooterX;
          this.state.y = cRes.scooterY;
          this.state.z = cRes.scooterZ;
          this.state.yaw = cRes.scooterYaw;
          this.state.forwardSpeed = cRes.scooterSlideSpeed;
          this.state.speed = cRes.scooterSlideSpeed;
          this.lastCrashFocus.active = cRes.focusActive;
          this.lastCrashFocus.x = cRes.focusX;
          this.lastCrashFocus.y = cRes.focusY;
          this.lastCrashFocus.z = cRes.focusZ;
          this.lastCrashFocus.yaw = cRes.focusYaw;

          if (cRes.justLanded) {
            this.cameraCtrl.addShake(0.45);
            this.spawnCrashDust(cRes.riderX, cRes.riderY, cRes.riderZ, 10);
          }
          if (cRes.riderSliding) {
            this.slideDustTimer -= FIXED_DT;
            if (this.slideDustTimer <= 0) {
              this.slideDustTimer = 0.05;
              this.spawnCrashDust(cRes.riderX, cRes.riderY, cRes.riderZ, 2);
            }
          }
          if (cRes.scooterScraping) {
            this.scrapeSparkTimer -= FIXED_DT;
            if (this.scrapeSparkTimer <= 0) {
              this.scrapeSparkTimer = 0.04;
              this.particles.emit({
                x: cRes.scooterX,
                y: cRes.scooterY + 0.25,
                z: cRes.scooterZ,
                vx: (Math.random() - 0.5) * 4.5,
                vy: 1.0 + Math.random() * 2.2,
                vz: (Math.random() - 0.5) * 4.5,
                color: "#ffd166",
                life: 0.22,
                startScale: 0.22,
                endScale: 0.05,
                opacity: 0.95,
              });
            }
          }
          if (cRes.justFinished) {
            this.lastCrashFocus.active = false;
            this.state.vx = 0;
            this.state.vz = 0;
            this.state.forwardSpeed = 0;
            this.state.speed = 0;
          }

          if (!isFreeRide) {
            const pRes = this.parcelSys.update(
              FIXED_DT,
              this.elapsed,
              this.state,
              this.aiRacers.riders,
              null,
              true
            );
            this.lastParcelSnap = pRes.snapshot;
          }
        } else {
          this.lastCrashFocus.active = false;
          // Tick riding immunity timer cleanly so ejection re-arms after reset/recovery!
          this.playerCrash.update(FIXED_DT, this.elapsed, this.cityWorld.colliders, (x, z) =>
            sampleCityHeight(this.activeCitySpec.id, x, z)
          );

          const input = this.input.getVehicleInput();
          frameThrottle = input.throttle;
          const events = stepScooterPhysics(
            this.state,
            input,
            this.cityWorld.colliders,
            [],
            FIXED_DT,
            this.getStatModifiers()
          );

          // Check player ejection triggers (building/wall, traffic car/bus/auto/bike, rival scooter!)
          let ejectedNow = false;
          if (tEvents.collisionStrength > 0 && tEvents.collisionKind) {
            const tKind: CrashTriggerOptions["kind"] =
              tEvents.collisionKind === "bus"
                ? "bus"
                : tEvents.collisionKind === "taxi"
                ? "taxi"
                : tEvents.collisionKind === "car"
                ? "car"
                : tEvents.collisionKind === "auto"
                ? "auto"
                : "bike";
            ejectedNow = this.tryEjectPlayer(
              tKind,
              tEvents.collisionSpeed,
              tEvents.collisionNormalX,
              tEvents.collisionNormalZ,
              tEvents.preImpactVX,
              tEvents.preImpactVZ
            );
          }
          if (!ejectedNow && events.bumpStrength > 0 && events.bumpSpeed > 0) {
            ejectedNow = this.tryEjectPlayer(
              "wall",
              events.bumpSpeed,
              events.bumpNormalX,
              events.bumpNormalZ,
              events.preBumpVX,
              events.preBumpVZ
            );
          }
          if (!ejectedNow && rEvents.bumpedRiderId && rEvents.bumpedImpactSpeed > 0) {
            ejectedNow = this.tryEjectPlayer(
              "rider",
              rEvents.bumpedImpactSpeed,
              rEvents.bumpedNormalX,
              rEvents.bumpedNormalZ,
              rEvents.bumpedPreVX,
              rEvents.bumpedPreVZ
            );
          }

          if (!isFreeRide) {
            const pRes = this.parcelSys.update(
              FIXED_DT,
              this.elapsed,
              this.state,
              this.aiRacers.riders,
              ejectedNow ? null : rEvents.bumpedRiderId,
              ejectedNow
            );
            this.lastParcelSnap = pRes.snapshot;

            if (pRes.events.pickedUpBy === "player") {
              this.dialogue.triggerEvent("parcel_pickup");
            } else if (pRes.events.stolenFrom === "player" || pRes.events.stolenBy === "player") {
              this.dialogue.triggerEvent("parcel_stolen", { force: true });
              this.cameraCtrl.addShake(0.45);
            } else if (pRes.events.deliveredBy === "player") {
              useGameStore.getState().addDemoCoins(150);
              if (pRes.events.cupWon) this.dialogue.triggerEvent("winning", { force: true });
              else this.dialogue.triggerEvent("delivery_success", { force: true });
            } else if (pRes.events.cupLost) {
              this.dialogue.triggerEvent("losing", { force: true });
            } else if (pRes.events.pickedUpBy && pRes.events.pickedUpBy !== "player") {
              const rival = this.aiRacers.riders.find((r) => r.id === pRes.events.pickedUpBy);
              if (rival && Math.hypot(rival.x - this.state.x, rival.z - this.state.z) < 55) {
                const rivalSpec = CHARACTER_MAP[rival.charId];
                if (rivalSpec) {
                  this.dialogue.triggerEvent("parcel_pickup", {
                    packId: rivalSpec.voicePackId,
                    characterId: rival.charId,
                    speakerLabel: rival.name,
                    priorityOverride: 48,
                  });
                }
              }
            }

            if (rEvents.overtook) {
              this.dialogue.triggerEvent("overtaking");
            } else if (rEvents.rivalOvertookId) {
              const rival = this.aiRacers.riders.find((r) => r.id === rEvents.rivalOvertookId);
              if (rival) {
                const rivalSpec = CHARACTER_MAP[rival.charId];
                if (rivalSpec) {
                  this.dialogue.triggerEvent("overtaking", {
                    packId: rivalSpec.voicePackId,
                    characterId: rival.charId,
                    speakerLabel: rival.name,
                    priorityOverride: 38,
                  });
                }
              }
            }
          }

          if (!ejectedNow) {
            if (tEvents.collisionStrength > 0) {
              this.dialogue.triggerEvent("collision", { intensity: tEvents.collisionStrength });
              this.cameraCtrl.addShake(tEvents.collisionStrength * 0.55);
              this.spawnImpactSparks(tEvents.collisionStrength);
            } else if (tEvents.nearMiss) {
              this.dialogue.triggerEvent("near_miss");
            }

            if (this.state.isDrifting) {
              this.driftPeakTier = Math.max(this.driftPeakTier, this.state.driftTier) as 0 | 1 | 2;
            }
            if (events.actionTriggered) this.dialogue.triggerEvent("horn_action");
            if (events.boostTriggered) {
              this.dialogue.triggerEvent("acceleration_boost");
              this.cameraCtrl.addShake(0.32);
              this.spawnBoostBurst();
            } else if (this.wasDrifting && !this.state.isDrifting && this.driftPeakTier >= 1) {
              this.dialogue.triggerEvent("drift_release");
            }
            if (this.wasDrifting && !this.state.isDrifting) this.driftPeakTier = 0;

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
            if (events.landedStrength > 0.25) {
              this.cameraCtrl.addShake(events.landedStrength * 0.28);
              this.spawnLandingDust();
            }
          }

          // City-specific ambience: Kolkata Tram bell & Mumbai/Chennai coastal surf!
          this.tramBellCooldown = Math.max(0, this.tramBellCooldown - FIXED_DT);
          const tp = this.cityWorld.getTramPosition();
          if (tp && this.tramBellCooldown <= 0 && Math.hypot(this.state.x - tp.x, this.state.z - tp.z) < 28) {
            this.tramBellCooldown = 6.5;
            this.ringTramBell();
          }
          this.ambientWaveCooldown = Math.max(0, this.ambientWaveCooldown - FIXED_DT);
          if (this.activeCitySpec.ambienceKind === "coastal" && this.ambientWaveCooldown <= 0) {
            this.ambientWaveCooldown = 5.5;
            this.playCoastalWaveSwell();
          }

          // Landmark Discovery checks
          for (const lm of this.activeCitySpec.landmarks) {
            if (Math.hypot(this.state.x - lm.x, this.state.z - lm.z) <= lm.discoverRadius) {
              if (useGameStore.getState().markLandmarkDiscovered(lm.id, lm.rewardCoins)) {
                this.dialogue.playSfx("bonus_bling", 1);
                this.emitDiscovery({
                  id: ++this.discoverySeq,
                  name: lm.name,
                  localName: lm.localName,
                  description: lm.description,
                  rewardCoins: lm.rewardCoins,
                });
              }
            }
          }

          this.wasGrounded = this.state.grounded;
          this.wasDrifting = this.state.isDrifting;
        }
      }

      this.routeTimer -= FIXED_DT;
      if (this.routeTimer <= 0) {
        this.routeTimer = 0.8;
        const goal = this.manualWaypoint
          ? { x: this.manualWaypoint.dropX, z: this.manualWaypoint.dropZ }
          : this.parcelSys.currentTarget;
        const startN = findNearestNode(this.cityGraph, this.state.x, this.state.z);
        const goalN = findNearestNode(this.cityGraph, goal.x, goal.z);
        if (startN && goalN) {
          const pts = findRoute(this.cityGraph, startN.id, goalN.id).map((n) => ({ x: n.x, z: n.z }));
          this.routePoints = [{ x: this.state.x, z: this.state.z }, ...pts, goal];
        }
      }

      this.particles.update(FIXED_DT);
    }

    if (this.onMinimapRef) {
      const goal = this.manualWaypoint
        ? { x: this.manualWaypoint.dropX, z: this.manualWaypoint.dropZ }
        : this.parcelSys.currentTarget;
      this.onMinimapRef.current = {
        cityId: this.activeCitySpec.id,
        playerX: this.state.x,
        playerZ: this.state.z,
        playerYaw: this.state.yaw,
        traffic: this.traffic.agents.map((a) => ({ x: a.x, z: a.z })),
        rivals: isFreeRide ? [] : this.aiRacers.riders.map((r) => ({ x: r.x, z: r.z, color: r.color })),
        parcelX: this.parcelSys.parcelPosition.x,
        parcelZ: this.parcelSys.parcelPosition.z,
        goalX: goal.x,
        goalZ: goal.z,
        holdingParcel: this.lastParcelSnap.holder === "player",
        routePoints: this.routePoints,
        discoveredIds: useGameStore.getState().discoveredLandmarks,
        waypointId: this.manualWaypoint?.id ?? null,
      };
    }

    if (!this.playerCrash.isActive) {
      this.syncVisuals(frameDt);
      this.emitContinuousParticles(frameDt, frameThrottle, isMenu);
    }

    const speedRatio = this.state.speed / SCOOTER_PHYSICS.maxSpeed;
    this.scooterAudio.update(
      this.playerCrash.isActive ? 0 : speedRatio,
      this.playerCrash.isActive ? false : frameThrottle,
      !this.playerCrash.isActive && this.state.isDrifting,
      !this.playerCrash.isActive && this.state.boostTimer > 0,
      !isMenu && !blocked
    );

    this.sunLight.position.set(this.state.x + 32, this.state.y + 48, this.state.z + 36);
    this.sunLight.target.position.set(this.state.x, this.state.y, this.state.z);
    this.sunLight.target.updateMatrixWorld();

    this.cameraCtrl.update(
      this.camera,
      this.state,
      this.cityWorld.colliders,
      store.cameraPreset,
      store.cameraDistance,
      isMenu,
      this.input.isDragging,
      frameDt,
      this.elapsed,
      this.lastCrashFocus
    );

    this.renderer.render(this.scene, this.camera);

    if (now - this.lastHudPush > 60) {
      this.lastHudPush = now;
      const chargeNorm = clamp(this.state.driftCharge / SCOOTER_PHYSICS.driftChargeTier2, 0, 1);
      this.onHudUpdate({
        speedKmh: Math.round(Math.abs(this.state.forwardSpeed) * 3.55),
        speedRatio: clamp(speedRatio, 0, 1.35),
        isDrifting: !this.playerCrash.isActive && this.state.isDrifting,
        driftTier: this.state.driftTier,
        driftProgress: chargeNorm,
        isBoosting: !this.playerCrash.isActive && this.state.boostTimer > 0,
        isReversing: this.state.isReversing,
        isBraking: this.state.isBraking,
        grounded: this.state.grounded,
        surface: this.state.surface,
        actionActive: this.state.actionTimer > 0.05,
        fps: this.currentFps,
        parcel: this.lastParcelSnap,
        cityId: this.activeCitySpec.id,
        cityName: this.activeCitySpec.name,
        crashState: this.playerCrash.state,
        parcelNotice: this.parcelNotice,
      });
    }
  };

  private emitDiscovery(toast: DiscoveryToast): void {
    if (this.discoveryTimer !== null) window.clearTimeout(this.discoveryTimer);
    this.onDiscovery?.(toast);
    this.discoveryTimer = window.setTimeout(() => {
      this.onDiscovery?.(null);
      this.discoveryTimer = null;
    }, 4500);
  }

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

    const groundY = sampleCityHeight(this.activeCitySpec.id, s.x, s.z).height;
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
      this.smokeTimer = isBoost ? 0.025 : throttle ? 0.07 : 0.22;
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
          sampleCityHeight(this.activeCitySpec.id, this.tirePos.x, this.tirePos.z).height,
          this.tirePos.z,
          s.yaw + s.driftSlipVisual
        );
        this.particles.emit({
          x: this.tirePos.x,
          y: this.tirePos.y + 0.12,
          z: this.tirePos.z,
          vx: (Math.random() - 0.5) * 1.4,
          vy: 0.7 + Math.random() * 0.5,
          vz: (Math.random() - 0.5) * 1.4,
          color: "#ffffff",
          life: 0.48,
          startScale: 0.26,
          endScale: 0.82,
          opacity: 0.55,
        });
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

  private spawnCrashDust(x: number, y: number, z: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      this.particles.emit({
        x: x + Math.cos(a) * 0.35,
        y: Math.max(0.14, y - 0.15),
        z: z + Math.sin(a) * 0.35,
        vx: Math.cos(a) * (1.2 + Math.random() * 2.4),
        vy: 0.7 + Math.random() * 1.1,
        vz: Math.sin(a) * (1.2 + Math.random() * 2.4),
        color: i % 2 === 0 ? "#e8dcc4" : "#cbd5e1",
        life: 0.55,
        startScale: 0.28,
        endScale: 0.95,
        opacity: 0.65,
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
    if (this.discoveryTimer !== null) window.clearTimeout(this.discoveryTimer);
    if (this.audioErrorTimer !== null) window.clearTimeout(this.audioErrorTimer);
    setActiveGroundSampler(null);
    this.input.detach();
    this.resizeObserver.disconnect();
    this.unsubStore();
    this.unsubAudioStatus();
    this.unsubActiveRec();
    this.scooterAudio.dispose();
    this.dialogue.dispose();
    this.audioManager.dispose();
    this.clearRiderMount();
    this.cityTracker.dispose();
    this.sharedTracker.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

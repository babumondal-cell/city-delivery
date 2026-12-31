import * as THREE from "three";
import { DEFAULT_SCOOTER_PALETTE, SCOOTER_PHYSICS } from "@/data/scooterConfig";
import { CHARACTER_MAP, SCOOTER_MODEL_MAP } from "@/data/characters";
import { KOLKATA_SPEC, sampleKolkataHeight } from "@/data/cities/kolkata";
import { CityLandmark } from "@/data/cities/types";
import { DialogueEventId, SoundEffectId } from "@/data/audio/dialogueDefinitions";
import { VoicePackId } from "@/data/audio/voicePacks";
import { setActiveGroundSampler } from "@/data/testArenaConfig";
import { createProceduralTextures } from "@/components/environment/proceduralTextures";
import { buildKolkataCity, KolkataCityHandle } from "@/components/environment/kolkataCity";
import { buildScooterRig, ScooterRig } from "@/components/player/scooterModel";
import { buildCharacterRig, RiderRig } from "@/components/player/riderModel";
import { ScooterParticleEffects } from "@/components/player/particleEffects";
import { MinimapFrameData } from "@/components/city/CityMinimap";
import { ChaseCameraController } from "@/systems/camera/chaseCamera";
import { InputManager, TouchInputState } from "@/systems/input/inputManager";
import { AudioManager } from "@/systems/audio/AudioManager";
import { DialogueController, SubtitlePayload } from "@/systems/audio/DialogueController";
import { ScooterAudio } from "@/systems/audio/scooterAudio";
import { buildCityGraph, findNearestNode, findRoute } from "@/systems/city/cityNavigation";
import { TrafficSystem } from "@/systems/traffic/TrafficSystem";
import { RacerAISystem } from "@/systems/racing/RacerAISystem";
import { ParcelSnapshot, ParcelSystem } from "@/systems/parcel/ParcelSystem";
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
  cityName: string;
}

export interface DiscoveryToast {
  id: number;
  name: string;
  localName?: string;
  description: string;
  rewardCoins: number;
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
 * Self-contained Three.js runtime powering City Delivery Rush — Kolkata Open-World!
 * Integrates:
 * - Existing scooter physics, drift/boost, camera, 9 parody characters, Garage & GLB uploads
 * - Real 179 Hindi MP3 voice clips + AudioManager + MemeSoundManager
 * - Full 640m Kolkata map (Victoria Memorial, Howrah Bridge, Science City, Alipore Zoo,
 *   Nicco Park, Park Street, New Market, Esplanade, Hooghly River, animated Tram!)
 * - 28 AI traffic vehicles obeying traffic lights + Indian left-hand lane discipline
 * - 6 competitive AI delivery riders + open-world Parcel Rush (pickup, steal, deliver, win!)
 * - Landmark discovery rewards + GPS shortest-path minimap sync!
 */
export class CityDeliveryEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private tracker = new ResourceTracker();

  private city: KolkataCityHandle;
  private cityGraph = buildCityGraph(KOLKATA_SPEC);
  private traffic: TrafficSystem;
  private aiRacers: RacerAISystem;
  private parcelSys: ParcelSystem;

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

  private state = createInitialScooterState();
  private wasGrounded = true;
  private wasDrifting = false;
  private driftPeakTier: 0 | 1 | 2 = 0;
  private manualWaypoint: CityLandmark | null = null;
  private routePoints: Array<{ x: number; z: number }> = [];
  private routeTimer = 0;
  private tramBellCooldown = 0;
  private discoverySeq = 0;
  private lastParcelSnap: ParcelSnapshot;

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
  private onDiscovery?: (toast: DiscoveryToast | null) => void;
  private onMinimapRef?: React.MutableRefObject<MinimapFrameData>;
  private discoveryTimer: number | null = null;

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
    onAudioStatus?: (status: AudioSystemStatus) => void,
    onDiscovery?: (toast: DiscoveryToast | null) => void,
    minimapRef?: React.MutableRefObject<MinimapFrameData>
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onSubtitle = onSubtitle;
    this.onAudioStatus = onAudioStatus;
    this.onDiscovery = onDiscovery;
    this.onMinimapRef = minimapRef;

    // Plug Kolkata bridge/road elevation sampler straight into existing scooter physics!
    setActiveGroundSampler(sampleKolkataHeight);

    // Spawn at Chowringhee Rd looking toward Park Street, Esplanade & Victoria Memorial!
    this.state.x = KOLKATA_SPEC.spawn.x;
    this.state.y = 0;
    this.state.z = KOLKATA_SPEC.spawn.z;
    this.state.yaw = KOLKATA_SPEC.spawn.yaw;

    // Centralized audio system
    this.dialogue = new DialogueController(this.audioManager, this.onSubtitle);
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
      useSpeechFallback: s.useSpeechFallback,
      subtitlesEnabled: s.subtitlesEnabled,
    });
    void this.audioManager.loadManifest().then(() => {
      this.dialogue.preloadInitial();
      this.pushAudioStatus();
    });
    this.unsubAudioStatus = this.audioManager.onStatusChange(() => this.pushAudioStatus());

    // Renderer tuned for broad city vista & strong mobile FPS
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

    // Kolkata sunlit atmosphere with wide city horizon
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(KOLKATA_SPEC.palette.skyMid);
    this.scene.fog = new THREE.Fog(KOLKATA_SPEC.palette.fogColor, 175, 490);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(55, w / h, 0.3, 680);
    this.renderer.setSize(w, h, false);

    // Hemisphere + crisp player-following shadow frustum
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

    // Shared procedural textures & Kolkata Open-World City
    const textures = createProceduralTextures(this.tracker);
    this.city = buildKolkataCity(textures, this.tracker);
    this.scene.add(this.city.group);

    // Normal AI City Traffic + 6 Competitive AI Riders + Open-World Parcel Rush
    this.traffic = new TrafficSystem(this.cityGraph, this.city.signals, this.tracker);
    this.scene.add(this.traffic.group);

    this.aiRacers = new RacerAISystem(this.cityGraph, textures, this.tracker);
    this.scene.add(this.aiRacers.group);

    this.parcelSys = new ParcelSystem(KOLKATA_SPEC.landmarks, this.tracker);
    this.scene.add(this.parcelSys.group);

    this.lastParcelSnap = {
      holder: "none",
      holderName: "Unclaimed",
      pickupLandmark: KOLKATA_SPEC.landmarks[7],
      dropLandmark: KOLKATA_SPEC.landmarks[1],
      playerDeliveries: 0,
      targetDeliveries: 3,
      distanceToGoalM: 120,
    };

    // Player Scooter & Customizable Rider
    this.scooter = buildScooterRig(DEFAULT_SCOOTER_PALETTE, textures, this.tracker);
    this.scene.add(this.scooter.root);
    this.applyActiveLoadout();

    // Pooled VFX particles + skid marks
    this.particles = new ScooterParticleEffects(textures, this.tracker);
    this.scene.add(this.particles.group);

    // Input wiring (paused while modals open)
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

    // Store reactive sync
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

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.syncVisuals(0);
    this.cameraCtrl.update(
      this.camera,
      this.state,
      this.city.colliders,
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
    useGameStore.getState().setMode("playing");
    void this.audioManager.playMusic();
    this.dialogue.triggerEvent("race_start", { force: true });
  }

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
    this.state.x = KOLKATA_SPEC.spawn.x;
    this.state.y = 0;
    this.state.z = KOLKATA_SPEC.spawn.z;
    this.state.yaw = KOLKATA_SPEC.spawn.yaw;
    this.wasGrounded = true;
    this.wasDrifting = false;
    this.driftPeakTier = 0;
    this.particles.clearSkids();
    const store = useGameStore.getState();
    this.cameraCtrl.snapBehind(this.state, store.cameraPreset, store.cameraDistance);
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

  private loop = (now: number) => {
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const frameDt = Math.min(rawDt, 0.05);
    this.elapsed += frameDt;

    this.frameCounter++;
    this.fpsTimer += rawDt;
    if (this.fpsTimer >= 0.4) {
      this.currentFps = Math.round(this.frameCounter / this.fpsTimer);
      this.frameCounter = 0;
      this.fpsTimer = 0;
    }

    const store = useGameStore.getState();
    const isMenu = store.mode === "menu";
    const blocked = store.showGarage || store.showAudioSettings || store.showCitySelection;

    this.accumulator += frameDt;
    let frameThrottle = false;
    while (this.accumulator >= FIXED_DT) {
      this.accumulator -= FIXED_DT;

      // Always animate Kolkata world (river, Ferris wheel, tram, traffic!) even behind title screen!
      this.city.update(FIXED_DT, this.elapsed);
      const tEvents = this.traffic.update(FIXED_DT, this.elapsed, this.state);
      const rEvents = this.aiRacers.update(
        FIXED_DT,
        this.elapsed,
        this.state,
        this.parcelSys.currentTarget
      );

      if (!isMenu && !blocked) {
        const input = this.input.getVehicleInput();
        frameThrottle = input.throttle;
        const events = stepScooterPhysics(
          this.state,
          input,
          this.city.colliders,
          [],
          FIXED_DT,
          this.getStatModifiers()
        );

        // Parcel Rush updates (pickup, steal, deliver, win!)
        const pRes = this.parcelSys.update(
          FIXED_DT,
          this.elapsed,
          this.state,
          this.aiRacers.riders,
          rEvents.bumpedRiderId
        );
        this.lastParcelSnap = pRes.snapshot;

        if (pRes.events.pickedUpBy === "player") {
          this.dialogue.triggerEvent("parcel_pickup");
        } else if (pRes.events.stolenFrom === "player" || pRes.events.stolenBy === "player") {
          this.dialogue.triggerEvent("parcel_stolen", { force: true });
          this.cameraCtrl.addShake(0.45);
        } else if (pRes.events.deliveredBy === "player") {
          useGameStore.getState().addDemoCoins(150);
          if (pRes.events.cupWon) {
            this.dialogue.triggerEvent("winning", { force: true });
          } else {
            this.dialogue.triggerEvent("delivery_success", { force: true });
          }
        }

        // Overtaking rival Hindi voice reaction!
        if (rEvents.overtook) {
          this.dialogue.triggerEvent("overtaking");
        }

        // Traffic collision & near-miss Hindi reactions!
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

        // Kolkata Tram Bell ambience when gliding past the yellow heritage tram!
        this.tramBellCooldown = Math.max(0, this.tramBellCooldown - FIXED_DT);
        const tp = this.city.getTramPosition();
        if (this.tramBellCooldown <= 0 && Math.hypot(this.state.x - tp.x, this.state.z - tp.z) < 26) {
          this.tramBellCooldown = 6.5;
          this.ringTramBell();
        }

        // Landmark Discovery checks
        for (const lm of KOLKATA_SPEC.landmarks) {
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

      // Compute shortest-path GPS route every 0.8s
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

    // Update minimap data ref directly (ZERO React re-render cost!)
    if (this.onMinimapRef) {
      const goal = this.manualWaypoint
        ? { x: this.manualWaypoint.dropX, z: this.manualWaypoint.dropZ }
        : this.parcelSys.currentTarget;
      this.onMinimapRef.current = {
        playerX: this.state.x,
        playerZ: this.state.z,
        playerYaw: this.state.yaw,
        traffic: this.traffic.agents.map((a) => ({ x: a.x, z: a.z })),
        rivals: this.aiRacers.riders.map((r) => ({ x: r.x, z: r.z, color: r.color })),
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

    this.syncVisuals(frameDt);
    this.emitContinuousParticles(frameDt, frameThrottle, isMenu);

    const speedRatio = this.state.speed / SCOOTER_PHYSICS.maxSpeed;
    this.scooterAudio.update(
      speedRatio,
      frameThrottle,
      this.state.isDrifting,
      this.state.boostTimer > 0,
      !isMenu && !blocked
    );

    // Keep crisp shadow map centered on player scooter across vast Kolkata
    this.sunLight.position.set(this.state.x + 32, this.state.y + 48, this.state.z + 36);
    this.sunLight.target.position.set(this.state.x, this.state.y, this.state.z);
    this.sunLight.target.updateMatrixWorld();

    this.cameraCtrl.update(
      this.camera,
      this.state,
      this.city.colliders,
      store.cameraPreset,
      store.cameraDistance,
      isMenu,
      this.input.isDragging,
      frameDt,
      this.elapsed
    );

    this.renderer.render(this.scene, this.camera);

    if (now - this.lastHudPush > 60) {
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
        parcel: this.lastParcelSnap,
        cityName: KOLKATA_SPEC.name,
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

    const groundY = sampleKolkataHeight(s.x, s.z).height;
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
          sampleKolkataHeight(this.tirePos.x, this.tirePos.z).height,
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
    setActiveGroundSampler(null);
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

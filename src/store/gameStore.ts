import { create } from "zustand";
import {
  CAMERA_MAX_DISTANCE,
  CAMERA_MIN_DISTANCE,
  CAMERA_PRESETS,
  CAMERA_PRESET_ORDER,
  CameraPresetId,
} from "@/data/scooterConfig";
import { DEFAULT_VOICE_PACK_ID, VoicePackId } from "@/data/audio/voicePacks";
import {
  CHARACTER_MAP,
  CharacterCustomization,
  CharacterId,
  defaultUnlockedIds,
  MAX_UPGRADE_LEVEL,
  SCOOTER_MODEL_MAP,
  ScooterModelId,
  ScooterUpgrades,
  UPGRADE_COSTS,
} from "@/data/characters";
import { CityId } from "@/data/cities/types";
import { ModelInspectionReport } from "@/utils/uploadValidator";
import { clamp } from "@/utils/math";

export type GameMode = "menu" | "playing";
export type PlayMode = "race" | "free_ride";

const SAVE_KEY = "city-delivery-rush-save-v3";

export interface CustomPortraitMeta {
  filename: string;
  mimeType: string;
  updatedAt: number;
}

export interface CustomModelMeta {
  filename: string;
  ext: "glb" | "gltf";
  sizeBytes: number;
  report: ModelInspectionReport;
  updatedAt: number;
}

interface PersistedSave {
  // Audio prefs
  audioEnabled: boolean;
  voiceEnabled: boolean;
  muted: boolean;
  masterVolume: number;
  dialogueVolume: number;
  sfxVolume: number;
  musicVolume: number;
  voicePackId: VoicePackId;
  useSpeechFallback: boolean;
  subtitlesEnabled: boolean;

  // Garage / Progression prefs (NO large binary blobs here — binaries live in IndexedDB!)
  coins: number;
  selectedCharacterId: CharacterId;
  unlockedCharacters: CharacterId[];
  unlockedScooters: ScooterModelId[];
  customizations: Partial<Record<CharacterId, CharacterCustomization>>;
  upgrades: Record<ScooterModelId, ScooterUpgrades>;
  customPortraitMeta: CustomPortraitMeta | null;
  customModelMeta: CustomModelMeta | null;
  useCustomModelInRace: boolean;

  // City progression
  selectedCityId: CityId;
  discoveredLandmarks: string[];
  playMode: PlayMode;
}

const DEFAULT_UPGRADES: Record<ScooterModelId, ScooterUpgrades> = {
  city_classic: { engine: 0, handling: 0, drift: 0 },
  bazaar_turbo: { engine: 0, handling: 0, drift: 0 },
  highway_spark: { engine: 0, handling: 0, drift: 0 },
};

const DEFAULT_SAVE: PersistedSave = {
  audioEnabled: true,
  voiceEnabled: true,
  muted: false,
  masterVolume: 0.85,
  dialogueVolume: 0.95,
  sfxVolume: 0.85,
  musicVolume: 0.55,
  voicePackId: DEFAULT_VOICE_PACK_ID,
  useSpeechFallback: false, // Real Hindi MP3 clips play by default — no robotic browser TTS!
  subtitlesEnabled: false, // Optional captions OFF by default so voice audio is primary!

  coins: 1000,
  selectedCharacterId: "raju_rush",
  unlockedCharacters: defaultUnlockedIds(),
  unlockedScooters: ["city_classic"],
  customizations: {},
  upgrades: DEFAULT_UPGRADES,
  customPortraitMeta: null,
  customModelMeta: null,
  useCustomModelInRace: false,

  selectedCityId: "kolkata",
  discoveredLandmarks: [],
  playMode: "race",
};

function loadSave(): PersistedSave {
  if (typeof window === "undefined") return DEFAULT_SAVE;
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return DEFAULT_SAVE;
    const parsed = JSON.parse(raw) as Partial<PersistedSave>;
    return {
      ...DEFAULT_SAVE,
      ...parsed,
      masterVolume: clamp(parsed.masterVolume ?? DEFAULT_SAVE.masterVolume, 0, 1),
      dialogueVolume: clamp(parsed.dialogueVolume ?? DEFAULT_SAVE.dialogueVolume, 0, 1),
      sfxVolume: clamp(parsed.sfxVolume ?? DEFAULT_SAVE.sfxVolume, 0, 1),
      musicVolume: clamp(parsed.musicVolume ?? DEFAULT_SAVE.musicVolume, 0, 1),
      unlockedCharacters: Array.isArray(parsed.unlockedCharacters)
        ? Array.from(new Set([...defaultUnlockedIds(), ...parsed.unlockedCharacters]))
        : defaultUnlockedIds(),
      unlockedScooters: Array.isArray(parsed.unlockedScooters)
        ? Array.from(new Set(["city_classic" as ScooterModelId, ...parsed.unlockedScooters]))
        : ["city_classic"],
      upgrades: {
        city_classic: { ...DEFAULT_UPGRADES.city_classic, ...(parsed.upgrades?.city_classic ?? {}) },
        bazaar_turbo: { ...DEFAULT_UPGRADES.bazaar_turbo, ...(parsed.upgrades?.bazaar_turbo ?? {}) },
        highway_spark: { ...DEFAULT_UPGRADES.highway_spark, ...(parsed.upgrades?.highway_spark ?? {}) },
      },
    };
  } catch {
    return DEFAULT_SAVE;
  }
}

function persistSave(s: GameStoreState): void {
  if (typeof window === "undefined") return;
  const payload: PersistedSave = {
    audioEnabled: s.audioEnabled,
    voiceEnabled: s.voiceEnabled,
    muted: s.muted,
    masterVolume: s.masterVolume,
    dialogueVolume: s.dialogueVolume,
    sfxVolume: s.sfxVolume,
    musicVolume: s.musicVolume,
    voicePackId: s.voicePackId,
    useSpeechFallback: s.useSpeechFallback,
    subtitlesEnabled: s.subtitlesEnabled,
    coins: s.coins,
    selectedCharacterId: s.selectedCharacterId,
    unlockedCharacters: s.unlockedCharacters,
    unlockedScooters: s.unlockedScooters,
    customizations: s.customizations,
    upgrades: s.upgrades,
    customPortraitMeta: s.customPortraitMeta,
    customModelMeta: s.customModelMeta,
    useCustomModelInRace: s.useCustomModelInRace,
    selectedCityId: s.selectedCityId,
    discoveredLandmarks: s.discoveredLandmarks,
    playMode: s.playMode,
  };
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

/** Returns merged effective customization for any character ID. */
export function getEffectiveCustomization(
  charId: CharacterId,
  overrides: Partial<Record<CharacterId, CharacterCustomization>>
): CharacterCustomization {
  const spec = CHARACTER_MAP[charId] ?? CHARACTER_MAP.raju_rush;
  return { ...spec.defaults, ...(overrides[charId] ?? {}) };
}

interface GameStoreState extends PersistedSave {
  mode: GameMode;
  cameraPreset: CameraPresetId;
  cameraDistance: number;
  showControlsGuide: boolean;
  showMobileControls: boolean;
  showFps: boolean;
  showAudioSettings: boolean;
  showGarage: boolean;
  showCitySelection: boolean;
  photoMode: boolean;
  /** Runtime object URL created from IndexedDB portrait blob (not serialized) */
  customPortraitUrl: string | null;
  /** Bump counter to signal engine when IndexedDB custom model changes */
  customModelRevision: number;

  setMode: (mode: GameMode) => void;
  setCameraPreset: (preset: CameraPresetId) => void;
  cycleCameraPreset: () => void;
  setCameraDistance: (distance: number) => void;
  nudgeCameraDistance: (delta: number) => void;

  // Audio controls
  toggleMute: () => void;
  setAudioEnabled: (enabled: boolean) => void;
  setVoiceEnabled: (enabled: boolean) => void;
  setMasterVolume: (v: number) => void;
  setDialogueVolume: (v: number) => void;
  setSfxVolume: (v: number) => void;
  setMusicVolume: (v: number) => void;
  setVoicePackId: (id: VoicePackId) => void;
  setUseSpeechFallback: (enabled: boolean) => void;
  setSubtitlesEnabled: (enabled: boolean) => void;
  hydrateSave: () => void;

  // Garage / Character / Customization / Upgrades
  selectCharacter: (id: CharacterId) => void;
  unlockCharacter: (id: CharacterId) => boolean;
  updateCustomization: (charId: CharacterId, patch: Partial<CharacterCustomization>) => void;
  resetCustomization: (charId: CharacterId) => void;
  unlockScooter: (id: ScooterModelId) => boolean;
  upgradeScooterStat: (id: ScooterModelId, stat: keyof ScooterUpgrades) => boolean;
  addDemoCoins: (amount: number) => void;

  setCustomPortrait: (meta: CustomPortraitMeta | null, objectUrl: string | null) => void;
  setCustomModel: (meta: CustomModelMeta | null) => void;
  setUseCustomModelInRace: (use: boolean) => void;

  // UI toggles
  setShowControlsGuide: (show: boolean) => void;
  toggleControlsGuide: () => void;
  setShowMobileControls: (show: boolean) => void;
  toggleMobileControls: () => void;
  toggleFps: () => void;
  setShowAudioSettings: (show: boolean) => void;
  toggleAudioSettings: () => void;
  setShowGarage: (show: boolean) => void;
  toggleGarage: () => void;
  setShowCitySelection: (show: boolean) => void;
  toggleCitySelection: () => void;
  setPhotoMode: (enabled: boolean) => void;
  selectCity: (id: CityId) => void;
  setPlayMode: (mode: PlayMode) => void;
  markLandmarkDiscovered: (landmarkId: string, rewardCoins: number) => boolean;
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  ...DEFAULT_SAVE,
  mode: "menu",
  cameraPreset: "medium",
  cameraDistance: CAMERA_PRESETS.medium.distance,
  showControlsGuide: true,
  showMobileControls: false,
  showFps: false,
  showAudioSettings: false,
  showGarage: false,
  showCitySelection: false,
  photoMode: false,
  customPortraitUrl: null,
  customModelRevision: 0,

  setMode: (mode) => set({ mode }),

  setCameraPreset: (cameraPreset) =>
    set({ cameraPreset, cameraDistance: CAMERA_PRESETS[cameraPreset].distance }),

  cycleCameraPreset: () =>
    set((s) => {
      const idx = CAMERA_PRESET_ORDER.indexOf(s.cameraPreset);
      const next = CAMERA_PRESET_ORDER[(idx + 1) % CAMERA_PRESET_ORDER.length];
      return { cameraPreset: next, cameraDistance: CAMERA_PRESETS[next].distance };
    }),

  setCameraDistance: (distance) =>
    set({ cameraDistance: clamp(distance, CAMERA_MIN_DISTANCE, CAMERA_MAX_DISTANCE) }),

  nudgeCameraDistance: (delta) =>
    set((s) => ({
      cameraDistance: clamp(s.cameraDistance + delta, CAMERA_MIN_DISTANCE, CAMERA_MAX_DISTANCE),
    })),

  toggleMute: () => {
    set((s) => ({ muted: !s.muted }));
    persistSave(get());
  },
  setAudioEnabled: (audioEnabled) => {
    set({ audioEnabled });
    persistSave(get());
  },
  setVoiceEnabled: (voiceEnabled) => {
    set({ voiceEnabled });
    persistSave(get());
  },
  setMasterVolume: (v) => {
    set({ masterVolume: clamp(v, 0, 1) });
    persistSave(get());
  },
  setDialogueVolume: (v) => {
    set({ dialogueVolume: clamp(v, 0, 1) });
    persistSave(get());
  },
  setSfxVolume: (v) => {
    set({ sfxVolume: clamp(v, 0, 1) });
    persistSave(get());
  },
  setMusicVolume: (v) => {
    set({ musicVolume: clamp(v, 0, 1) });
    persistSave(get());
  },
  setVoicePackId: (voicePackId) => {
    set({ voicePackId });
    persistSave(get());
  },
  setUseSpeechFallback: (useSpeechFallback) => {
    set({ useSpeechFallback });
    persistSave(get());
  },
  setSubtitlesEnabled: (subtitlesEnabled) => {
    set({ subtitlesEnabled });
    persistSave(get());
  },
  hydrateSave: () => {
    set(loadSave());
  },

  selectCharacter: (id) => {
    const s = get();
    if (!s.unlockedCharacters.includes(id)) return;
    const spec = CHARACTER_MAP[id];
    set({
      selectedCharacterId: id,
      // Auto-pair the character's signature voice pack when switching riders
      voicePackId: spec ? spec.voicePackId : s.voicePackId,
    });
    persistSave(get());
  },

  unlockCharacter: (id) => {
    const s = get();
    if (s.unlockedCharacters.includes(id)) return true;
    const spec = CHARACTER_MAP[id];
    if (!spec || s.coins < spec.unlockCost) return false;
    set({
      coins: s.coins - spec.unlockCost,
      unlockedCharacters: [...s.unlockedCharacters, id],
      selectedCharacterId: id,
      voicePackId: spec.voicePackId,
    });
    persistSave(get());
    return true;
  },

  updateCustomization: (charId, patch) => {
    const s = get();
    const current = getEffectiveCustomization(charId, s.customizations);
    const next = { ...current, ...patch };
    set({ customizations: { ...s.customizations, [charId]: next } });
    persistSave(get());
  },

  resetCustomization: (charId) => {
    const s = get();
    const next = { ...s.customizations };
    delete next[charId];
    set({ customizations: next });
    persistSave(get());
  },

  unlockScooter: (id) => {
    const s = get();
    if (s.unlockedScooters.includes(id)) return true;
    const spec = SCOOTER_MODEL_MAP[id];
    if (!spec || s.coins < spec.cost) return false;
    set({
      coins: s.coins - spec.cost,
      unlockedScooters: [...s.unlockedScooters, id],
    });
    persistSave(get());
    return true;
  },

  upgradeScooterStat: (id, stat) => {
    const s = get();
    const current = s.upgrades[id] ?? { engine: 0, handling: 0, drift: 0 };
    const lvl = current[stat];
    if (lvl >= MAX_UPGRADE_LEVEL) return false;
    const cost = UPGRADE_COSTS[lvl + 1];
    if (s.coins < cost) return false;
    set({
      coins: s.coins - cost,
      upgrades: {
        ...s.upgrades,
        [id]: { ...current, [stat]: lvl + 1 },
      },
    });
    persistSave(get());
    return true;
  },

  addDemoCoins: (amount) => {
    set((s) => ({ coins: Math.max(0, s.coins + amount) }));
    persistSave(get());
  },

  setCustomPortrait: (meta, objectUrl) => {
    const prev = get().customPortraitUrl;
    if (prev && prev !== objectUrl) {
      try {
        URL.revokeObjectURL(prev);
      } catch {
        // ignore
      }
    }
    set({ customPortraitMeta: meta, customPortraitUrl: objectUrl });
    persistSave(get());
  },

  setCustomModel: (meta) => {
    set((s) => ({
      customModelMeta: meta,
      useCustomModelInRace: meta ? s.useCustomModelInRace : false,
      customModelRevision: s.customModelRevision + 1,
    }));
    persistSave(get());
  },

  setUseCustomModelInRace: (useCustomModelInRace) => {
    set({ useCustomModelInRace });
    persistSave(get());
  },

  setShowControlsGuide: (showControlsGuide) => set({ showControlsGuide }),
  toggleControlsGuide: () => set((s) => ({ showControlsGuide: !s.showControlsGuide })),
  setShowMobileControls: (showMobileControls) => set({ showMobileControls }),
  toggleMobileControls: () => set((s) => ({ showMobileControls: !s.showMobileControls })),
  toggleFps: () => set((s) => ({ showFps: !s.showFps })),
  setShowAudioSettings: (showAudioSettings) => set({ showAudioSettings }),
  toggleAudioSettings: () => set((s) => ({ showAudioSettings: !s.showAudioSettings })),
  setShowGarage: (showGarage) => set({ showGarage }),
  toggleGarage: () => set((s) => ({ showGarage: !s.showGarage })),
  setShowCitySelection: (showCitySelection) => set({ showCitySelection }),
  toggleCitySelection: () => set((s) => ({ showCitySelection: !s.showCitySelection })),
  setPhotoMode: (photoMode) => set({ photoMode }),
  selectCity: (selectedCityId) => {
    set({ selectedCityId });
    persistSave(get());
  },
  setPlayMode: (playMode) => {
    set({ playMode });
    persistSave(get());
  },
  markLandmarkDiscovered: (landmarkId, rewardCoins) => {
    const s = get();
    if (s.discoveredLandmarks.includes(landmarkId)) return false;
    set({
      discoveredLandmarks: [...s.discoveredLandmarks, landmarkId],
      coins: s.coins + rewardCoins,
    });
    persistSave(get());
    return true;
  },
}));

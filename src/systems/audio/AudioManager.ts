import { clamp } from "@/utils/math";

export interface AudioLoadError {
  path: string;
  filename: string;
  message: string;
}

export interface AudioBufferLoadResult {
  buffer: AudioBuffer | null;
  error: AudioLoadError | null;
}

export interface AudioManifest {
  version: number;
  voiceSource?: string;
  installedFiles: string[];
  musicTracks: Array<{ id: string; label: string; path: string }>;
}

export interface AudioSettings {
  audioEnabled: boolean;
  voiceEnabled: boolean;
  muted: boolean;
  masterVolume: number; // 0..1
  dialogueVolume: number; // 0..1
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
}

/**
 * Centralized Web Audio bus manager, manifest-aware asset loader, and AudioBuffer cache.
 * - Zero 404 console spam: probes `/audio/manifest.json` once to know which recorded files exist.
 * - Never reloads the same AudioBuffer twice.
 * - Respects browser autoplay restrictions (unlocks cleanly on first user gesture).
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dialogueGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private bufferCache = new Map<string, AudioBuffer>();
  private loadingPromises = new Map<string, Promise<AudioBufferLoadResult>>();
  private installedFiles = new Set<string>();
  private musicTracks: AudioManifest["musicTracks"] = [];
  private manifestLoaded = false;
  private manifestPromise: Promise<void> | null = null;
  private currentMusicSrc: AudioBufferSourceNode | null = null;
  private currentMusicPath: string | null = null;
  private lastErrorInfo: AudioLoadError | null = null;

  private isDucked = false;
  private voiceSourceLabel = "";
  private settings: AudioSettings = {
    audioEnabled: true,
    voiceEnabled: true,
    muted: false,
    masterVolume: 0.85,
    dialogueVolume: 0.95,
    sfxVolume: 0.85,
    musicVolume: 0.55,
  };

  private statusListeners = new Set<() => void>();

  onStatusChange(cb: () => void): () => void {
    this.statusListeners.add(cb);
    return () => this.statusListeners.delete(cb);
  }

  private emitStatus(): void {
    this.statusListeners.forEach((cb) => cb());
  }

  get context(): AudioContext | null {
    return this.ctx;
  }

  get isUnlocked(): boolean {
    return this.ctx !== null && this.ctx.state === "running";
  }

  get dialogueBus(): GainNode | null {
    return this.dialogueGain;
  }

  get sfxBus(): GainNode | null {
    return this.sfxGain;
  }

  get engineBus(): GainNode | null {
    return this.engineGain;
  }

  get sharedNoiseBuffer(): AudioBuffer | null {
    return this.noiseBuffer;
  }

  get installedFileCount(): number {
    return this.installedFiles.size;
  }

  get voiceSource(): string {
    return this.voiceSourceLabel;
  }

  get installedMusicCount(): number {
    return this.musicTracks.filter((t) => this.installedFiles.has(t.path)).length;
  }

  get isManifestReady(): boolean {
    return this.manifestLoaded;
  }

  get lastError(): AudioLoadError | null {
    return this.lastErrorInfo;
  }

  clearLastError(): void {
    if (!this.lastErrorInfo) return;
    this.lastErrorInfo = null;
    this.emitStatus();
  }

  hasFile(path: string): boolean {
    return this.installedFiles.has(path);
  }

  /** Fetch `/audio/manifest.json` once (no repeated 404 probes for missing voice clips). */
  loadManifest(): Promise<void> {
    if (this.manifestPromise) return this.manifestPromise;
    this.manifestPromise = (async () => {
      try {
        const res = await fetch("/audio/manifest.json", { cache: "no-cache" });
        if (res.ok) {
          const data = (await res.json()) as Partial<AudioManifest>;
          this.installedFiles = new Set(Array.isArray(data.installedFiles) ? data.installedFiles : []);
          this.musicTracks = Array.isArray(data.musicTracks) ? data.musicTracks : [];
          this.voiceSourceLabel = typeof data.voiceSource === "string" ? data.voiceSource : "";
        }
      } catch {
        // Offline or missing manifest -> proceed gracefully with procedural SFX & optional TTS fallback
      } finally {
        this.manifestLoaded = true;
        this.emitStatus();
      }
    })();
    return this.manifestPromise;
  }

  /** Initialize and/or resume the Web Audio graph inside a user gesture handler. */
  unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.dialogueGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.engineGain = this.ctx.createGain();

        this.dialogueGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.musicGain.connect(this.masterGain);
        this.engineGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        // Shared 1.5s white noise buffer for tire hiss, turbo rush, bonks, and wind
        const bufSize = Math.floor(this.ctx.sampleRate * 1.5);
        this.noiseBuffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
        const ch = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufSize; i++) {
          ch[i] = Math.random() * 2 - 1;
        }

        this.applyGains();
        this.loadManifest();
        this.emitStatus();
      } catch {
        return;
      }
    }

    if (this.ctx.state === "suspended") {
      this.ctx.resume().then(() => this.emitStatus()).catch(() => {});
    }
  }

  /** Ensures AudioContext exists and is resumed before immediate playback (fixes first-click race). */
  async ensureRunning(): Promise<boolean> {
    if (!this.ctx) {
      this.unlock();
    }
    if (!this.ctx) return false;
    if (this.ctx.state === "suspended") {
      try {
        await this.ctx.resume();
        this.emitStatus();
      } catch {
        return false;
      }
    }
    return this.ctx.state === "running";
  }

  updateSettings(next: Partial<AudioSettings>): void {
    this.settings = { ...this.settings, ...next };
    this.applyGains();
    if (!this.settings.audioEnabled || this.settings.muted) {
      this.stopMusic();
    } else if (this.currentMusicPath && !this.currentMusicSrc) {
      void this.playMusic(this.currentMusicPath);
    }
  }

  getSettings(): AudioSettings {
    return { ...this.settings };
  }

  setDucked(ducked: boolean): void {
    if (this.isDucked === ducked) return;
    this.isDucked = ducked;
    this.applyGains();
  }

  private applyGains(): void {
    if (!this.ctx || !this.masterGain || !this.dialogueGain || !this.sfxGain || !this.musicGain || !this.engineGain) {
      return;
    }
    const t = this.ctx.currentTime;
    const enabled = this.settings.audioEnabled && !this.settings.muted;
    const masterVal = enabled ? clamp(this.settings.masterVolume, 0, 1) : 0;
    const duckFactor = this.isDucked ? 0.35 : 1.0;
    const engineDuck = this.isDucked ? 0.55 : 1.0;

    this.masterGain.gain.setTargetAtTime(masterVal, t, 0.03);
    this.dialogueGain.gain.setTargetAtTime(
      this.settings.voiceEnabled ? clamp(this.settings.dialogueVolume, 0, 1) : 0,
      t,
      0.03
    );
    this.sfxGain.gain.setTargetAtTime(clamp(this.settings.sfxVolume, 0, 1), t, 0.03);
    this.musicGain.gain.setTargetAtTime(clamp(this.settings.musicVolume, 0, 1) * duckFactor, t, 0.08);
    this.engineGain.gain.setTargetAtTime(clamp(this.settings.sfxVolume, 0, 1) * 0.72 * engineDuck, t, 0.06);
  }

  /**
   * Fetch & decode an AudioBuffer once, caching the result so repeated plays never re-fetch.
   * Reports exact filename & error when loading or decoding fails (never silently swallows).
   */
  async getOrLoadBufferDetailed(path: string, allowUnlisted = false): Promise<AudioBufferLoadResult> {
    const filename = path.split("/").pop() || path;
    const cached = this.bufferCache.get(path);
    if (cached) return { buffer: cached, error: null };

    if (!this.manifestLoaded) {
      await this.loadManifest();
    }
    if (!this.ctx) {
      const error = { path, filename, message: "AudioContext is not initialized yet." };
      return { buffer: null, error };
    }
    if (!allowUnlisted && !this.installedFiles.has(path)) {
      const error = {
        path,
        filename,
        message: `File not registered in /audio/manifest.json (missing upload or not installed).`,
      };
      this.lastErrorInfo = error;
      this.emitStatus();
      return { buffer: null, error };
    }

    const inFlight = this.loadingPromises.get(path);
    if (inFlight) return inFlight;

    const p = (async (): Promise<AudioBufferLoadResult> => {
      try {
        const res = await fetch(path);
        if (!res.ok) {
          const error = { path, filename, message: `HTTP ${res.status} (${res.statusText || "Failed to fetch"})` };
          this.lastErrorInfo = error;
          this.emitStatus();
          return { buffer: null, error };
        }
        const arr = await res.arrayBuffer();
        if (!this.ctx) {
          return { buffer: null, error: { path, filename, message: "AudioContext closed while loading." } };
        }
        const decoded = await this.ctx.decodeAudioData(arr);
        this.bufferCache.set(path, decoded);
        return { buffer: decoded, error: null };
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to decode MP3 audio data.";
        const error = { path, filename, message };
        this.lastErrorInfo = error;
        this.emitStatus();
        return { buffer: null, error };
      } finally {
        this.loadingPromises.delete(path);
      }
    })();

    this.loadingPromises.set(path, p);
    return p;
  }

  async getOrLoadBuffer(path: string): Promise<AudioBuffer | null> {
    const res = await this.getOrLoadBufferDetailed(path, false);
    return res.buffer;
  }

  preloadPaths(paths: string[]): void {
    if (!this.manifestLoaded) {
      void this.loadManifest().then(() => this.preloadPaths(paths));
      return;
    }
    for (let i = 0; i < paths.length; i++) {
      const p = paths[i];
      if (this.installedFiles.has(p) && !this.bufferCache.has(p)) {
        void this.getOrLoadBuffer(p);
      }
    }
  }

  async playMusic(path?: string): Promise<boolean> {
    const trackPath = path ?? this.musicTracks[0]?.path;
    if (!trackPath || !this.ctx || !this.musicGain || !this.installedFiles.has(trackPath)) {
      return false;
    }
    this.currentMusicPath = trackPath;
    if (!this.settings.audioEnabled || this.settings.muted) return false;

    const buf = await this.getOrLoadBuffer(trackPath);
    if (!buf || !this.ctx || !this.musicGain) return false;

    this.stopMusic(false);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(this.musicGain);
    src.start();
    this.currentMusicSrc = src;
    return true;
  }

  stopMusic(clearPath = true): void {
    if (this.currentMusicSrc) {
      try {
        this.currentMusicSrc.stop();
        this.currentMusicSrc.disconnect();
      } catch {
        // Already stopped
      }
      this.currentMusicSrc = null;
    }
    if (clearPath) this.currentMusicPath = null;
  }

  dispose(): void {
    this.stopMusic();
    this.bufferCache.clear();
    this.loadingPromises.clear();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.statusListeners.clear();
  }
}

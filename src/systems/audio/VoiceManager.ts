import { DialogueLine, VOICE_PACKS, VoicePack, VoicePackId } from "@/data/audio/voicePacks";
import { AudioManager } from "./AudioManager";

export type VoicePlaybackMode = "recorded" | "tts_fallback" | "subtitle_only";

export interface VoicePlayRequest {
  pack: VoicePack;
  line: DialogueLine;
  priority: number;
  useSpeechFallback: boolean;
  onStart?: (mode: VoicePlaybackMode) => void;
  onEnd?: () => void;
}

export interface DirectClipRequest {
  recordingId: string;
  audioPath: string;
  filename: string;
  priority: number;
  allowUnlisted?: boolean;
  onStart?: (durationMs: number) => void;
  onEnd?: () => void;
  onError?: (filename: string, message: string) => void;
}

/**
 * Character-specific dialogue & uploaded MP3 meme player.
 * - Priority preemption: higher-priority gameplay events interrupt lower ones cleanly.
 * - Zero overlapping voices: stops current buffer before starting a new clip.
 * - Automatically ducks music/engine buses while dialogue is active.
 * - Uses ONLY actual MP3 audio buffers for uploaded meme recordings (zero TTS substitution).
 */
export class VoiceManager {
  private audio: AudioManager;
  private activeSource: AudioBufferSourceNode | null = null;
  private activePriority = -1;
  private activeUntilMs = 0;
  private activeRecordingId: string | null = null;
  private playbackSeq = 0;
  private fallbackTimer: number | null = null;
  private cachedSpeechVoices: SpeechSynthesisVoice[] = [];
  private activeListeners = new Set<(recordingId: string | null) => void>();

  onActiveRecordingChange(cb: (recordingId: string | null) => void): () => void {
    this.activeListeners.add(cb);
    return () => this.activeListeners.delete(cb);
  }

  private emitActive(): void {
    this.activeListeners.forEach((cb) => cb(this.activeRecordingId));
  }

  get currentRecordingId(): string | null {
    return this.isSpeaking ? this.activeRecordingId : null;
  }

  constructor(audio: AudioManager) {
    this.audio = audio;
    this.refreshSpeechVoices();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.addEventListener?.("voiceschanged", this.refreshSpeechVoices);
    }
  }

  private refreshSpeechVoices = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      this.cachedSpeechVoices = window.speechSynthesis.getVoices();
    } catch {
      this.cachedSpeechVoices = [];
    }
  };

  get hasIndianSpeechVoice(): boolean {
    return this.cachedSpeechVoices.some((v) =>
      /^hi(-|_)?IN|^en(-|_)?IN/i.test(v.lang)
    );
  }

  get speechVoiceName(): string | null {
    const hi = this.pickSpeechVoice("male");
    return hi ? `${hi.name} (${hi.lang})` : null;
  }

  private pickSpeechVoice(gender: "male" | "female"): SpeechSynthesisVoice | null {
    if (this.cachedSpeechVoices.length === 0) this.refreshSpeechVoices();
    const list = this.cachedSpeechVoices;
    if (list.length === 0) return null;

    // Prefer genuine Indian Hindi first, then Indian English
    const hiVoices = list.filter((v) => /^hi(-|_)?IN/i.test(v.lang));
    const enInVoices = list.filter((v) => /^en(-|_)?IN/i.test(v.lang));
    const pool = hiVoices.length > 0 ? hiVoices : enInVoices.length > 0 ? enInVoices : list;

    if (gender === "female") {
      const fem = pool.find((v) => /female|woman|heera|kalpana|swara|neerja|veena|lekha|priya|aditi/i.test(v.name));
      if (fem) return fem;
    } else {
      const male = pool.find((v) => /male|man|madhur|prabhat|rishi|hemant|ravi/i.test(v.name));
      if (male) return male;
    }
    return pool[0] ?? null;
  }

  get isSpeaking(): boolean {
    return performance.now() < this.activeUntilMs;
  }

  get currentPriority(): number {
    return this.isSpeaking ? this.activePriority : -1;
  }

  preloadPack(packId: VoicePackId): void {
    const pack = VOICE_PACKS[packId];
    if (!pack) return;
    const paths: string[] = [];
    Object.values(pack.lines).forEach((arr) => {
      arr.forEach((line) => {
        if (line.preload) paths.push(line.audioPath);
      });
    });
    this.audio.preloadPaths(paths);
  }

  stop(): void {
    if (this.activeSource) {
      try {
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      this.activeSource = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    if (this.fallbackTimer !== null) {
      window.clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    this.activePriority = -1;
    this.activeUntilMs = 0;
    const hadId = this.activeRecordingId !== null;
    this.activeRecordingId = null;
    this.playbackSeq++;
    this.audio.setDucked(false);
    if (hadId) this.emitActive();
  }

  /**
   * Plays an actual uploaded MP3 file through Web Audio dialogueBus.
   * NEVER falls back to SpeechSynthesis or substitutes another clip.
   * Reports the exact filename & error via `onError` if loading/decoding fails.
   */
  playDirectClip(req: DirectClipRequest): boolean {
    const settings = this.audio.getSettings();
    if (!settings.audioEnabled || !settings.voiceEnabled || settings.muted) {
      return false;
    }

    if (this.isSpeaking && req.priority <= this.activePriority) {
      return false;
    }

    this.stop();
    const mySeq = ++this.playbackSeq;
    this.activePriority = req.priority;
    this.activeUntilMs = performance.now() + 4500;
    this.activeRecordingId = req.recordingId;
    this.audio.setDucked(true);
    this.emitActive();

    const finish = () => {
      if (this.playbackSeq !== mySeq) return;
      this.activePriority = -1;
      this.activeUntilMs = 0;
      this.activeRecordingId = null;
      this.audio.setDucked(false);
      this.emitActive();
      req.onEnd?.();
    };

    void (async () => {
      const running = await this.audio.ensureRunning();
      if (this.playbackSeq !== mySeq) return;
      if (!running || !this.audio.context || !this.audio.dialogueBus) {
        finish();
        req.onError?.(req.filename, "Browser blocked audio autoplay — click or press a key first.");
        return;
      }

      const loaded = await this.audio.getOrLoadBufferDetailed(req.audioPath, Boolean(req.allowUnlisted));
      if (this.playbackSeq !== mySeq) return;

      if (!loaded.buffer || !this.audio.context || !this.audio.dialogueBus) {
        const msg = loaded.error?.message ?? "Could not decode MP3 audio.";
        finish();
        console.error(`[MemeVoice] Failed to load "${req.filename}": ${msg}`);
        req.onError?.(req.filename, msg);
        return;
      }

      const src = this.audio.context.createBufferSource();
      src.buffer = loaded.buffer;
      src.connect(this.audio.dialogueBus);
      this.activeSource = src;
      const durationMs = Math.max(400, Math.round(loaded.buffer.duration * 1000));
      this.activeUntilMs = performance.now() + durationMs + 80;
      req.onStart?.(durationMs);

      src.onended = () => {
        if (this.activeSource === src) {
          this.activeSource = null;
          finish();
        }
      };
      src.start();
    })();

    return true;
  }

  /**
   * Attempt to play a dialogue line. Returns the playback mode used, or `null` if skipped due to priority.
   */
  play(req: VoicePlayRequest): VoicePlaybackMode | null {
    const settings = this.audio.getSettings();
    if (!settings.audioEnabled || !settings.voiceEnabled || settings.muted) {
      return null;
    }

    // Prevent lower-priority chatter from cutting off high-priority reactions
    if (this.isSpeaking && req.priority <= this.activePriority) {
      return null;
    }

    // Preempt lower-priority active dialogue
    this.stop();

    const finish = () => {
      this.activePriority = -1;
      this.activeUntilMs = 0;
      this.audio.setDucked(false);
      req.onEnd?.();
    };

    // 1. Real MP3/OGG audio buffer playback via Web Audio dialogueBus (handles first-click unlock & manifest race!)
    if (!this.audio.isManifestReady || this.audio.hasFile(req.line.audioPath)) {
      this.activePriority = req.priority;
      this.activeUntilMs = performance.now() + 2600;
      this.audio.setDucked(true);

      const currentToken = this.activeUntilMs;
      void (async () => {
        await this.audio.loadManifest();
        if (!this.audio.hasFile(req.line.audioPath)) {
          if (this.activeUntilMs === currentToken) finish();
          return;
        }
        const running = await this.audio.ensureRunning();
        if (!running || !this.audio.context || !this.audio.dialogueBus) {
          if (this.activeUntilMs === currentToken) finish();
          return;
        }
        const buf = await this.audio.getOrLoadBuffer(req.line.audioPath);
        if (!buf || !this.audio.context || !this.audio.dialogueBus) {
          if (this.activeUntilMs === currentToken) finish();
          return;
        }
        // Check if preempted by a higher-priority event while decoding
        if (this.activeUntilMs !== currentToken) return;

        const src = this.audio.context.createBufferSource();
        src.buffer = buf;
        src.connect(this.audio.dialogueBus);
        this.activeSource = src;
        this.activeUntilMs = performance.now() + buf.duration * 1000 + 80;
        req.onStart?.("recorded");
        src.onended = () => {
          if (this.activeSource === src) {
            this.activeSource = null;
            finish();
          }
        };
        src.start();
      })();
      return "recorded";
    }

    // 2. Optional browser SpeechSynthesis ONLY when a real MP3 file is missing & user explicitly enables TTS
    const canSpeak =
      req.useSpeechFallback &&
      typeof window !== "undefined" &&
      "speechSynthesis" in window &&
      typeof SpeechSynthesisUtterance !== "undefined";

    if (canSpeak) {
      try {
        const chosenVoice = this.pickSpeechVoice(req.pack.gender);
        const isHindiVoice = chosenVoice ? /^hi(-|_)?IN/i.test(chosenVoice.lang) : false;
        const utter = new SpeechSynthesisUtterance(
          isHindiVoice && req.line.ttsHi ? req.line.ttsHi : req.line.text
        );
        if (chosenVoice) {
          utter.voice = chosenVoice;
          utter.lang = chosenVoice.lang;
        } else {
          utter.lang = "en-IN";
        }
        utter.pitch = req.pack.ttsPitch;
        utter.rate = req.pack.ttsRate;
        utter.volume = Math.max(0, Math.min(1, settings.masterVolume * settings.dialogueVolume));

        this.activePriority = req.priority;
        this.activeUntilMs = performance.now() + 2400;
        this.audio.setDucked(true);
        req.onStart?.("tts_fallback");

        utter.onend = () => {
          if (this.fallbackTimer !== null) {
            window.clearTimeout(this.fallbackTimer);
            this.fallbackTimer = null;
          }
          finish();
        };
        utter.onerror = () => {
          if (this.fallbackTimer !== null) {
            window.clearTimeout(this.fallbackTimer);
            this.fallbackTimer = null;
          }
          finish();
        };

        // Safety timer in case a browser never fires onend
        this.fallbackTimer = window.setTimeout(finish, 3400);
        window.speechSynthesis.speak(utter);
        return "tts_fallback";
      } catch {
        // Fall through cleanly to subtitle-only mode
      }
    }

    // 3. Honest subtitle-only cue when recorded voice clip hasn't been installed yet
    const estMs = Math.max(1800, Math.min(3400, req.line.text.length * 68));
    this.activePriority = req.priority;
    this.activeUntilMs = performance.now() + estMs;
    req.onStart?.("subtitle_only");
    this.fallbackTimer = window.setTimeout(finish, estMs);
    return "subtitle_only";
  }

  dispose(): void {
    this.stop();
    this.activeListeners.clear();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.removeEventListener?.("voiceschanged", this.refreshSpeechVoices);
    }
  }
}

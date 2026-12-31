import { DIALOGUE_EVENTS, DialogueEventId, SoundEffectId } from "@/data/audio/dialogueDefinitions";
import { DialogueLine, VOICE_PACKS, VoicePackId } from "@/data/audio/voicePacks";
import { AudioManager } from "./AudioManager";
import { MemeSoundManager } from "./MemeSoundManager";
import { VoiceManager, VoicePlaybackMode } from "./VoiceManager";

export interface SubtitlePayload {
  id: number;
  packId: VoicePackId;
  characterName: string;
  badgeColor: string;
  eventId: DialogueEventId;
  eventLabel: string;
  text: string;
  direction: string;
  mode: VoicePlaybackMode;
  durationMs: number;
}

export interface TriggerOptions {
  /** Override cooldown and triggerChance (e.g., manual test button or critical event) */
  force?: boolean;
  /** Play only the meme SFX without speaking a dialogue line */
  sfxOnly?: boolean;
  /** Specific rider voice pack override (useful for AI rivals in Phase 3!) */
  packId?: VoicePackId;
  /** SFX loudness multiplier */
  intensity?: number;
}

/**
 * Coordinates real gameplay events -> non-repeating dialogue selection -> meme SFX + voice + subtitles.
 */
export class DialogueController {
  readonly audio: AudioManager;
  readonly voice: VoiceManager;
  readonly sfx: MemeSoundManager;

  private activePackId: VoicePackId = "raju_hero";
  private useSpeechFallback = false;
  private subtitlesEnabled = false;

  private lastEventTime = new Map<DialogueEventId, number>();
  private lastGlobalVoiceTime = -999;
  private shuffleBags = new Map<string, string[]>();
  private lastLineId = new Map<string, string>();
  private subtitleSeq = 0;

  private onSubtitle?: (payload: SubtitlePayload | null) => void;
  private subtitleClearTimer: number | null = null;

  constructor(
    audio: AudioManager,
    onSubtitle?: (payload: SubtitlePayload | null) => void
  ) {
    this.audio = audio;
    this.voice = new VoiceManager(audio);
    this.sfx = new MemeSoundManager(audio);
    this.onSubtitle = onSubtitle;
  }

  configure(opts: {
    packId?: VoicePackId;
    useSpeechFallback?: boolean;
    subtitlesEnabled?: boolean;
  }): void {
    if (opts.packId && opts.packId !== this.activePackId) {
      this.activePackId = opts.packId;
      this.preloadFullPack(opts.packId);
    }
    if (typeof opts.useSpeechFallback === "boolean") {
      this.useSpeechFallback = opts.useSpeechFallback;
    }
    if (typeof opts.subtitlesEnabled === "boolean") {
      this.subtitlesEnabled = opts.subtitlesEnabled;
      if (!opts.subtitlesEnabled) {
        this.clearSubtitle();
      }
    }
  }

  preloadInitial(): void {
    this.sfx.preloadFrequent();
    this.preloadFullPack(this.activePackId);
  }

  /** Preload ALL lines of the active voice pack (~400 KB) so every gameplay event plays instantaneously! */
  preloadFullPack(packId: VoicePackId): void {
    const pack = VOICE_PACKS[packId];
    if (!pack) return;
    const paths: string[] = [];
    Object.values(pack.lines).forEach((arr) => {
      arr.forEach((line) => paths.push(line.audioPath));
    });
    this.audio.preloadPaths(paths);
  }

  /**
   * Shuffle-bag random selector: exhausts every dialogue line in the pool
   * before repeating, and never plays the same line twice in a row.
   */
  private pickLine(packId: VoicePackId, eventId: DialogueEventId): DialogueLine | null {
    const pack = VOICE_PACKS[packId];
    const pool = pack?.lines[eventId];
    if (!pool || pool.length === 0) return null;
    if (pool.length === 1) return pool[0];

    const key = `${packId}:${eventId}`;
    let bag = this.shuffleBags.get(key);
    if (!bag || bag.length === 0) {
      bag = pool.map((l) => l.id);
      // Fisher-Yates shuffle
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      // Prevent back-to-back repeat across bag refills
      const prev = this.lastLineId.get(key);
      if (prev && bag[bag.length - 1] === prev) {
        [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
      }
      this.shuffleBags.set(key, bag);
    }

    const pickedId = bag.pop()!;
    this.lastLineId.set(key, pickedId);
    return pool.find((l) => l.id === pickedId) ?? pool[0];
  }

  playSfx(id: SoundEffectId, intensity = 1): boolean {
    return this.sfx.play(id, intensity);
  }

  /**
   * Main hook called by gameplay systems (driving, parcels, collisions, combat, results).
   */
  triggerEvent(eventId: DialogueEventId, opts: TriggerOptions = {}): VoicePlaybackMode | null {
    const meta = DIALOGUE_EVENTS[eventId];
    if (!meta) return null;

    // Play paired meme SFX first (has its own fast per-SFX cooldown!)
    if (meta.sfxId) {
      this.sfx.play(meta.sfxId, opts.intensity ?? 1);
    }
    if (opts.sfxOnly) return null;

    const nowSec = performance.now() / 1000;
    const minGlobalGap = 1.6;

    if (!opts.force) {
      const prevEvent = this.lastEventTime.get(eventId) ?? -999;
      if (nowSec - prevEvent < meta.cooldownSec) return null;

      // Minor events respect global chatter spacing; major events can break through!
      if (meta.priority < 70 && nowSec - this.lastGlobalVoiceTime < minGlobalGap) {
        return null;
      }
      if (Math.random() > meta.triggerChance) {
        return null;
      }
    }

    const packId = opts.packId ?? this.activePackId;
    const pack = VOICE_PACKS[packId];
    const line = this.pickLine(packId, eventId);
    if (!pack || !line) return null;

    // If manually forced (e.g. "Test Voice" button), preempt anything currently speaking
    if (opts.force) {
      this.voice.stop();
    }

    const mode = this.voice.play({
      pack,
      line,
      priority: opts.force ? 200 : meta.priority,
      useSpeechFallback: this.useSpeechFallback,
      onStart: (actualMode) => {
        if (this.subtitlesEnabled) {
          this.emitSubtitle({
            id: ++this.subtitleSeq,
            packId: pack.id,
            characterName: pack.name,
            badgeColor: pack.badgeColor,
            eventId,
            eventLabel: meta.label,
            text: line.text,
            direction: line.direction,
            mode: actualMode,
            durationMs: Math.max(2000, Math.min(3600, line.text.length * 72)),
          });
        }
      },
    });

    if (mode) {
      this.lastEventTime.set(eventId, nowSec);
      this.lastGlobalVoiceTime = nowSec;
    }

    return mode;
  }

  private emitSubtitle(payload: SubtitlePayload): void {
    if (this.subtitleClearTimer !== null) {
      window.clearTimeout(this.subtitleClearTimer);
      this.subtitleClearTimer = null;
    }
    this.onSubtitle?.(payload);
    this.subtitleClearTimer = window.setTimeout(() => {
      this.onSubtitle?.(null);
      this.subtitleClearTimer = null;
    }, payload.durationMs);
  }

  clearSubtitle(): void {
    if (this.subtitleClearTimer !== null) {
      window.clearTimeout(this.subtitleClearTimer);
      this.subtitleClearTimer = null;
    }
    this.onSubtitle?.(null);
  }

  dispose(): void {
    this.clearSubtitle();
    this.voice.dispose();
  }
}

import { DIALOGUE_EVENTS, DialogueEventId, SoundEffectId } from "@/data/audio/dialogueDefinitions";
import { DialogueLine, VOICE_PACKS, VoicePackId } from "@/data/audio/voicePacks";
import {
  createDefaultVoiceAssignments,
  isMemePackId,
  UPLOADED_MEME_MAP,
  VoiceAssignmentsMap,
} from "@/data/audio/voiceAssignments";
import { AudioManager } from "./AudioManager";
import { MemeSoundManager } from "./MemeSoundManager";
import { MemeVoiceManager } from "./MemeVoiceManager";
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
  /** Specific rider voice pack override */
  packId?: VoicePackId;
  /** Specific rider character ID (used for character-mapped uploaded Hindi meme MP3s & AI rivals) */
  characterId?: string;
  /** Priority override (lets AI rival clips yield gracefully to player lines) */
  priorityOverride?: number;
  /** SFX loudness multiplier */
  intensity?: number;
  /** Display label override in subtitle pill */
  speakerLabel?: string;
}

/**
 * Coordinates real gameplay events -> uploaded Hindi meme MP3 clips (or legacy pack MP3s) -> meme SFX + synced subtitles.
 * NEVER uses TTS substitution for uploaded meme recordings.
 */
export class DialogueController {
  readonly audio: AudioManager;
  readonly voice: VoiceManager;
  readonly sfx: MemeSoundManager;
  readonly memes = new MemeVoiceManager();

  private activePackId: VoicePackId = "meme_raju";
  private activeCharacterId = "raju_rush";
  private memeAssignments: VoiceAssignmentsMap = createDefaultVoiceAssignments();
  private useSpeechFallback = false;
  private subtitlesEnabled = false;

  private lastEventTime = new Map<DialogueEventId, number>();
  private lastGlobalVoiceTime = -999;
  private shuffleBags = new Map<string, string[]>();
  private lastLineId = new Map<string, string>();
  private subtitleSeq = 0;

  private onSubtitle?: (payload: SubtitlePayload | null) => void;
  private onAudioError?: (filename: string, message: string) => void;
  private subtitleClearTimer: number | null = null;

  constructor(
    audio: AudioManager,
    onSubtitle?: (payload: SubtitlePayload | null) => void,
    onAudioError?: (filename: string, message: string) => void
  ) {
    this.audio = audio;
    this.voice = new VoiceManager(audio);
    this.sfx = new MemeSoundManager(audio);
    this.onSubtitle = onSubtitle;
    this.onAudioError = onAudioError;
  }

  configure(opts: {
    packId?: VoicePackId;
    characterId?: string;
    memeAssignments?: VoiceAssignmentsMap;
    useSpeechFallback?: boolean;
    subtitlesEnabled?: boolean;
  }): void {
    if (opts.packId && opts.packId !== this.activePackId) {
      this.activePackId = opts.packId;
      if (!isMemePackId(opts.packId)) {
        this.preloadFullPack(opts.packId);
      }
    }
    if (opts.characterId) {
      this.activeCharacterId = opts.characterId;
    }
    if (opts.memeAssignments) {
      this.memeAssignments = opts.memeAssignments;
    }
    if (typeof opts.useSpeechFallback === "boolean") {
      this.useSpeechFallback = false; // Keep real MP3-only playback (no TTS replacement)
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
    // Preload all 11 uploaded Hindi meme MP3s (~572 KB total) so gameplay reactions fire instantaneously
    this.audio.preloadPaths(this.memes.getAllInstalledPaths());
    if (!isMemePackId(this.activePackId)) {
      this.preloadFullPack(this.activePackId);
    }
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
    const charId = opts.characterId ?? this.activeCharacterId;
    const pack = VOICE_PACKS[packId];
    if (!pack) return null;

    // 1. Uploaded Hindi Meme MP3 system (when active pack is one of the 5 meme packs)
    if (isMemePackId(packId)) {
      const resolved = this.memes.resolve({
        assignments: this.memeAssignments,
        eventId,
        characterId: charId,
        packId,
      });

      if (resolved.missingError) {
        this.onAudioError?.(
          "Missing Uploaded MP3",
          resolved.missingError
        );
      }

      const rec = resolved.recording;
      if (!rec) return null;

      if (opts.force) {
        this.voice.stop();
      }

      const started = this.voice.playDirectClip({
        recordingId: rec.id,
        audioPath: rec.audioPath,
        filename: rec.filename,
        priority: opts.force ? 200 : opts.priorityOverride ?? meta.priority,
        onStart: (durationMs) => {
          if (this.subtitlesEnabled) {
            this.emitSubtitle({
              id: ++this.subtitleSeq,
              packId: pack.id,
              characterName: opts.speakerLabel ?? pack.name,
              badgeColor: pack.badgeColor,
              eventId,
              eventLabel: meta.label,
              text: rec.dialogueText,
              direction: rec.filename,
              mode: "recorded",
              durationMs: durationMs + 250,
            });
          }
        },
        onError: (filename, message) => {
          this.onAudioError?.(filename, message);
        },
      });

      if (started) {
        this.lastEventTime.set(eventId, nowSec);
        this.lastGlobalVoiceTime = nowSec;
        return "recorded";
      }
      return null;
    }

    // 2. Legacy regional MP3 packs (Bengali / English / Original Hindi) — zero TTS fallback
    const line = this.pickLine(packId, eventId);
    if (!line) return null;

    // If manually forced (e.g. "Test Voice" button), preempt anything currently speaking
    if (opts.force) {
      this.voice.stop();
    }

    const mode = this.voice.play({
      pack,
      line,
      priority: opts.force ? 200 : opts.priorityOverride ?? meta.priority,
      useSpeechFallback: false,
      onStart: (actualMode) => {
        if (this.subtitlesEnabled) {
          this.emitSubtitle({
            id: ++this.subtitleSeq,
            packId: pack.id,
            characterName: opts.speakerLabel ?? pack.name,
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

  /** Play a specific uploaded Hindi meme MP3 from the VOICES menu (even if disabled for auto-events). */
  previewRecording(recordingId: string): void {
    const rec = UPLOADED_MEME_MAP[recordingId];
    if (!rec) {
      this.onAudioError?.(recordingId, "Unknown recording ID.");
      return;
    }
    if (rec.missing) {
      const msg = rec.missingReason ?? "File was not included in the uploaded batch.";
      this.onAudioError?.(rec.filename, msg);
      return;
    }
    this.voice.stop();
    this.voice.playDirectClip({
      recordingId: rec.id,
      audioPath: rec.audioPath,
      filename: rec.filename,
      priority: 250,
      onStart: (durationMs) => {
        if (this.subtitlesEnabled) {
          this.emitSubtitle({
            id: ++this.subtitleSeq,
            packId: rec.defaultPackId,
            characterName: rec.title,
            badgeColor: "#ff9f1c",
            eventId: "race_start",
            eventLabel: "Preview",
            text: rec.dialogueText,
            direction: rec.filename,
            mode: "recorded",
            durationMs: durationMs + 250,
          });
        }
      },
      onError: (filename, message) => {
        this.onAudioError?.(filename, message);
      },
    });
  }

  /** Preview the signature clip for a character or meme pack in Garage / Voices menu. */
  previewPackOrCharacter(packId: VoicePackId, characterId?: string): void {
    if (isMemePackId(packId)) {
      const sig = this.memes.pickSignatureForPack({
        assignments: this.memeAssignments,
        packId,
        characterId,
      });
      if (sig) {
        this.previewRecording(sig.id);
        return;
      }
      this.onAudioError?.(
        packId,
        "No installed MP3 recording is currently assigned to this character/pack."
      );
      return;
    }
    this.triggerEvent("race_start", { force: true, packId, characterId });
  }

  stopVoice(): void {
    this.voice.stop();
    this.clearSubtitle();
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

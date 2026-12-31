import { DialogueEventId } from "@/data/audio/dialogueDefinitions";
import {
  isMemePackId,
  MemePackId,
  UPLOADED_MEME_MAP,
  UPLOADED_MEME_RECORDINGS,
  UploadedMemeRecording,
  VoiceAssignmentsMap,
} from "@/data/audio/voiceAssignments";

export interface MemeResolutionResult {
  recording: UploadedMemeRecording | null;
  /** True if matched specifically to the requested character/pack; false if matched via global event pool */
  matchedCharacter: boolean;
  /** Non-null if the user assigned a missing upload that cannot be played */
  missingError: string | null;
}

/**
 * Resolves uploaded Hindi meme MP3 recordings from editable character + event assignments.
 * Uses a shuffle bag per scope/event so multiple clips rotate without repeating back-to-back.
 * NEVER returns TTS or fabricated fallback clips.
 */
export class MemeVoiceManager {
  private shuffleBags = new Map<string, string[]>();
  private lastPickedId = new Map<string, string>();

  private pickFromPool(scopeKey: string, pool: UploadedMemeRecording[]): UploadedMemeRecording {
    if (pool.length === 1) return pool[0];
    let bag = this.shuffleBags.get(scopeKey);
    const validIds = new Set(pool.map((r) => r.id));
    if (!bag || bag.length === 0 || bag.some((id) => !validIds.has(id))) {
      bag = pool.map((r) => r.id);
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      const prev = this.lastPickedId.get(scopeKey);
      if (prev && bag[bag.length - 1] === prev) {
        [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
      }
      this.shuffleBags.set(scopeKey, bag);
    }
    const nextId = bag.pop()!;
    this.lastPickedId.set(scopeKey, nextId);
    return UPLOADED_MEME_MAP[nextId] ?? pool[0];
  }

  resolve(opts: {
    assignments: VoiceAssignmentsMap;
    eventId: DialogueEventId;
    characterId?: string;
    packId?: string;
    /** When true, only return recordings specifically matching characterId/packId */
    strictCharacterOnly?: boolean;
  }): MemeResolutionResult {
    const { assignments, eventId, characterId, packId, strictCharacterOnly } = opts;

    const memePackId: MemePackId | null = packId && isMemePackId(packId) ? packId : null;

    // Pool A: Enabled & installed clips matching BOTH character/pack AND event
    const exactPool: UploadedMemeRecording[] = [];
    // Pool B: Enabled & installed clips matching character/pack (only for explicit character preview)
    const missingExact: UploadedMemeRecording[] = [];
    // Pool C: Enabled & installed clips matching event globally (across uploaded Hindi memes)
    const eventPool: UploadedMemeRecording[] = [];

    for (const rec of UPLOADED_MEME_RECORDINGS) {
      const state = assignments[rec.id];
      if (!state) continue;
      if (!state.eventIds.includes(eventId)) continue;

      const matchesChar =
        (characterId ? state.characterIds.includes(characterId) : false) ||
        (memePackId ? rec.defaultPackId === memePackId : false);

      if (rec.missing) {
        if (matchesChar && state.enabled) missingExact.push(rec);
        continue;
      }

      if (!state.enabled) continue;

      if (matchesChar) exactPool.push(rec);
      eventPool.push(rec);
    }

    if (exactPool.length > 0) {
      const scope = `exact:${characterId ?? memePackId ?? "any"}:${eventId}`;
      return {
        recording: this.pickFromPool(scope, exactPool),
        matchedCharacter: true,
        missingError: null,
      };
    }

    if (!strictCharacterOnly && eventPool.length > 0) {
      const scope = `event:${eventId}`;
      return {
        recording: this.pickFromPool(scope, eventPool),
        matchedCharacter: false,
        missingError: null,
      };
    }

    if (missingExact.length > 0) {
      const m = missingExact[0];
      return {
        recording: null,
        matchedCharacter: true,
        missingError: `${m.filename}: ${m.missingReason ?? "File missing from uploaded batch."}`,
      };
    }

    return { recording: null, matchedCharacter: false, missingError: null };
  }

  /** Pick a signature clip for previewing a character or meme pack in the VOICES menu. */
  pickSignatureForPack(opts: {
    assignments: VoiceAssignmentsMap;
    packId?: string;
    characterId?: string;
  }): UploadedMemeRecording | null {
    const memePackId: MemePackId | null =
      opts.packId && isMemePackId(opts.packId) ? opts.packId : null;

    const matching = UPLOADED_MEME_RECORDINGS.filter((rec) => {
      if (rec.missing) return false;
      const st = opts.assignments[rec.id];
      const charHit = opts.characterId && st?.characterIds.includes(opts.characterId);
      const packHit = memePackId && rec.defaultPackId === memePackId;
      return Boolean(charHit || packHit);
    });

    const enabled = matching.filter((r) => opts.assignments[r.id]?.enabled);
    const pool = enabled.length > 0 ? enabled : matching;
    if (pool.length === 0) return null;
    return this.pickFromPool(`preview:${opts.characterId ?? opts.packId ?? "all"}`, pool);
  }

  getAllInstalledPaths(): string[] {
    return UPLOADED_MEME_RECORDINGS.filter((r) => !r.missing).map((r) => r.audioPath);
  }
}

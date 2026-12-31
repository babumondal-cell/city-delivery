import { SoundEffectId } from "@/data/audio/dialogueDefinitions";
import { SOUND_EFFECT_LIST, SOUND_EFFECTS } from "@/data/audio/soundEffects";
import { AudioManager } from "./AudioManager";

const MAX_CONCURRENT_SFX = 3;

/**
 * Plays comedic meme-inspired short SFX.
 * - Uses custom legally-licensed .mp3 files automatically when present in `/audio/manifest.json`.
 * - Falls back to rich, crisp, 100% original Web Audio procedural comedy SFX right out of the box!
 * - Prevents chaotic audio soup with per-SFX cooldowns + global concurrent voice cap.
 */
export class MemeSoundManager {
  private audio: AudioManager;
  private lastPlayedAt = new Map<SoundEffectId, number>();
  private activeCount = 0;

  constructor(audio: AudioManager) {
    this.audio = audio;
  }

  preloadFrequent(): void {
    const paths = SOUND_EFFECT_LIST.filter((s) => s.preload).map((s) => s.audioPath);
    this.audio.preloadPaths(paths);
  }

  play(id: SoundEffectId, intensity = 1): boolean {
    const settings = this.audio.getSettings();
    if (!settings.audioEnabled || settings.muted) return false;

    const meta = SOUND_EFFECTS[id];
    const nowSec = performance.now() / 1000;
    const prev = this.lastPlayedAt.get(id) ?? -999;
    if (nowSec - prev < meta.cooldownSec) return false;
    if (this.activeCount >= MAX_CONCURRENT_SFX) return false;

    const ctx = this.audio.context;
    const bus = this.audio.sfxBus;
    if (!ctx || !bus || ctx.state !== "running") return false;

    this.lastPlayedAt.set(id, nowSec);
    const gainLevel = Math.min(1.4, meta.gain * Math.max(0.35, Math.min(1.2, intensity)));

    // Use recorded audio file override if installed in manifest
    if (this.audio.hasFile(meta.audioPath)) {
      this.activeCount++;
      void this.audio.getOrLoadBuffer(meta.audioPath).then((buf) => {
        if (!buf || !this.audio.context || !this.audio.sfxBus) {
          this.activeCount = Math.max(0, this.activeCount - 1);
          return;
        }
        const src = this.audio.context.createBufferSource();
        src.buffer = buf;
        const g = this.audio.context.createGain();
        g.gain.value = gainLevel;
        src.connect(g);
        g.connect(this.audio.sfxBus);
        src.onended = () => {
          this.activeCount = Math.max(0, this.activeCount - 1);
        };
        src.start();
      });
      return true;
    }

    // Play original procedural Web Audio comedy SFX
    const duration = this.playSynth(id, ctx, bus, gainLevel);
    this.activeCount++;
    window.setTimeout(() => {
      this.activeCount = Math.max(0, this.activeCount - 1);
    }, Math.ceil(duration * 1000));
    return true;
  }

  private playSynth(id: SoundEffectId, ctx: AudioContext, bus: AudioNode, gain: number): number {
    const now = ctx.currentTime;

    const makeTone = (
      type: OscillatorType,
      fStart: number,
      fEnd: number,
      startOffset: number,
      dur: number,
      vol: number,
      exp = true
    ) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      const t0 = now + startOffset;
      o.frequency.setValueAtTime(fStart, t0);
      if (fStart !== fEnd) {
        if (exp) o.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), t0 + dur);
        else o.frequency.linearRampToValueAtTime(fEnd, t0 + dur);
      }
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(vol * gain, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.connect(g);
      g.connect(bus);
      o.start(t0);
      o.stop(t0 + dur + 0.02);
    };

    const makeNoise = (
      freqStart: number,
      freqEnd: number,
      q: number,
      startOffset: number,
      dur: number,
      vol: number
    ) => {
      const nb = this.audio.sharedNoiseBuffer;
      if (!nb) return;
      const src = ctx.createBufferSource();
      src.buffer = nb;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      const t0 = now + startOffset;
      filter.frequency.setValueAtTime(freqStart, t0);
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, freqEnd), t0 + dur);
      filter.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(vol * gain, t0 + 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(bus);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    };

    switch (id) {
      case "scooter_horn_double":
        // Iconic Indian street scooter double peep-peep!
        makeTone("square", 520, 520, 0, 0.11, 0.18, false);
        makeTone("triangle", 655, 655, 0, 0.11, 0.18, false);
        makeTone("square", 520, 520, 0.15, 0.15, 0.2, false);
        makeTone("triangle", 655, 655, 0.15, 0.15, 0.2, false);
        return 0.34;

      case "scooter_boost_whoosh":
        makeTone("sawtooth", 140, 480, 0, 0.3, 0.2);
        makeNoise(520, 2800, 1.4, 0, 0.38, 0.26);
        return 0.42;

      case "dramatic_overtake":
        makeNoise(1800, 320, 2.0, 0, 0.34, 0.26);
        makeTone("sawtooth", 392, 523, 0.06, 0.16, 0.14);
        makeTone("triangle", 523, 659, 0.14, 0.2, 0.15);
        return 0.38;

      case "punch_bonk":
        makeTone("triangle", 210, 58, 0, 0.16, 0.38);
        makeNoise(950, 280, 1.0, 0, 0.09, 0.28);
        return 0.22;

      case "got_punched":
        // Springy comic boing + descending wobble!
        makeTone("sine", 190, 560, 0, 0.12, 0.28);
        makeTone("sine", 560, 170, 0.12, 0.24, 0.28);
        makeTone("triangle", 460, 320, 0.18, 0.26, 0.18);
        return 0.48;

      case "parcel_steal":
        // Sneaky cartoon yoink zip!
        makeTone("sine", 340, 1280, 0, 0.14, 0.28);
        makeTone("triangle", 820, 1620, 0.12, 0.14, 0.22);
        return 0.3;

      case "scooter_fall":
        // Classic falling slide whistle + comical thud
        makeTone("sine", 1180, 240, 0, 0.48, 0.24);
        makeTone("triangle", 150, 42, 0.46, 0.22, 0.42);
        makeNoise(420, 120, 1.2, 0.46, 0.18, 0.24);
        return 0.72;

      case "near_miss":
        makeNoise(2200, 420, 2.4, 0, 0.22, 0.24);
        makeTone("sine", 980, 1320, 0.04, 0.12, 0.18);
        return 0.26;

      case "unexpected_collision":
        // Bumper crunch + comic mini honk spring
        makeTone("triangle", 138, 40, 0, 0.18, 0.42);
        makeNoise(620, 160, 0.9, 0, 0.16, 0.3);
        makeTone("sawtooth", 310, 210, 0.05, 0.14, 0.16);
        return 0.25;

      case "bollywood_dhol_hit":
        // Energetic festive double dhol-style boom!
        makeTone("sine", 165, 62, 0, 0.22, 0.44);
        makeTone("triangle", 320, 140, 0, 0.12, 0.24);
        makeTone("sine", 190, 68, 0.18, 0.28, 0.46);
        makeTone("triangle", 380, 155, 0.18, 0.14, 0.26);
        return 0.5;

      case "victory_fanfare":
        // Festive original bright brassy flourish + dhol punch
        makeTone("sawtooth", 523.25, 523.25, 0, 0.14, 0.18, false);
        makeTone("sawtooth", 659.25, 659.25, 0.14, 0.14, 0.18, false);
        makeTone("sawtooth", 783.99, 783.99, 0.28, 0.16, 0.2, false);
        makeTone("sawtooth", 1046.5, 1046.5, 0.46, 0.44, 0.24, false);
        makeTone("sine", 180, 68, 0.46, 0.36, 0.36);
        return 0.95;

      case "lose_trombone":
        // Comedic sad drooping brass wah-wah-wahhh
        makeTone("sawtooth", 293.66, 285, 0, 0.26, 0.2, false);
        makeTone("sawtooth", 277.18, 268, 0.28, 0.26, 0.2, false);
        makeTone("sawtooth", 261.63, 250, 0.56, 0.26, 0.2, false);
        makeTone("sawtooth", 246.94, 198, 0.84, 0.58, 0.22);
        return 1.45;

      case "bonus_bling":
        // Crispy ascending sparkle arpeggio
        makeTone("triangle", 880, 880, 0, 0.12, 0.22, false);
        makeTone("triangle", 1174.66, 1174.66, 0.08, 0.12, 0.22, false);
        makeTone("sine", 1567.98, 1567.98, 0.16, 0.26, 0.24, false);
        return 0.45;

      case "cone_bonk":
        makeTone("sine", 310, 145, 0, 0.1, 0.24);
        return 0.14;

      case "drift_spark_pop":
        makeTone("triangle", 620, 1180, 0, 0.11, 0.2);
        makeNoise(1800, 3200, 2.5, 0, 0.1, 0.16);
        return 0.15;
    }
  }
}

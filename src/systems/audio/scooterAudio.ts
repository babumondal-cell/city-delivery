import { AudioManager } from "@/systems/audio/AudioManager";
import { clamp } from "@/utils/math";

/**
 * Continuous scooter engine harmonic putt-putt & drift tire hiss routed into
 * the centralized AudioManager's `engineBus` so Master/SFX/Mute/Ducking apply uniformly.
 */
export class ScooterAudio {
  private audio: AudioManager;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private driftNoiseSrc: AudioBufferSourceNode | null = null;
  private driftNoiseGain: GainNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;
  private started = false;

  constructor(audio: AudioManager) {
    this.audio = audio;
  }

  private ensureStarted(): boolean {
    if (this.started) return true;
    const ctx = this.audio.context;
    const bus = this.audio.engineBus;
    const noiseBuf = this.audio.sharedNoiseBuffer;
    if (!ctx || !bus || !noiseBuf) return false;

    try {
      this.engineFilter = ctx.createBiquadFilter();
      this.engineFilter.type = "lowpass";
      this.engineFilter.frequency.value = 340;
      this.engineFilter.Q.value = 2.4;

      this.engineGain = ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineOsc = ctx.createOscillator();
      this.engineOsc.type = "sawtooth";
      this.engineOsc.frequency.value = 54;

      this.engineSubOsc = ctx.createOscillator();
      this.engineSubOsc.type = "triangle";
      this.engineSubOsc.frequency.value = 27;

      this.engineOsc.connect(this.engineFilter);
      this.engineSubOsc.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(bus);
      this.engineOsc.start();
      this.engineSubOsc.start();

      // Drift tire hiss reusing AudioManager's shared noise buffer
      this.driftNoiseSrc = ctx.createBufferSource();
      this.driftNoiseSrc.buffer = noiseBuf;
      this.driftNoiseSrc.loop = true;

      this.driftFilter = ctx.createBiquadFilter();
      this.driftFilter.type = "bandpass";
      this.driftFilter.frequency.value = 1150;
      this.driftFilter.Q.value = 3.2;

      this.driftNoiseGain = ctx.createGain();
      this.driftNoiseGain.gain.value = 0;

      this.driftNoiseSrc.connect(this.driftFilter);
      this.driftFilter.connect(this.driftNoiseGain);
      this.driftNoiseGain.connect(bus);
      this.driftNoiseSrc.start();

      this.started = true;
      return true;
    } catch {
      return false;
    }
  }

  update(
    speedRatio: number,
    throttle: boolean,
    isDrifting: boolean,
    isBoosting: boolean,
    active: boolean
  ): void {
    const ctx = this.audio.context;
    if (!ctx || ctx.state !== "running") return;
    if (!this.ensureStarted()) return;
    if (
      !this.engineOsc ||
      !this.engineSubOsc ||
      !this.engineGain ||
      !this.engineFilter ||
      !this.driftNoiseGain ||
      !this.driftFilter
    ) {
      return;
    }

    const t = ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, t, 0.08);
      this.driftNoiseGain.gain.setTargetAtTime(0, t, 0.06);
      return;
    }

    const rpm = clamp(speedRatio, 0, 1.3);
    const freq = 48 + rpm * 108 + (throttle ? 10 : 0) + (isBoosting ? 24 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
    this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, t, 0.05);
    this.engineFilter.frequency.setTargetAtTime(260 + rpm * 520 + (isBoosting ? 380 : 0), t, 0.05);

    const engVol = throttle ? 0.14 + rpm * 0.1 : 0.055 + rpm * 0.04;
    this.engineGain.gain.setTargetAtTime(engVol, t, 0.06);

    const driftVol = isDrifting && rpm > 0.25 ? clamp(rpm * 0.15, 0, 0.15) : 0;
    this.driftNoiseGain.gain.setTargetAtTime(driftVol, t, 0.05);
    this.driftFilter.frequency.setTargetAtTime(950 + rpm * 650, t, 0.05);
  }

  dispose(): void {
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.driftNoiseSrc?.stop();
    } catch {
      // Ignore already stopped nodes
    }
    this.started = false;
  }
}

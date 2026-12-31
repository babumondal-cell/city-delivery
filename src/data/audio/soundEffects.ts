import { SoundEffectId } from "./dialogueDefinitions";

export interface SoundEffectMeta {
  id: SoundEffectId;
  label: string;
  description: string;
  /** Optional recorded .mp3 override placed under public/audio/sound-effects/ */
  audioPath: string;
  /** Minimum cooldown in seconds to avoid overlapping noise spam */
  cooldownSec: number;
  /** Preload immediately when audio unlocks */
  preload: boolean;
  /** Gain multiplier relative to SFX bus [0..1.5] */
  gain: number;
}

/**
 * Original meme-inspired comic sound effects.
 * Plays clean Web Audio synthesized audio immediately out of the box, AND upgrades
 * seamlessly to custom legally-licensed .mp3 files if listed in /audio/manifest.json.
 */
export const SOUND_EFFECTS: Record<SoundEffectId, SoundEffectMeta> = {
  scooter_boost_whoosh: {
    id: "scooter_boost_whoosh",
    label: "Turbo Boost Whoosh",
    description: "Snappy rising synth rush + air whoosh",
    audioPath: "/audio/sound-effects/scooter_boost_whoosh.mp3",
    cooldownSec: 0.45,
    preload: true,
    gain: 0.85,
  },
  dramatic_overtake: {
    id: "dramatic_overtake",
    label: "Dramatic Overtake",
    description: "Quick Doppler swoosh + cheeky two-note brass flick",
    audioPath: "/audio/sound-effects/dramatic_overtake.mp3",
    cooldownSec: 0.8,
    preload: true,
    gain: 0.8,
  },
  punch_bonk: {
    id: "punch_bonk",
    label: "Comic Punch Bonk",
    description: "Hollow arcade slap + sub thud",
    audioPath: "/audio/sound-effects/punch_bonk.mp3",
    cooldownSec: 0.25,
    preload: true,
    gain: 0.9,
  },
  got_punched: {
    id: "got_punched",
    label: "Got Punched Boing",
    description: "Springy cartoon wobble + dizzy descending ping",
    audioPath: "/audio/sound-effects/got_punched.mp3",
    cooldownSec: 0.4,
    preload: true,
    gain: 0.85,
  },
  parcel_steal: {
    id: "parcel_steal",
    label: "Sneaky Parcel Yoink",
    description: "Fast cartoon upward chirp-zip!",
    audioPath: "/audio/sound-effects/parcel_steal.mp3",
    cooldownSec: 0.45,
    preload: true,
    gain: 0.9,
  },
  scooter_fall: {
    id: "scooter_fall",
    label: "Fall Slide Whistle",
    description: "Falling slide whistle + comical thud",
    audioPath: "/audio/sound-effects/scooter_fall.mp3",
    cooldownSec: 0.8,
    preload: false,
    gain: 0.85,
  },
  near_miss: {
    id: "near_miss",
    label: "Traffic Near Miss",
    description: "Sharp whip-zip + startled crisp ding",
    audioPath: "/audio/sound-effects/near_miss.mp3",
    cooldownSec: 0.55,
    preload: true,
    gain: 0.78,
  },
  unexpected_collision: {
    id: "unexpected_collision",
    label: "Comic Crash Bonk",
    description: "Double-bounce bumper crunch + honk wobble",
    audioPath: "/audio/sound-effects/unexpected_collision.mp3",
    cooldownSec: 0.3,
    preload: true,
    gain: 0.92,
  },
  victory_fanfare: {
    id: "victory_fanfare",
    label: "Festive Victory Fanfare",
    description: "Original celebratory brassy chord + dhol flourish",
    audioPath: "/audio/sound-effects/victory_fanfare.mp3",
    cooldownSec: 1.5,
    preload: false,
    gain: 0.95,
  },
  lose_trombone: {
    id: "lose_trombone",
    label: "Sad Wah-Wah Slide",
    description: "Comedic drooping horn wah-wah-wahhh",
    audioPath: "/audio/sound-effects/lose_trombone.mp3",
    cooldownSec: 1.5,
    preload: false,
    gain: 0.85,
  },
  bonus_bling: {
    id: "bonus_bling",
    label: "Bonus Bling Chime",
    description: "Sparkly ascending 3-note coin arpeggio",
    audioPath: "/audio/sound-effects/bonus_bling.mp3",
    cooldownSec: 0.25,
    preload: true,
    gain: 0.82,
  },
  bollywood_dhol_hit: {
    id: "bollywood_dhol_hit",
    label: "Dhol Dramatic Hit",
    description: "Punchy festive double dhol percussion boom",
    audioPath: "/audio/sound-effects/bollywood_dhol_hit.mp3",
    cooldownSec: 0.6,
    preload: true,
    gain: 0.92,
  },
  scooter_horn_double: {
    id: "scooter_horn_double",
    label: "Street Scooter Horn",
    description: "Classic cheerful double peep-peep scooter horn",
    audioPath: "/audio/sound-effects/scooter_horn_double.mp3",
    cooldownSec: 0.35,
    preload: true,
    gain: 0.8,
  },
  cone_bonk: {
    id: "cone_bonk",
    label: "Plastic Cone Bonk",
    description: "Hollow playful plastic pop",
    audioPath: "/audio/sound-effects/cone_bonk.mp3",
    cooldownSec: 0.14,
    preload: true,
    gain: 0.72,
  },
  drift_spark_pop: {
    id: "drift_spark_pop",
    label: "Drift Spark Pop",
    description: "Crisp arcade snap when exiting a charged drift",
    audioPath: "/audio/sound-effects/drift_spark_pop.mp3",
    cooldownSec: 0.3,
    preload: true,
    gain: 0.75,
  },
};

export const SOUND_EFFECT_LIST: SoundEffectMeta[] = Object.values(SOUND_EFFECTS);

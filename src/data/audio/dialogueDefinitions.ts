/**
 * Centralized gameplay dialogue event definitions.
 * Every audio reaction maps directly to an actual gameplay event with priority,
 * cooldown, and paired meme SFX metadata.
 */

export type DialogueEventId =
  | "race_start"
  | "parcel_pickup"
  | "parcel_stolen"
  | "overtaking"
  | "collision"
  | "delivery_success"
  | "winning"
  | "losing"
  | "punch_hit"
  | "got_punched"
  | "fall_scooter"
  | "near_miss"
  | "bonus_reward"
  | "acceleration_boost"
  | "drift_release"
  | "air_time"
  | "horn_action";

export type SoundEffectId =
  | "scooter_boost_whoosh"
  | "dramatic_overtake"
  | "punch_bonk"
  | "got_punched"
  | "parcel_steal"
  | "scooter_fall"
  | "near_miss"
  | "unexpected_collision"
  | "victory_fanfare"
  | "lose_trombone"
  | "bonus_bling"
  | "bollywood_dhol_hit"
  | "scooter_horn_double"
  | "cone_bonk"
  | "drift_spark_pop";

export interface DialogueEventMeta {
  id: DialogueEventId;
  label: string;
  /** Higher priority interrupts lower-priority active voice lines */
  priority: number;
  /** Minimum seconds before this same event can trigger a voice line again */
  cooldownSec: number;
  /** Probability [0..1] that a voice line plays (prevents constant chatter on minor events) */
  triggerChance: number;
  /** Optional paired comedic meme SFX */
  sfxId?: SoundEffectId;
  /** When this event fires automatically in gameplay */
  phase: "Phase 1 (Live)" | "Phase 2 (Traffic)" | "Phase 3/4 (Race/Parcel)" | "Phase 5 (Combat)" | "Phase 6 (Results)";
}

export const DIALOGUE_EVENTS: Record<DialogueEventId, DialogueEventMeta> = {
  winning: {
    id: "winning",
    label: "Winning Race",
    priority: 100,
    cooldownSec: 4,
    triggerChance: 1.0,
    sfxId: "victory_fanfare",
    phase: "Phase 6 (Results)",
  },
  losing: {
    id: "losing",
    label: "Losing Race",
    priority: 100,
    cooldownSec: 4,
    triggerChance: 1.0,
    sfxId: "lose_trombone",
    phase: "Phase 6 (Results)",
  },
  parcel_stolen: {
    id: "parcel_stolen",
    label: "Parcel Stolen",
    priority: 85,
    cooldownSec: 2.8,
    triggerChance: 1.0,
    sfxId: "parcel_steal",
    phase: "Phase 3/4 (Race/Parcel)",
  },
  delivery_success: {
    id: "delivery_success",
    label: "Delivery Success",
    priority: 85,
    cooldownSec: 2.5,
    triggerChance: 1.0,
    sfxId: "bollywood_dhol_hit",
    phase: "Phase 3/4 (Race/Parcel)",
  },
  got_punched: {
    id: "got_punched",
    label: "Got Punched",
    priority: 75,
    cooldownSec: 2.4,
    triggerChance: 0.95,
    sfxId: "got_punched",
    phase: "Phase 5 (Combat)",
  },
  fall_scooter: {
    id: "fall_scooter",
    label: "Fall From Scooter",
    priority: 75,
    cooldownSec: 3.0,
    triggerChance: 1.0,
    sfxId: "scooter_fall",
    phase: "Phase 5 (Combat)",
  },
  race_start: {
    id: "race_start",
    label: "Race / Ride Start",
    priority: 70,
    cooldownSec: 2.5,
    triggerChance: 1.0,
    sfxId: "bollywood_dhol_hit",
    phase: "Phase 1 (Live)",
  },
  parcel_pickup: {
    id: "parcel_pickup",
    label: "Parcel Pickup",
    priority: 68,
    cooldownSec: 2.0,
    triggerChance: 1.0,
    sfxId: "bonus_bling",
    phase: "Phase 3/4 (Race/Parcel)",
  },
  collision: {
    id: "collision",
    label: "Wall / Hard Collision",
    priority: 60,
    cooldownSec: 3.2,
    triggerChance: 0.9,
    sfxId: "unexpected_collision",
    phase: "Phase 1 (Live)",
  },
  punch_hit: {
    id: "punch_hit",
    label: "Punch Landed",
    priority: 58,
    cooldownSec: 2.2,
    triggerChance: 0.9,
    sfxId: "punch_bonk",
    phase: "Phase 5 (Combat)",
  },
  bonus_reward: {
    id: "bonus_reward",
    label: "Bonus Reward",
    priority: 54,
    cooldownSec: 2.4,
    triggerChance: 0.95,
    sfxId: "bonus_bling",
    phase: "Phase 6 (Results)",
  },
  overtaking: {
    id: "overtaking",
    label: "Overtaking Rival",
    priority: 46,
    cooldownSec: 4.5,
    triggerChance: 0.85,
    sfxId: "dramatic_overtake",
    phase: "Phase 3/4 (Race/Parcel)",
  },
  near_miss: {
    id: "near_miss",
    label: "Traffic Near Miss",
    priority: 44,
    cooldownSec: 4.0,
    triggerChance: 0.85,
    sfxId: "near_miss",
    phase: "Phase 2 (Traffic)",
  },
  acceleration_boost: {
    id: "acceleration_boost",
    label: "Turbo Boost",
    priority: 36,
    cooldownSec: 4.2,
    triggerChance: 0.78,
    sfxId: "scooter_boost_whoosh",
    phase: "Phase 1 (Live)",
  },
  air_time: {
    id: "air_time",
    label: "Ramp Air Time",
    priority: 34,
    cooldownSec: 4.8,
    triggerChance: 0.8,
    sfxId: "scooter_boost_whoosh",
    phase: "Phase 1 (Live)",
  },
  drift_release: {
    id: "drift_release",
    label: "Clean Drift Exit",
    priority: 28,
    cooldownSec: 5.5,
    triggerChance: 0.65,
    sfxId: "drift_spark_pop",
    phase: "Phase 1 (Live)",
  },
  horn_action: {
    id: "horn_action",
    label: "Horn / Street Callout",
    priority: 25,
    cooldownSec: 3.4,
    triggerChance: 0.7,
    sfxId: "scooter_horn_double",
    phase: "Phase 1 (Live)",
  },
};

export const DIALOGUE_EVENT_LIST: DialogueEventMeta[] = Object.values(DIALOGUE_EVENTS);

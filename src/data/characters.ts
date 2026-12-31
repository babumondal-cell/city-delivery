import { VoicePackId } from "@/data/audio/voicePacks";

export type CharacterId =
  | "raju_rush"
  | "bhaijaan_action"
  | "singham_stare"
  | "neta_chacha"
  | "baba_bulldozer"
  | "didi_hawa"
  | "bunty_panic"
  | "pinky_turbo"
  | "custom_user";

export type AnimationPreviewState =
  | "idle"
  | "sitting"
  | "steering"
  | "acceleration"
  | "braking"
  | "turning"
  | "drifting"
  | "punching"
  | "falling"
  | "victory"
  | "defeat";

export type HelmetOptionId =
  | "none"
  | "lime_classic"
  | "saffron_race"
  | "neon_pink"
  | "royal_blue"
  | "gold_crown"
  | "cop_cap";

export type HairOptionId =
  | "short_swoop"
  | "side_part"
  | "shaved"
  | "white_swept"
  | "bun"
  | "ponytail"
  | "spiky";

export type TopStyleId =
  | "puffer_vest"
  | "fitted_tee"
  | "kurta"
  | "leather_jacket"
  | "saree_wrap"
  | "monk_tunic"
  | "hoodie";

export type ShoeStyleId = "sneakers" | "sandals" | "boots";

export type GlassesOptionId = "none" | "aviators" | "dark_retro" | "round_nerd" | "rimless";

export type AccessoryOptionId =
  | "none"
  | "silver_bracelet"
  | "cream_shawl"
  | "tilak_dot"
  | "gold_chain"
  | "badge_pin";

export type BodyBuildId = "standard" | "broad" | "compact" | "slender";

export interface CharacterCustomization {
  helmet: HelmetOptionId;
  helmetColor: string;
  hair: HairOptionId;
  hairColor: string;
  topStyle: TopStyleId;
  shirtColor: string;
  jacketColor: string;
  pantsColor: string;
  shoesStyle: ShoeStyleId;
  shoesColor: string;
  glasses: GlassesOptionId;
  accessory: AccessoryOptionId;
  scooterColor: string;
  scooterModelId: ScooterModelId;
}

export type ScooterModelId = "city_classic" | "bazaar_turbo" | "highway_spark";

export interface ScooterModelSpec {
  id: ScooterModelId;
  name: string;
  tagline: string;
  defaultColor: string;
  accentCream: string;
  boxPrimary: string;
  boxAccent: string;
  speedBonus: number;
  accelBonus: number;
  driftBonus: number;
  cost: number;
}

export const SCOOTER_MODELS: ScooterModelSpec[] = [
  {
    id: "city_classic",
    name: "City Classic",
    tagline: "Balanced everyday delivery champ",
    defaultColor: "#e53935",
    accentCream: "#fff4df",
    boxPrimary: "#f4511e",
    boxAccent: "#ffca28",
    speedBonus: 0,
    accelBonus: 0,
    driftBonus: 0,
    cost: 0,
  },
  {
    id: "bazaar_turbo",
    name: "Bazaar Turbo",
    tagline: "Extra snappy pickup & spicy corner drift",
    defaultColor: "#ff9f1c",
    accentCream: "#16213e",
    boxPrimary: "#e53935",
    boxAccent: "#ffd166",
    speedBonus: 2.2,
    accelBonus: 3.0,
    driftBonus: 0.25,
    cost: 300,
  },
  {
    id: "highway_spark",
    name: "Highway Spark",
    tagline: "Top speed rocket for long straightaways",
    defaultColor: "#2563eb",
    accentCream: "#e0f2fe",
    boxPrimary: "#00b4d8",
    boxAccent: "#ffd166",
    speedBonus: 4.5,
    accelBonus: 1.5,
    driftBonus: 0.15,
    cost: 550,
  },
];

export interface CharacterSpec {
  id: CharacterId;
  name: string;
  parodyTag: string;
  shortDesc: string;
  personality: string;
  voicePackId: VoicePackId;
  gender: "male" | "female";
  skinColor: string;
  mustache: "none" | "thick" | "pencil";
  beard: "none" | "white_trimmed" | "stubble";
  bodyBuild: BodyBuildId;
  portraitBg: string;
  portraitAccent: string;
  /** Default cosmetic loadout */
  defaults: CharacterCustomization;
  /** Unlock condition (no real money!) */
  unlockCost: number;
  unlockHint: string;
  defaultUnlocked: boolean;
  /** Subtle physics personality modifier */
  victoryStyle: "fist_pump" | "thumbs_up" | "salute" | "double_wave" | "bounce_cheer" | "cool_nod";
  defeatStyle: "facepalm" | "shrug" | "head_shake" | "slump" | "dramatic_sway";
  /** True for the player-uploaded custom avatar slot */
  isCustomSlot?: boolean;
}

/**
 * Unofficial, clearly fictional parody archetypes inspired by broad Bollywood,
 * Indian pop-culture & meme tropes — using 100% original stylized cartoon rigs.
 * Zero affiliation or endorsement with any real person.
 */
export const CHARACTER_ROSTER: CharacterSpec[] = [
  {
    id: "raju_rush",
    name: 'Raju "Rush"',
    parodyTag: "Original Delivery Hero",
    shortDesc: "Classic street speedster with the iconic lime helmet and mango vest.",
    personality: "Cheerful, fearless & obsessed with 5-star ratings",
    voicePackId: "meme_raju",
    gender: "male",
    skinColor: "#c98a5b",
    mustache: "none",
    beard: "none",
    bodyBuild: "standard",
    portraitBg: "#ff9f1c",
    portraitAccent: "#39c94a",
    defaults: {
      helmet: "lime_classic",
      helmetColor: "#39c94a",
      hair: "short_swoop",
      hairColor: "#231f20",
      topStyle: "puffer_vest",
      shirtColor: "#f7f5f0",
      jacketColor: "#ff9f1c",
      pantsColor: "#2c3d7f",
      shoesStyle: "sneakers",
      shoesColor: "#e53935",
      glasses: "none",
      accessory: "none",
      scooterColor: "#e53935",
      scooterModelId: "city_classic",
    },
    unlockCost: 0,
    unlockHint: "Unlocked by default",
    defaultUnlocked: true,
    victoryStyle: "fist_pump",
    defeatStyle: "head_shake",
  },
  {
    id: "bhaijaan_action",
    name: 'Bhaijaan "Swag"',
    parodyTag: "Bollywood Action Parody",
    shortDesc: "Broad-shouldered filmy hero with aviators, silver bracelet & bold confidence.",
    personality: "Confident, dramatic & impossible to rattle",
    voicePackId: "meme_salman",
    gender: "male",
    skinColor: "#cf9366",
    mustache: "none",
    beard: "stubble",
    bodyBuild: "broad",
    portraitBg: "#2b3a55",
    portraitAccent: "#cbd5e1",
    defaults: {
      helmet: "none",
      helmetColor: "#1f2937",
      hair: "short_swoop",
      hairColor: "#1b1919",
      topStyle: "fitted_tee",
      shirtColor: "#636b56",
      jacketColor: "#1f242d",
      pantsColor: "#3b5998",
      shoesStyle: "sneakers",
      shoesColor: "#f8fafc",
      glasses: "aviators",
      accessory: "silver_bracelet",
      scooterColor: "#2b303a",
      scooterModelId: "city_classic",
    },
    unlockCost: 0,
    unlockHint: "Unlocked by default",
    defaultUnlocked: true,
    victoryStyle: "cool_nod",
    defeatStyle: "shrug",
  },
  {
    id: "singham_stare",
    name: 'Officer "Stare"',
    parodyTag: "Ajay-Inspired Parody",
    shortDesc: "Dramatic mustachioed enforcer who turns every traffic jam into a slow-mo entry.",
    personality: "Intense, heroic & deadpan hilarious",
    voicePackId: "meme_ajay",
    gender: "male",
    skinColor: "#c08253",
    mustache: "thick",
    beard: "none",
    bodyBuild: "broad",
    portraitBg: "#8b5a2b",
    portraitAccent: "#ffd166",
    defaults: {
      helmet: "cop_cap",
      helmetColor: "#8b6d46",
      hair: "side_part",
      hairColor: "#1c1917",
      topStyle: "leather_jacket",
      shirtColor: "#a68452",
      jacketColor: "#8a6738",
      pantsColor: "#5c4a31",
      shoesStyle: "boots",
      shoesColor: "#1e1b18",
      glasses: "dark_retro",
      accessory: "badge_pin",
      scooterColor: "#3f4e5e",
      scooterModelId: "bazaar_turbo",
    },
    unlockCost: 250,
    unlockHint: "Unlock for 250 Coins",
    defaultUnlocked: false,
    victoryStyle: "salute",
    defeatStyle: "head_shake",
  },
  {
    id: "neta_chacha",
    name: 'Neta "Chacha"',
    parodyTag: "Orator Cartoon Parody",
    shortDesc: "Saffron kurta, crisp cream shawl, trimmed white beard & dramatic victory waves.",
    personality: "Calm, theatrical & loves dramatic pauses",
    voicePackId: "meme_raju",
    gender: "male",
    skinColor: "#cf9265",
    mustache: "none",
    beard: "white_trimmed",
    bodyBuild: "standard",
    portraitBg: "#f97316",
    portraitAccent: "#fff4df",
    defaults: {
      helmet: "none",
      helmetColor: "#ff9f1c",
      hair: "white_swept",
      hairColor: "#e5e7eb",
      topStyle: "kurta",
      shirtColor: "#f97316",
      jacketColor: "#fff4df",
      pantsColor: "#f5f5f4",
      shoesStyle: "sandals",
      shoesColor: "#7c4a24",
      glasses: "rimless",
      accessory: "cream_shawl",
      scooterColor: "#ff9f1c",
      scooterModelId: "bazaar_turbo",
    },
    unlockCost: 400,
    unlockHint: "Unlock for 400 Coins",
    defaultUnlocked: false,
    victoryStyle: "double_wave",
    defeatStyle: "dramatic_sway",
  },
  {
    id: "baba_bulldozer",
    name: 'Baba "Dozer"',
    parodyTag: "Administrator Cartoon Parody",
    shortDesc: "Serious brow, saffron tunic, tiny tilak & big enthusiastic thumbs-up victory!",
    personality: "Serious expression, unexpectedly goofy reactions",
    voicePackId: "meme_reaction",
    gender: "male",
    skinColor: "#d19363",
    mustache: "none",
    beard: "none",
    bodyBuild: "compact",
    portraitBg: "#ff7b00",
    portraitAccent: "#ffd166",
    defaults: {
      helmet: "none",
      helmetColor: "#ff7b00",
      hair: "shaved",
      hairColor: "#2b211a",
      topStyle: "monk_tunic",
      shirtColor: "#ff7b00",
      jacketColor: "#ff9f1c",
      pantsColor: "#f46c0a",
      shoesStyle: "sandals",
      shoesColor: "#2b2625",
      glasses: "none",
      accessory: "tilak_dot",
      scooterColor: "#facc15",
      scooterModelId: "city_classic",
    },
    unlockCost: 350,
    unlockHint: "Unlock for 350 Coins",
    defaultUnlocked: false,
    victoryStyle: "thumbs_up",
    defeatStyle: "facepalm",
  },
  {
    id: "didi_hawa",
    name: 'Didi "Hawa"',
    parodyTag: "Aggressive Competitor",
    shortDesc: "White green-bordered saree wrap, sharp specs, neat bun & unstoppable energy!",
    personality: "Fiery, fast-talking & endlessly expressive",
    voicePackId: "meme_aggressive",
    gender: "female",
    skinColor: "#cc9168",
    mustache: "none",
    beard: "none",
    bodyBuild: "standard",
    portraitBg: "#16a34a",
    portraitAccent: "#fff8eb",
    defaults: {
      helmet: "none",
      helmetColor: "#16a34a",
      hair: "bun",
      hairColor: "#1f1d1d",
      topStyle: "saree_wrap",
      shirtColor: "#f8fafc",
      jacketColor: "#22c55e",
      pantsColor: "#f1f5f9",
      shoesStyle: "sandals",
      shoesColor: "#e2e8f0",
      glasses: "dark_retro",
      accessory: "none",
      scooterColor: "#16a34a",
      scooterModelId: "bazaar_turbo",
    },
    unlockCost: 300,
    unlockHint: "Unlock for 300 Coins",
    defaultUnlocked: false,
    victoryStyle: "double_wave",
    defeatStyle: "dramatic_sway",
  },
  {
    id: "bunty_panic",
    name: 'Bunty "Panic"',
    parodyTag: "Meme Reaction Rider",
    shortDesc: "Sweet nervous rider praying through every intersection & speed bump.",
    personality: "Easily startled, polite & hilariously loud",
    voicePackId: "meme_reaction",
    gender: "male",
    skinColor: "#d39a6d",
    mustache: "none",
    beard: "none",
    bodyBuild: "slender",
    portraitBg: "#3a86ff",
    portraitAccent: "#ffd166",
    defaults: {
      helmet: "royal_blue",
      helmetColor: "#3a86ff",
      hair: "spiky",
      hairColor: "#251f1c",
      topStyle: "hoodie",
      shirtColor: "#3a86ff",
      jacketColor: "#ffd166",
      pantsColor: "#1e293b",
      shoesStyle: "sneakers",
      shoesColor: "#facc15",
      glasses: "round_nerd",
      accessory: "none",
      scooterColor: "#3a86ff",
      scooterModelId: "city_classic",
    },
    unlockCost: 0,
    unlockHint: "Unlocked by default",
    defaultUnlocked: true,
    victoryStyle: "bounce_cheer",
    defeatStyle: "slump",
  },
  {
    id: "pinky_turbo",
    name: 'Pinky "Turbo"',
    parodyTag: "Original Speed Queen",
    shortDesc: "Hyper-optimistic courier fueled by cold coffee & turbo drift sparks.",
    personality: "Bubbly, loud & addicted to airtime jumps",
    voicePackId: "meme_reaction",
    gender: "female",
    skinColor: "#c8885f",
    mustache: "none",
    beard: "none",
    bodyBuild: "slender",
    portraitBg: "#ec4899",
    portraitAccent: "#fde047",
    defaults: {
      helmet: "neon_pink",
      helmetColor: "#ec4899",
      hair: "ponytail",
      hairColor: "#2a1f1d",
      topStyle: "leather_jacket",
      shirtColor: "#fff1f2",
      jacketColor: "#ec4899",
      pantsColor: "#312e81",
      shoesStyle: "sneakers",
      shoesColor: "#00e5ff",
      glasses: "aviators",
      accessory: "gold_chain",
      scooterColor: "#ec4899",
      scooterModelId: "highway_spark",
    },
    unlockCost: 150,
    unlockHint: "Unlock for 150 Coins",
    defaultUnlocked: false,
    victoryStyle: "bounce_cheer",
    defeatStyle: "shrug",
  },
  {
    id: "custom_user",
    name: "My Custom Rider",
    parodyTag: "User-Uploaded Slot",
    shortDesc: "Use your uploaded portrait or custom rigged .GLB / .GLTF 3D avatar!",
    personality: "Completely your own style & voice pack",
    voicePackId: "meme_raju",
    gender: "male",
    skinColor: "#c98a5b",
    mustache: "none",
    beard: "none",
    bodyBuild: "standard",
    portraitBg: "#0ea5e9",
    portraitAccent: "#fef08a",
    defaults: {
      helmet: "gold_crown",
      helmetColor: "#fbbf24",
      hair: "short_swoop",
      hairColor: "#231f20",
      topStyle: "hoodie",
      shirtColor: "#0ea5e9",
      jacketColor: "#fbbf24",
      pantsColor: "#1e293b",
      shoesStyle: "sneakers",
      shoesColor: "#ffffff",
      glasses: "aviators",
      accessory: "gold_chain",
      scooterColor: "#0ea5e9",
      scooterModelId: "city_classic",
    },
    unlockCost: 0,
    unlockHint: "Always unlocked for custom uploads",
    defaultUnlocked: true,
    victoryStyle: "fist_pump",
    defeatStyle: "shrug",
    isCustomSlot: true,
  },
];

export const CHARACTER_MAP: Record<CharacterId, CharacterSpec> = CHARACTER_ROSTER.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<CharacterId, CharacterSpec>
);

export const SCOOTER_MODEL_MAP: Record<ScooterModelId, ScooterModelSpec> = SCOOTER_MODELS.reduce(
  (acc, m) => {
    acc[m.id] = m;
    return acc;
  },
  {} as Record<ScooterModelId, ScooterModelSpec>
);

export const COSMETIC_PALETTE = [
  "#e53935", // Red
  "#ff9f1c", // Saffron
  "#facc15", // Gold
  "#22c55e", // Green
  "#14b8a6", // Teal
  "#2563eb", // Blue
  "#3a86ff", // Sky
  "#ec4899", // Pink
  "#7c3aed", // Violet
  "#636b56", // Olive
  "#8b6d46", // Khaki
  "#f8fafc", // Cream/White
  "#1f2937", // Charcoal
];

export const HELMET_OPTIONS: Array<{ id: HelmetOptionId; label: string }> = [
  { id: "none", label: "No Helmet" },
  { id: "lime_classic", label: "Classic" },
  { id: "saffron_race", label: "Race Pro" },
  { id: "neon_pink", label: "Bubble" },
  { id: "royal_blue", label: "Street" },
  { id: "gold_crown", label: "Crown" },
  { id: "cop_cap", label: "Officer Cap" },
];

export const HAIR_OPTIONS: Array<{ id: HairOptionId; label: string }> = [
  { id: "short_swoop", label: "Swoop" },
  { id: "side_part", label: "Side Part" },
  { id: "shaved", label: "Shaved" },
  { id: "white_swept", label: "Swept" },
  { id: "bun", label: "Bun" },
  { id: "ponytail", label: "Ponytail" },
  { id: "spiky", label: "Spiky" },
];

export const TOP_STYLE_OPTIONS: Array<{ id: TopStyleId; label: string }> = [
  { id: "puffer_vest", label: "Puffer Vest" },
  { id: "fitted_tee", label: "Fitted Tee" },
  { id: "kurta", label: "Kurta" },
  { id: "leather_jacket", label: "Jacket" },
  { id: "saree_wrap", label: "Saree Wrap" },
  { id: "monk_tunic", label: "Tunic" },
  { id: "hoodie", label: "Hoodie" },
];

export const SHOE_STYLE_OPTIONS: Array<{ id: ShoeStyleId; label: string }> = [
  { id: "sneakers", label: "Sneakers" },
  { id: "sandals", label: "Sandals" },
  { id: "boots", label: "Boots" },
];

export const GLASSES_OPTIONS: Array<{ id: GlassesOptionId; label: string }> = [
  { id: "none", label: "None" },
  { id: "aviators", label: "Aviators" },
  { id: "dark_retro", label: "Retro" },
  { id: "round_nerd", label: "Round" },
  { id: "rimless", label: "Rimless" },
];

export const ACCESSORY_OPTIONS: Array<{ id: AccessoryOptionId; label: string }> = [
  { id: "none", label: "None" },
  { id: "silver_bracelet", label: "Bracelet" },
  { id: "cream_shawl", label: "Shawl" },
  { id: "tilak_dot", label: "Tilak" },
  { id: "gold_chain", label: "Chain" },
  { id: "badge_pin", label: "Badge" },
];

export const UPGRADE_COSTS = [0, 150, 300, 500];
export const MAX_UPGRADE_LEVEL = 3;

export interface ScooterUpgrades {
  engine: number; // 0..3
  handling: number; // 0..3
  drift: number; // 0..3
}

export function defaultUnlockedIds(): CharacterId[] {
  return CHARACTER_ROSTER.filter((c) => c.defaultUnlocked).map((c) => c.id);
}

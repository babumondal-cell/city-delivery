import { DialogueEventId } from "./dialogueDefinitions";

export type PermissionStatus =
  | "needs_review"
  | "permission_required"
  | "personal_demo_only"
  | "cleared";

export type MemePackId =
  | "meme_ajay"
  | "meme_salman"
  | "meme_raju"
  | "meme_reaction"
  | "meme_aggressive";

export interface UploadedMemeRecording {
  /** Stable unique ID for persistence and lookup */
  id: string;
  /** Exact preserved original filename requested by the user */
  filename: string;
  /** Public URL path under public/audio/memes/hindi/ */
  audioPath: string;
  /** Short readable title */
  title: string;
  /** Actual spoken dialogue heard in the uploaded MP3 */
  dialogueText: string;
  /** Duration in seconds (measured with ffprobe) */
  durationSec: number;
  /** SHA-256 fingerprint prefix (8 bytes hex) to detect duplicate uploads */
  sha256Short: string;
  /** Suggested default meme voice pack */
  defaultPackId: MemePackId;
  /** Whether the audio contains strong profanity (NSFW) */
  explicit: boolean;
  /** Language of the uploaded clip (defaults to Hindi if omitted) */
  language?: "hi" | "bn";
  /** True when the requested filename was NOT present in the uploaded files */
  missing: boolean;
  /** Honest reason shown in VOICES UI if missing */
  missingReason?: string;
  /** Default editable fields */
  defaultEnabled: boolean;
  defaultCharacters: string[];
  defaultEvents: DialogueEventId[];
  /** Asset rights / provenance fields */
  defaultRights: RecordingRightsMetadata;
}

export interface RecordingRightsMetadata {
  creator: string;
  sourceUrl: string;
  permissionStatus: PermissionStatus;
  licenseNote: string;
}

export interface RecordingAssignmentState {
  enabled: boolean;
  characterIds: string[];
  eventIds: DialogueEventId[];
  rights: RecordingRightsMetadata;
}

export type VoiceAssignmentsMap = Record<string, RecordingAssignmentState>;

export interface MemePackMeta {
  id: MemePackId;
  name: string;
  shortLabel: string;
  tagline: string;
  personality: string;
  badgeColor: string;
  primaryCharacterId: string;
}

export const MEME_PACK_LIST: MemePackMeta[] = [
  {
    id: "meme_ajay",
    name: "Ajay-Style Dramatic",
    shortLabel: "Ajay Meme",
    tagline: "Dramatic & Iconic Entry",
    personality: "Solemn action-star delivery turning every pickup and launch into a dramatic scene.",
    badgeColor: "#8b5a2b",
    primaryCharacterId: "singham_stare",
  },
  {
    id: "meme_salman",
    name: "Salman-Style Swag",
    shortLabel: "Salman Meme",
    tagline: "Confident Attitude & Wins",
    personality: "Effortless blockbuster swagger for overtakes, deliveries, and trophy finishes.",
    badgeColor: "#2b3a55",
    primaryCharacterId: "bhaijaan_action",
  },
  {
    id: "meme_raju",
    name: "Raju Desi Comedy",
    shortLabel: "Raju Comedy",
    tagline: "Traffic Jokes & Reactions",
    personality: "Classic bewildered street comedy reacting to chaotic riders, traffic, and stunts.",
    badgeColor: "#ff9f1c",
    primaryCharacterId: "raju_rush",
  },
  {
    id: "meme_reaction",
    name: "Meme Reaction King",
    shortLabel: "Reaction Pack",
    tagline: "Exaggerated Crash Comedy",
    personality: "Peak viral-clip reactions for wall hits, stolen parcels, wild jumps, and defeats.",
    badgeColor: "#3a86ff",
    primaryCharacterId: "bunty_panic",
  },
  {
    id: "meme_aggressive",
    name: "Aggressive Competitor",
    shortLabel: "Aggressive",
    tagline: "Trash-Talk & Rival Drama",
    personality: "Competitive street-rivalry roasts for steals, horns, overtakes, and close duels.",
    badgeColor: "#e53935",
    primaryCharacterId: "didi_hawa",
  },
];

export const MEME_PACK_MAP: Record<MemePackId, MemePackMeta> = MEME_PACK_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<MemePackId, MemePackMeta>
);

export function isMemePackId(id: string): id is MemePackId {
  return id in MEME_PACK_MAP;
}

/**
 * Complete catalog of the 12 Hindi meme recording slots requested by the user.
 * 11 distinct original MP3s were copied byte-for-byte into public/audio/memes/hindi/.
 * 1 slot (`kya-soch-hai-re-teri`) was missing from the uploaded batch (duplicate of `wah-kya-scene-hai` was uploaded instead).
 */
export const UPLOADED_MEME_RECORDINGS: UploadedMemeRecording[] = [
  {
    id: "bolo_zubaan_kesari",
    filename: "bolo-zubaan-kesari-ajay-devgan-made-with-Voicemod.mp3",
    audioPath: "/audio/memes/hindi/bolo-zubaan-kesari-ajay-devgan-made-with-Voicemod.mp3",
    title: "Bolo Zubaan Kesari",
    dialogueText: "Bolo zubaan kesari!",
    durationSec: 1.66,
    sha256Short: "96ab31cb152f548b",
    defaultPackId: "meme_ajay",
    explicit: false,
    missing: false,
    defaultEnabled: true,
    defaultCharacters: ["singham_stare"],
    defaultEvents: ["race_start", "parcel_pickup", "winning", "acceleration_boost"],
    defaultRights: {
      creator: "User-uploaded meme clip (Voicemod)",
      sourceUrl: "",
      permissionStatus: "permission_required",
      licenseNote:
        "Contains recognizable commercial/celebrity-associated catchphrase audio. Clear rights & permissions before public/commercial distribution.",
    },
  },
  {
    id: "jalwa_hai_hamara",
    filename: "jalwa-hai-hamara-meme-audio-download-mp3-pagalworld-made-with-Voicemod.mp3",
    audioPath:
      "/audio/memes/hindi/jalwa-hai-hamara-meme-audio-download-mp3-pagalworld-made-with-Voicemod.mp3",
    title: "Jalwa Hai Hamara",
    dialogueText: "Jalwa hai hamara!",
    durationSec: 1.8,
    sha256Short: "f8e3e8e51042dbf9",
    defaultPackId: "meme_salman",
    explicit: false,
    missing: false,
    defaultEnabled: true,
    defaultCharacters: ["bhaijaan_action"],
    defaultEvents: ["overtaking", "winning", "delivery_success", "bonus_reward"],
    defaultRights: {
      creator: "User-uploaded meme clip (Voicemod / third-party download)",
      sourceUrl: "",
      permissionStatus: "permission_required",
      licenseNote:
        "Third-party viral audio clip. Verify copyright ownership and obtain clearance before public/commercial release.",
    },
  },
  {
    id: "kon_he_ya_log",
    filename: "kon-he-ya-log-made-with-Voicemod.mp3",
    audioPath: "/audio/memes/hindi/kon-he-ya-log-made-with-Voicemod.mp3",
    title: "Kaun Hain Ye Log",
    dialogueText: "Kaun hain ye log? Kahan se aate hain ye?",
    durationSec: 4.73,
    sha256Short: "86be5eff6dcae414",
    defaultPackId: "meme_raju",
    explicit: false,
    missing: false,
    defaultEnabled: true,
    defaultCharacters: ["raju_rush", "neta_chacha", "custom_user"],
    defaultEvents: ["near_miss", "collision", "horn_action", "overtaking"],
    defaultRights: {
      creator: "User-uploaded meme clip (Voicemod)",
      sourceUrl: "",
      permissionStatus: "permission_required",
      licenseNote:
        "Film dialogue meme clip. Requires rights verification before commercial distribution.",
    },
  },
  {
    id: "laude_ne_bhojyam",
    filename: "laude-ne-bhojyam-made-with-Voicemod.mp3",
    audioPath: "/audio/memes/hindi/laude-ne-bhojyam-made-with-Voicemod.mp3",
    title: "Lavanena Bhojyam",
    dialogueText: "Angena gaatram, nayanena vaktram, nyayena rajyam, lavanena bhojyam.",
    durationSec: 6.74,
    sha256Short: "40159d837784980e",
    defaultPackId: "meme_raju",
    explicit: false,
    missing: false,
    defaultEnabled: true,
    defaultCharacters: ["raju_rush", "neta_chacha", "custom_user"],
    defaultEvents: ["air_time", "drift_release", "bonus_reward"],
    defaultRights: {
      creator: "User-uploaded meme clip (Voicemod)",
      sourceUrl: "",
      permissionStatus: "permission_required",
      licenseNote:
        "Public-figure/speech viral clip (actual spoken text is Sanskrit shloka 'lavanena bhojyam'). Clear rights before public release.",
    },
  },
  {
    id: "tejashwi_log",
    filename: "tejashwi-log-made-with-Voicemod.mp3",
    audioPath: "/audio/memes/hindi/tejashwi-log-made-with-Voicemod.mp3",
    title: "Tejaswi Log",
    dialogueText: "Itne tejaswi log hain hamare paas! Kitne shandaar vichaar rakhte hain!",
    durationSec: 4.7,
    sha256Short: "fa73eb3e1b01a909",
    defaultPackId: "meme_raju",
    explicit: false,
    missing: false,
    defaultEnabled: true,
    defaultCharacters: ["raju_rush", "neta_chacha", "custom_user"],
    defaultEvents: ["collision", "near_miss", "losing", "got_punched"],
    defaultRights: {
      creator: "User-uploaded meme clip (Voicemod)",
      sourceUrl: "",
      permissionStatus: "permission_required",
      licenseNote:
        "Public-speech viral meme clip. Confirm broadcast/distribution permission before public release.",
    },
  },
  {
    id: "wah_kya_scene_hai",
    filename: "hindi-meme---wah-kya-scene-hai-made-with-Voicemod.mp3",
    audioPath: "/audio/memes/hindi/hindi-meme---wah-kya-scene-hai-made-with-Voicemod.mp3",
    title: "Wah Kya Scene Hai",
    dialogueText: "Wah kya scene hai! Wah kya scene hai!",
    durationSec: 3.5,
    sha256Short: "7c0f7a40bb3cad90",
    defaultPackId: "meme_reaction",
    explicit: false,
    missing: false,
    defaultEnabled: true,
    defaultCharacters: ["bunty_panic", "baba_bulldozer", "pinky_turbo"],
    defaultEvents: ["air_time", "drift_release", "delivery_success", "bonus_reward", "near_miss"],
    defaultRights: {
      creator: "User-uploaded meme clip (Voicemod)",
      sourceUrl: "",
      permissionStatus: "permission_required",
      licenseNote:
        "Public-speech viral meme clip (uploaded twice in prompt batch; deduplicated cleanly). Requires rights check before public release.",
    },
  },
  {
    id: "hey_bhagwan_kya_zulum_hai",
    filename: "hindi-meme---hey-bhagwan-kya-zulum-hai-made-with-Voicemod.mp3",
    audioPath: "/audio/memes/hindi/hindi-meme---hey-bhagwan-kya-zulum-hai-made-with-Voicemod.mp3",
    title: "Hey Bhagwan Kya Zulm Hai",
    dialogueText: "Hey bhagwan, kya zulm hai!",
    durationSec: 1.78,
    sha256Short: "03c493d489d88d7f",
    defaultPackId: "meme_reaction",
    explicit: false,
    missing: false,
    defaultEnabled: true,
    defaultCharacters: ["bunty_panic", "baba_bulldozer", "pinky_turbo"],
    defaultEvents: ["collision", "got_punched", "fall_scooter"],
    defaultRights: {
      creator: "User-uploaded meme clip (Voicemod)",
      sourceUrl: "",
      permissionStatus: "permission_required",
      licenseNote:
        "Movie/viral dialogue meme clip. Obtain distribution clearance before public/commercial use.",
    },
  },
  {
    id: "gajab_bejjati_hai",
    filename: "hindi-meme---gajab-bejjati-hai-made-with-Voicemod.mp3",
    audioPath: "/audio/memes/hindi/hindi-meme---gajab-bejjati-hai-made-with-Voicemod.mp3",
    title: "Gajab Beizzati Hai",
    dialogueText: "Gajab beizzati hai!",
    durationSec: 0.84,
    sha256Short: "9fe1af24e2e7dfab",
    defaultPackId: "meme_reaction",
    explicit: false,
    missing: false,
    defaultEnabled: true,
    defaultCharacters: ["bunty_panic", "baba_bulldozer", "pinky_turbo"],
    defaultEvents: ["parcel_stolen", "losing", "collision", "got_punched"],
    defaultRights: {
      creator: "User-uploaded meme clip (Voicemod)",
      sourceUrl: "",
      permissionStatus: "permission_required",
      licenseNote:
        "Web-series/viral dialogue meme clip. Clear rights with original copyright holder before public release.",
    },
  },
  {
    id: "ye_pubg_wala_hai_kya",
    filename: "hindi-meme---ye-pubg-wala-hai-kya-made-with-Voicemod.mp3",
    audioPath: "/audio/memes/hindi/hindi-meme---ye-pubg-wala-hai-kya-made-with-Voicemod.mp3",
    title: "Ye PUBG Wala Hai Kya",
    dialogueText: "Ye PUBG wala hai kya?",
    durationSec: 1.27,
    sha256Short: "e3a1258cc137836f",
    defaultPackId: "meme_aggressive",
    explicit: false,
    missing: false,
    defaultEnabled: true,
    defaultCharacters: ["didi_hawa"],
    defaultEvents: ["overtaking", "horn_action", "punch_hit", "near_miss"],
    defaultRights: {
      creator: "User-uploaded meme clip (Voicemod)",
      sourceUrl: "",
      permissionStatus: "permission_required",
      licenseNote:
        "Public-speech viral meme clip. Confirm clearance before public/commercial release.",
    },
  },
  {
    id: "cheating_karta_hai_tu",
    filename: "hindi-meme---cheating-karta-hai-tu-made-with-Voicemod.mp3",
    audioPath: "/audio/memes/hindi/hindi-meme---cheating-karta-hai-tu-made-with-Voicemod.mp3",
    title: "Cheating Karta Hai Tu",
    dialogueText: "Cheating karta hai tu! Cheating cheating cheating karta hai!",
    durationSec: 3.26,
    sha256Short: "e4ab725f4abf789b",
    defaultPackId: "meme_aggressive",
    explicit: false,
    missing: false,
    defaultEnabled: true,
    defaultCharacters: ["didi_hawa"],
    defaultEvents: ["parcel_stolen", "got_punched", "losing"],
    defaultRights: {
      creator: "User-uploaded meme clip (Voicemod)",
      sourceUrl: "",
      permissionStatus: "permission_required",
      licenseNote:
        "Viral meme audio clip. Verify creator ownership and permission before public release.",
    },
  },
  {
    id: "ye_hamara_area_hai",
    filename: "hindi-meme---ye-hamara-area-hai-made-with-Voicemod.mp3",
    audioPath: "/audio/memes/hindi/hindi-meme---ye-hamara-area-hai-made-with-Voicemod.mp3",
    title: "Ye Hamara Area Hai (Explicit)",
    dialogueText: "Ye hamara area hai... [Contains strong Hindi profanity]",
    durationSec: 4.99,
    sha256Short: "cf652743f4ce14f2",
    defaultPackId: "meme_aggressive",
    explicit: true,
    missing: false,
    // Kept imported and previewable in VOICES menu, disabled by default for safe gameplay
    defaultEnabled: false,
    defaultCharacters: ["didi_hawa"],
    defaultEvents: ["overtaking", "punch_hit", "parcel_pickup", "horn_action"],
    defaultRights: {
      creator: "User-uploaded meme clip (Voicemod)",
      sourceUrl: "",
      permissionStatus: "personal_demo_only",
      licenseNote:
        "Contains strong profanity (18+ / Explicit) — disabled in auto-gameplay by default; enable anytime from VOICES menu. Clear rights before public release.",
    },
  },
  {
    id: "kya_soch_hai_re_teri",
    filename: "hindi-meme---kya-soch-hai-re-teri-made-with-Voicemod.mp3",
    audioPath: "/audio/memes/hindi/hindi-meme---kya-soch-hai-re-teri-made-with-Voicemod.mp3",
    title: "Kya Soch Hai Re Teri",
    dialogueText: "(Missing from uploaded batch — please re-upload MP3)",
    durationSec: 0,
    sha256Short: "",
    defaultPackId: "meme_aggressive",
    explicit: false,
    missing: true,
    missingReason:
      "File was not present in the 12 uploaded audio blobs: uploaded slot #6 was an exact byte-for-byte duplicate of hindi-meme---wah-kya-scene-hai-made-with-Voicemod.mp3 (SHA-256 7c0f7a40bb3cad90).",
    defaultEnabled: false,
    defaultCharacters: ["didi_hawa"],
    defaultEvents: ["overtaking", "losing"],
    defaultRights: {
      creator: "Awaiting re-upload",
      sourceUrl: "",
      permissionStatus: "permission_required",
      licenseNote:
        "Upload the actual hindi-meme---kya-soch-hai-re-teri-made-with-Voicemod.mp3 file into public/audio/memes/hindi/ and add it to public/audio/manifest.json.",
    },
  },
  {
    id: "khelaa_hobee",
    filename: "khelaa-hobee.mp3",
    audioPath: "/audio/memes/bengali/khelaa-hobee.mp3",
    title: "Khela Hobe",
    language: "bn",
    dialogueText: "Asho khelbo... Khela hobe! Khela hobe!",
    durationSec: 4.39,
    sha256Short: "aaf077e1fe01c27c",
    defaultPackId: "meme_aggressive",
    explicit: false,
    missing: false,
    defaultEnabled: true,
    defaultCharacters: ["didi_hawa"],
    defaultEvents: ["race_start", "overtaking", "parcel_stolen", "punch_hit", "winning"],
    defaultRights: {
      creator: "User-uploaded Bengali meme clip",
      sourceUrl: "",
      permissionStatus: "permission_required",
      licenseNote:
        "Recognizable public-event Bengali chant with crowd audio. Verify rights & permissions before public/commercial distribution.",
    },
  },
  {
    id: "cartoon_running_sound",
    filename: "cartoon-running-sound.mp3",
    audioPath: "/audio/memes/hindi/cartoon-running-sound.mp3",
    title: "Cartoon Running Sound",
    language: "hi",
    dialogueText: "(Classic cartoon bongo scrambling / running SFX)",
    durationSec: 1.75,
    sha256Short: "8c5e96cdcf6dee46",
    defaultPackId: "meme_raju",
    explicit: false,
    missing: false,
    defaultEnabled: true,
    defaultCharacters: ["raju_rush", "bunty_panic", "custom_user"],
    defaultEvents: ["acceleration_boost", "air_time", "near_miss", "drift_release"],
    defaultRights: {
      creator: "User-uploaded SFX clip",
      sourceUrl: "",
      permissionStatus: "permission_required",
      licenseNote:
        "Classic cartoon running SFX upload. Verify license/source rights before public/commercial distribution.",
    },
  },
  {
    id: "majboor",
    filename: "majboor.mp3",
    audioPath: "/audio/memes/hindi/majboor.mp3",
    title: "Ye Majboor Hain",
    language: "hi",
    dialogueText: "Ye majboor hain, par aap nahi!",
    durationSec: 2.09,
    sha256Short: "5abe2bde808b5761",
    defaultPackId: "meme_reaction",
    explicit: false,
    missing: false,
    defaultEnabled: true,
    defaultCharacters: ["bunty_panic", "baba_bulldozer", "pinky_turbo"],
    defaultEvents: ["losing", "got_punched", "fall_scooter", "collision"],
    defaultRights: {
      creator: "User-uploaded Hindi meme clip",
      sourceUrl: "",
      permissionStatus: "permission_required",
      licenseNote:
        "Third-party viral meme dialogue upload. Confirm rights before public/commercial release.",
    },
  },
  {
    id: "jaldi_waha_se_hato",
    filename: "jaldi-waha-se-hato.mp3",
    audioPath: "/audio/memes/hindi/jaldi-waha-se-hato.mp3",
    title: "Jaldi Waha Se Hato",
    language: "hi",
    dialogueText: "Jaldi waha se hato!",
    durationSec: 1.56,
    sha256Short: "32795ada465a6f42",
    defaultPackId: "meme_aggressive",
    explicit: false,
    missing: false,
    defaultEnabled: true,
    defaultCharacters: ["didi_hawa", "bhaijaan_action"],
    defaultEvents: ["horn_action", "near_miss", "overtaking", "collision"],
    defaultRights: {
      creator: "User-uploaded Hindi meme clip",
      sourceUrl: "",
      permissionStatus: "permission_required",
      licenseNote:
        "Viral street-shout meme audio upload. Clear rights before public/commercial release.",
    },
  },
  {
    id: "sholay_jiska_koi_nahi",
    filename: "sholay-jiska-koi-nahi-hota-uska-bhagwan.mp3",
    audioPath: "/audio/memes/hindi/sholay-jiska-koi-nahi-hota-uska-bhagwan.mp3",
    title: "Jiska Koi Nahi Hota",
    language: "hi",
    dialogueText: "Jiska koi nahi hota, uska bhagwan hota hai.",
    durationSec: 2.59,
    sha256Short: "2e8d4b9596cf0e34",
    defaultPackId: "meme_ajay",
    explicit: false,
    missing: false,
    defaultEnabled: true,
    defaultCharacters: ["singham_stare", "neta_chacha"],
    defaultEvents: ["delivery_success", "bonus_reward", "parcel_pickup", "air_time"],
    defaultRights: {
      creator: "User-uploaded Bollywood meme clip",
      sourceUrl: "",
      permissionStatus: "permission_required",
      licenseNote:
        "Film-dialogue meme clip (Sholay-style classic line). Obtain copyright clearance before public/commercial distribution.",
    },
  },
  {
    id: "kya_bola_tune",
    filename: "kya-bola-tune.mp3",
    audioPath: "/audio/memes/hindi/kya-bola-tune.mp3",
    title: "Kya Bola Tune",
    language: "hi",
    dialogueText: "Kya bola tune?!",
    durationSec: 1.63,
    sha256Short: "0c1c212cd3eceee1",
    defaultPackId: "meme_aggressive",
    explicit: false,
    missing: false,
    defaultEnabled: true,
    defaultCharacters: ["didi_hawa", "pinky_turbo"],
    defaultEvents: ["parcel_stolen", "got_punched", "punch_hit", "overtaking"],
    defaultRights: {
      creator: "User-uploaded Hindi meme clip",
      sourceUrl: "",
      permissionStatus: "permission_required",
      licenseNote:
        "Sped-up viral reaction audio upload. Verify source permissions before public release.",
    },
  },
  {
    id: "khatam_tata_bye_bye",
    filename: "khatam-tata-rahul-gandhi.mp3",
    audioPath: "/audio/memes/hindi/khatam-tata-rahul-gandhi.mp3",
    title: "Khatam Tata Bye-Bye",
    language: "hi",
    dialogueText: "Khatam! Bye-bye! Tata! Goodbye! Gaya!",
    durationSec: 4.22,
    sha256Short: "23e6606e855c6e57",
    defaultPackId: "meme_reaction",
    explicit: false,
    missing: false,
    defaultEnabled: true,
    defaultCharacters: ["bunty_panic", "neta_chacha", "baba_bulldozer"],
    defaultEvents: ["losing", "fall_scooter", "collision", "parcel_stolen"],
    defaultRights: {
      creator: "User-uploaded Hindi meme clip",
      sourceUrl: "",
      permissionStatus: "permission_required",
      licenseNote:
        "Public-speech viral meme clip. Confirm broadcast & commercial usage permissions before public release.",
    },
  },
  {
    id: "sholay_joh_dar_gaya",
    filename: "sholay-joh-dar-gaya-woh-mar-gaya.mp3",
    audioPath: "/audio/memes/hindi/sholay-joh-dar-gaya-woh-mar-gaya.mp3",
    title: "Jo Dar Gaya Samjho Mar Gaya",
    language: "hi",
    dialogueText: "Jo dar gaya, samjho mar gaya.",
    durationSec: 2.5,
    sha256Short: "8b91a85e5130e210",
    defaultPackId: "meme_salman",
    explicit: false,
    missing: false,
    defaultEnabled: true,
    defaultCharacters: ["bhaijaan_action", "singham_stare"],
    defaultEvents: ["race_start", "winning", "overtaking", "acceleration_boost"],
    defaultRights: {
      creator: "User-uploaded Bollywood meme clip",
      sourceUrl: "",
      permissionStatus: "permission_required",
      licenseNote:
        "Film-dialogue meme clip (Sholay-style classic line). Clear copyright permissions before public/commercial release.",
    },
  },
  {
    id: "bakchodi_mat_karo",
    filename: "bakchodi-mat-karo.mp3",
    audioPath: "/audio/memes/hindi/bakchodi-mat-karo.mp3",
    title: "Bakchodi Mat Karo (Explicit)",
    language: "hi",
    dialogueText: "Ye... ye bakchodi mat karo yaar. Samajh rahe ho? [Mild Hindi slang/profanity]",
    durationSec: 6.07,
    sha256Short: "30198553a87bf5ab",
    defaultPackId: "meme_aggressive",
    explicit: true,
    missing: false,
    // Imported unmodified & previewable in VOICES menu, disabled by default for safe auto-gameplay
    defaultEnabled: false,
    defaultCharacters: ["didi_hawa"],
    defaultEvents: ["collision", "parcel_stolen", "got_punched", "horn_action"],
    defaultRights: {
      creator: "User-uploaded Hindi meme clip",
      sourceUrl: "",
      permissionStatus: "personal_demo_only",
      licenseNote:
        "Contains Hindi slang/profanity (18+ / Explicit) — disabled in auto-gameplay by default; enable anytime from VOICES menu. Verify rights before public release.",
    },
  },
  {
    id: "band_karo",
    filename: "band-karo.mp3",
    audioPath: "/audio/memes/hindi/band-karo.mp3",
    title: "Band Karo Haath Jod Ke",
    language: "hi",
    dialogueText: "Band karo! Haath jod ke main... main Modi sahab se guzarish karta hoon...",
    durationSec: 7.03,
    sha256Short: "c4a3ea0fe2cc1c4c",
    defaultPackId: "meme_reaction",
    explicit: false,
    missing: false,
    defaultEnabled: true,
    defaultCharacters: ["bunty_panic", "neta_chacha", "raju_rush"],
    defaultEvents: ["got_punched", "collision", "losing", "fall_scooter"],
    defaultRights: {
      creator: "User-uploaded Hindi meme clip",
      sourceUrl: "",
      permissionStatus: "permission_required",
      licenseNote:
        "Viral public-video audio meme upload. Verify creator ownership and distribution rights before public release.",
    },
  },
  {
    id: "ruko_zara_sabar_karo",
    filename: "ruko-zara-sabar-karo.mp3",
    audioPath: "/audio/memes/hindi/ruko-zara-sabar-karo.mp3",
    title: "Ruko Zara Sabar Karo",
    language: "hi",
    dialogueText: "Ruko zara, sabar karo.",
    durationSec: 1.94,
    sha256Short: "7412005effaccbd5",
    defaultPackId: "meme_raju",
    explicit: false,
    missing: false,
    defaultEnabled: true,
    defaultCharacters: ["raju_rush", "custom_user"],
    defaultEvents: ["parcel_pickup", "drift_release", "horn_action", "overtaking"],
    defaultRights: {
      creator: "User-uploaded Hindi meme clip",
      sourceUrl: "",
      permissionStatus: "permission_required",
      licenseNote:
        "Viral movie/meme dialogue audio upload. Confirm distribution rights before public/commercial release.",
    },
  },
];

export const UPLOADED_MEME_MAP: Record<string, UploadedMemeRecording> =
  UPLOADED_MEME_RECORDINGS.reduce((acc, rec) => {
    acc[rec.id] = rec;
    return acc;
  }, {} as Record<string, UploadedMemeRecording>);

export function createDefaultVoiceAssignments(): VoiceAssignmentsMap {
  const map: VoiceAssignmentsMap = {};
  for (const rec of UPLOADED_MEME_RECORDINGS) {
    map[rec.id] = {
      enabled: rec.defaultEnabled,
      characterIds: [...rec.defaultCharacters],
      eventIds: [...rec.defaultEvents],
      rights: { ...rec.defaultRights },
    };
  }
  return map;
}

export function mergeVoiceAssignments(
  saved: Partial<VoiceAssignmentsMap> | undefined
): VoiceAssignmentsMap {
  const base = createDefaultVoiceAssignments();
  if (!saved || typeof saved !== "object") return base;
  for (const rec of UPLOADED_MEME_RECORDINGS) {
    const patch = saved[rec.id];
    if (!patch) continue;
    base[rec.id] = {
      enabled: typeof patch.enabled === "boolean" ? patch.enabled : base[rec.id].enabled,
      characterIds: Array.isArray(patch.characterIds)
        ? patch.characterIds.filter((c): c is string => typeof c === "string")
        : base[rec.id].characterIds,
      eventIds: Array.isArray(patch.eventIds)
        ? (patch.eventIds.filter((e): e is DialogueEventId => typeof e === "string") as DialogueEventId[])
        : base[rec.id].eventIds,
      rights: {
        creator: typeof patch.rights?.creator === "string" ? patch.rights.creator : base[rec.id].rights.creator,
        sourceUrl:
          typeof patch.rights?.sourceUrl === "string" ? patch.rights.sourceUrl : base[rec.id].rights.sourceUrl,
        permissionStatus:
          patch.rights?.permissionStatus === "needs_review" ||
          patch.rights?.permissionStatus === "permission_required" ||
          patch.rights?.permissionStatus === "personal_demo_only" ||
          patch.rights?.permissionStatus === "cleared"
            ? patch.rights.permissionStatus
            : base[rec.id].rights.permissionStatus,
        licenseNote:
          typeof patch.rights?.licenseNote === "string"
            ? patch.rights.licenseNote
            : base[rec.id].rights.licenseNote,
      },
    };
  }
  return base;
}

export const PERMISSION_STATUS_LABEL: Record<PermissionStatus, string> = {
  permission_required: "Permission Required",
  personal_demo_only: "Personal / Demo Only",
  needs_review: "Needs Review",
  cleared: "Rights Cleared",
};

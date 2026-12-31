import { DialogueEventId } from "./dialogueDefinitions";

export type VoiceLanguage = "hi" | "bn" | "en";

export type VoicePackId =
  | "meme_ajay"
  | "meme_salman"
  | "meme_raju"
  | "meme_reaction"
  | "meme_aggressive"
  | "raju_hero"
  | "bunty_nervous"
  | "didi_toofan"
  | "kabir_chill"
  | "pinky_turbo"
  | "dada_bengali"
  | "boudi_bengali"
  | "rocky_english";

export interface DialogueLine {
  /** Unique ID matching expected file: /audio/dialogues/<packId>/<id>.mp3 */
  id: string;
  /** Hinglish line shown in comic subtitle bubble */
  text: string;
  /** Devanagari script option used when a hi-IN Web Speech voice is available */
  ttsHi?: string;
  /** Acting / studio direction for recording original voice talent or licensed TTS */
  direction: string;
  /** Expected relative asset path under public/ */
  audioPath: string;
  /** High-frequency clips preload first when this pack is selected */
  preload?: boolean;
}

export interface VoicePack {
  id: VoicePackId;
  name: string;
  language: VoiceLanguage;
  tagline: string;
  gender: "male" | "female";
  badgeColor: string;
  personality: string;
  /** SpeechSynthesis fallback tuning (used ONLY when recorded files aren't supplied & user enables TTS preview) */
  ttsPitch: number;
  ttsRate: number;
  lines: Record<DialogueEventId, DialogueLine[]>;
}

const L = (
  packId: VoicePackId,
  id: string,
  text: string,
  direction: string,
  ttsHi?: string,
  preload = false
): DialogueLine => ({
  id,
  text,
  ttsHi,
  direction,
  audioPath: `/audio/dialogues/${packId}/${id}.mp3`,
  preload,
});

/**
 * Five 100% original fictional Indian street-rider voice personalities.
 * Zero celebrity, actor, or politician impersonations.
 */
export const VOICE_PACKS: Record<VoicePackId, VoicePack> = {
  meme_ajay: {
    id: "meme_ajay",
    name: "Ajay-Style Dramatic (Uploaded MP3)",
    language: "hi",
    tagline: "Dramatic & Iconic Entry",
    gender: "male",
    badgeColor: "#8b5a2b",
    personality: "Solemn action-star energy using your uploaded Bolo Zubaan Kesari MP3 clip.",
    ttsPitch: 1,
    ttsRate: 1,
    lines: {
      race_start: [], parcel_pickup: [], parcel_stolen: [], overtaking: [], collision: [],
      delivery_success: [], winning: [], losing: [], punch_hit: [], got_punched: [],
      fall_scooter: [], near_miss: [], bonus_reward: [], acceleration_boost: [],
      drift_release: [], air_time: [], horn_action: [],
    },
  },
  meme_salman: {
    id: "meme_salman",
    name: "Salman-Style Swag (Uploaded MP3)",
    language: "hi",
    tagline: "Confident Attitude & Wins",
    gender: "male",
    badgeColor: "#2b3a55",
    personality: "Blockbuster confidence using your uploaded Jalwa Hai Hamara MP3 clip.",
    ttsPitch: 1,
    ttsRate: 1,
    lines: {
      race_start: [], parcel_pickup: [], parcel_stolen: [], overtaking: [], collision: [],
      delivery_success: [], winning: [], losing: [], punch_hit: [], got_punched: [],
      fall_scooter: [], near_miss: [], bonus_reward: [], acceleration_boost: [],
      drift_release: [], air_time: [], horn_action: [],
    },
  },
  meme_raju: {
    id: "meme_raju",
    name: "Raju Desi Comedy (Uploaded MP3)",
    language: "hi",
    tagline: "Traffic Jokes & Reactions",
    gender: "male",
    badgeColor: "#ff9f1c",
    personality: "Classic bewildered comedy using Kaun Hain Ye Log, Lavanena Bhojyam & Tejaswi Log MP3s.",
    ttsPitch: 1,
    ttsRate: 1,
    lines: {
      race_start: [], parcel_pickup: [], parcel_stolen: [], overtaking: [], collision: [],
      delivery_success: [], winning: [], losing: [], punch_hit: [], got_punched: [],
      fall_scooter: [], near_miss: [], bonus_reward: [], acceleration_boost: [],
      drift_release: [], air_time: [], horn_action: [],
    },
  },
  meme_reaction: {
    id: "meme_reaction",
    name: "Meme Reaction King (Uploaded MP3)",
    language: "hi",
    tagline: "Exaggerated Crash Comedy",
    gender: "male",
    badgeColor: "#3a86ff",
    personality: "Peak viral reactions using Wah Kya Scene Hai, Hey Bhagwan & Gajab Beizzati MP3s.",
    ttsPitch: 1,
    ttsRate: 1,
    lines: {
      race_start: [], parcel_pickup: [], parcel_stolen: [], overtaking: [], collision: [],
      delivery_success: [], winning: [], losing: [], punch_hit: [], got_punched: [],
      fall_scooter: [], near_miss: [], bonus_reward: [], acceleration_boost: [],
      drift_release: [], air_time: [], horn_action: [],
    },
  },
  meme_aggressive: {
    id: "meme_aggressive",
    name: "Aggressive Competitor (Uploaded MP3)",
    language: "hi",
    tagline: "Trash-Talk & Rival Drama",
    gender: "male",
    badgeColor: "#e53935",
    personality: "Fierce rivalry lines using Ye PUBG Wala Hai Kya, Cheating Karta Hai Tu & Ye Hamara Area Hai (optional).",
    ttsPitch: 1,
    ttsRate: 1,
    lines: {
      race_start: [], parcel_pickup: [], parcel_stolen: [], overtaking: [], collision: [],
      delivery_success: [], winning: [], losing: [], punch_hit: [], got_punched: [],
      fall_scooter: [], near_miss: [], bonus_reward: [], acceleration_boost: [],
      drift_release: [], air_time: [], horn_action: [],
    },
  },
  raju_hero: {
    id: "raju_hero",
    name: 'Raju "Hero"',
    language: "hi",
    tagline: "Dramatic & Overconfident",
    gender: "male",
    badgeColor: "#ff9f1c",
    personality: "Bollywood-style filmy hero who treats every samosa delivery like a blockbuster finale.",
    ttsPitch: 0.96,
    ttsRate: 1.06,
    lines: {
      race_start: [
        L("raju_hero", "race_start_01", "Chalo bhai, nikal!", "Heroic punchy launch shout", "चलो भाई, निकल!", true),
        L("raju_hero", "race_start_02", "Aaj toh jeet ke hi jayenge!", "Dramatic booming promise", "आज तो जीत के ही जाएंगे!", true),
        L("raju_hero", "race_start_03", "Hero ki entry ho gayi hai boss!", "Cinematic swagger", "हीरो की एंट्री हो गई है बॉस!"),
      ],
      parcel_pickup: [
        L("raju_hero", "parcel_pickup_01", "Maal apna hai!", "Proud triumphant grin", "माल अपना है!", true),
        L("raju_hero", "parcel_pickup_02", "Mission shuru!", "Action trailer voice", "मिशन शुरू!", true),
        L("raju_hero", "parcel_pickup_03", "Ab dekh Hero ki raftaar!", "Confident bravado", "अब देख हीरो की रफ़्तार!"),
      ],
      parcel_stolen: [
        L("raju_hero", "parcel_stolen_01", "Abe mera parcel!", "Shocked comedic double-take", "अबे मेरा पार्सल!", true),
        L("raju_hero", "parcel_stolen_02", "Ye kya kar diya bhai!", "Dramatic outraged shout", "ये क्या कर दिया भाई!", true),
        L("raju_hero", "parcel_stolen_03", "Dhokha! Yeh climax nahi chhodunga!", "Over-the-top soap opera gasp", "धोखा! यह क्लाइमैक्स नहीं छोडूंगा!"),
      ],
      overtaking: [
        L("raju_hero", "overtaking_01", "Side de bhai!", "Classic street swagger", "साइड दे भाई!", true),
        L("raju_hero", "overtaking_02", "Swag hai humara!", "Cheeky breezy pass", "स्वैग है हमारा!"),
        L("raju_hero", "overtaking_03", "Slow motion mein peeche reh gaya!", "Teasing movie narrator", "स्लो मोशन में पीछे रह गया!"),
      ],
      collision: [
        L("raju_hero", "collision_01", "Arey sambhal ke!", "Sudden startled yelp", "अरे संभल के!", true),
        L("raju_hero", "collision_02", "Scooter ki izzat gayi bhai!", "Dramatic hand-on-forehead", "स्कूटर की इज़्ज़त गई भाई!", true),
        L("raju_hero", "collision_03", "Gaya kaam se!", "Comedic tragic groan", "गया काम से!"),
      ],
      delivery_success: [
        L("raju_hero", "delivery_success_01", "Kya baat hai!", "Celebratory high note", "क्या बात है!", true),
        L("raju_hero", "delivery_success_02", "Mission successful!", "Big satisfied grin", "मिशन सक्सेसफुल!", true),
        L("raju_hero", "delivery_success_03", "Delivery ho gayi boss!", "Confident bow", "डिलीवरी हो गई बॉस!"),
      ],
      winning: [
        L("raju_hero", "winning_01", "Bhai, kya jeet hai!", "Epic victorious echo", "भाई, क्या जीत है!"),
        L("raju_hero", "winning_02", "Aaj toh party hogi!", "Ecstatic chest thump", "आज तो पार्टी होगी!"),
        L("raju_hero", "winning_03", "Swag hai humara! Blockbuster!", "Grand finale flourish", "स्वैग है हमारा! ब्लॉकबस्टर!"),
      ],
      losing: [
        L("raju_hero", "losing_01", "Agli baar pakka!", "Hopeful dramatic fist", "अगली बार पक्का!"),
        L("raju_hero", "losing_02", "Bhai, kismat kharab thi!", "Comedic excuse shrug", "भाई, किस्मत खराब थी!"),
        L("raju_hero", "losing_03", "Sequel mein badla lunga!", "Melodramatic promise", "सीक्वल में बदला लूंगा!"),
      ],
      punch_hit: [
        L("raju_hero", "punch_hit_01", "Le! Ek number shot!", "Playful arcade punch", "ले! एक नंबर शॉट!"),
        L("raju_hero", "punch_hit_02", "Dishoom! Filmy style!", "Classic comic action", "डिशूम! फिल्मी स्टाइल!"),
      ],
      got_punched: [
        L("raju_hero", "got_punched_01", "Arey baap re, helmet hila diya!", "Dizzy comedic reaction", "अरे बाप रे, हेलमेट हिला दिया!"),
        L("raju_hero", "got_punched_02", "Hero ko maara? Script galat hai!", "Indignant shock", "हीरो को मारा? स्क्रिप्ट गलत है!"),
      ],
      fall_scooter: [
        L("raju_hero", "fall_scooter_01", "Aasmaan se tapak gaya bhai!", "Spinning comic cry", "आसमान से टपक गया भाई!"),
        L("raju_hero", "fall_scooter_02", "Gravity ne aaj badla le liya!", "Self-deprecating groan", "ग्रेविटी ने आज बदला ले लिया!"),
      ],
      near_miss: [
        L("raju_hero", "near_miss_01", "Baal baal bacha boss!", "Heart-racing relief laugh", "बाल बाल बचा बॉस!"),
        L("raju_hero", "near_miss_02", "Itna close toh haircut bhi nahi hota!", "Cheeky gasp", "इतना क्लोज़ तो हेयरकट भी नहीं होता!"),
      ],
      bonus_reward: [
        L("raju_hero", "bonus_reward_01", "Tip mil gayi, chai meri taraf se!", "Thrilled generosity", "टिप मिल गई, चाय मेरी तरफ से!"),
        L("raju_hero", "bonus_reward_02", "Paisa hi paisa hoga bhai!", "Cheerful booming laugh", "पैसा ही पैसा होगा भाई!"),
      ],
      acceleration_boost: [
        L("raju_hero", "acceleration_boost_01", "Pakad ke baitho, rocket bana diya!", "High-energy turbo yell", "पकड़ के बैठो, रॉकेट बना दिया!", true),
        L("raju_hero", "acceleration_boost_02", "FULL POWER bhai!", "Explosive excitement", "फुल पावर भाई!"),
      ],
      drift_release: [
        L("raju_hero", "drift_release_01", "Waah! Kya kat-maara hai!", "Smooth impressed gasp", "वाह! क्या कट मारा है!"),
        L("raju_hero", "drift_release_02", "Tyre se aag nikal gayi!", "Excited hype", "टायर से आग निकल गई!"),
      ],
      air_time: [
        L("raju_hero", "air_time_01", "Udd raha hoon main!", "Joyful flying shout", "उड़ रहा हूं मैं!"),
        L("raju_hero", "air_time_02", "Scooter kam, helicopter zyada!", "Playful mid-air yell", "स्कूटर कम, हेलीकॉप्टर ज़्यादा!"),
      ],
      horn_action: [
        L("raju_hero", "horn_action_01", "Side de bhai!", "Cheerful street honk yell", "साइड दे भाई!"),
        L("raju_hero", "horn_action_02", "Hato bhai, garma-garam aa raha hai!", "Playful delivery call", "हटो भाई, गरमा-गरम आ रहा है!"),
      ],
    },
  },

  bunty_nervous: {
    id: "bunty_nervous",
    name: 'Bunty "Hawa"',
    language: "hi",
    tagline: "Funny & Easily Frightened",
    gender: "male",
    badgeColor: "#3a86ff",
    personality: "Sweet, panicked rookie who prays before every turn and screams on tiny speed bumps.",
    ttsPitch: 1.24,
    ttsRate: 1.16,
    lines: {
      race_start: [
        L("bunty_nervous", "race_start_01", "Bhagwan bacha lena, nikal pade!", "Nervous rapid gasp", "भगवान बचा लेना, निकल पड़े!", true),
        L("bunty_nervous", "race_start_02", "Aaram se chalayenge... pakka!", "Unconvincing brave squeak", "आराम से चलाएंगे... पक्का!", true),
      ],
      parcel_pickup: [
        L("bunty_nervous", "parcel_pickup_01", "Pakad liya! Ab koi haath mat lagana!", "Panicked joy", "पकड़ लिया! अब कोई हाथ मत लगाना!", true),
        L("bunty_nervous", "parcel_pickup_02", "Maal mil gaya, haath kaamp rahe hain!", "Jittery laugh", "माल मिल गया, हाथ कांप रहे हैं!"),
      ],
      parcel_stolen: [
        L("bunty_nervous", "parcel_stolen_01", "Arre mera dabba le gaya! Mummy!", "High-pitched comical shriek", "अरे मेरा डब्बा ले गया! मम्मी!", true),
        L("bunty_nervous", "parcel_stolen_02", "Abe! Chori ho gayi din dahade!", "Dramatic squeak", "अबे! चोरी हो गई दिन दहाड़े!"),
      ],
      overtaking: [
        L("bunty_nervous", "overtaking_01", "Sorry bhai sorry, jaldi hai!", "Polite terrified zoom", "सॉरी भाई सॉरी, जल्दी है!"),
        L("bunty_nervous", "overtaking_02", "Arey main aage kaise aa gaya?!", "Shocked disbelief", "अरे मैं आगे कैसे आ गया?!"),
      ],
      collision: [
        L("bunty_nervous", "collision_01", "Oye maa! Haddi check karo!", "Squeaky comic yelp", "ओये मां! हड्डी चेक करो!", true),
        L("bunty_nervous", "collision_02", "Brake kahaan hai? BRAKE?!", "Frantic panic", "ब्रेक कहां है? ब्रेक?!", true),
        L("bunty_nervous", "collision_03", "Deewar bhi beech mein aa gayi!", "Whiny disbelief", "दीवार भी बीच में आ गई!"),
      ],
      delivery_success: [
        L("bunty_nervous", "delivery_success_01", "Bach gaye! Delivery ho gayi!", "Huge sigh of relief", "बच गए! डिलीवरी हो गई!"),
        L("bunty_nervous", "delivery_success_02", "Haath jodo, aaj chamatkar hua!", "Ecstatic tremble", "हाथ जोड़ो, आज चमत्कार हुआ!"),
      ],
      winning: [
        L("bunty_nervous", "winning_01", "Main jeet gaya?! Selfie lo bhai!", "Shocked jubilant laugh", "मैं जीत गया?! सेल्फी लो भाई!"),
        L("bunty_nervous", "winning_02", "Aaj toh mummy bhi proud hongi!", "Wholesome happy cheer", "आज तो मम्मी भी प्राउड होंगी!"),
      ],
      losing: [
        L("bunty_nervous", "losing_01", "Chalo jaan toh bachi!", "Optimistic nervous chuckle", "चलो जान तो बची!"),
        L("bunty_nervous", "losing_02", "Agli baar cycle se aaunga!", "Comedic surrender", "अगली बार साइकिल से आऊंगा!"),
      ],
      punch_hit: [
        L("bunty_nervous", "punch_hit_01", "Galti se lag gaya... shayad!", "Guilty giggle", "गलती से लग गया... शायद!"),
        L("bunty_nervous", "punch_hit_02", "Self defence tha bhai, kasam se!", "Fast defensive plea", "सेल्फ डिफेंस था भाई, कसम से!"),
      ],
      got_punched: [
        L("bunty_nervous", "got_punched_01", "Arey taare dikh gaye!", "Dizzy trembling voice", "अरे तारे दिख गए!"),
        L("bunty_nervous", "got_punched_02", "Bina notice ke maarte hain kya?!", "Hurt comic outrage", "बिना नोटिस के मारते हैं क्या?!"),
      ],
      fall_scooter: [
        L("bunty_nervous", "fall_scooter_01", "Zameen kaafi paas aa gayi!", "Panicked falling squeak", "ज़मीन काफी पास आ गई!"),
        L("bunty_nervous", "fall_scooter_02", "Chappal ek taraf, main ek taraf!", "Hilarious tumble", "चप्पल एक तरफ, मैं एक तरफ!"),
      ],
      near_miss: [
        L("bunty_nervous", "near_miss_01", "Dil muh mein aa gaya bhai!", "Breathless relief", "दिल मुंह में आ गया भाई!"),
        L("bunty_nervous", "near_miss_02", "Ek second aur hota toh bye bye!", "Shaky laugh", "एक सेकंड और होता तो बाय बाय!"),
      ],
      bonus_reward: [
        L("bunty_nervous", "bonus_reward_01", "Free ke paise? Sab real hai na?", "Suspicious happy gasp", "फ्री के पैसे? सब रियल है ना?"),
        L("bunty_nervous", "bonus_reward_02", "Aaj samosa extra!", "Delighted squeal", "आज समोसा एक्स्ट्रा!"),
      ],
      acceleration_boost: [
        L("bunty_nervous", "acceleration_boost_01", "Arey rok lo koi! Rocket ban gaya!", "Terrified speedy scream", "अरे रोक लो कोई! रॉकेट बन गया!"),
        L("bunty_nervous", "acceleration_boost_02", "Aankh band kar li maine!", "Comedic shrieking zoom", "आंख बंद कर ली मैंने!"),
      ],
      drift_release: [
        L("bunty_nervous", "drift_release_01", "Ye stunt jaan bujh ke nahi tha!", "Surprised wobble laugh", "ये स्टंट जान बूझ के नहीं था!"),
        L("bunty_nervous", "drift_release_02", "Peeche ka tyre alag bhaag raha hai!", "Nervous squeak", "पीछे का टायर अलग भाग रहा है!"),
      ],
      air_time: [
        L("bunty_nervous", "air_time_01", "Upar ka ticket mat kaato bhai!", "Mid-air yelp", "ऊपर का टिकट मत काटो भाई!"),
        L("bunty_nervous", "air_time_02", "Landing soft hona please!", "Praying mid-jump", "लैंडिंग सॉफ्ट होना प्लीज़!"),
      ],
      horn_action: [
        L("bunty_nervous", "horn_action_01", "Excuse me bhaiya ji, side please!", "Super polite panicked horn", "एक्सक्यूज़ मी भैया जी, साइड प्लीज़!"),
        L("bunty_nervous", "horn_action_02", "Peep peep! Dar lag raha hai!", "Squeaky horn shout", "पीप पीप! डर लग रहा है!"),
      ],
    },
  },

  didi_toofan: {
    id: "didi_toofan",
    name: 'Didi "Toofan"',
    language: "hi",
    tagline: "Fierce & Competitive",
    gender: "female",
    badgeColor: "#e53935",
    personality: "No-nonsense street racing queen who roasts everyone in traffic with fiery punchlines.",
    ttsPitch: 1.08,
    ttsRate: 1.12,
    lines: {
      race_start: [
        L("didi_toofan", "race_start_01", "Rasta khali karo, Toofan aa gayi!", "Fierce bold launch", "रास्ता खाली करो, तूफान आ गई!", true),
        L("didi_toofan", "race_start_02", "Chalo bhai, aaj sabki chhutti!", "Commanding smirk", "चलो भाई, आज सबकी छुट्टी!", true),
      ],
      parcel_pickup: [
        L("didi_toofan", "parcel_pickup_01", "Haath mat lagana, parcel mera hai!", "Sharp territorial tone", "हाथ मत लगाना, पार्सल मेरा है!", true),
        L("didi_toofan", "parcel_pickup_02", "Mission lock! Ab peeche mat rehna!", "Energetic punch", "मिशन लॉक! अब पीछे मत रहना!"),
      ],
      parcel_stolen: [
        L("didi_toofan", "parcel_stolen_01", "Oye! Himmat kaise hui?!", "Furious comic roar", "ओये! हिम्मत कैसे हुई?!", true),
        L("didi_toofan", "parcel_stolen_02", "Wapas de warna horn baja ke paka dungi!", "Fiery threat-joke", "वापस दे वरना हॉर्न बजा के पका दूंगी!"),
      ],
      overtaking: [
        L("didi_toofan", "overtaking_01", "Aage dekh bhai, dhool mat kha!", "Savage pass laugh", "आगे देख भाई, धूल मत खा!"),
        L("didi_toofan", "overtaking_02", "Left se aayi, pata bhi nahi chala!", "Confident grin", "लेफ्ट से आई, पता भी नहीं चला!"),
      ],
      collision: [
        L("didi_toofan", "collision_01", "Kiska kaam tha ye?! Aankh kholo!", "Fiery street scold", "किसका काम था ये?! आंख खोलो!", true),
        L("didi_toofan", "collision_02", "Arey scratch aa gaya scooter pe!", "Dramatic gasp", "अरे स्क्रैच आ गया स्कूटर पे!", true),
      ],
      delivery_success: [
        L("didi_toofan", "delivery_success_01", "Delivery done! Ab taali bajao!", "Triumphant clap", "डिलीवरी डन! अब ताली बजाओ!"),
        L("didi_toofan", "delivery_success_02", "Time se pehle, bilkul pro!", "Proud flex", "टाइम से पहले, बिल्कुल प्रो!"),
      ],
      winning: [
        L("didi_toofan", "winning_01", "Bol diya tha, queen hoon is galli ki!", "Victorious boss laugh", "बोल दिया था, क्वीन हूं इस गली की!"),
        L("didi_toofan", "winning_02", "Aaj toh sabko treat deni padegi!", "Big winning cheer", "आज तो सबको ट्रीट देनी पड़ेगी!"),
      ],
      losing: [
        L("didi_toofan", "losing_01", "Bas lucky din tha tera!", "Salty fierce glare", "बस लकी दिन था तेरा!"),
        L("didi_toofan", "losing_02", "Agli race mein dhajiya uda dungi!", "Competitive fire", "अगली रेस में धज्जियां उड़ा दूंगी!"),
      ],
      punch_hit: [
        L("didi_toofan", "punch_hit_01", "Le! Dimaag thanda rakh!", "Crisp punch taunt", "ले! दिमाग ठंडा रख!"),
        L("didi_toofan", "punch_hit_02", "Toofan se panga? Mehnga pada!", "Fierce giggle", "तूफान से पंगा? महंगा पड़ा!"),
      ],
      got_punched: [
        L("didi_toofan", "got_punched_01", "Oye! Chashma sambhal, gussa aa raha hai!", "Feisty warning", "ओये! चश्मा संभाल, गुस्सा आ रहा है!"),
        L("didi_toofan", "got_punched_02", "Ab toh double hisaab hoga!", "Determined grit", "अब तो डबल हिसाब होगा!"),
      ],
      fall_scooter: [
        L("didi_toofan", "fall_scooter_01", "Road ne dhokha de diya!", "Annoyed comic groan", "रोड ने धोखा दे दिया!"),
        L("didi_toofan", "fall_scooter_02", "Kisi ne dekha nahi na?!", "Embarrassed glance", "किसी ने देखा नहीं ना?!"),
      ],
      near_miss: [
        L("didi_toofan", "near_miss_01", "Millimetre ka cut tha boss!", "Cool thrilled smirk", "मिलीमीटर का कट था बॉस!"),
        L("didi_toofan", "near_miss_02", "Mirror bhi bach gaya, style bhi!", "Stylish laugh", "मिरर भी बच गया, स्टाइल भी!"),
      ],
      bonus_reward: [
        L("didi_toofan", "bonus_reward_01", "Vasooli full power!", "Satisfied triumph", "वसूली फुल पावर!"),
        L("didi_toofan", "bonus_reward_02", "Bonus aaya, mood mast!", "Happy cheer", "बोनस आया, मूड मस्त!"),
      ],
      acceleration_boost: [
        L("didi_toofan", "acceleration_boost_01", "Khatam tata bye bye peeche walon!", "Fierce turbo flex", "खतम टाटा बाय बाय पीछे वालों!"),
        L("didi_toofan", "acceleration_boost_02", "Full throttle! Hawa ban jao!", "Roaring joy", "फुल थ्रॉटल! हवा बन जाओ!"),
      ],
      drift_release: [
        L("didi_toofan", "drift_release_01", "Aisa turn dekha hai kabhi?", "Cocky grin", "ऐसा टर्न देखा है कभी?"),
        L("didi_toofan", "drift_release_02", "Smooth tha na? Seekh lo!", "Playful taunt", "स्मूद था ना? सीख लो!"),
      ],
      air_time: [
        L("didi_toofan", "air_time_01", "Aasmaan bhi mera shortcut hai!", "Bold soaring shout", "आसमान भी मेरा शॉर्टकट है!"),
        L("didi_toofan", "air_time_02", "Udd ke nikalti hoon!", "Wild laugh", "उड़ के निकलती हूं!"),
      ],
      horn_action: [
        L("didi_toofan", "horn_action_01", "Hato ji! Late ho raha hai!", "Impatient funny shout", "हटो जी! लेट हो रहा है!"),
        L("didi_toofan", "horn_action_02", "Indicator diya tha, aankh chalao!", "Classic sass", "इंडिकेटर दिया था, आंख चलाओ!"),
      ],
    },
  },

  kabir_chill: {
    id: "kabir_chill",
    name: 'Kabir "Chill"',
    language: "hi",
    tagline: "Cool & Sarcastic",
    gender: "male",
    badgeColor: "#2a9d8f",
    personality: "Unbothered iced-chai philosopher who wins races while acting mildly amused.",
    ttsPitch: 0.86,
    ttsRate: 0.96,
    lines: {
      race_start: [
        L("kabir_chill", "race_start_01", "Chalo bhai, dhire-dhire jeet lete hain.", "Laid-back cool drawl", "चलो भाई, धीरे-धीरे जीत लेते हैं।", true),
        L("kabir_chill", "race_start_02", "Coffee thandi ho rahi hai, chalo.", "Deadpan smirk", "कॉफी ठंडी हो रही है, चलो।", true),
      ],
      parcel_pickup: [
        L("kabir_chill", "parcel_pickup_01", "Parcel le liya. Tension mat lo.", "Effortlessly cool", "पार्सल ले लिया। टेंशन मत लो।", true),
        L("kabir_chill", "parcel_pickup_02", "Scene set hai boss.", "Chill low nod", "सीन सेट है बॉस।"),
      ],
      parcel_stolen: [
        L("kabir_chill", "parcel_stolen_01", "Wah bhai, bina puche le gaye?", "Dry sarcastic clap", "वाह भाई, बिना पूछे ले गए?", true),
        L("kabir_chill", "parcel_stolen_02", "Koi nahi, wapas lena aasan hai.", "Calm threatening cool", "कोई नहीं, वापस लेना आसान है।"),
      ],
      overtaking: [
        L("kabir_chill", "overtaking_01", "Pyaar se side mil jayegi?", "Sarcastic politeness", "प्यार से साइड मिल जाएगी?"),
        L("kabir_chill", "overtaking_02", "Bro, handbrake laga rakha hai kya?", "Dry roast", "ब्रो, हैंडब्रेक लगा रखा है क्या?"),
      ],
      collision: [
        L("kabir_chill", "collision_01", "Nice wall. Paint fresh lag raha hai.", "Deadpan sarcasm", "नाइस वॉल। पेंट फ्रेश लग रहा है।", true),
        L("kabir_chill", "collision_02", "Arey yaar, vibe kharab kar di.", "Mildly annoyed sigh", "अरे यार, वाइब खराब कर दी।", true),
      ],
      delivery_success: [
        L("kabir_chill", "delivery_success_01", "Ho gaya. Ab chai peete hain.", "Relaxed victory", "हो गया। अब चाय पीते हैं।"),
        L("kabir_chill", "delivery_success_02", "Zero drama, full delivery.", "Suave wink", "ज़ीरो ड्रामा, फुल डिलीवरी।"),
      ],
      winning: [
        L("kabir_chill", "winning_01", "Expected tha. Zyada shock mat ho.", "Ultimate cool flex", "एक्सपेक्टेड था। ज़्यादा शॉक मत हो।"),
        L("kabir_chill", "winning_02", "Swag quiet hota hai bhai.", "Laid-back laugh", "स्वैग क्वाइट होता है भाई।"),
      ],
      losing: [
        L("kabir_chill", "losing_01", "Maine jaan-bujh ke suspense rakha.", "Cheeky excuse", "मैंने जान-बूझ के सस्पेंस रखा।"),
        L("kabir_chill", "losing_02", "Trophy rakh lo, style mera hai.", "Unbothered shrug", "ट्रॉफी रख लो, स्टाइल मेरा है।"),
      ],
      punch_hit: [
        L("kabir_chill", "punch_hit_01", "Friendly reminder tha bro.", "Deadpan chuckle", "फ्रेंडली रिमाइंडर था ब्रो।"),
        L("kabir_chill", "punch_hit_02", "Tap kar diya, sorry not sorry.", "Dry grin", "टैप कर दिया, सॉरी नॉट सॉरी।"),
      ],
      got_punched: [
        L("kabir_chill", "got_punched_01", "Personal space naam ki cheez hai?", "Sarcastic sigh", "पर्सनल स्पेस नाम की चीज़ है?"),
        L("kabir_chill", "got_punched_02", "Okay, ab warm-up khatam.", "Cool shift", "ओके, अब वार्म-अप खतम।"),
      ],
      fall_scooter: [
        L("kabir_chill", "fall_scooter_01", "Just checking road quality. Solid hai.", "Dry humor from floor", "जस्ट चेकिंग रोड क्वालिटी। सॉलिड है।"),
        L("kabir_chill", "fall_scooter_02", "Nap time galat jagah ho gaya.", "Sleepy sarcasm", "नैप टाइम गलत जगह हो गया।"),
      ],
      near_miss: [
        L("kabir_chill", "near_miss_01", "Calculated tha. Tension nahi.", "Ultra calm flex", "कैलकुलेटेड था। टेंशन नहीं।"),
        L("kabir_chill", "near_miss_02", "Breeze acchi aayi na?", "Smooth smirk", "ब्रीज़ अच्छी आई ना?"),
      ],
      bonus_reward: [
        L("kabir_chill", "bonus_reward_01", "Chalo, petrol nikal gaya.", "Practical chuckle", "चलो, पेट्रोल निकल गया।"),
        L("kabir_chill", "bonus_reward_02", "Extra coins? Aesthetic lag raha hai.", "Amused smile", "एक्स्ट्रा कॉइन्स? एस्थेटिक लग रहा है।"),
      ],
      acceleration_boost: [
        L("kabir_chill", "acceleration_boost_01", "Thoda fast chalte hain ab.", "Casual understatement", "थोड़ा फास्ट चलते हैं अब।"),
        L("kabir_chill", "acceleration_boost_02", "Turbo on, drama off.", "Smooth glide", "टर्बो ऑन, ड्रामा ऑफ।"),
      ],
      drift_release: [
        L("kabir_chill", "drift_release_01", "Smooth criminal vibe, no cap.", "Low amused hum", "स्मूद क्रिमिनल वाइब।"),
        L("kabir_chill", "drift_release_02", "Makkhan jaisa drift.", "Satisfied nod", "मक्खन जैसा ड्रिफ्ट।"),
      ],
      air_time: [
        L("kabir_chill", "air_time_01", "View mast hai upar se.", "Chill mid-air commentary", "व्यू मस्त है ऊपर से।"),
        L("kabir_chill", "air_time_02", "Casual takeoff.", "Dry coolness", "कैज़ुअल टेकऑफ़।"),
      ],
      horn_action: [
        L("kabir_chill", "horn_action_01", "Bro, green light ka wait nahi karte.", "Dry street humor", "ब्रो, ग्रीन लाइट का वेट नहीं करते।"),
        L("kabir_chill", "horn_action_02", "Excuse me legend.", "Sarcastic honk", "एक्सक्यूज़ मी लेजेंड।"),
      ],
    },
  },

  pinky_turbo: {
    id: "pinky_turbo",
    name: 'Pinky "Turbo"',
    language: "hi",
    tagline: "Overexcited & Hyper",
    gender: "female",
    badgeColor: "#d65a7e",
    personality: "100% caffeine-fueled optimist who cheers for every jump, coin, horn, and sharp corner.",
    ttsPitch: 1.32,
    ttsRate: 1.22,
    lines: {
      race_start: [
        L("pinky_turbo", "race_start_01", "Wohooo! Chalo dhamaka karte hain!", "Bouncing squeal of joy", "वूहू! चलो धमाका करते हैं!", true),
        L("pinky_turbo", "race_start_02", "Ready steady ZOOM! Let's gooo!", "Super hyped countdown", "रेडी स्टेडी ज़ूम! लेट्स गो!", true),
      ],
      parcel_pickup: [
        L("pinky_turbo", "parcel_pickup_01", "Yayyy! Parcel mera buddy ban gaya!", "Overjoyed giggle", "याय! पार्सल मेरा बडी बन गया!", true),
        L("pinky_turbo", "parcel_pickup_02", "Express delivery Queen activated!", "Sparkly energy", "एक्सप्रेस डिलीवरी क्वीन एक्टिवेटेड!"),
      ],
      parcel_stolen: [
        L("pinky_turbo", "parcel_stolen_01", "Heyyy! Mera cute dabba chhod do!", "Playful dramatic shriek", "हे! मेरा क्यूट डब्बा छोड़ दो!", true),
        L("pinky_turbo", "parcel_stolen_02", "Arey cheat mode on hai kya?!", "Hyper mock outrage", "अरे चीट मोड ऑन है क्या?!"),
      ],
      overtaking: [
        L("pinky_turbo", "overtaking_01", "Bye-bye bestie, milte hain finish pe!", "Giggly speed pass", "बाय-बाय बेस्टी, मिलते हैं फिनिश पे!"),
        L("pinky_turbo", "overtaking_02", "Zoom-zoom! Side please!", "Bouncy cheer", "ज़ूम-ज़ूम! साइड प्लीज़!"),
      ],
      collision: [
        L("pinky_turbo", "collision_01", "Oopsie-doodle! Thoda zyada fast tha!", "Giggling bonk", "ऊप्सी-डूडल! थोड़ा ज़्यादा फास्ट था!", true),
        L("pinky_turbo", "collision_02", "Whoa! Bouncer laga tha kya?!", "Hyper shock laugh", "वोआ! बाउंसर लगा था क्या?!", true),
      ],
      delivery_success: [
        L("pinky_turbo", "delivery_success_01", "YESSS! Super duper delivery!", "Ecstatic jump yell", "यस! सुपर डुपर डिलीवरी!"),
        L("pinky_turbo", "delivery_success_02", "Confetti pheko bhai, ho gayi!", "Bubbly celebration", "कन्फेटी फेंको भाई, हो गई!"),
      ],
      winning: [
        L("pinky_turbo", "winning_01", "OMG! Dhol bajao, hum jeet gaye!", "Party explosion", "ओएमजी! ढोल बजाओ, हम जीत गए!"),
        L("pinky_turbo", "winning_02", "Aaj toh full dance hoga!", "Delighted shriek", "आज तो फुल डांस होगा!"),
      ],
      losing: [
        L("pinky_turbo", "losing_01", "Koi na, maza double aaya!", "Irrepressibly happy", "कोई ना, मज़ा डबल आया!"),
        L("pinky_turbo", "losing_02", "Rematch! Rematch! Abhi!", "Eager bouncing", "रीमैच! रीमैच! अभी!"),
      ],
      punch_hit: [
        L("pinky_turbo", "punch_hit_01", "Boop! High-five miss ho gaya!", "Playful hyper tap", "बूप! हाई-फाइव मिस हो गया!"),
        L("pinky_turbo", "punch_hit_02", "Tag! Ab tum out!", "Cheeky playground laugh", "टैग! अब तुम आउट!"),
      ],
      got_punched: [
        L("pinky_turbo", "got_punched_01", "Eep! Helmet ne bacha liya!", "Squeaky gasp", "ईप! हेलमेट ने बचा लिया!"),
        L("pinky_turbo", "got_punched_02", "Oye, hair kharab ho gaye!", "Comedic gasp", "ओये, हेयर खराब हो गए!"),
      ],
      fall_scooter: [
        L("pinky_turbo", "fall_scooter_01", "Wheee—thud! 10 out of 10 roll!", "Laughing tumble", "व्ही—थड! 10 आउट ऑफ 10 रोल!"),
        L("pinky_turbo", "fall_scooter_02", "Main theek hoon! Utho chalo!", "Bouncing back up", "मैं ठीक हूं! उठो चलो!"),
      ],
      near_miss: [
        L("pinky_turbo", "near_miss_01", "WOOOO! Heartbeat turbo ho gayi!", "Thrilled squeal", "वू! हार्टबीट टर्बो हो गई!"),
        L("pinky_turbo", "near_miss_02", "Stunt level pro max!", "Excited cheer", "स्टंट लेवल प्रो मैक्स!"),
      ],
      bonus_reward: [
        L("pinky_turbo", "bonus_reward_01", "Jackpot! Shiny-shiny bonus!", "Sparkly joy", "जैकपॉट! शाइनी-शाइनी बोनस!"),
        L("pinky_turbo", "bonus_reward_02", "Ice-cream party confirm!", "Giggly celebration", "आइसक्रीम पार्टी कन्फर्म!"),
      ],
      acceleration_boost: [
        L("pinky_turbo", "acceleration_boost_01", "TURBOOO! Main rocket hoon!", "Wild happy roar", "टर्बो! मैं रॉकेट हूं!"),
        L("pinky_turbo", "acceleration_boost_02", "Lightning mode ON!", "Electric excitement", "लाइटनिंग मोड ऑन!"),
      ],
      drift_release: [
        L("pinky_turbo", "drift_release_01", "Sparkles nikal gaye! Awesome!", "Giggling amazement", "स्पार्कल्स निकल गए! ऑसम!"),
        L("pinky_turbo", "drift_release_02", "Skrrrttt! Mast tha!", "Playful tire sound imitation", "स्कर्र्र! मस्त था!"),
      ],
      air_time: [
        L("pinky_turbo", "air_time_01", "WEEEEE! Flying scooter club!", "Overjoyed jump scream", "वी! फ्लाइंग स्कूटर क्लब!"),
        L("pinky_turbo", "air_time_02", "Touch the clouds baby!", "Cheerful soar", "टच द क्लाउड्स!"),
      ],
      horn_action: [
        L("pinky_turbo", "horn_action_01", "Peep-peep! Hello duniya!", "Bright cheerful shout", "पीप-पीप! हेलो दुनिया!"),
        L("pinky_turbo", "horn_action_02", "Smile karo, Turbo aa rahi hai!", "Bubbly street greet", "स्माइल करो, टर्बो आ रही है!"),
      ],
    },
  },

  dada_bengali: {
    id: "dada_bengali",
    name: 'Dada "Adda"',
    language: "bn",
    tagline: "Bengali Comedy & Meme Energy",
    gender: "male",
    badgeColor: "#facc15",
    personality: "Classic Kolkata comedy legend bringing chaotic Bengali reactions to every traffic jam!",
    ttsPitch: 1.0,
    ttsRate: 1.08,
    lines: {
      race_start: [
        L("dada_bengali", "race_start_01", "Chol bhai, dour!", "Punchy cheerful Kolkata launch", "চল ভাই, দৌড়!", true),
        L("dada_bengali", "race_start_02", "Humba humba rumba rumba! Shuru!", "Goofy rhythmic meme chant", "হুম্বা হুম্বা রুম্বা রুম্বা! শুরু!", true),
      ],
      parcel_pickup: [
        L("dada_bengali", "parcel_pickup_01", "Darun hoyeche! Parcel peyechi!", "Proud thrilled cheer", "দারুণ হয়েছে! পার্সেল পেয়েছি!", true),
        L("dada_bengali", "parcel_pickup_02", "Chapa nei, mal amar!", "Cool cheeky grab", "চাপ নেই, মাল আমার!"),
      ],
      parcel_stolen: [
        L("dada_bengali", "parcel_stolen_01", "Ki korchish bhai?! Parcel de!", "Shocked comedic outburst", "কি করছিস ভাই? পার্সেল দে!", true),
        L("dada_bengali", "parcel_stolen_02", "Eta ki holo?! Aare baba!", "Dramatic gasp", "এটা কি হলো? আরে বাবা!"),
      ],
      overtaking: [
        L("dada_bengali", "overtaking_01", "Side dao dada, taratari!", "Classic Park Street horn call", "সাইড দাও দাদা, তাড়াতাড়ি!", true),
        L("dada_bengali", "overtaking_02", "Ebar dekh speed kake bole!", "Playful swagger pass", "এবার দেখ স্পিড কাকে বলে!"),
      ],
      collision: [
        L("dada_bengali", "collision_01", "Ebar toh gelo!", "Classic dramatic groaning meme", "এবার তো গেলো!", true),
        L("dada_bengali", "collision_02", "Aare baba! Scooter shesh!", "Startled comedic yelp", "আরে বাবা! স্কুটার শেষ!"),
      ],
      delivery_success: [
        L("dada_bengali", "delivery_success_01", "Darun hoyeche boss!", "Ecstatic celebration", "দারুণ হয়েছে বস!", true),
        L("dada_bengali", "delivery_success_02", "Ebar mishti doi hobe!", "Happy Kolkata celebration", "এবার মিষ্টি দই হবে!"),
      ],
      winning: [
        L("dada_bengali", "winning_01", "Jite gechi! Humba rumba!", "Over-the-top victory cheer", "জিতে গেছি! হুম্বা রুম্বা!", true),
        L("dada_bengali", "winning_02", "Amrai sherar shera!", "Heroic triumphant roar", "আমরাই সেরার সেরা!"),
      ],
      losing: [
        L("dada_bengali", "losing_01", "Aare baba, kopal kharap!", "Funny dramatic sigh", "আরে বাবা, কপাল খারাপ!"),
        L("dada_bengali", "losing_02", "Porer bar dekhe nebo!", "Determined grin", "পরের বার দেখে নেবো!"),
      ],
      punch_hit: [
        L("dada_bengali", "punch_hit_01", "Dhoro! Ekta bhalo shot!", "Playful comic hit", "ধরো! একটা ভালো শট!"),
        L("dada_bengali", "punch_hit_02", "Dishoom dada!", "Classic fun punch", "ডিশুম দাদা!"),
      ],
      got_punched: [
        L("dada_bengali", "got_punched_01", "Ki korchish bhai! Chashma ullo!", "Dizzy comedic protest", "কি করছিস ভাই! চশমা উড়লো!"),
        L("dada_bengali", "got_punched_02", "Eta ki holo rey!", "Wide-eyed shock", "এটা কি হলো রে!"),
      ],
      fall_scooter: [
        L("dada_bengali", "fall_scooter_01", "Ebar toh puro gelo!", "Tumbling laugh", "এবার তো পুরো গেলো!"),
        L("dada_bengali", "fall_scooter_02", "Rasta ta ektu beshi shokto!", "Deadpan groaning", "রাস্তাটা একটু বেশি শক্ত!"),
      ],
      near_miss: [
        L("dada_bengali", "near_miss_01", "Orey baba, ektu te bachlam!", "Breathless relief", "ওরে বাবা, একটুর জন্য বাঁচলাম!"),
        L("dada_bengali", "near_miss_02", "Yellow taxi ghure gelo bhai!", "Excited Kolkata dodge", "হলুদ ট্যাক্সি ঘুরে গেল ভাই!"),
      ],
      bonus_reward: [
        L("dada_bengali", "bonus_reward_01", "Fatafati bonus peyechi!", "Thrilled coin cheer", "ফাটাফাটি বোনাস পেয়েছি!"),
        L("dada_bengali", "bonus_reward_02", "Aaj cha ar singara pakka!", "Joyful Kolkata treat", "আজ চা আর সিঙ্গাড়া পাকা!"),
      ],
      acceleration_boost: [
        L("dada_bengali", "acceleration_boost_01", "Chol bhai, rocket chharlam!", "Turbo blast shout", "চল ভাই, রকেট ছাড়লাম!", true),
        L("dada_bengali", "acceleration_boost_02", "Full speed! Darun!", "Hyped zoom", "ফুল স্পিড! দারুণ!"),
      ],
      drift_release: [
        L("dada_bengali", "drift_release_01", "Darun drift bhai!", "Impressed whistle", "দারুণ ড্রিফ্ট ভাই!"),
        L("dada_bengali", "drift_release_02", "Chaka ghurche jor!", "Excited cheer", "চাকা ঘুরছে জোর!"),
      ],
      air_time: [
        L("dada_bengali", "air_time_01", "Howrah Bridge upore ure gelam!", "Hilarious flying cheer", "হাওড়া ব্রিজের উপরে উড়ে গেলাম!"),
        L("dada_bengali", "air_time_02", "Aare baba, ami urcchi!", "Joyful gasp", "আরে বাবা, আমি উড়ছি!"),
      ],
      horn_action: [
        L("dada_bengali", "horn_action_01", "Side dao bhai, late hoye jacche!", "Urgent funny horn", "সাইড দাও ভাই, লেট হয়ে যাচ্ছে!"),
        L("dada_bengali", "horn_action_02", "Ting ting! Tram asche na!", "Playful Kolkata joke", "টিং টিং! ট্রাম আসছে না!"),
      ],
    },
  },

  boudi_bengali: {
    id: "boudi_bengali",
    name: 'Mimi "Toofan"',
    language: "bn",
    tagline: "Fierce Bengali Street Queen",
    gender: "female",
    badgeColor: "#16a34a",
    personality: "Fast-talking energetic Kolkata racer who outruns yellow taxis with style!",
    ttsPitch: 1.06,
    ttsRate: 1.12,
    lines: {
      race_start: [
        L("boudi_bengali", "race_start_01", "Chol bhai, dour shuru!", "Fierce cheerful start", "চল ভাই, দৌড় শুরু!", true),
        L("boudi_bengali", "race_start_02", "Ajke amai keu thamate parbe na!", "Unstoppable energy", "আজকে আমায় কেউ থামাতে পারবে না!"),
      ],
      parcel_pickup: [
        L("boudi_bengali", "parcel_pickup_01", "Amar parcel! Keu chhuyo na!", "Playful fierce grab", "আমার পার্সেল! কেউ ছুঁয়ো না!", true),
        L("boudi_bengali", "parcel_pickup_02", "Darun! Cholo delivery kori!", "Happy sprint", "দারুণ! চলো ডिलीভারি করি!"),
      ],
      parcel_stolen: [
        L("boudi_bengali", "parcel_stolen_01", "Ki korchish bhai! Fera ekhuni!", "Fiery shock", "কি করছিস ভাই! ফেরা এখুনি!", true),
        L("boudi_bengali", "parcel_stolen_02", "Eta ki holo! Chhere debo na!", "Dramatic chase cry", "এটা কি হলো! ছেড়ে দেবো না!"),
      ],
      overtaking: [
        L("boudi_bengali", "overtaking_01", "Side dao, age jabo!", "Confident zoom", "সাইড দাও, আগে যাবো!"),
        L("boudi_bengali", "overtaking_02", "Ektu jore chalao dada!", "Teasing pass", "একটু জোরে চালাও দাদা!"),
      ],
      collision: [
        L("boudi_bengali", "collision_01", "Ebar toh gelo! Chokh kholo!", "Feisty yell", "এবার তো গেলো! চোখ খোলো!", true),
        L("boudi_bengali", "collision_02", "Aare baba, kichu dekhe chalao!", "Comedic scold", "আরে বাবা, কিছু দেখে চালাও!"),
      ],
      delivery_success: [
        L("boudi_bengali", "delivery_success_01", "Fatafati delivery hoyeche!", "Big grin cheer", "ফাটাফাটি ডেলিভারি হয়েছে!", true),
        L("boudi_bengali", "delivery_success_02", "Darun hoyeche boss!", "Proud bow", "দারুণ হয়েছে বস!"),
      ],
      winning: [
        L("boudi_bengali", "winning_01", "Bolechilam! Amrai pro!", "Boss victory laugh", "বলেছিলাম! আমরাই প্রো!", true),
        L("boudi_bengali", "winning_02", "Ebar party hobe Kolkata style!", "Huge celebration", "এবার পার্টি হবে কলকাতা স্টাইল!"),
      ],
      losing: [
        L("boudi_bengali", "losing_01", "Ebar lucky chilo, porer bar dekhbo!", "Sassy shrug", "এবার লাকি ছিল, পরের বার দেখবো!"),
        L("boudi_bengali", "losing_02", "Aare baba, khub kache chilam!", "Dramatic pout", "আরে বাবা, খুব কাছে ছিলাম!"),
      ],
      punch_hit: [
        L("boudi_bengali", "punch_hit_01", "Nao! Fatafati bonk!", "Playful punch", "নাও! ফাটাফাটি বঙ্ক!"),
      ],
      got_punched: [
        L("boudi_bengali", "got_punched_01", "Aare! Etota baje khela?", "Playful outrage", "আরে! এতটা বাজে খেলা?"),
      ],
      fall_scooter: [
        L("boudi_bengali", "fall_scooter_01", "Dhat! Keu dekheni toh?", "Embarrassed giggle", "ধ্যাত! কেউ দেখেনি তো?"),
      ],
      near_miss: [
        L("boudi_bengali", "near_miss_01", "Uff! Darun cut chilo!", "Excited gasp", "উফ! দারুণ কাট ছিল!"),
      ],
      bonus_reward: [
        L("boudi_bengali", "bonus_reward_01", "Khub bhalo! Bonus peye gechi!", "Delighted cheer", "খুব ভালো! বোনাস পেয়ে গেছি!"),
      ],
      acceleration_boost: [
        L("boudi_bengali", "acceleration_boost_01", "Toofan mode ON! Chol!", "High-energy turbo", "তুফান মোড অন! চল!"),
      ],
      drift_release: [
        L("boudi_bengali", "drift_release_01", "Kya style! Darun drift!", "Smooth smirk", "দারুণ ড্রিফ্ট!"),
      ],
      air_time: [
        L("boudi_bengali", "air_time_01", "Akashe ure gelam!", "Joyful soar", "আকাশে উড়ে গেলাম!"),
      ],
      horn_action: [
        L("boudi_bengali", "horn_action_01", "Side din please, urgent parcel!", "Fast polite honk", "সাইড দিন প্লিজ, আর্জেন্ট পার্সেল!"),
      ],
    },
  },

  rocky_english: {
    id: "rocky_english",
    name: 'Rocky "Rush"',
    language: "en",
    tagline: "Indian-English Arcade Hype",
    gender: "male",
    badgeColor: "#38bdf8",
    personality: "Hyper street-arcade commentator hyping every bridge jump, drift & parcel steal!",
    ttsPitch: 1.0,
    ttsRate: 1.12,
    lines: {
      race_start: [
        L("rocky_english", "race_start_01", "Full throttle boss, let's roll!", "Punchy arcade launch", "Full throttle boss, let's roll!", true),
        L("rocky_english", "race_start_02", "City traffic, get ready!", "Energetic hype", "City traffic, get ready!"),
      ],
      parcel_pickup: [
        L("rocky_english", "parcel_pickup_01", "Parcel secured! Zoom time!", "Thrilled grab", "Parcel secured! Zoom time!", true),
        L("rocky_english", "parcel_pickup_02", "Mission locked, move move move!", "Action hype", "Mission locked, move move move!"),
      ],
      parcel_stolen: [
        L("rocky_english", "parcel_stolen_01", "Hey! Give back my parcel!", "Comedic shock", "Hey! Give back my parcel!", true),
        L("rocky_english", "parcel_stolen_02", "Plot twist! Catch that rider!", "Dramatic shout", "Plot twist! Catch that rider!"),
      ],
      overtaking: [
        L("rocky_english", "overtaking_01", "Clean overtake! See ya!", "Cocky laugh", "Clean overtake! See ya!", true),
        L("rocky_english", "overtaking_02", "Too slow buddy, move aside!", "Playful taunt", "Too slow buddy, move aside!"),
      ],
      collision: [
        L("rocky_english", "collision_01", "Whoa! Watch the scooter bro!", "Startled yelp", "Whoa! Watch the scooter bro!", true),
        L("rocky_english", "collision_02", "Oof! That left a dent!", "Comedic groan", "Oof! That left a dent!"),
      ],
      delivery_success: [
        L("rocky_english", "delivery_success_01", "Five stars! Mission successful!", "Big celebration", "Five stars! Mission successful!", true),
        L("rocky_english", "delivery_success_02", "Hot and fresh delivery done!", "Cheerful fist pump", "Hot and fresh delivery done!"),
      ],
      winning: [
        L("rocky_english", "winning_01", "Absolute legend! Victory!", "Epic hype", "Absolute legend! Victory!", true),
        L("rocky_english", "winning_02", "Party time boss, we crushed it!", "Ecstatic roar", "Party time boss, we crushed it!"),
      ],
      losing: [
        L("rocky_english", "losing_01", "Next race is totally ours!", "Upbeat grin", "Next race is totally ours!"),
      ],
      punch_hit: [
        L("rocky_english", "punch_hit_01", "Boom! Arcade bonk!", "Playful punch", "Boom! Arcade bonk!"),
      ],
      got_punched: [
        L("rocky_english", "got_punched_01", "Hey! Helmet check!", "Dizzy joke", "Hey! Helmet check!"),
      ],
      fall_scooter: [
        L("rocky_english", "fall_scooter_01", "Gravity wins that round!", "Laughing tumble", "Gravity wins that round!"),
      ],
      near_miss: [
        L("rocky_english", "near_miss_01", "Oh! Close shave boss!", "Thrilled gasp", "Oh! Close shave boss!"),
      ],
      bonus_reward: [
        L("rocky_english", "bonus_reward_01", "Bonus coins! Cha-ching!", "Excited sparkle", "Bonus coins! Cha-ching!"),
      ],
      acceleration_boost: [
        L("rocky_english", "acceleration_boost_01", "Turbo boost engaged!", "Speedy hype", "Turbo boost engaged!", true),
      ],
      drift_release: [
        L("rocky_english", "drift_release_01", "Slick drift! Fire sparks!", "Smooth cheer", "Slick drift! Fire sparks!"),
      ],
      air_time: [
        L("rocky_english", "air_time_01", "Flying over the city!", "Soaring yell", "Flying over the city!"),
      ],
      horn_action: [
        L("rocky_english", "horn_action_01", "Beep beep! Coming through!", "Bright horn shout", "Beep beep! Coming through!"),
      ],
    },
  },
};

export const VOICE_PACK_LIST: VoicePack[] = Object.values(VOICE_PACKS);

export const DEFAULT_VOICE_PACK_ID: VoicePackId = "meme_raju";

/** Total count of expected voice clip slots across all 5 characters */
export function getTotalVoiceClipCount(): number {
  return VOICE_PACK_LIST.reduce(
    (sum, pack) =>
      sum + Object.values(pack.lines).reduce((pSum, arr) => pSum + arr.length, 0),
    0
  );
}

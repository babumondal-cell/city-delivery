# City Delivery Rush — Audio Asset Manifest & Integration Guide

> **Important Honesty & Rights Notice**
> - **Currently Live:** All **15 comedic meme-style SFX** (scooter horn, turbo whoosh, dhol hit, bonks, boings, parcel yoink, slide whistle, overtake swoosh, victory fanfare, sad wah-wah trombone, bling chime, near miss, cone bonk, drift spark pop) + continuous scooter motor & drift tire hiss play via **100% original Web Audio synthesis**.
> - **Not Yet Supplied:** Pre-recorded studio Hindi/Hinglish **voice clips** (`public/audio/dialogues/`) and **background music loops** (`public/audio/music/`). When those files are missing, the engine cleanly avoids 404 requests using `/audio/manifest.json` and optionally offers clearly labeled **Browser TTS Preview** (`window.speechSynthesis`) or **Subtitle-Only** captions.
> - **Licensing Rule:** Only add original voice actor recordings, legally licensed sound packs, or generic original AI-generated voices. **Do NOT clone/imitate real celebrities, actors, or politicians, and do NOT rip copyrighted movie or meme clips.**

## Directory Layout

```text
public/audio/
  manifest.json                  <- Register every installed file path here!
  dialogues/
    raju_hero/                   <- Male: Dramatic, confident "filmy hero"
    bunty_nervous/               <- Male: Funny, nervous, easily frightened
    didi_toofan/                 <- Female: Fierce, competitive street racer
    kabir_chill/                 <- Male: Cool, deadpan, sarcastic
    pinky_turbo/                 <- Female: Overexcited, hyper optimist
  sound-effects/                 <- Optional .mp3 overrides for synth SFX
  music/                         <- Seamless background loops (.mp3 / .ogg)
```

## Recommended Specs
- **Dialogues:** Mono, 44.1 kHz, MP3 (96–128 kbps) or OGG, trimmed tight (no leading/trailing silence), **0.7 s – 2.5 s** each, normalized to **-16 LUFS** (peak ≤ -1 dBTP).
- **Sound Effects:** Mono/Stereo, 44.1 kHz, MP3/OGG, **0.15 s – 1.8 s**, peak ≤ -1 dBTP.
- **Music Loops:** Stereo, 44.1 kHz, MP3 (128–160 kbps) or OGG, seamless loop **60 s – 120 s**, normalized to **-18 LUFS** (engine automatically ducks music when dialogue plays!).

## How to Activate Recorded Assets
1. Place `.mp3` files using the exact filenames defined in `src/data/audio/voicePacks.ts`, `src/data/audio/soundEffects.ts`, or `public/audio/music/`.
2. List each web-root path in `public/audio/manifest.json`:
   ```json
   {
     "version": 1,
     "installedFiles": [
       "/audio/dialogues/raju_hero/race_start_01.mp3",
       "/audio/dialogues/raju_hero/parcel_pickup_01.mp3",
       "/audio/sound-effects/bollywood_dhol_hit.mp3",
       "/audio/music/bazaar_rush_loop.mp3"
     ],
     "musicTracks": [
       {
         "id": "bazaar_rush",
         "label": "Bazaar Rush Loop",
         "path": "/audio/music/bazaar_rush_loop.mp3"
       }
     ]
   }
   ```
3. Reload the game — `AudioManager` preloads frequent clips automatically with zero code changes!

## Required Recorded Voice Clips per Character
All 5 packs share these event filenames inside `public/audio/dialogues/<pack_id>/`:
- `race_start_01.mp3`, `race_start_02.mp3` (`+ _03` for `raju_hero`)
- `parcel_pickup_01.mp3`, `parcel_pickup_02.mp3` (`+ _03` for `raju_hero`)
- `parcel_stolen_01.mp3`, `parcel_stolen_02.mp3` (`+ _03` for `raju_hero`)
- `overtaking_01.mp3`, `overtaking_02.mp3` (`+ _03` for `raju_hero`)
- `collision_01.mp3`, `collision_02.mp3` (`+ _03` for `raju_hero`, `bunty_nervous`)
- `delivery_success_01.mp3`, `delivery_success_02.mp3` (`+ _03` for `raju_hero`)
- `winning_01.mp3`, `winning_02.mp3` (`+ _03` for `raju_hero`)
- `losing_01.mp3`, `losing_02.mp3` (`+ _03` for `raju_hero`)
- `punch_hit_01.mp3`, `punch_hit_02.mp3`
- `got_punched_01.mp3`, `got_punched_02.mp3`
- `fall_scooter_01.mp3`, `fall_scooter_02.mp3`
- `near_miss_01.mp3`, `near_miss_02.mp3`
- `bonus_reward_01.mp3`, `bonus_reward_02.mp3`
- `acceleration_boost_01.mp3`, `acceleration_boost_02.mp3`
- `drift_release_01.mp3`, `drift_release_02.mp3`
- `air_time_01.mp3`, `air_time_02.mp3`
- `horn_action_01.mp3`, `horn_action_02.mp3`

See `src/data/audio/voicePacks.ts` for every exact Hinglish line, Devanagari TTS text, and studio acting direction.

## Optional SFX Override Files (`public/audio/sound-effects/`)
- `scooter_boost_whoosh.mp3`
- `dramatic_overtake.mp3`
- `punch_bonk.mp3`
- `got_punched.mp3`
- `parcel_steal.mp3`
- `scooter_fall.mp3`
- `near_miss.mp3`
- `unexpected_collision.mp3`
- `victory_fanfare.mp3`
- `lose_trombone.mp3`
- `bonus_bling.mp3`
- `bollywood_dhol_hit.mp3`
- `scooter_horn_double.mp3`
- `cone_bonk.mp3`
- `drift_spark_pop.mp3`

## Recommended Music Tracks (`public/audio/music/`)
- `bazaar_rush_loop.mp3` — Upbeat desi street percussion + playful synth bass (125–138 BPM)
- `menu_groove_loop.mp3` — Lighter chill Bollywood-inspired funk groove (100–112 BPM)
- `final_lap_hype.mp3` — High-energy dhol & brass finish-stretch loop (142–150 BPM)

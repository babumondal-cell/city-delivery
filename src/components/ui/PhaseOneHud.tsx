"use client";

import React from "react";
import {
  Camera,
  Gauge,
  HelpCircle,
  MapPin,
  Package,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  CAMERA_MAX_DISTANCE,
  CAMERA_MIN_DISTANCE,
  CAMERA_PRESETS,
} from "@/data/scooterConfig";
import { CHARACTER_MAP } from "@/data/characters";
import { CITY_MAP } from "@/data/cities/registry";
import { CityLandmark } from "@/data/cities/types";
import { DialogueEventId } from "@/data/audio/dialogueDefinitions";
import { VoicePackId } from "@/data/audio/voicePacks";
import { getEffectiveCustomization, useGameStore } from "@/store/gameStore";
import {
  AudioErrorToast,
  AudioSystemStatus,
  DiscoveryToast,
  HudSnapshot,
} from "@/systems/gameEngine";
import { SubtitlePayload } from "@/systems/audio/DialogueController";
import { TouchInputState } from "@/systems/input/inputManager";
import { SpeedLines } from "./SpeedLines";
import { MobileControls } from "./MobileControls";
import { SubtitleBubble } from "./SubtitleBubble";
import { AudioSettingsPanel } from "./AudioSettingsPanel";
import { CharacterPortrait } from "./CharacterPortrait";
import { GarageModal } from "@/components/garage/GarageModal";
import { CitySelectionModal } from "@/components/city/CitySelectionModal";
import { CityMinimap, MinimapFrameData } from "@/components/city/CityMinimap";

interface PhaseOneHudProps {
  hud: HudSnapshot;
  subtitle: SubtitlePayload | null;
  discovery: DiscoveryToast | null;
  audioStatus: AudioSystemStatus;
  audioError: AudioErrorToast | null;
  minimapRef: React.MutableRefObject<MinimapFrameData>;
  onStart: () => void;
  onReset: () => void;
  onTouchControl: (key: keyof TouchInputState, pressed: boolean) => void;
  onTestEvent: (eventId: DialogueEventId) => void;
  onTestVoice: (packId: VoicePackId, characterId?: string) => void;
  onPreviewRecording: (recordingId: string) => void;
  onStopVoice: () => void;
  onDismissAudioError: () => void;
  onSelectWaypoint: (lm: CityLandmark | null) => void;
}

const SURFACE_LABEL: Record<HudSnapshot["surface"], string> = {
  asphalt: "Road",
  bridge: "Bridge",
  plaza: "Plaza",
  ramp: "Jump Ramp",
  sidewalk: "Sidewalk",
  turf: "Garden",
  water: "River",
};

export function PhaseOneHud({
  hud,
  subtitle,
  discovery,
  audioStatus,
  audioError,
  minimapRef,
  onStart,
  onReset,
  onTouchControl,
  onTestEvent,
  onTestVoice,
  onPreviewRecording,
  onStopVoice,
  onDismissAudioError,
  onSelectWaypoint,
}: PhaseOneHudProps) {
  const mode = useGameStore((s) => s.mode);
  const cameraPreset = useGameStore((s) => s.cameraPreset);
  const cameraDistance = useGameStore((s) => s.cameraDistance);
  const muted = useGameStore((s) => s.muted);
  const audioEnabled = useGameStore((s) => s.audioEnabled);
  const showControlsGuide = useGameStore((s) => s.showControlsGuide);
  const showMobileControls = useGameStore((s) => s.showMobileControls);
  const showFps = useGameStore((s) => s.showFps);
  const showAudioSettings = useGameStore((s) => s.showAudioSettings);
  const showGarage = useGameStore((s) => s.showGarage);
  const showCitySelection = useGameStore((s) => s.showCitySelection);
  const selectedCityId = useGameStore((s) => s.selectedCityId);
  const playMode = useGameStore((s) => s.playMode);
  const photoMode = useGameStore((s) => s.photoMode);
  const selectedCharacterId = useGameStore((s) => s.selectedCharacterId);
  const customizations = useGameStore((s) => s.customizations);
  const customPortraitUrl = useGameStore((s) => s.customPortraitUrl);
  const coins = useGameStore((s) => s.coins);

  const cycleCameraPreset = useGameStore((s) => s.cycleCameraPreset);
  const setCameraDistance = useGameStore((s) => s.setCameraDistance);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const toggleControlsGuide = useGameStore((s) => s.toggleControlsGuide);
  const toggleMobileControls = useGameStore((s) => s.toggleMobileControls);
  const toggleFps = useGameStore((s) => s.toggleFps);
  const toggleAudioSettings = useGameStore((s) => s.toggleAudioSettings);
  const setShowAudioSettings = useGameStore((s) => s.setShowAudioSettings);
  const toggleGarage = useGameStore((s) => s.toggleGarage);
  const setShowGarage = useGameStore((s) => s.setShowGarage);
  const toggleCitySelection = useGameStore((s) => s.toggleCitySelection);
  const setShowCitySelection = useGameStore((s) => s.setShowCitySelection);
  const setPlayMode = useGameStore((s) => s.setPlayMode);
  const setPhotoMode = useGameStore((s) => s.setPhotoMode);

  const activeSpec = CHARACTER_MAP[selectedCharacterId] ?? CHARACTER_MAP.raju_rush;
  const activeCustom = getEffectiveCustomization(activeSpec.id, customizations);
  const activeCity = CITY_MAP[selectedCityId] ?? CITY_MAP.kolkata;

  const radius = 44;
  const arcLen = Math.PI * 1.4 * radius;
  const speedPct = Math.min(1, hud.speedKmh / 120);
  const dashOffset = arcLen * (1 - speedPct);
  const speedColor = hud.isBoosting
    ? "#00e5ff"
    : hud.speedKmh > 80
    ? "#ff5722"
    : hud.speedKmh > 45
    ? "#ff9f1c"
    : "#2ecc71";

  const isSilent = muted || !audioEnabled;

  return (
    <>
      <SubtitleBubble subtitle={subtitle} />

      {audioError && !showAudioSettings && (
        <div
          key={audioError.id}
          role="alert"
          className="fixed left-1/2 top-4 z-50 flex w-[min(92vw,440px)] -translate-x-1/2 items-start justify-between gap-2 rounded-2xl border-[3px] border-[#16213e] bg-[#e53935] px-4 py-2 text-xs font-bold text-white arcade-shadow"
        >
          <div className="min-w-0">
            <div className="font-black uppercase tracking-wide text-[#ffd166]">
              Audio Error: {audioError.filename}
            </div>
            <div className="break-words text-[11px] text-white/95">{audioError.message}</div>
          </div>
          <button
            type="button"
            onClick={onDismissAudioError}
            className="shrink-0 rounded-lg bg-white/20 px-2 py-0.5 text-[10px] font-black uppercase hover:bg-white/30"
          >
            OK
          </button>
        </div>
      )}

      <AudioSettingsPanel
        open={showAudioSettings}
        status={audioStatus}
        audioError={audioError}
        onClose={() => setShowAudioSettings(false)}
        onTestEvent={onTestEvent}
        onTestVoice={onTestVoice}
        onPreviewRecording={onPreviewRecording}
        onStopVoice={onStopVoice}
        onDismissAudioError={onDismissAudioError}
      />

      <GarageModal
        open={showGarage}
        onClose={() => setShowGarage(false)}
        onTestVoice={onTestVoice}
      />

      <CitySelectionModal
        open={showCitySelection}
        onClose={() => setShowCitySelection(false)}
      />

      {/* Landmark Discovery Toast */}
      {discovery && !photoMode && (
        <div
          key={discovery.id}
          className="pointer-events-none fixed left-1/2 top-16 sm:top-18 z-30 w-[min(92vw,390px)] -translate-x-1/2 rounded-2xl border-[3px] border-[#16213e] bg-[#16213e]/94 px-4 py-2.5 text-[#fff8eb] arcade-shadow"
        >
          <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-[#ffd166]">
            <span>Discovered · {discovery.name}</span>
            <span className="rounded bg-[#2ecc71] px-1.5 py-0.5 text-[#16213e]">
              +{discovery.rewardCoins}c
            </span>
          </div>
          {discovery.localName && (
            <div className="text-[11px] font-bold text-[#38bdf8]">{discovery.localName}</div>
          )}
          <p className="mt-0.5 text-[11px] font-semibold text-white/85 leading-snug">
            {discovery.description}
          </p>
        </div>
      )}

      {/* Optional clean Photo Mode exit pill */}
      {photoMode && (
        <div className="fixed right-4 top-4 z-40 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPhotoMode(false)}
            className="arcade-btn rounded-full border-[3px] border-[#16213e] bg-[#ffd166] px-4 py-1.5 font-display text-xs font-black uppercase text-[#16213e] arcade-shadow"
          >
            Exit Photo Mode
          </button>
        </div>
      )}

      {photoMode ? null : mode === "menu" ? (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-8">
          <div className="flex items-start justify-between gap-2">
            <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border-[3px] border-[#16213e] bg-[#fff8eb]/95 px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-[#16213e] arcade-shadow">
              <span className="h-2.5 w-2.5 rounded-full bg-[#2ecc71]" />
              {activeCity.name} · {activeSpec.name}
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={toggleCitySelection}
                aria-label="Select City"
                className="arcade-btn flex h-11 items-center gap-1.5 rounded-full border-[3px] border-[#16213e] bg-[#38bdf8] px-4 text-xs font-black uppercase text-[#16213e] arcade-shadow"
              >
                <MapPin className="h-4 w-4 stroke-[2.6]" />
                <span>Cities</span>
              </button>

              <button
                type="button"
                onClick={toggleGarage}
                aria-label="Open Character Garage"
                className="arcade-btn flex h-11 items-center gap-1.5 rounded-full border-[3px] border-[#16213e] bg-[#ff9f1c] px-4 text-xs font-black uppercase text-[#16213e] arcade-shadow"
              >
                <Sparkles className="h-4 w-4 stroke-[2.6]" />
                <span>Garage</span>
              </button>

              <button
                type="button"
                onClick={toggleAudioSettings}
                aria-label="Voice and Audio Settings"
                className="arcade-btn flex h-11 items-center gap-1.5 rounded-full border-[3px] border-[#16213e] bg-[#ffd166] px-3.5 text-xs font-black uppercase text-[#16213e] arcade-shadow"
              >
                <SlidersHorizontal className="h-4 w-4 stroke-[2.6]" />
                <span className="hidden sm:inline">Voices</span>
              </button>

              <button
                type="button"
                onClick={toggleMute}
                aria-label={isSilent ? "Unmute Audio" : "Mute Audio"}
                className="arcade-btn flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-[#16213e] bg-[#fff8eb]/95 text-[#16213e] arcade-shadow"
              >
                {isSilent ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center text-center pb-3 sm:pb-6">
            <div className="animate-float-slow mb-2 inline-flex items-center gap-2 rounded-full border-2 border-[#16213e] bg-[#ff9f1c] px-3.5 py-1 text-[11px] font-black uppercase tracking-widest text-[#16213e] shadow">
              3D Arcade Delivery Racing
            </div>

            <h1 className="font-display text-4xl sm:text-6xl md:text-7xl font-black uppercase leading-none tracking-tight text-[#ffd166] text-outline">
              City Delivery
              <span className="block text-[#ff5c4d]">Rush</span>
            </h1>

            <div className="pointer-events-auto mt-5 flex flex-col items-center gap-3">
              {/* Mode Toggle: Delivery Race vs Free Ride */}
              <div className="flex items-center rounded-full border-[3px] border-[#16213e] bg-[#fff8eb]/95 p-1 text-xs font-black uppercase arcade-shadow">
                <button
                  type="button"
                  onClick={() => setPlayMode("race")}
                  className={`rounded-full px-4 py-1.5 transition-colors ${
                    playMode === "race" ? "bg-[#ff9f1c] text-[#16213e]" : "text-[#16213e]/70"
                  }`}
                >
                  Delivery Race
                </button>
                <button
                  type="button"
                  onClick={() => setPlayMode("free_ride")}
                  className={`rounded-full px-4 py-1.5 transition-colors ${
                    playMode === "free_ride" ? "bg-[#38bdf8] text-[#16213e]" : "text-[#16213e]/70"
                  }`}
                >
                  Free Ride
                </button>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3">
                <button
                  type="button"
                  onClick={onStart}
                  className="arcade-btn group flex items-center gap-3 rounded-2xl border-[4px] border-[#16213e] bg-[#2ecc71] px-9 py-3.5 font-display text-2xl font-black uppercase tracking-wide text-[#16213e] arcade-shadow hover:bg-[#3ad97d]"
                >
                  <Play className="h-7 w-7 fill-[#16213e] stroke-[#16213e] transition-transform group-hover:translate-x-0.5" />
                  Drive Now
                </button>

                <button
                  type="button"
                  onClick={toggleCitySelection}
                  className="arcade-btn flex items-center gap-2 rounded-2xl border-[4px] border-[#16213e] bg-[#38bdf8] px-6 py-3.5 font-display text-xl font-black uppercase tracking-wide text-[#16213e] arcade-shadow"
                >
                  <MapPin className="h-6 w-6 stroke-[2.6]" />
                  {activeCity.name}
                </button>

                <button
                  type="button"
                  onClick={toggleGarage}
                  className="arcade-btn flex items-center gap-2 rounded-2xl border-[4px] border-[#16213e] bg-[#fff8eb] px-6 py-3.5 font-display text-xl font-black uppercase tracking-wide text-[#16213e] arcade-shadow hover:bg-[#ffd166]"
                >
                  <Sparkles className="h-6 w-6 stroke-[2.6] text-[#ff9f1c]" />
                  Garage
                </button>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px] sm:text-xs font-extrabold text-[#16213e]">
              {[
                ["WASD / Arrows", "Drive"],
                ["Shift", "Drift"],
                ["Space", "Horn"],
                ["V", "Camera"],
                ["R", "Reset"],
              ].map(([key, action]) => (
                <span
                  key={key}
                  className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#16213e] bg-[#fff8eb]/92 px-2.5 py-1 shadow-sm"
                >
                  <kbd className="rounded bg-[#16213e] px-1.5 py-0.5 text-[10px] font-black text-[#ffd166]">
                    {key}
                  </kbd>
                  <span>{action}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <>
          <SpeedLines speedRatio={hud.speedRatio} isBoosting={hud.isBoosting} />

          <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
            {/* Top Row */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={toggleGarage}
                  title="Open Character Garage & Customization"
                  className="pointer-events-auto arcade-btn inline-flex items-center gap-2 rounded-xl border-[3px] border-[#16213e] bg-[#ff9f1c] pl-1 pr-2.5 py-0.5 font-display text-xs font-black uppercase tracking-wide text-[#16213e] arcade-shadow"
                >
                  <CharacterPortrait
                    spec={activeSpec}
                    customization={activeCustom}
                    customPortraitUrl={customPortraitUrl}
                    size={28}
                    className="rounded-lg border-[1.5px]"
                  />
                  <span className="max-w-[92px] truncate">{activeSpec.name}</span>
                  <span className="hidden md:inline rounded bg-[#16213e] px-1.5 py-0.5 text-[9px] text-[#ffd166]">
                    {coins}c
                  </span>
                </button>

                <button
                  type="button"
                  onClick={toggleCitySelection}
                  title="Select Indian City"
                  className="pointer-events-auto arcade-btn flex h-9 items-center gap-1 rounded-xl border-[2.5px] border-[#16213e] bg-[#38bdf8] px-2.5 text-xs font-black uppercase text-[#16213e] arcade-shadow"
                >
                  <MapPin className="h-3.5 w-3.5 stroke-[2.5]" />
                  <span className="hidden sm:inline">{activeCity.name}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPhotoMode(true)}
                  title="Landmark Photo Mode"
                  className="pointer-events-auto arcade-btn hidden sm:flex h-9 w-9 items-center justify-center rounded-xl border-[2.5px] border-[#16213e] bg-[#fff8eb]/95 text-[#16213e] arcade-shadow"
                >
                  <Camera className="h-4 w-4 stroke-[2.5]" />
                </button>

                <button
                  type="button"
                  onClick={onReset}
                  title="Reset scooter (R)"
                  className="pointer-events-auto arcade-btn flex h-9 items-center gap-1.5 rounded-xl border-[2.5px] border-[#16213e] bg-[#fff8eb]/95 px-2.5 text-xs font-extrabold text-[#16213e] arcade-shadow"
                >
                  <RotateCcw className="h-4 w-4 stroke-[2.5]" />
                  <span className="hidden sm:inline">Reset</span>
                </button>

                <button
                  type="button"
                  onClick={toggleMute}
                  title={isSilent ? "Unmute" : "Mute"}
                  className="pointer-events-auto arcade-btn flex h-9 w-9 items-center justify-center rounded-xl border-[2.5px] border-[#16213e] bg-[#fff8eb]/95 text-[#16213e] arcade-shadow"
                >
                  {isSilent ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>

                <button
                  type="button"
                  onClick={toggleAudioSettings}
                  title="Desi Voice Pack & Audio Settings"
                  aria-label="Desi Voice Pack and Audio Settings"
                  className={`pointer-events-auto arcade-btn flex h-9 items-center gap-1 rounded-xl border-[2.5px] border-[#16213e] px-2.5 text-xs font-black uppercase arcade-shadow ${
                    showAudioSettings ? "bg-[#ff9f1c]" : "bg-[#ffd166]"
                  } text-[#16213e]`}
                >
                  <SlidersHorizontal className="h-4 w-4 stroke-[2.5]" />
                  <span className="hidden sm:inline">Voices</span>
                </button>

                <button
                  type="button"
                  onClick={toggleControlsGuide}
                  title="Toggle Controls Guide"
                  className={`pointer-events-auto arcade-btn flex h-9 w-9 items-center justify-center rounded-xl border-[2.5px] border-[#16213e] arcade-shadow ${
                    showControlsGuide ? "bg-[#ffd166]" : "bg-[#fff8eb]/95"
                  } text-[#16213e]`}
                >
                  <HelpCircle className="h-4 w-4 stroke-[2.5]" />
                </button>

                <button
                  type="button"
                  onClick={toggleMobileControls}
                  title="Toggle Touch Controls"
                  className={`pointer-events-auto arcade-btn flex h-9 w-9 items-center justify-center rounded-xl border-[2.5px] border-[#16213e] arcade-shadow ${
                    showMobileControls ? "bg-[#2ecc71]" : "bg-[#fff8eb]/95"
                  } text-[#16213e]`}
                >
                  <Smartphone className="h-4 w-4 stroke-[2.5]" />
                </button>

                <button
                  type="button"
                  onClick={toggleFps}
                  title="Toggle FPS Counter"
                  className={`pointer-events-auto arcade-btn flex h-9 items-center gap-1 rounded-xl border-[2.5px] border-[#16213e] px-2 text-xs font-black arcade-shadow ${
                    showFps ? "bg-[#16213e] text-[#ffd166]" : "bg-[#fff8eb]/95 text-[#16213e]"
                  }`}
                >
                  <Gauge className="h-3.5 w-3.5" />
                  {showFps ? <span>{hud.fps} FPS</span> : <span className="hidden sm:inline">FPS</span>}
                </button>
              </div>

              {/* Parcel Objective Chip (or Free Ride Pill) + Camera Zoom Preset */}
              <div className="pointer-events-auto flex flex-col items-end gap-1.5">
                {playMode === "free_ride" ? (
                  <div className="rounded-xl border-[2.5px] border-[#16213e] bg-[#38bdf8] px-3 py-1 text-[11px] font-black uppercase text-[#16213e] arcade-shadow">
                    Free Ride · {activeCity.name}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-xl border-[2.5px] border-[#16213e] bg-[#16213e]/92 px-3 py-1 text-[11px] font-bold text-[#fff8eb] arcade-shadow">
                    <Package
                      className={`h-4 w-4 shrink-0 ${
                        hud.parcel.holder === "player" ? "text-[#22c55e]" : "text-[#ff9f1c]"
                      }`}
                    />
                    <div className="leading-tight text-right">
                      <div className="text-[10px] font-black uppercase tracking-wide text-[#ffd166]">
                        {hud.parcel.holder === "player"
                          ? `Drop: ${hud.parcel.dropLandmark.name}`
                          : hud.parcel.holder === "none"
                          ? `Pickup: ${hud.parcel.pickupLandmark.name}`
                          : `Steal from ${hud.parcel.holderName}!`}
                      </div>
                      <div className="text-[10px] text-white/80">
                        {hud.parcel.distanceToGoalM}m · Delivered {hud.parcel.playerDeliveries}/{hud.parcel.targetDeliveries}
                      </div>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={cycleCameraPreset}
                  title="Cycle Camera Zoom (V)"
                  className="arcade-btn flex h-9 items-center gap-1.5 rounded-xl border-[2.5px] border-[#16213e] bg-[#fff8eb]/95 px-3 text-xs font-extrabold text-[#16213e] arcade-shadow"
                >
                  <Camera className="h-4 w-4 stroke-[2.5]" />
                  <span>{CAMERA_PRESETS[cameraPreset].label}</span>
                  <kbd className="ml-0.5 rounded bg-[#16213e] px-1 text-[10px] font-black text-[#ffd166]">
                    V
                  </kbd>
                </button>

                <div className="hidden sm:flex items-center gap-2 rounded-xl border-[2px] border-[#16213e] bg-[#fff8eb]/90 px-2.5 py-1 shadow">
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#16213e]/80">
                    Dist
                  </span>
                  <input
                    type="range"
                    aria-label="Camera distance"
                    min={CAMERA_MIN_DISTANCE}
                    max={CAMERA_MAX_DISTANCE}
                    step={0.2}
                    value={cameraDistance}
                    onChange={(e) => setCameraDistance(Number(e.target.value))}
                    className="arcade-range w-20"
                  />
                  <span className="w-7 text-right text-[10px] font-black text-[#16213e]">
                    {cameraDistance.toFixed(1)}
                  </span>
                </div>
              </div>
            </div>

            {/* Status Pills */}
            <div className="flex flex-col items-center justify-center gap-1.5">
              {hud.parcelNotice && (
                <div className="rounded-full border-[3px] border-[#16213e] bg-[#ff5722] px-4 py-1 font-display text-xs sm:text-sm font-black uppercase tracking-wide text-white arcade-shadow">
                  {hud.parcelNotice}
                </div>
              )}
              {hud.crashState !== "riding" && hud.crashState !== "riding_again" && (
                <div className="rounded-full border-[3px] border-[#16213e] bg-[#e53935] px-4 py-1 font-display text-xs sm:text-sm font-black uppercase tracking-widest text-[#ffd166] arcade-shadow">
                  {hud.crashState === "ejected" || hud.crashState === "airborne" || hud.crashState === "falling"
                    ? "Wipeout! Ejected!"
                    : hud.crashState === "grounded"
                    ? "Ouch! Recovering..."
                    : hud.crashState === "recovering"
                    ? "Standing Up..."
                    : hud.crashState === "returning_to_scooter"
                    ? "Heading Back to Scooter..."
                    : "Hopping Back On!"}
                </div>
              )}
              {hud.isBoosting && (
                <div className="rounded-full border-[3px] border-[#16213e] bg-[#00e5ff] px-4 py-1 font-display text-sm font-black uppercase tracking-widest text-[#16213e] arcade-shadow animate-pulse">
                  Turbo Boost!
                </div>
              )}
              {!hud.grounded && (
                <div className="rounded-full border-2 border-[#16213e] bg-[#ffd166] px-3 py-0.5 font-display text-xs font-black uppercase tracking-wider text-[#16213e] shadow">
                  Air Time!
                </div>
              )}
              {hud.actionActive && (
                <div className="rounded-full border-2 border-[#16213e] bg-[#fff8eb] px-3 py-0.5 font-display text-xs font-black uppercase tracking-wider text-[#e53935] shadow">
                  Peep Peep!
                </div>
              )}
            </div>

            {/* Bottom Row: Live Minimap + Desktop Hints | Speedometer */}
            <div className="flex items-end justify-between gap-2">
              <div className={`flex items-end gap-2 ${showMobileControls ? "mb-24 sm:mb-28" : ""}`}>
                <CityMinimap
                  cityId={hud.cityId}
                  dataRef={minimapRef}
                  onSelectDestination={onSelectWaypoint}
                />

                {showControlsGuide && !showMobileControls && (
                  <div className="hidden lg:flex flex-wrap items-center gap-1.5 rounded-2xl border-[2.5px] border-[#16213e] bg-[#fff8eb]/88 px-3 py-2 text-[11px] font-extrabold text-[#16213e] backdrop-blur-sm arcade-shadow">
                    {[
                      ["WASD", "Drive"],
                      ["Shift", "Drift"],
                      ["Space", "Horn"],
                      ["V", "Zoom"],
                      ["R", "Reset"],
                    ].map(([k, lbl]) => (
                      <span key={k} className="inline-flex items-center gap-1 mr-1">
                        <kbd className="rounded bg-[#16213e] px-1.5 py-0.5 text-[10px] font-black text-[#ffd166]">
                          {k}
                        </kbd>
                        <span>{lbl}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div
                className={`flex flex-col items-end gap-1.5 ${
                  showMobileControls ? "mb-40 sm:mb-44" : ""
                }`}
              >
                {hud.isDrifting && (
                  <div className="w-32 rounded-full border-2 border-[#16213e] bg-[#16213e]/90 p-1 shadow">
                    <div className="flex items-center justify-between px-1 pb-0.5 text-[9px] font-black uppercase tracking-wider text-[#fff8eb]">
                      <span>Drift</span>
                      <span
                        className={
                          hud.driftTier === 2
                            ? "text-[#00e5ff]"
                            : hud.driftTier === 1
                            ? "text-[#ffd166]"
                            : "text-white/70"
                        }
                      >
                        {hud.driftTier === 2 ? "MAX!" : hud.driftTier === 1 ? "BOOST" : "SLIDE"}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/20">
                      <div
                        className="h-full rounded-full transition-all duration-75"
                        style={{
                          width: `${Math.max(12, hud.driftProgress * 100)}%`,
                          backgroundColor:
                            hud.driftTier === 2
                              ? "#00e5ff"
                              : hud.driftTier === 1
                              ? "#ffd166"
                              : "#ffffff",
                        }}
                      />
                    </div>
                  </div>
                )}

                <div className="relative flex h-28 w-28 sm:h-32 sm:w-32 flex-col items-center justify-center rounded-full border-[3.5px] border-[#16213e] bg-[#16213e]/92 text-[#fff8eb] arcade-shadow backdrop-blur-sm">
                  <svg
                    viewBox="0 0 112 112"
                    className="absolute inset-0 h-full w-full -rotate-[216deg]"
                  >
                    <circle
                      cx="56"
                      cy="56"
                      r={radius}
                      fill="none"
                      stroke="rgba(255,255,255,0.16)"
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeDasharray={`${arcLen} ${Math.PI * 2 * radius}`}
                    />
                    <circle
                      cx="56"
                      cy="56"
                      r={radius}
                      fill="none"
                      stroke={speedColor}
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeDasharray={`${arcLen} ${Math.PI * 2 * radius}`}
                      strokeDashoffset={dashOffset}
                      className="transition-[stroke-dashoffset,stroke] duration-75"
                    />
                  </svg>

                  <span className="font-display text-3xl sm:text-4xl font-black leading-none tracking-tight">
                    {hud.speedKmh}
                  </span>
                  <span className="text-[10px] font-black uppercase tracking-widest text-[#ffd166]">
                    {hud.isReversing ? "REV · KM/H" : hud.isBraking ? "BRK · KM/H" : "KM/H"}
                  </span>
                  <span className="mt-1 rounded-full bg-white/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white/90">
                    {SURFACE_LABEL[hud.surface]}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {showMobileControls && <MobileControls onControl={onTouchControl} />}
        </>
      )}
    </>
  );
}

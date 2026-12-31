"use client";

import React, { useState } from "react";
import {
  Bike,
  ChevronLeft,
  ChevronRight,
  Coins,
  Grid,
  Lock,
  Palette,
  Play,
  RotateCcw,
  Rows3,
  Sparkles,
  Upload,
  UserCheck,
  Volume2,
  Wrench,
  X,
} from "lucide-react";
import {
  ACCESSORY_OPTIONS,
  AnimationPreviewState,
  CHARACTER_MAP,
  CHARACTER_ROSTER,
  CharacterId,
  COSMETIC_PALETTE,
  GLASSES_OPTIONS,
  HAIR_OPTIONS,
  HELMET_OPTIONS,
  MAX_UPGRADE_LEVEL,
  SCOOTER_MODEL_MAP,
  SCOOTER_MODELS,
  SHOE_STYLE_OPTIONS,
  TOP_STYLE_OPTIONS,
  UPGRADE_COSTS,
} from "@/data/characters";
import { VOICE_PACK_LIST, VoicePackId } from "@/data/audio/voicePacks";
import { getEffectiveCustomization, useGameStore } from "@/store/gameStore";
import { CharacterPortrait } from "@/components/ui/CharacterPortrait";
import { GaragePreview3D } from "./GaragePreview3D";
import { UploadCharacterTab } from "./UploadCharacterTab";

type GarageTab = "riders" | "customize" | "scooters" | "upload";

const ANIM_BUTTONS: Array<{ id: AnimationPreviewState; label: string }> = [
  { id: "idle", label: "Idle" },
  { id: "sitting", label: "Sit" },
  { id: "steering", label: "Steer" },
  { id: "acceleration", label: "Accel" },
  { id: "braking", label: "Brake" },
  { id: "turning", label: "Turn" },
  { id: "drifting", label: "Drift" },
  { id: "punching", label: "Punch" },
  { id: "falling", label: "Fall" },
  { id: "victory", label: "Victory" },
  { id: "defeat", label: "Defeat" },
];

interface GarageModalProps {
  open: boolean;
  onClose: () => void;
  onTestVoice: (packId: VoicePackId, characterId?: string) => void;
}

function SwatchRow({
  label,
  value,
  onSelect,
}: {
  label: string;
  value: string;
  onSelect: (hex: string) => void;
}) {
  return (
    <div className="space-y-1">
      <span className="text-[11px] font-black uppercase tracking-wide text-[#16213e]/80">
        {label}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {COSMETIC_PALETTE.map((hex) => (
          <button
            key={hex}
            type="button"
            aria-label={`${label} ${hex}`}
            onClick={() => onSelect(hex)}
            className={`h-6 w-6 rounded-full border-2 transition-transform ${
              value.toLowerCase() === hex.toLowerCase()
                ? "scale-115 border-[#16213e] ring-2 ring-[#ff9f1c]"
                : "border-[#16213e]/35 hover:scale-105"
            }`}
            style={{ backgroundColor: hex }}
          />
        ))}
      </div>
    </div>
  );
}

export function GarageModal({ open, onClose, onTestVoice }: GarageModalProps) {
  const [tab, setTab] = useState<GarageTab>("riders");
  const [viewMode, setViewMode] = useState<"carousel" | "grid">("carousel");
  const [previewCharId, setPreviewCharId] = useState<CharacterId>(() => useGameStore.getState().selectedCharacterId);
  const [animState, setAnimState] = useState<AnimationPreviewState>("sitting");
  const [showScooter, setShowScooter] = useState(true);
  const [previewUploadedModel, setPreviewUploadedModel] = useState(false);

  const coins = useGameStore((s) => s.coins);
  const selectedCharacterId = useGameStore((s) => s.selectedCharacterId);
  const unlockedCharacters = useGameStore((s) => s.unlockedCharacters);
  const unlockedScooters = useGameStore((s) => s.unlockedScooters);
  const customizations = useGameStore((s) => s.customizations);
  const upgrades = useGameStore((s) => s.upgrades);
  const voicePackId = useGameStore((s) => s.voicePackId);
  const customPortraitUrl = useGameStore((s) => s.customPortraitUrl);
  const customModelMeta = useGameStore((s) => s.customModelMeta);
  const useCustomModelInRace = useGameStore((s) => s.useCustomModelInRace);
  const customModelRevision = useGameStore((s) => s.customModelRevision);

  const selectCharacter = useGameStore((s) => s.selectCharacter);
  const unlockCharacter = useGameStore((s) => s.unlockCharacter);
  const updateCustomization = useGameStore((s) => s.updateCustomization);
  const resetCustomization = useGameStore((s) => s.resetCustomization);
  const unlockScooter = useGameStore((s) => s.unlockScooter);
  const upgradeScooterStat = useGameStore((s) => s.upgradeScooterStat);
  const setVoicePackId = useGameStore((s) => s.setVoicePackId);
  const addDemoCoins = useGameStore((s) => s.addDemoCoins);

  if (!open) return null;

  const spec = CHARACTER_MAP[previewCharId] ?? CHARACTER_MAP[selectedCharacterId];
  const effectiveCustom = getEffectiveCustomization(spec.id, customizations);
  const isUnlocked = unlockedCharacters.includes(spec.id);
  const isEquipped = selectedCharacterId === spec.id;
  const activeScooterModel = SCOOTER_MODEL_MAP[effectiveCustom.scooterModelId] ?? SCOOTER_MODEL_MAP.city_classic;

  const currentIdx = CHARACTER_ROSTER.findIndex((c) => c.id === spec.id);
  const shiftPreview = (delta: number) => {
    const nextIdx = (currentIdx + delta + CHARACTER_ROSTER.length) % CHARACTER_ROSTER.length;
    setPreviewCharId(CHARACTER_ROSTER[nextIdx].id);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#16213e]/65 p-2 sm:p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Character Garage and Customization"
        className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border-[4px] border-[#16213e] bg-[#fff8eb] text-[#16213e] arcade-shadow"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-[3px] border-[#16213e]/15 bg-[#ff9f1c]/25 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#16213e] bg-[#ff9f1c] px-3 py-0.5 font-display text-sm font-black uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              Rider Garage
            </span>
            <span className="hidden md:inline-block rounded-full bg-white/80 px-2.5 py-0.5 text-[10px] font-bold text-[#16213e]/75">
              Unofficial fictional parody archetypes — original assets & voices; no affiliation or endorsement.
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-full border-2 border-[#16213e] bg-[#16213e] px-3 py-1 text-xs font-black text-[#ffd166]">
              <Coins className="h-4 w-4" />
              {coins}
            </div>
            <button
              type="button"
              onClick={() => addDemoCoins(250)}
              title="Add demo coins for testing unlocks (Phase 6 wires race rewards)"
              className="arcade-btn hidden sm:inline-flex items-center rounded-full border-2 border-[#16213e] bg-[#ffd166] px-2.5 py-1 text-[10px] font-black uppercase"
            >
              +250 Demo
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Garage"
              className="arcade-btn flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#16213e] bg-white"
            >
              <X className="h-5 w-5 stroke-[2.6]" />
            </button>
          </div>
        </div>

        {/* Main Split Body */}
        <div className="grid flex-1 grid-cols-1 lg:grid-cols-12 gap-3 overflow-y-auto p-3 sm:p-4">
          {/* LEFT: Live 3D Turntable + Animation Preview Controls */}
          <div className="flex flex-col gap-2.5 lg:col-span-5">
            <div className="relative h-64 sm:h-72 lg:h-[340px]">
              <GaragePreview3D
                characterId={spec.id}
                customization={effectiveCustom}
                animationState={animState}
                showScooter={showScooter}
                previewUploadedModel={previewUploadedModel || (spec.id === "custom_user" && useCustomModelInRace && Boolean(customModelMeta))}
                modelRevision={customModelRevision}
              />

              {/* Overlay: Character title + drag hint */}
              <div className="pointer-events-none absolute left-2.5 top-2.5 flex items-center gap-2 rounded-xl border-2 border-[#16213e] bg-[#fff8eb]/92 px-2.5 py-1 shadow">
                <CharacterPortrait
                  spec={spec}
                  customization={effectiveCustom}
                  customPortraitUrl={customPortraitUrl}
                  size={34}
                />
                <div>
                  <div className="font-display text-sm font-black leading-none">{spec.name}</div>
                  <div className="text-[10px] font-bold text-[#16213e]/70">{spec.parodyTag}</div>
                </div>
              </div>

              <div className="pointer-events-none absolute bottom-2 left-2.5 rounded-full bg-[#16213e]/75 px-2.5 py-0.5 text-[10px] font-bold text-white">
                Drag to rotate · Scroll to zoom
              </div>

              <div className="absolute right-2.5 top-2.5 flex gap-1">
                <button
                  type="button"
                  onClick={() => setShowScooter((v) => !v)}
                  className="arcade-btn rounded-xl border-2 border-[#16213e] bg-[#ffd166] px-2.5 py-1 text-[10px] font-black uppercase"
                >
                  {showScooter ? "Stand View" : "On Scooter"}
                </button>
              </div>
            </div>

            {/* All 11 Animation Preview Buttons */}
            <div className="rounded-2xl border-2 border-[#16213e]/20 bg-white/80 p-2.5">
              <div className="mb-1.5 flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-[#16213e]/70">
                <span>Preview Animation</span>
                <span>{animState}</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {ANIM_BUTTONS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      setAnimState(b.id);
                      if (b.id === "victory" || b.id === "defeat") setShowScooter(false);
                      else if (b.id === "sitting" || b.id === "steering" || b.id === "acceleration" || b.id === "braking" || b.id === "drifting" || b.id === "turning") setShowScooter(true);
                    }}
                    className={`rounded-lg border px-2 py-1 text-[10px] font-black uppercase transition-colors ${
                      animState === b.id
                        ? "border-[#16213e] bg-[#16213e] text-[#ffd166]"
                        : "border-[#16213e]/20 bg-white text-[#16213e] hover:bg-[#ffd166]/40"
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Select / Unlock Action Bar */}
            <div className="flex items-center gap-2">
              {isUnlocked ? (
                <button
                  type="button"
                  onClick={() => selectCharacter(spec.id)}
                  className={`arcade-btn flex flex-1 items-center justify-center gap-2 rounded-2xl border-[3px] border-[#16213e] px-4 py-2.5 font-display text-sm font-black uppercase ${
                    isEquipped ? "bg-[#2ecc71] text-[#16213e]" : "bg-[#ffd166] text-[#16213e]"
                  }`}
                >
                  <UserCheck className="h-4 w-4" />
                  {isEquipped ? "Equipped in Race!" : `Select ${spec.name}`}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (unlockCharacter(spec.id)) {
                      onTestVoice(spec.voicePackId, spec.id);
                    }
                  }}
                  disabled={coins < spec.unlockCost}
                  className={`arcade-btn flex flex-1 items-center justify-center gap-2 rounded-2xl border-[3px] border-[#16213e] px-4 py-2.5 font-display text-sm font-black uppercase ${
                    coins >= spec.unlockCost
                      ? "bg-[#ff9f1c] text-[#16213e]"
                      : "bg-gray-300 text-gray-600 cursor-not-allowed"
                  }`}
                >
                  <Lock className="h-4 w-4" />
                  Unlock · {spec.unlockCost} Coins
                </button>
              )}

              <button
                type="button"
                onClick={() => onTestVoice(spec.voicePackId, spec.id)}
                title="Preview character voice"
                className="arcade-btn flex h-11 items-center gap-1 rounded-2xl border-[3px] border-[#16213e] bg-white px-3 text-xs font-black uppercase"
              >
                <Volume2 className="h-4 w-4" />
                Voice
              </button>
            </div>
          </div>

          {/* RIGHT: Tabs (Riders / Customize / Scooters & Voice / Upload) */}
          <div className="flex flex-col gap-3 lg:col-span-7">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["riders", "Riders", Sparkles],
                  ["customize", "Customize", Palette],
                  ["scooters", "Scooters & Voice", Bike],
                  ["upload", "Upload Avatar", Upload],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`arcade-btn inline-flex items-center gap-1.5 rounded-xl border-2 border-[#16213e] px-3 py-1.5 text-xs font-black uppercase ${
                    tab === id ? "bg-[#16213e] text-[#ffd166]" : "bg-white text-[#16213e]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>

            <div className="max-h-[430px] overflow-y-auto pr-1">
              {/* --- TAB 1: RIDERS CAROUSEL / GRID --- */}
              {tab === "riders" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[#16213e]/75">
                      {spec.shortDesc}
                    </span>
                    <button
                      type="button"
                      onClick={() => setViewMode((m) => (m === "carousel" ? "grid" : "carousel"))}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#16213e]/30 bg-white px-2 py-1 text-[10px] font-black uppercase"
                    >
                      {viewMode === "carousel" ? <Grid className="h-3 w-3" /> : <Rows3 className="h-3 w-3" />}
                      {viewMode === "carousel" ? "Grid" : "Carousel"}
                    </button>
                  </div>

                  {viewMode === "carousel" && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="Previous character"
                        onClick={() => shiftPreview(-1)}
                        className="arcade-btn flex h-12 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#16213e] bg-white"
                      >
                        <ChevronLeft className="h-6 w-6 stroke-[3]" />
                      </button>

                      <div className="flex flex-1 gap-2 overflow-x-auto pb-1">
                        {CHARACTER_ROSTER.map((c) => {
                          const unlocked = unlockedCharacters.includes(c.id);
                          const active = c.id === spec.id;
                          const cCustom = getEffectiveCustomization(c.id, customizations);
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => setPreviewCharId(c.id)}
                              className={`flex w-28 shrink-0 flex-col items-center rounded-2xl border-[2.5px] p-2 text-center transition-all ${
                                active
                                  ? "border-[#16213e] bg-[#ffd166]/45 shadow scale-[1.02]"
                                  : "border-[#16213e]/20 bg-white/80 hover:bg-white"
                              }`}
                            >
                              <div className="relative">
                                <CharacterPortrait
                                  spec={c}
                                  customization={cCustom}
                                  customPortraitUrl={customPortraitUrl}
                                  size={54}
                                />
                                {!unlocked && (
                                  <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border border-[#16213e] bg-[#16213e] text-[#ffd166]">
                                    <Lock className="h-3 w-3" />
                                  </span>
                                )}
                              </div>
                              <span className="mt-1.5 text-[11px] font-black leading-tight line-clamp-1">
                                {c.name}
                              </span>
                              <span className="text-[9px] font-bold text-[#16213e]/65 line-clamp-1">
                                {unlocked ? (selectedCharacterId === c.id ? "Equipped" : "Owned") : `${c.unlockCost}c`}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        aria-label="Next character"
                        onClick={() => shiftPreview(1)}
                        className="arcade-btn flex h-12 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#16213e] bg-white"
                      >
                        <ChevronRight className="h-6 w-6 stroke-[3]" />
                      </button>
                    </div>
                  )}

                  {viewMode === "grid" && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {CHARACTER_ROSTER.map((c) => {
                        const unlocked = unlockedCharacters.includes(c.id);
                        const active = c.id === spec.id;
                        const cCustom = getEffectiveCustomization(c.id, customizations);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setPreviewCharId(c.id)}
                            className={`flex items-center gap-2 rounded-2xl border-2 p-2 text-left ${
                              active ? "border-[#16213e] bg-[#ffd166]/45 shadow" : "border-[#16213e]/20 bg-white/80"
                            }`}
                          >
                            <CharacterPortrait
                              spec={c}
                              customization={cCustom}
                              customPortraitUrl={customPortraitUrl}
                              size={42}
                            />
                            <div className="min-w-0">
                              <div className="truncate text-xs font-black">{c.name}</div>
                              <div className="truncate text-[10px] font-bold text-[#16213e]/65">
                                {unlocked ? "Unlocked" : `${c.unlockCost} Coins`}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Selected Character Personality Card */}
                  <div className="rounded-2xl border-2 border-[#16213e]/20 bg-white/85 p-3 text-xs space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-base font-black">{spec.name}</span>
                      <span className="rounded-full bg-[#ff9f1c]/35 px-2 py-0.5 text-[10px] font-black uppercase">
                        {spec.parodyTag}
                      </span>
                    </div>
                    <p className="font-bold text-[#16213e]/80">{spec.personality}</p>
                    <p className="text-[11px] font-bold text-[#16213e]/65">
                      Victory Pose: <span className="uppercase">{spec.victoryStyle.replace("_", " ")}</span> ·
                      Defeat Pose: <span className="uppercase">{spec.defeatStyle.replace("_", " ")}</span> ·
                      {spec.unlockHint}
                    </p>
                  </div>
                </div>
              )}

              {/* --- TAB 2: COSMETIC CUSTOMIZATION --- */}
              {tab === "customize" && (
                <div className="space-y-3 rounded-2xl border-2 border-[#16213e]/20 bg-white/85 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-black uppercase">
                      Customize {spec.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => resetCustomization(spec.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#16213e]/25 bg-white px-2 py-1 text-[10px] font-black uppercase"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset Look
                    </button>
                  </div>

                  {/* Option Pill Selectors */}
                  {(
                    [
                      ["Helmet", HELMET_OPTIONS, effectiveCustom.helmet, (v: string) => updateCustomization(spec.id, { helmet: v as typeof effectiveCustom.helmet })],
                      ["Hair", HAIR_OPTIONS, effectiveCustom.hair, (v: string) => updateCustomization(spec.id, { hair: v as typeof effectiveCustom.hair })],
                      ["Top Style", TOP_STYLE_OPTIONS, effectiveCustom.topStyle, (v: string) => updateCustomization(spec.id, { topStyle: v as typeof effectiveCustom.topStyle })],
                      ["Shoes", SHOE_STYLE_OPTIONS, effectiveCustom.shoesStyle, (v: string) => updateCustomization(spec.id, { shoesStyle: v as typeof effectiveCustom.shoesStyle })],
                      ["Glasses", GLASSES_OPTIONS, effectiveCustom.glasses, (v: string) => updateCustomization(spec.id, { glasses: v as typeof effectiveCustom.glasses })],
                      ["Accessory", ACCESSORY_OPTIONS, effectiveCustom.accessory, (v: string) => updateCustomization(spec.id, { accessory: v as typeof effectiveCustom.accessory })],
                    ] as const
                  ).map(([label, opts, current, onChange]) => (
                    <div key={label} className="space-y-1">
                      <span className="text-[11px] font-black uppercase tracking-wide text-[#16213e]/80">
                        {label}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {opts.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onChange(opt.id)}
                            className={`rounded-lg border px-2 py-1 text-[11px] font-bold ${
                              current === opt.id
                                ? "border-[#16213e] bg-[#16213e] text-[#ffd166]"
                                : "border-[#16213e]/20 bg-white text-[#16213e]"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <SwatchRow
                      label="Helmet Color"
                      value={effectiveCustom.helmetColor}
                      onSelect={(c) => updateCustomization(spec.id, { helmetColor: c })}
                    />
                    <SwatchRow
                      label="Hair Color"
                      value={effectiveCustom.hairColor}
                      onSelect={(c) => updateCustomization(spec.id, { hairColor: c })}
                    />
                    <SwatchRow
                      label="Shirt / Kurta"
                      value={effectiveCustom.shirtColor}
                      onSelect={(c) => updateCustomization(spec.id, { shirtColor: c })}
                    />
                    <SwatchRow
                      label="Jacket / Vest"
                      value={effectiveCustom.jacketColor}
                      onSelect={(c) => updateCustomization(spec.id, { jacketColor: c })}
                    />
                    <SwatchRow
                      label="Pants Color"
                      value={effectiveCustom.pantsColor}
                      onSelect={(c) => updateCustomization(spec.id, { pantsColor: c })}
                    />
                    <SwatchRow
                      label="Shoes Color"
                      value={effectiveCustom.shoesColor}
                      onSelect={(c) => updateCustomization(spec.id, { shoesColor: c })}
                    />
                    <SwatchRow
                      label="Scooter Paint"
                      value={effectiveCustom.scooterColor}
                      onSelect={(c) => updateCustomization(spec.id, { scooterColor: c })}
                    />
                  </div>
                </div>
              )}

              {/* --- TAB 3: SCOOTERS, UPGRADES & VOICE PACK --- */}
              {tab === "scooters" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {SCOOTER_MODELS.map((m) => {
                      const owned = unlockedScooters.includes(m.id);
                      const equipped = activeScooterModel.id === m.id;
                      return (
                        <div
                          key={m.id}
                          className={`flex flex-col justify-between rounded-2xl border-2 p-2.5 ${
                            equipped ? "border-[#16213e] bg-[#ffd166]/40 shadow" : "border-[#16213e]/20 bg-white/85"
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="font-display text-sm font-black">{m.name}</span>
                              <span
                                className="h-4 w-4 rounded-full border border-[#16213e]"
                                style={{ backgroundColor: m.defaultColor }}
                              />
                            </div>
                            <p className="mt-1 text-[10px] font-bold text-[#16213e]/75">{m.tagline}</p>
                          </div>
                          {owned ? (
                            <button
                              type="button"
                              onClick={() =>
                                updateCustomization(spec.id, {
                                  scooterModelId: m.id,
                                  scooterColor: m.defaultColor,
                                })
                              }
                              className={`mt-2 rounded-xl border-2 border-[#16213e] py-1 text-[11px] font-black uppercase ${
                                equipped ? "bg-[#2ecc71]" : "bg-white"
                              }`}
                            >
                              {equipped ? "Equipped" : "Use"}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={coins < m.cost}
                              onClick={() => {
                                if (unlockScooter(m.id)) {
                                  updateCustomization(spec.id, {
                                    scooterModelId: m.id,
                                    scooterColor: m.defaultColor,
                                  });
                                }
                              }}
                              className={`mt-2 rounded-xl border-2 border-[#16213e] py-1 text-[11px] font-black uppercase ${
                                coins >= m.cost ? "bg-[#ff9f1c]" : "bg-gray-300 text-gray-600"
                              }`}
                            >
                              Buy · {m.cost}c
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Scooter Upgrade Levels */}
                  <div className="rounded-2xl border-2 border-[#16213e]/20 bg-white/85 p-3 space-y-2">
                    <h4 className="flex items-center gap-1.5 font-display text-xs font-black uppercase">
                      <Wrench className="h-4 w-4 text-[#ff9f1c]" />
                      Upgrade {activeScooterModel.name}
                    </h4>
                    {(
                      [
                        ["engine", "Engine (Speed & Accel)"],
                        ["handling", "Handling (Corner Turn)"],
                        ["drift", "Drift (Mini-Turbo)"],
                      ] as const
                    ).map(([stat, lbl]) => {
                      const lvl = upgrades[activeScooterModel.id]?.[stat] ?? 0;
                      const nextCost = UPGRADE_COSTS[lvl + 1];
                      const maxed = lvl >= MAX_UPGRADE_LEVEL;
                      return (
                        <div key={stat} className="flex items-center justify-between gap-3 text-xs font-bold">
                          <div className="flex-1">
                            <div>{lbl}</div>
                            <div className="mt-1 flex gap-1">
                              {[1, 2, 3].map((pip) => (
                                <span
                                  key={pip}
                                  className={`h-2 flex-1 rounded-full border border-[#16213e] ${
                                    pip <= lvl ? "bg-[#2ecc71]" : "bg-gray-200"
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={maxed || coins < (nextCost ?? 99999)}
                            onClick={() => upgradeScooterStat(activeScooterModel.id, stat)}
                            className={`arcade-btn w-24 rounded-xl border-2 border-[#16213e] py-1 text-[11px] font-black uppercase ${
                              maxed
                                ? "bg-[#2ecc71]/40 text-[#16213e]"
                                : coins >= (nextCost ?? 99999)
                                ? "bg-[#ffd166]"
                                : "bg-gray-200 text-gray-500"
                            }`}
                          >
                            {maxed ? "Maxed" : `Up · ${nextCost}c`}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Voice Pack Picker */}
                  <div className="rounded-2xl border-2 border-[#16213e]/20 bg-white/85 p-3 space-y-2">
                    <h4 className="font-display text-xs font-black uppercase">
                      Select Voice Pack (Uploaded Hindi Memes & Regional)
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {VOICE_PACK_LIST.map((vp) => (
                        <div
                          key={vp.id}
                          className={`flex items-center justify-between rounded-xl border-2 p-2 ${
                            voicePackId === vp.id ? "border-[#16213e] bg-[#ffd166]/35" : "border-[#16213e]/15 bg-white"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setVoicePackId(vp.id)}
                            className="text-left"
                          >
                            <div className="text-xs font-black">{vp.name}</div>
                            <div className="text-[10px] font-bold text-[#16213e]/70">{vp.tagline}</div>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setVoicePackId(vp.id);
                              onTestVoice(vp.id);
                            }}
                            className="rounded-lg border border-[#16213e] bg-[#ffd166] px-2 py-1 text-[10px] font-black uppercase"
                          >
                            <Play className="h-3 w-3 inline fill-[#16213e]" /> Test
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* --- TAB 4: UPLOAD PHOTO / 3D GLB MODEL --- */}
              {tab === "upload" && (
                <UploadCharacterTab
                  onSelectCustomSlot={() => {
                    setPreviewCharId("custom_user");
                    selectCharacter("custom_user");
                  }}
                  onRequestModelPreview={(enabled) => setPreviewUploadedModel(enabled)}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

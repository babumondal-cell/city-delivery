"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Mic,
  Music,
  Play,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Square,
  Subtitles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { DIALOGUE_EVENT_LIST, DialogueEventId } from "@/data/audio/dialogueDefinitions";
import { CHARACTER_MAP, CHARACTER_ROSTER, CharacterId } from "@/data/characters";
import {
  MEME_PACK_LIST,
  PERMISSION_STATUS_LABEL,
  PermissionStatus,
  UPLOADED_MEME_RECORDINGS,
  UploadedMemeRecording,
} from "@/data/audio/voiceAssignments";
import { VOICE_PACK_LIST, VoiceLanguage, VoicePackId } from "@/data/audio/voicePacks";
import { AudioErrorToast, AudioSystemStatus } from "@/systems/gameEngine";
import { getEffectiveCustomization, useGameStore } from "@/store/gameStore";
import { CharacterPortrait } from "./CharacterPortrait";

interface AudioSettingsPanelProps {
  open: boolean;
  status: AudioSystemStatus;
  audioError: AudioErrorToast | null;
  onClose: () => void;
  onTestEvent: (eventId: DialogueEventId) => void;
  onTestVoice: (packId: VoicePackId, characterId?: string) => void;
  onPreviewRecording: (recordingId: string) => void;
  onStopVoice: () => void;
  onDismissAudioError: () => void;
}

function VolumeRow({
  label,
  value,
  onChange,
  accent,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  accent: string;
}) {
  return (
    <label className="flex items-center gap-3">
      <span className="w-20 shrink-0 text-xs font-extrabold uppercase tracking-wide text-[#16213e]">
        {label}
      </span>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="arcade-range flex-1"
        style={{ accentColor: accent }}
      />
      <span className="w-9 text-right text-xs font-black text-[#16213e]">
        {Math.round(value * 100)}%
      </span>
    </label>
  );
}

const LANG_LABEL: Record<VoiceLanguage, string> = {
  hi: "Hindi",
  bn: "Bengali",
  en: "English",
};

export function AudioSettingsPanel({
  open,
  status,
  audioError,
  onClose,
  onTestEvent,
  onTestVoice,
  onPreviewRecording,
  onStopVoice,
  onDismissAudioError,
}: AudioSettingsPanelProps) {
  if (!open) return null;
  return (
    <AudioSettingsPanelInner
      status={status}
      audioError={audioError}
      onClose={onClose}
      onTestEvent={onTestEvent}
      onTestVoice={onTestVoice}
      onPreviewRecording={onPreviewRecording}
      onStopVoice={onStopVoice}
      onDismissAudioError={onDismissAudioError}
    />
  );
}

function AudioSettingsPanelInner({
  status,
  audioError,
  onClose,
  onTestEvent,
  onTestVoice,
  onPreviewRecording,
  onStopVoice,
  onDismissAudioError,
}: Omit<AudioSettingsPanelProps, "open">) {
  const voiceEnabled = useGameStore((s) => s.voiceEnabled);
  const muted = useGameStore((s) => s.muted);
  const masterVolume = useGameStore((s) => s.masterVolume);
  const dialogueVolume = useGameStore((s) => s.dialogueVolume);
  const sfxVolume = useGameStore((s) => s.sfxVolume);
  const musicVolume = useGameStore((s) => s.musicVolume);
  const voicePackId = useGameStore((s) => s.voicePackId);
  const selectedCharacterId = useGameStore((s) => s.selectedCharacterId);
  const unlockedCharacters = useGameStore((s) => s.unlockedCharacters);
  const customizations = useGameStore((s) => s.customizations);
  const customPortraitUrl = useGameStore((s) => s.customPortraitUrl);
  const subtitlesEnabled = useGameStore((s) => s.subtitlesEnabled);
  const voiceAssignments = useGameStore((s) => s.voiceAssignments);

  const setVoiceEnabled = useGameStore((s) => s.setVoiceEnabled);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const setMasterVolume = useGameStore((s) => s.setMasterVolume);
  const setDialogueVolume = useGameStore((s) => s.setDialogueVolume);
  const setSfxVolume = useGameStore((s) => s.setSfxVolume);
  const setMusicVolume = useGameStore((s) => s.setMusicVolume);
  const setVoicePackId = useGameStore((s) => s.setVoicePackId);
  const selectCharacter = useGameStore((s) => s.selectCharacter);
  const setSubtitlesEnabled = useGameStore((s) => s.setSubtitlesEnabled);
  const setMemeClipEnabled = useGameStore((s) => s.setMemeClipEnabled);
  const toggleMemeClipCharacter = useGameStore((s) => s.toggleMemeClipCharacter);
  const toggleMemeClipEvent = useGameStore((s) => s.toggleMemeClipEvent);
  const updateMemeClipRights = useGameStore((s) => s.updateMemeClipRights);
  const resetVoiceAssignments = useGameStore((s) => s.resetVoiceAssignments);

  const [tab, setTab] = useState<"memes" | "mixer">("memes");
  const [langFilter, setLangFilter] = useState<"all" | "meme" | VoiceLanguage>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const installedMemes = UPLOADED_MEME_RECORDINGS.filter((r) => !r.missing);
  const enabledMemes = installedMemes.filter((r) => voiceAssignments[r.id]?.enabled);
  const missingMemes = UPLOADED_MEME_RECORDINGS.filter((r) => r.missing);

  const visiblePacks = VOICE_PACK_LIST.filter((p) => {
    const isMeme = p.id.startsWith("meme_");
    if (langFilter === "all") return true;
    if (langFilter === "meme") return isMeme;
    return p.language === langFilter && !isMeme;
  });

  const renderRecordingCard = (rec: UploadedMemeRecording) => {
    const assign = voiceAssignments[rec.id];
    if (!assign) return null;
    const isPlaying = status.activeRecordingId === rec.id;
    const isExpanded = expandedId === rec.id;

    return (
      <div
        key={rec.id}
        className={`rounded-2xl border-[2.5px] p-3 transition-colors ${
          rec.missing
            ? "border-[#e53935]/55 bg-[#fee2e2]/70"
            : isPlaying
            ? "border-[#ff9f1c] bg-[#fff3d6]"
            : assign.enabled
            ? "border-[#16213e]/30 bg-white"
            : "border-[#16213e]/15 bg-white/55"
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-display text-sm font-black text-[#16213e]">
                {rec.title}
              </span>
              <span
                className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
                  rec.language === "bn"
                    ? "bg-[#16a34a]/25 text-[#14532d]"
                    : "bg-[#ff9f1c]/25 text-[#7c2d12]"
                }`}
              >
                {rec.language === "bn" ? "Bengali" : "Hindi"}
              </span>
              {rec.missing ? (
                <span className="rounded bg-[#e53935] px-1.5 py-0.5 text-[9px] font-black uppercase text-white">
                  Missing Upload
                </span>
              ) : (
                <span className="rounded bg-[#16213e]/10 px-1.5 py-0.5 text-[9px] font-black text-[#16213e]">
                  {rec.durationSec.toFixed(2)}s
                </span>
              )}
              {rec.explicit && (
                <span className="inline-flex items-center gap-0.5 rounded bg-[#b91c1c] px-1.5 py-0.5 text-[9px] font-black uppercase text-white">
                  <ShieldAlert className="h-2.5 w-2.5" />
                  18+ Explicit
                </span>
              )}
              <span
                className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
                  assign.rights.permissionStatus === "cleared"
                    ? "bg-[#2ecc71]/35 text-[#14532d]"
                    : assign.rights.permissionStatus === "personal_demo_only"
                    ? "bg-[#f59e0b]/30 text-[#78350f]"
                    : "bg-[#ffd166]/65 text-[#7c2d12]"
                }`}
              >
                {PERMISSION_STATUS_LABEL[assign.rights.permissionStatus]}
              </span>
            </div>

            <p className="mt-1 text-xs font-bold text-[#16213e]/90">
              “{rec.dialogueText}”
            </p>
            <div className="mt-0.5 font-mono text-[10px] text-[#16213e]/60 break-all">
              {rec.filename}
            </div>
            {rec.missing && rec.missingReason && (
              <p className="mt-1 text-[11px] font-bold text-[#b91c1c]">
                {rec.missingReason}
              </p>
            )}
            <div className="mt-1.5 flex flex-wrap gap-1 text-[10px] font-bold">
              <span className="rounded bg-[#38bdf8]/20 px-1.5 py-0.5 text-[#0c4a6e]">
                {assign.characterIds.length} char{assign.characterIds.length === 1 ? "" : "s"}
              </span>
              <span className="rounded bg-[#2ecc71]/20 px-1.5 py-0.5 text-[#14532d]">
                {assign.eventIds.length} event{assign.eventIds.length === 1 ? "" : "s"}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            {isPlaying ? (
              <button
                type="button"
                onClick={onStopVoice}
                className="arcade-btn flex h-8 items-center gap-1 rounded-xl border-2 border-[#16213e] bg-[#e53935] px-2.5 text-[11px] font-black uppercase text-white"
              >
                <Square className="h-3 w-3 fill-white" />
                Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onPreviewRecording(rec.id)}
                className={`arcade-btn flex h-8 items-center gap-1 rounded-xl border-2 border-[#16213e] px-2.5 text-[11px] font-black uppercase ${
                  rec.missing ? "bg-gray-200 text-[#16213e]/70" : "bg-[#ffd166] text-[#16213e]"
                }`}
              >
                <Play className="h-3 w-3 fill-current" />
                Play
              </button>
            )}

            <button
              type="button"
              disabled={rec.missing}
              onClick={() => setMemeClipEnabled(rec.id, !assign.enabled)}
              className={`arcade-btn h-8 rounded-xl border-2 border-[#16213e] px-2.5 text-[10px] font-black uppercase ${
                rec.missing
                  ? "cursor-not-allowed bg-gray-200 text-gray-500"
                  : assign.enabled
                  ? "bg-[#2ecc71] text-[#16213e]"
                  : "bg-white text-[#16213e]/65"
              }`}
            >
              {rec.missing ? "N/A" : assign.enabled ? "On" : "Off"}
            </button>

            <button
              type="button"
              onClick={() => setExpandedId(isExpanded ? null : rec.id)}
              className="arcade-btn flex h-8 items-center gap-1 rounded-xl border-2 border-[#16213e] bg-white px-2 text-[10px] font-black uppercase text-[#16213e]"
            >
              Assign
              {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {isExpanded && (
          <div className="mt-3 space-y-3 border-t-2 border-[#16213e]/12 pt-3">
            {/* Character assignments */}
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-[#16213e]/70">
                Assigned Characters (saved automatically)
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {CHARACTER_ROSTER.map((char) => {
                  const active = assign.characterIds.includes(char.id);
                  return (
                    <button
                      key={char.id}
                      type="button"
                      onClick={() => toggleMemeClipCharacter(rec.id, char.id)}
                      className={`rounded-lg border px-2 py-1 text-[10px] font-black transition-colors ${
                        active
                          ? "border-[#16213e] bg-[#16213e] text-[#ffd166]"
                          : "border-[#16213e]/25 bg-white text-[#16213e]"
                      }`}
                    >
                      {char.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Event assignments */}
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-[#16213e]/70">
                Assigned Gameplay Events
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {DIALOGUE_EVENT_LIST.map((ev) => {
                  const active = assign.eventIds.includes(ev.id);
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => toggleMemeClipEvent(rec.id, ev.id)}
                      className={`rounded-lg border px-2 py-0.5 text-[10px] font-bold transition-colors ${
                        active
                          ? "border-[#16213e] bg-[#2ecc71] text-[#16213e]"
                          : "border-[#16213e]/20 bg-white text-[#16213e]/75"
                      }`}
                    >
                      {ev.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Rights & Source Metadata */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl border border-[#16213e]/20 bg-[#fff8eb] p-2.5">
              <label className="block">
                <span className="text-[10px] font-black uppercase text-[#16213e]/70">
                  Creator / Source
                </span>
                <input
                  type="text"
                  value={assign.rights.creator}
                  onChange={(e) => updateMemeClipRights(rec.id, { creator: e.target.value })}
                  className="mt-0.5 w-full rounded-lg border border-[#16213e]/30 bg-white px-2 py-1 text-[11px] font-bold"
                />
              </label>

              <label className="block">
                <span className="text-[10px] font-black uppercase text-[#16213e]/70">
                  Permission Status
                </span>
                <select
                  value={assign.rights.permissionStatus}
                  onChange={(e) =>
                    updateMemeClipRights(rec.id, {
                      permissionStatus: e.target.value as PermissionStatus,
                    })
                  }
                  className="mt-0.5 w-full rounded-lg border border-[#16213e]/30 bg-white px-2 py-1 text-[11px] font-bold"
                >
                  {(Object.keys(PERMISSION_STATUS_LABEL) as PermissionStatus[]).map((ps) => (
                    <option key={ps} value={ps}>
                      {PERMISSION_STATUS_LABEL[ps]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block sm:col-span-2">
                <span className="text-[10px] font-black uppercase text-[#16213e]/70">
                  Source URL (optional)
                </span>
                <input
                  type="url"
                  placeholder="https://..."
                  value={assign.rights.sourceUrl}
                  onChange={(e) => updateMemeClipRights(rec.id, { sourceUrl: e.target.value })}
                  className="mt-0.5 w-full rounded-lg border border-[#16213e]/30 bg-white px-2 py-1 text-[11px] font-bold"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-[10px] font-black uppercase text-[#16213e]/70">
                  License / Distribution Notes
                </span>
                <textarea
                  rows={2}
                  value={assign.rights.licenseNote}
                  onChange={(e) => updateMemeClipRights(rec.id, { licenseNote: e.target.value })}
                  className="mt-0.5 w-full rounded-lg border border-[#16213e]/30 bg-white px-2 py-1 text-[11px] font-semibold"
                />
              </label>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#16213e]/60 p-3 sm:p-5 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Uploaded Hindi Meme Voices and Audio Settings"
        className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border-[4px] border-[#16213e] bg-[#fff8eb] p-4 sm:p-6 text-[#16213e] arcade-shadow"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b-2 border-[#16213e]/15 pb-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#16213e] bg-[#ff9f1c] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#16213e]">
              <SlidersHorizontal className="h-3 w-3" />
              Uploaded MP3 Meme Voice Studio · No TTS Fallback
            </div>
            <h2 className="font-display mt-1 text-xl sm:text-2xl font-black uppercase tracking-tight">
              Voices & Assignment Manager
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Voices Menu"
            className="arcade-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#16213e] bg-white text-[#16213e]"
          >
            <X className="h-5 w-5 stroke-[2.6]" />
          </button>
        </div>

        {/* Status Bar */}
        <div className="mt-3 flex items-start gap-2 rounded-2xl border-2 border-[#16213e]/25 bg-[#2ecc71]/20 p-2.5 text-xs font-bold leading-snug">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803d]" />
          <div>
            <span className="font-black">
              {installedMemes.length} uploaded Hindi/Bengali meme MP3s ready ({enabledMemes.length} enabled in gameplay).
            </span>{" "}
            Playing direct MP3 files from <code className="rounded bg-white/75 px-1">public/audio/memes/</code> — zero TTS replacement.
            {missingMemes.length > 0 && (
              <span className="block mt-0.5 text-[#b91c1c]">
                Note: <strong>{missingMemes[0].filename}</strong> was missing from the upload batch (slot #6 was a duplicate of <code>wah-kya-scene-hai</code>).
              </span>
            )}
          </div>
        </div>

        {/* Exact Load Error Alert (only shown when a real file fails) */}
        {audioError && (
          <div className="mt-2.5 flex items-start justify-between gap-2 rounded-2xl border-2 border-[#b91c1c] bg-[#fee2e2] p-2.5 text-xs font-bold text-[#7f1d1d]">
            <div className="flex items-start gap-2 min-w-0">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#b91c1c]" />
              <div className="min-w-0 break-words">
                <div className="font-black">{audioError.filename}</div>
                <div>{audioError.message}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissAudioError}
              className="shrink-0 rounded-lg border border-[#b91c1c]/40 bg-white px-2 py-0.5 text-[10px] font-black uppercase"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Controls & Tabs */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setVoiceEnabled(!voiceEnabled)}
              className={`arcade-btn flex items-center gap-1 rounded-xl border-2 border-[#16213e] px-2.5 py-1.5 text-[11px] font-black uppercase ${
                voiceEnabled ? "bg-[#2ecc71] text-[#16213e]" : "bg-white text-[#16213e]/70"
              }`}
            >
              <Mic className="h-3.5 w-3.5" />
              Voice {voiceEnabled ? "On" : "Off"}
            </button>

            <button
              type="button"
              onClick={toggleMute}
              className={`arcade-btn flex items-center gap-1 rounded-xl border-2 border-[#16213e] px-2.5 py-1.5 text-[11px] font-black uppercase ${
                muted ? "bg-[#e53935] text-white" : "bg-white text-[#16213e]"
              }`}
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              {muted ? "Muted" : "Mute All"}
            </button>

            <button
              type="button"
              onClick={() => setSubtitlesEnabled(!subtitlesEnabled)}
              className={`arcade-btn flex items-center gap-1 rounded-xl border-2 border-[#16213e] px-2.5 py-1.5 text-[11px] font-black uppercase ${
                subtitlesEnabled ? "bg-[#ffd166] text-[#16213e]" : "bg-white text-[#16213e]/70"
              }`}
            >
              <Subtitles className="h-3.5 w-3.5" />
              Subtitles {subtitlesEnabled ? "On" : "Off"}
            </button>

            <button
              type="button"
              onClick={onStopVoice}
              className="arcade-btn flex items-center gap-1 rounded-xl border-2 border-[#16213e] bg-white px-2.5 py-1.5 text-[11px] font-black uppercase text-[#16213e]"
            >
              <Square className="h-3 w-3 fill-[#16213e]" />
              Stop
            </button>
          </div>

          <div className="flex rounded-xl border-2 border-[#16213e] bg-white p-0.5 text-[11px] font-black uppercase">
            <button
              type="button"
              onClick={() => setTab("memes")}
              className={`rounded-lg px-3 py-1 transition-colors ${
                tab === "memes" ? "bg-[#ff9f1c] text-[#16213e]" : "text-[#16213e]/70"
              }`}
            >
              Uploaded Memes ({UPLOADED_MEME_RECORDINGS.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("mixer")}
              className={`rounded-lg px-3 py-1 transition-colors ${
                tab === "mixer" ? "bg-[#38bdf8] text-[#16213e]" : "text-[#16213e]/70"
              }`}
            >
              Volume & Packs
            </button>
          </div>
        </div>

        {tab === "memes" ? (
          <div className="mt-4 space-y-4">
            {/* Character Meme Pack Quick-Select */}
            <div>
              <h3 className="font-display text-xs font-black uppercase tracking-wider text-[#16213e]/80">
                Character Voice Packs (Click to Select, Play to Preview Signature MP3)
              </h3>
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {MEME_PACK_LIST.map((pack) => {
                  const charSpec = CHARACTER_MAP[pack.primaryCharacterId as CharacterId];
                  const isUnlocked = charSpec ? unlockedCharacters.includes(charSpec.id) : false;
                  const active =
                    voicePackId === pack.id || selectedCharacterId === pack.primaryCharacterId;
                  return (
                    <div
                      key={pack.id}
                      className={`flex items-center justify-between gap-2 rounded-2xl border-[2.5px] p-2 ${
                        active ? "border-[#16213e] bg-white shadow" : "border-[#16213e]/20 bg-white/70"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setVoicePackId(pack.id);
                          if (charSpec && isUnlocked) selectCharacter(charSpec.id);
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        {charSpec && (
                          <CharacterPortrait
                            spec={charSpec}
                            customization={getEffectiveCustomization(charSpec.id, customizations)}
                            customPortraitUrl={customPortraitUrl}
                            size={38}
                            className="shrink-0 rounded-xl border-2"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="truncate text-xs font-black leading-tight">
                            {charSpec ? charSpec.name : pack.name}
                          </div>
                          <div className="truncate text-[10px] font-bold text-[#ff9f1c]">
                            {pack.name}
                          </div>
                          <div className="truncate text-[9px] font-bold text-[#16213e]/65">
                            {isUnlocked ? pack.tagline : `Locked in Garage · Voice usable`}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setVoicePackId(pack.id);
                          onTestVoice(pack.id, pack.primaryCharacterId);
                        }}
                        className="arcade-btn flex h-8 shrink-0 items-center gap-1 rounded-xl border-2 border-[#16213e] bg-[#ffd166] px-2 text-[10px] font-black uppercase"
                      >
                        <Play className="h-3 w-3 fill-[#16213e]" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Inline Quick Volume */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 rounded-2xl border-2 border-[#16213e]/15 bg-white/80 p-3">
              <VolumeRow label="Master" value={masterVolume} onChange={setMasterVolume} accent="#16213e" />
              <VolumeRow label="Voice" value={dialogueVolume} onChange={setDialogueVolume} accent="#ff9f1c" />
            </div>

            {/* All 12 Uploaded Meme Recordings */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-xs font-black uppercase tracking-wider text-[#16213e]/80">
                  Uploaded MP3 Recordings & Assignments (Editable · Saved in Browser)
                </h3>
                <button
                  type="button"
                  onClick={resetVoiceAssignments}
                  className="arcade-btn inline-flex items-center gap-1 rounded-lg border border-[#16213e]/40 bg-white px-2 py-1 text-[10px] font-black uppercase text-[#16213e]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset Defaults
                </button>
              </div>
              <div className="mt-2 space-y-2">
                {UPLOADED_MEME_RECORDINGS.map(renderRecordingCard)}
              </div>
            </div>

            {/* Gameplay Event Tester */}
            <div className="rounded-2xl border-2 border-[#16213e]/15 bg-white/80 p-3">
              <h3 className="font-display text-xs font-black uppercase tracking-wider">
                Test Active Character Event Audio (Plays Real Assigned MP3 + SFX)
              </h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {DIALOGUE_EVENT_LIST.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => onTestEvent(ev.id)}
                    className="arcade-btn rounded-xl border-2 border-[#16213e] bg-[#fff8eb] px-2.5 py-1 text-[11px] font-extrabold text-[#16213e] hover:bg-[#ffd166]/60"
                  >
                    {ev.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {/* Full Volume Mixer */}
            <div className="space-y-2.5 rounded-2xl border-2 border-[#16213e]/15 bg-white/80 p-4">
              <VolumeRow label="Master" value={masterVolume} onChange={setMasterVolume} accent="#16213e" />
              <VolumeRow label="Voice" value={dialogueVolume} onChange={setDialogueVolume} accent="#ff9f1c" />
              <VolumeRow label="SFX" value={sfxVolume} onChange={setSfxVolume} accent="#2ecc71" />
              <VolumeRow label="Music" value={musicVolume} onChange={setMusicVolume} accent="#3a86ff" />
              {status.installedMusicTracks === 0 && (
                <p className="flex items-center gap-1.5 pt-0.5 text-[11px] font-bold text-[#16213e]/65">
                  <Music className="h-3.5 w-3.5" />
                  Drop optional background music loops into <code className="rounded bg-[#16213e]/8 px-1">public/audio/music/</code>.
                </p>
              )}
            </div>

            {/* All Voice Packs */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-black uppercase tracking-wide">
                  All Voice Packs (Uploaded Memes & Regional)
                </h3>
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      ["all", "All"],
                      ["meme", "Uploaded Memes"],
                      ["hi", "Hindi"],
                      ["bn", "Bengali"],
                      ["en", "English"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setLangFilter(id)}
                      className={`rounded-lg border px-2 py-0.5 text-[10px] font-black uppercase ${
                        langFilter === id
                          ? "border-[#16213e] bg-[#16213e] text-[#ffd166]"
                          : "border-[#16213e]/25 bg-white text-[#16213e]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {visiblePacks.map((pack) => {
                  const selected = pack.id === voicePackId;
                  const isMeme = pack.id.startsWith("meme_");
                  return (
                    <div
                      key={pack.id}
                      className={`flex items-center justify-between gap-2 rounded-2xl border-[2.5px] p-2.5 ${
                        selected ? "border-[#16213e] bg-white shadow" : "border-[#16213e]/20 bg-white/65"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setVoicePackId(pack.id)}
                        className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                      >
                        <span
                          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-[#16213e] font-display text-[9px] font-black uppercase text-white"
                          style={{ backgroundColor: pack.badgeColor }}
                        >
                          {isMeme ? "MP3" : pack.language}
                        </span>
                        <span className="min-w-0">
                          <span className="flex items-center gap-1.5 text-xs font-black leading-tight">
                            <span className="truncate">{pack.name}</span>
                            {selected && (
                              <span className="rounded bg-[#2ecc71] px-1.5 py-0.5 text-[8px] font-black uppercase text-[#16213e]">
                                Active
                              </span>
                            )}
                          </span>
                          <span className="block text-[10px] font-bold text-[#16213e]/70">
                            {isMeme ? "Uploaded Hindi Meme" : LANG_LABEL[pack.language]} · {pack.tagline}
                          </span>
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setVoicePackId(pack.id);
                          onTestVoice(pack.id);
                        }}
                        className="arcade-btn flex h-8 shrink-0 items-center gap-1 rounded-xl border-2 border-[#16213e] bg-[#ffd166] px-2.5 text-[11px] font-black uppercase"
                      >
                        <Play className="h-3 w-3 fill-[#16213e]" />
                        Play
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

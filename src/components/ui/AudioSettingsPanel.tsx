"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Mic,
  Music,
  Play,
  SlidersHorizontal,
  Subtitles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { DIALOGUE_EVENT_LIST, DialogueEventId } from "@/data/audio/dialogueDefinitions";
import {
  getTotalVoiceClipCount,
  VOICE_PACK_LIST,
  VoiceLanguage,
  VoicePackId,
} from "@/data/audio/voicePacks";
import { AudioSystemStatus } from "@/systems/gameEngine";
import { useGameStore } from "@/store/gameStore";

interface AudioSettingsPanelProps {
  open: boolean;
  status: AudioSystemStatus;
  onClose: () => void;
  onTestEvent: (eventId: DialogueEventId) => void;
  onTestVoice: (packId: VoicePackId) => void;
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
      <span className="w-24 shrink-0 text-xs font-extrabold uppercase tracking-wide text-[#16213e]">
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

export function AudioSettingsPanel({
  open,
  status,
  onClose,
  onTestEvent,
  onTestVoice,
}: AudioSettingsPanelProps) {
  const voiceEnabled = useGameStore((s) => s.voiceEnabled);
  const muted = useGameStore((s) => s.muted);
  const masterVolume = useGameStore((s) => s.masterVolume);
  const dialogueVolume = useGameStore((s) => s.dialogueVolume);
  const sfxVolume = useGameStore((s) => s.sfxVolume);
  const musicVolume = useGameStore((s) => s.musicVolume);
  const voicePackId = useGameStore((s) => s.voicePackId);
  const subtitlesEnabled = useGameStore((s) => s.subtitlesEnabled);

  const setVoiceEnabled = useGameStore((s) => s.setVoiceEnabled);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const setMasterVolume = useGameStore((s) => s.setMasterVolume);
  const setDialogueVolume = useGameStore((s) => s.setDialogueVolume);
  const setSfxVolume = useGameStore((s) => s.setSfxVolume);
  const setMusicVolume = useGameStore((s) => s.setMusicVolume);
  const setVoicePackId = useGameStore((s) => s.setVoicePackId);
  const setSubtitlesEnabled = useGameStore((s) => s.setSubtitlesEnabled);

  if (!open) return null;

  const totalClips = getTotalVoiceClipCount();
  const hasRealAudio = status.installedFiles > 0;
  return (
    <AudioSettingsPanelInner
      status={status}
      onClose={onClose}
      onTestEvent={onTestEvent}
      onTestVoice={onTestVoice}
      totalClips={totalClips}
      hasRealAudio={hasRealAudio}
      voiceEnabled={voiceEnabled}
      muted={muted}
      masterVolume={masterVolume}
      dialogueVolume={dialogueVolume}
      sfxVolume={sfxVolume}
      musicVolume={musicVolume}
      voicePackId={voicePackId}
      subtitlesEnabled={subtitlesEnabled}
      setVoiceEnabled={setVoiceEnabled}
      toggleMute={toggleMute}
      setMasterVolume={setMasterVolume}
      setDialogueVolume={setDialogueVolume}
      setSfxVolume={setSfxVolume}
      setMusicVolume={setMusicVolume}
      setVoicePackId={setVoicePackId}
      setSubtitlesEnabled={setSubtitlesEnabled}
    />
  );
}

const LANG_LABEL: Record<VoiceLanguage, string> = {
  hi: "Hindi",
  bn: "Bengali",
  en: "English",
};

function AudioSettingsPanelInner({
  status,
  onClose,
  onTestEvent,
  onTestVoice,
  totalClips,
  hasRealAudio,
  voiceEnabled,
  muted,
  masterVolume,
  dialogueVolume,
  sfxVolume,
  musicVolume,
  voicePackId,
  subtitlesEnabled,
  setVoiceEnabled,
  toggleMute,
  setMasterVolume,
  setDialogueVolume,
  setSfxVolume,
  setMusicVolume,
  setVoicePackId,
  setSubtitlesEnabled,
}: {
  status: AudioSystemStatus;
  onClose: () => void;
  onTestEvent: (eventId: DialogueEventId) => void;
  onTestVoice: (packId: VoicePackId) => void;
  totalClips: number;
  hasRealAudio: boolean;
  voiceEnabled: boolean;
  muted: boolean;
  masterVolume: number;
  dialogueVolume: number;
  sfxVolume: number;
  musicVolume: number;
  voicePackId: VoicePackId;
  subtitlesEnabled: boolean;
  setVoiceEnabled: (v: boolean) => void;
  toggleMute: () => void;
  setMasterVolume: (v: number) => void;
  setDialogueVolume: (v: number) => void;
  setSfxVolume: (v: number) => void;
  setMusicVolume: (v: number) => void;
  setVoicePackId: (id: VoicePackId) => void;
  setSubtitlesEnabled: (v: boolean) => void;
}) {
  const [langFilter, setLangFilter] = useState<"all" | VoiceLanguage>("all");
  const visiblePacks =
    langFilter === "all" ? VOICE_PACK_LIST : VOICE_PACK_LIST.filter((p) => p.language === langFilter);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#16213e]/55 p-3 sm:p-5 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Audio and Hindi / Bengali Voice Settings"
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border-[4px] border-[#16213e] bg-[#fff8eb] p-4 sm:p-6 text-[#16213e] arcade-shadow"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b-2 border-[#16213e]/15 pb-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#ff9f1c] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#16213e] border border-[#16213e]">
              <SlidersHorizontal className="h-3 w-3" />
              Hindi · Bengali · English Voices
            </div>
            <h2 className="font-display mt-1 text-xl sm:text-2xl font-black uppercase tracking-tight">
              Voice & Sound Settings
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Audio Settings"
            className="arcade-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#16213e] bg-white text-[#16213e]"
          >
            <X className="h-5 w-5 stroke-[2.6]" />
          </button>
        </div>

        {/* Live Voice Asset Status */}
        <div
          className={`mt-3 flex items-start gap-2.5 rounded-2xl border-2 border-[#16213e]/25 p-3 text-xs font-bold leading-relaxed ${
            hasRealAudio ? "bg-[#2ecc71]/22" : "bg-[#ffd166]/35"
          }`}
        >
          <CheckCircle2
            className={`mt-0.5 h-4 w-4 shrink-0 ${
              hasRealAudio ? "text-[#15803d]" : "text-[#c96a00]"
            }`}
          />
          <div>
            {hasRealAudio ? (
              <>
                <span className="font-black">
                  {status.installedFiles} / {totalClips} MP3 voice clips active (Hindi, Bengali & English)!
                </span>{" "}
                Spoken reactions fire automatically on gameplay events.{" "}
                <span className="text-[#16213e]/75">
                  Source: {status.voiceSource || "public/audio/dialogues/"}. Replace with studio recordings anytime via{" "}
                  <code className="rounded bg-white/70 px-1">manifest.json</code>.
                </span>
              </>
            ) : (
              <>
                <span className="font-black">No voice MP3 files installed yet.</span>
              </>
            )}
          </div>
        </div>

        {/* Key Toggles */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setVoiceEnabled(!voiceEnabled)}
            className={`arcade-btn flex items-center gap-1.5 rounded-xl border-2 border-[#16213e] px-3 py-1.5 text-xs font-black uppercase ${
              voiceEnabled ? "bg-[#2ecc71] text-[#16213e]" : "bg-white text-[#16213e]/70"
            }`}
          >
            <Mic className="h-4 w-4" />
            Voice Audio {voiceEnabled ? "On" : "Off"}
          </button>

          <button
            type="button"
            onClick={toggleMute}
            className={`arcade-btn flex items-center gap-1.5 rounded-xl border-2 border-[#16213e] px-3 py-1.5 text-xs font-black uppercase ${
              muted ? "bg-[#e53935] text-white" : "bg-white text-[#16213e]"
            }`}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            {muted ? "Muted" : "Mute All"}
          </button>

          <button
            type="button"
            onClick={() => setSubtitlesEnabled(!subtitlesEnabled)}
            className={`arcade-btn flex items-center gap-1.5 rounded-xl border-2 border-[#16213e] px-3 py-1.5 text-xs font-black uppercase ${
              subtitlesEnabled ? "bg-[#ffd166] text-[#16213e]" : "bg-white text-[#16213e]/70"
            }`}
          >
            <Subtitles className="h-4 w-4" />
            Subtitles {subtitlesEnabled ? "On" : "Off"}
          </button>
        </div>

        {/* Volume Sliders */}
        <div className="mt-4 space-y-2.5 rounded-2xl border-2 border-[#16213e]/15 bg-white/80 p-3.5">
          <VolumeRow label="Master" value={masterVolume} onChange={setMasterVolume} accent="#16213e" />
          <VolumeRow label="Voice" value={dialogueVolume} onChange={setDialogueVolume} accent="#ff9f1c" />
          <VolumeRow label="SFX" value={sfxVolume} onChange={setSfxVolume} accent="#2ecc71" />
          <VolumeRow label="Music" value={musicVolume} onChange={setMusicVolume} accent="#3a86ff" />
          {status.installedMusicTracks === 0 && (
            <p className="flex items-center gap-1.5 pt-0.5 text-[11px] font-bold text-[#16213e]/65">
              <Music className="h-3.5 w-3.5" />
              Drop background music loops into <code className="rounded bg-[#16213e]/8 px-1">public/audio/music/</code>.
            </p>
          )}
        </div>

        {/* Language Filter + Character Voice Selector */}
        <div className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-black uppercase tracking-wide">
              Character Voice Personalities
            </h3>
            <div className="flex gap-1">
              {(["all", "hi", "bn", "en"] as const).map((lf) => (
                <button
                  key={lf}
                  type="button"
                  onClick={() => setLangFilter(lf)}
                  className={`rounded-lg border px-2 py-0.5 text-[10px] font-black uppercase ${
                    langFilter === lf
                      ? "border-[#16213e] bg-[#16213e] text-[#ffd166]"
                      : "border-[#16213e]/25 bg-white text-[#16213e]"
                  }`}
                >
                  {lf === "all" ? "All" : LANG_LABEL[lf]}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
            {visiblePacks.map((pack) => {
              const selected = pack.id === voicePackId;
              return (
                <div
                  key={pack.id}
                  className={`flex items-center justify-between gap-2 rounded-2xl border-[2.5px] p-2.5 transition-colors ${
                    selected
                      ? "border-[#16213e] bg-white shadow"
                      : "border-[#16213e]/20 bg-white/60 hover:bg-white"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setVoicePackId(pack.id)}
                    className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                  >
                    <span
                      className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-[#16213e] font-display text-[10px] font-black uppercase text-[#16213e]"
                      style={{ backgroundColor: pack.badgeColor }}
                    >
                      {pack.language}
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 text-sm font-black leading-tight">
                        <span className="truncate">{pack.name}</span>
                        {selected && (
                          <span className="rounded bg-[#2ecc71] px-1.5 py-0.5 text-[9px] font-black uppercase text-[#16213e]">
                            Active
                          </span>
                        )}
                      </span>
                      <span className="block text-[10px] font-bold text-[#16213e]/70">
                        {LANG_LABEL[pack.language]} · {pack.tagline}
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setVoicePackId(pack.id);
                      onTestVoice(pack.id);
                    }}
                    title={`Preview ${pack.name} voice clip`}
                    className="arcade-btn flex h-8 shrink-0 items-center gap-1 rounded-xl border-2 border-[#16213e] bg-[#ffd166] px-2.5 text-[11px] font-black uppercase"
                  >
                    <Play className="h-3 w-3 fill-[#16213e]" />
                    Preview
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Audition Actual Gameplay Event Audio */}
        <div className="mt-4">
          <h3 className="font-display text-sm font-black uppercase tracking-wide">
            Test Event Voice Clips (Plays Real MP3 + SFX)
          </h3>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {DIALOGUE_EVENT_LIST.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => onTestEvent(ev.id)}
                className="arcade-btn rounded-xl border-2 border-[#16213e] bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-[#16213e] hover:bg-[#ffd166]/45"
                title={ev.phase}
              >
                {ev.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

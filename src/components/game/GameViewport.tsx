"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { DialogueEventId } from "@/data/audio/dialogueDefinitions";
import { VoicePackId } from "@/data/audio/voicePacks";
import { AudioSystemStatus, CityDeliveryEngine, HudSnapshot } from "@/systems/gameEngine";
import { SubtitlePayload } from "@/systems/audio/DialogueController";
import { TouchInputState } from "@/systems/input/inputManager";
import { useGameStore } from "@/store/gameStore";
import { loadCustomPortrait } from "@/utils/assetStorage";
import { PhaseOneHud } from "@/components/ui/PhaseOneHud";

const INITIAL_HUD: HudSnapshot = {
  speedKmh: 0,
  speedRatio: 0,
  isDrifting: false,
  driftTier: 0,
  driftProgress: 0,
  isBoosting: false,
  isReversing: false,
  isBraking: false,
  grounded: true,
  surface: "asphalt",
  actionActive: false,
  fps: 60,
};

const INITIAL_AUDIO_STATUS: AudioSystemStatus = {
  unlocked: false,
  installedFiles: 0,
  installedMusicTracks: 0,
  voiceSource: "",
  speechVoiceName: null,
  hasIndianSpeechVoice: false,
};

export function GameViewport() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CityDeliveryEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [subtitle, setSubtitle] = useState<SubtitlePayload | null>(null);
  const [audioStatus, setAudioStatus] = useState<AudioSystemStatus>(INITIAL_AUDIO_STATUS);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    // Restore persisted save metadata on client mount + portrait blob from IndexedDB
    useGameStore.getState().hydrateSave();
    void loadCustomPortrait().then((rec) => {
      if (rec) {
        const url = URL.createObjectURL(rec.blob);
        useGameStore.getState().setCustomPortrait(
          { filename: rec.filename, mimeType: rec.mimeType, updatedAt: rec.updatedAt },
          url
        );
      }
    });

    // Auto-enable touch controls on touch-primary devices
    const isTouch =
      window.matchMedia?.("(pointer: coarse)").matches ||
      navigator.maxTouchPoints > 0;
    if (isTouch) {
      useGameStore.getState().setShowMobileControls(true);
    }

    let engine: CityDeliveryEngine | null = null;
    try {
      engine = new CityDeliveryEngine(
        el,
        (snapshot) => setHud(snapshot),
        (sub) => setSubtitle(sub),
        (status) => setAudioStatus(status)
      );
      engineRef.current = engine;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to initialize 3D WebGL renderer.";
      setErrorMsg(msg);
    }

    return () => {
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = useCallback(() => {
    engineRef.current?.startGame();
  }, []);

  const handleReset = useCallback(() => {
    engineRef.current?.resetVehicle();
  }, []);

  const handleTouchControl = useCallback((key: keyof TouchInputState, pressed: boolean) => {
    engineRef.current?.setTouchControl(key, pressed);
  }, []);

  const handleTestEvent = useCallback((eventId: DialogueEventId) => {
    engineRef.current?.triggerDialogueEvent(eventId, { force: true });
  }, []);

  const handleTestVoice = useCallback((packId: VoicePackId) => {
    engineRef.current?.triggerDialogueEvent("race_start", { force: true, packId });
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#2b86d6]">
      <div
        ref={containerRef}
        className="absolute inset-0 h-full w-full"
        aria-label="City Delivery Rush 3D Game Canvas"
      />

      {errorMsg ? (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#16213e]/80 p-6">
          <div className="max-w-md rounded-2xl border-4 border-[#16213e] bg-[#fff8eb] p-6 text-center text-[#16213e] arcade-shadow">
            <h2 className="font-display text-2xl font-black text-[#e53935]">
              WebGL Unavailable
            </h2>
            <p className="mt-2 text-sm font-semibold">{errorMsg}</p>
          </div>
        </div>
      ) : (
        <PhaseOneHud
          hud={hud}
          subtitle={subtitle}
          audioStatus={audioStatus}
          onStart={handleStart}
          onReset={handleReset}
          onTouchControl={handleTouchControl}
          onTestEvent={handleTestEvent}
          onTestVoice={handleTestVoice}
        />
      )}
    </main>
  );
}

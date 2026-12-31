"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { DialogueEventId } from "@/data/audio/dialogueDefinitions";
import { VoicePackId } from "@/data/audio/voicePacks";
import { CityLandmark } from "@/data/cities/types";
import { KOLKATA_SPEC } from "@/data/cities/kolkata";
import {
  AudioErrorToast,
  AudioSystemStatus,
  CityDeliveryEngine,
  DiscoveryToast,
  HudSnapshot,
} from "@/systems/gameEngine";
import { SubtitlePayload } from "@/systems/audio/DialogueController";
import { TouchInputState } from "@/systems/input/inputManager";
import { MinimapFrameData } from "@/components/city/CityMinimap";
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
  parcel: {
    holder: "none",
    holderName: "Unclaimed",
    pickupLandmark: KOLKATA_SPEC.landmarks[7],
    dropLandmark: KOLKATA_SPEC.landmarks[1],
    playerDeliveries: 0,
    targetDeliveries: 3,
    distanceToGoalM: 120,
  },
  cityId: "kolkata",
  cityName: "Kolkata",
  crashState: "riding",
  parcelNotice: null,
};

const INITIAL_MINIMAP: MinimapFrameData = {
  cityId: "kolkata",
  playerX: 0,
  playerZ: -124,
  playerYaw: 0,
  traffic: [],
  rivals: [],
  parcelX: 0,
  parcelZ: 0,
  goalX: 0,
  goalZ: 0,
  holdingParcel: false,
  routePoints: [],
  discoveredIds: [],
  waypointId: null,
};

const INITIAL_AUDIO_STATUS: AudioSystemStatus = {
  unlocked: false,
  installedFiles: 0,
  installedMusicTracks: 0,
  voiceSource: "",
  speechVoiceName: null,
  hasIndianSpeechVoice: false,
  activeRecordingId: null,
  lastError: null,
};

export function GameViewport() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CityDeliveryEngine | null>(null);
  const minimapRef = useRef<MinimapFrameData>(INITIAL_MINIMAP);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [subtitle, setSubtitle] = useState<SubtitlePayload | null>(null);
  const [discovery, setDiscovery] = useState<DiscoveryToast | null>(null);
  const [audioStatus, setAudioStatus] = useState<AudioSystemStatus>(INITIAL_AUDIO_STATUS);
  const [audioError, setAudioError] = useState<AudioErrorToast | null>(null);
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
        (status) => setAudioStatus(status),
        (toast) => setDiscovery(toast),
        minimapRef,
        (aErr) => setAudioError(aErr)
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

  const handleTestVoice = useCallback((packId: VoicePackId, characterId?: string) => {
    engineRef.current?.previewVoicePack(packId, characterId);
  }, []);

  const handlePreviewRecording = useCallback((recordingId: string) => {
    engineRef.current?.previewMemeRecording(recordingId);
  }, []);

  const handleStopVoice = useCallback(() => {
    engineRef.current?.stopVoice();
  }, []);

  const handleSelectWaypoint = useCallback((lm: CityLandmark | null) => {
    engineRef.current?.setWaypoint(lm);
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
          discovery={discovery}
          audioStatus={audioStatus}
          audioError={audioError}
          minimapRef={minimapRef}
          onStart={handleStart}
          onReset={handleReset}
          onTouchControl={handleTouchControl}
          onTestEvent={handleTestEvent}
          onTestVoice={handleTestVoice}
          onPreviewRecording={handlePreviewRecording}
          onStopVoice={handleStopVoice}
          onDismissAudioError={() => setAudioError(null)}
          onSelectWaypoint={handleSelectWaypoint}
        />
      )}
    </main>
  );
}

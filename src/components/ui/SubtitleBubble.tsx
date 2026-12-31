"use client";

import React from "react";
import { SubtitlePayload } from "@/systems/audio/DialogueController";

interface SubtitleBubbleProps {
  subtitle: SubtitlePayload | null;
}

/**
 * Optional minimal caption pill shown ONLY when the player enables Subtitles in settings.
 * No bulky notification card and no "TTS Preview" label during normal gameplay.
 */
export function SubtitleBubble({ subtitle }: SubtitleBubbleProps) {
  if (!subtitle) return null;

  return (
    <div
      key={subtitle.id}
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed bottom-20 sm:bottom-8 left-1/2 z-30 max-w-[90vw] -translate-x-1/2"
    >
      <div className="inline-flex items-center gap-2 rounded-full border-2 border-[#16213e] bg-[#16213e]/88 px-4 py-1.5 text-[#fff8eb] backdrop-blur-sm shadow-lg">
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/60"
          style={{ backgroundColor: subtitle.badgeColor }}
        />
        <span className="font-display text-xs sm:text-sm font-bold leading-none max-w-[78vw] truncate">
          {subtitle.text}
        </span>
      </div>
    </div>
  );
}

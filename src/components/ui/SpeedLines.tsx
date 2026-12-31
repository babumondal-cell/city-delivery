"use client";

import React from "react";

interface SpeedLinesProps {
  speedRatio: number;
  isBoosting: boolean;
}

const LINE_ANGLES = [
  6, 18, 31, 44, 62, 78, 95, 114, 130, 148, 162, 174,
  186, 199, 212, 226, 244, 260, 276, 294, 310, 328, 342, 353,
];

/**
 * Lightweight radial arcade speed lines framing screen edges when cruising fast or boosting.
 */
export function SpeedLines({ speedRatio, isBoosting }: SpeedLinesProps) {
  const intensity = isBoosting
    ? 0.85
    : Math.max(0, Math.min(0.62, (speedRatio - 0.62) * 1.45));

  if (intensity <= 0.02) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden transition-opacity duration-100"
      style={{ opacity: intensity }}
    >
      <svg
        viewBox="0 0 1000 600"
        preserveAspectRatio="none"
        className="h-full w-full"
      >
        {LINE_ANGLES.map((angle, idx) => {
          const rad = (angle * Math.PI) / 180;
          const rIn = isBoosting ? 290 + (idx % 3) * 42 : 345 + (idx % 3) * 45;
          const rOut = 640;
          const x1 = 500 + Math.cos(rad) * rIn;
          const y1 = 300 + Math.sin(rad) * rIn * 0.65;
          const x2 = 500 + Math.cos(rad) * rOut;
          const y2 = 300 + Math.sin(rad) * rOut * 0.65;
          const stroke = isBoosting && idx % 3 === 0 ? "#ffd166" : "#ffffff";
          return (
            <line
              key={angle}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={stroke}
              strokeWidth={isBoosting ? (idx % 2 === 0 ? 4.2 : 2.6) : 2.4}
              strokeLinecap="round"
              opacity={idx % 2 === 0 ? 0.72 : 0.45}
            />
          );
        })}
      </svg>
    </div>
  );
}

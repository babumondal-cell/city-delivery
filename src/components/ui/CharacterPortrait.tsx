"use client";

import React from "react";
import { CharacterCustomization, CharacterSpec } from "@/data/characters";

interface CharacterPortraitProps {
  spec: CharacterSpec;
  customization: CharacterCustomization;
  customPortraitUrl?: string | null;
  size?: number;
  className?: string;
}

/**
 * Crisp stylized SVG cartoon portrait matching the character's live outfit, hair,
 * helmet, glasses, mustache/beard — or renders the player's uploaded cropped photo!
 */
export function CharacterPortrait({
  spec,
  customization,
  customPortraitUrl,
  size = 56,
  className = "",
}: CharacterPortraitProps) {
  if (spec.isCustomSlot && customPortraitUrl) {
    return (
      <img
        src={customPortraitUrl}
        alt={spec.name}
        width={size}
        height={size}
        className={`rounded-2xl border-2 border-[#16213e] object-cover ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  const c = customization;
  const hasFullHelmet =
    c.helmet === "lime_classic" ||
    c.helmet === "saffron_race" ||
    c.helmet === "neon_pink" ||
    c.helmet === "royal_blue";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      className={`rounded-2xl border-2 border-[#16213e] shrink-0 ${className}`}
      aria-label={`${spec.name} portrait`}
    >
      {/* Vibrant comic backdrop */}
      <rect width="80" height="80" rx="14" fill={spec.portraitBg} />
      <circle cx="40" cy="40" r="30" fill={spec.portraitAccent} opacity="0.28" />

      {/* Shoulders / outfit */}
      <path
        d="M12 80 C12 58 68 58 68 80 Z"
        fill={c.topStyle === "puffer_vest" || c.topStyle === "leather_jacket" ? c.jacketColor : c.shirtColor}
        stroke="#16213e"
        strokeWidth="3"
      />
      {c.accessory === "cream_shawl" && (
        <rect x="46" y="56" width="11" height="24" rx="4" fill={c.jacketColor} stroke="#16213e" strokeWidth="2" />
      )}
      {c.topStyle === "saree_wrap" && (
        <path d="M22 80 L48 56 L58 60 L34 80 Z" fill={c.jacketColor} />
      )}

      {/* Neck */}
      <rect x="34" y="48" width="12" height="14" rx="4" fill={spec.skinColor} />

      {/* Head */}
      <circle cx="40" cy="36" r="18" fill={spec.skinColor} stroke="#16213e" strokeWidth="2.5" />

      {/* Hair (behind/top) */}
      {!hasFullHelmet && c.hair !== "shaved" && (
        <path
          d="M21 34 C21 15 59 15 59 34 C56 24 24 24 21 34 Z"
          fill={c.hairColor}
        />
      )}
      {!hasFullHelmet && c.hair === "bun" && (
        <circle cx="40" cy="14" r="7" fill={c.hairColor} stroke="#16213e" strokeWidth="2" />
      )}

      {/* Eyes */}
      <circle cx="33" cy="35" r="2.4" fill="#16213e" />
      <circle cx="47" cy="35" r="2.4" fill="#16213e" />

      {/* Tilak dot */}
      {c.accessory === "tilak_dot" && <ellipse cx="40" cy="27" rx="2.1" ry="3.2" fill="#dc2626" />}

      {/* Mustache / beard */}
      {spec.mustache === "thick" && (
        <path d="M30 43 Q40 39 50 43 Q46 46 40 44 Q34 46 30 43 Z" fill={c.hairColor} />
      )}
      {spec.beard === "white_trimmed" && (
        <path
          d="M23 39 Q40 60 57 39 Q55 54 40 56 Q25 54 23 39 Z"
          fill="#e5e7eb"
          stroke="#16213e"
          strokeWidth="1.5"
        />
      )}

      {/* Smile */}
      {spec.beard !== "white_trimmed" && (
        <path d="M35 45 Q40 49 45 45" fill="none" stroke="#16213e" strokeWidth="2" strokeLinecap="round" />
      )}

      {/* Glasses */}
      {c.glasses !== "none" && (
        <g>
          <rect
            x="25"
            y="30"
            width="13"
            height="9"
            rx={c.glasses === "round_nerd" ? 5 : 2}
            fill={c.glasses === "rimless" || c.glasses === "round_nerd" ? "rgba(147,197,253,0.45)" : "#111827"}
            stroke="#16213e"
            strokeWidth="2"
          />
          <rect
            x="42"
            y="30"
            width="13"
            height="9"
            rx={c.glasses === "round_nerd" ? 5 : 2}
            fill={c.glasses === "rimless" || c.glasses === "round_nerd" ? "rgba(147,197,253,0.45)" : "#111827"}
            stroke="#16213e"
            strokeWidth="2"
          />
          <line x1="38" y1="34" x2="42" y2="34" stroke="#16213e" strokeWidth="2" />
        </g>
      )}

      {/* Helmet / Crown / Cop Cap */}
      {hasFullHelmet && (
        <g>
          <path
            d="M19 36 C19 13 61 13 61 36 L58 29 Q40 24 22 29 Z"
            fill={c.helmetColor}
            stroke="#16213e"
            strokeWidth="2.5"
          />
          <rect x="37" y="15" width="6" height="12" rx="2" fill="#fff8eb" opacity="0.88" />
        </g>
      )}
      {c.helmet === "gold_crown" && (
        <path
          d="M25 22 L28 11 L35 17 L40 9 L45 17 L52 11 L55 22 Z"
          fill="#fbbf24"
          stroke="#16213e"
          strokeWidth="2"
        />
      )}
      {c.helmet === "cop_cap" && (
        <g>
          <rect x="22" y="16" width="36" height="10" rx="3" fill={c.helmetColor} stroke="#16213e" strokeWidth="2" />
          <rect x="21" y="24" width="38" height="4" rx="2" fill="#1d222b" />
          <circle cx="40" cy="20" r="2.5" fill="#fbbf24" />
        </g>
      )}
    </svg>
  );
}

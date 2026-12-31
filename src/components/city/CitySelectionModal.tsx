"use client";

import React from "react";
import { CheckCircle2, Lock, MapPin, Navigation, X } from "lucide-react";
import { ALL_CITIES } from "@/data/cities/registry";
import { CitySpec } from "@/data/cities/types";
import { useGameStore } from "@/store/gameStore";

interface CitySelectionModalProps {
  open: boolean;
  onClose: () => void;
  onCitySelected?: () => void;
}

/** Stylized vector skyline banner unique to each Indian city card. */
function CitySkylineArt({ city }: { city: CitySpec }) {
  const { skyTop, skyHorizon, accentColor, buildingColors } = city.palette;
  const b1 = buildingColors[0] ?? "#cbd5e1";
  const b2 = buildingColors[1] ?? "#94a3b8";

  return (
    <svg viewBox="0 0 320 120" className="h-28 w-full rounded-t-xl border-b-2 border-[#16213e]" preserveAspectRatio="none">
      <defs>
        <linearGradient id={`sky_${city.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={skyTop} />
          <stop offset="100%" stopColor={skyHorizon} />
        </linearGradient>
      </defs>
      <rect width="320" height="120" fill={`url(#sky_${city.id})`} />
      <circle cx="262" cy="34" r="18" fill="#fff7d6" opacity="0.85" />

      {/* City-specific iconic silhouette */}
      {city.id === "kolkata" && (
        <g>
          {/* Hooghly river band */}
          <rect x="0" y="92" width="320" height="28" fill="#2b82a1" />
          {/* Howrah Bridge steel truss silhouette */}
          <path
            d="M15 92 L50 58 L78 36 L112 58 L146 36 L174 58 L208 92"
            fill="none"
            stroke="#52606d"
            strokeWidth="4.5"
          />
          <line x1="15" y1="78" x2="208" y2="78" stroke="#334155" strokeWidth="4" />
          {/* Victoria Memorial white dome */}
          <rect x="215" y="70" width="76" height="24" fill="#f8fafc" stroke="#cbd5e1" />
          <path d="M238 70 Q253 32 268 70 Z" fill="#f8fafc" />
          <rect x="251" y="34" width="4" height="10" fill="#b48a4e" />
        </g>
      )}
      {city.id === "delhi" && (
        <g>
          <rect x="0" y="94" width="320" height="26" fill="#4b5563" />
          <rect x="128" y="36" width="64" height="60" fill="#d4a373" />
          <path d="M144 96 L144 64 Q160 44 176 64 L176 96 Z" fill={skyHorizon} />
          <rect x="20" y="64" width="52" height="32" fill="#c8553d" />
          <rect x="242" y="28" width="16" height="68" fill="#b45309" />
        </g>
      )}
      {city.id === "mumbai" && (
        <g>
          <rect x="0" y="88" width="320" height="32" fill="#1d6f8a" />
          <path d="M20 88 L88 42 L156 88" fill="none" stroke="#f8fafc" strokeWidth="3" />
          <rect x="195" y="54" width="44" height="36" fill="#e7b98f" />
          <rect x="250" y="34" width="34" height="56" fill="#cbd5e1" />
          <rect x="212" y="68" width="10" height="22" fill="#1d6f8a" />
        </g>
      )}
      {city.id !== "kolkata" && city.id !== "delhi" && city.id !== "mumbai" && (
        <g>
          <rect x="0" y="92" width="320" height="28" fill="#334155" opacity="0.25" />
          <rect x="24" y="54" width="44" height="44" fill={b1} />
          <rect x="78" y="38" width="52" height="60" fill={b2} />
          <path d="M150 98 Q175 40 200 98 Z" fill={accentColor} opacity="0.9" />
          <rect x="214" y="48" width="48" height="50" fill={b1} />
          <rect x="270" y="62" width="32" height="36" fill={b2} />
        </g>
      )}

      <rect x="0" y="106" width="320" height="14" fill="#16213e" opacity="0.28" />
      <text
        x="14"
        y="30"
        fill="#fff8eb"
        stroke="#16213e"
        strokeWidth="3"
        paintOrder="stroke"
        fontSize="22"
        fontWeight="900"
        fontFamily="'Trebuchet MS', sans-serif"
      >
        {city.name.toUpperCase()}
      </text>
    </svg>
  );
}

export function CitySelectionModal({ open, onClose, onCitySelected }: CitySelectionModalProps) {
  const selectedCityId = useGameStore((s) => s.selectedCityId);
  const discoveredLandmarks = useGameStore((s) => s.discoveredLandmarks);
  const selectCity = useGameStore((s) => s.selectCity);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#16213e]/65 p-3 sm:p-5 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Select Indian City"
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border-[4px] border-[#16213e] bg-[#fff8eb] text-[#16213e] arcade-shadow"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b-[3px] border-[#16213e]/15 bg-[#ff9f1c]/25 px-5 py-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#16213e] bg-[#2ecc71] px-2.5 py-0.5 text-[10px] font-black uppercase">
              <Navigation className="h-3 w-3" />
              Open-World India Map
            </div>
            <h2 className="font-display mt-0.5 text-xl sm:text-2xl font-black uppercase">
              Select Your City
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close City Selector"
            className="arcade-btn flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#16213e] bg-white"
          >
            <X className="h-5 w-5 stroke-[2.6]" />
          </button>
        </div>

        <div className="grid flex-1 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 overflow-y-auto p-4">
          {ALL_CITIES.map((city) => {
            const isPlayable = city.status === "playable";
            const isSelected = selectedCityId === city.id;
            const discoveredCount = isPlayable
              ? city.landmarks.filter((l) => discoveredLandmarks.includes(l.id)).length
              : 0;

            return (
              <div
                key={city.id}
                className={`flex flex-col overflow-hidden rounded-2xl border-[3px] transition-transform ${
                  isSelected
                    ? "border-[#16213e] bg-white shadow-lg ring-2 ring-[#ff9f1c]"
                    : isPlayable
                    ? "border-[#16213e]/80 bg-white hover:-translate-y-0.5"
                    : "border-[#16213e]/25 bg-white/65 opacity-85"
                }`}
              >
                <div className="relative">
                  <CitySkylineArt city={city} />
                  <span
                    className={`absolute right-2.5 top-2.5 rounded-full border-2 border-[#16213e] px-2.5 py-0.5 text-[10px] font-black uppercase ${
                      isPlayable ? "bg-[#2ecc71] text-[#16213e]" : "bg-[#16213e] text-[#ffd166]"
                    }`}
                  >
                    {isPlayable ? "Playable Now" : "Coming Soon"}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-3 text-xs">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-base font-black">{city.tagline}</span>
                    <span className="text-[10px] font-bold text-[#16213e]/60">{city.state}</span>
                  </div>
                  <p className="mt-1 font-bold leading-snug text-[#16213e]/80">{city.description}</p>

                  {/* Traffic Difficulty Bar */}
                  <div className="mt-2 flex items-center justify-between text-[10px] font-black uppercase text-[#16213e]/75">
                    <span>Traffic: {city.trafficLabel}</span>
                    <span className="flex gap-0.5">
                      {[1, 2, 3, 4, 5].map((pip) => (
                        <span
                          key={pip}
                          className={`h-2 w-3 rounded-sm border border-[#16213e] ${
                            pip <= city.trafficDifficulty ? "bg-[#ff5c4d]" : "bg-gray-200"
                          }`}
                        />
                      ))}
                    </span>
                  </div>

                  {/* Famous Landmarks */}
                  <div className="mt-2 flex flex-wrap gap-1">
                    {city.landmarkPreviewList.slice(0, 6).map((lm) => (
                      <span
                        key={lm}
                        className="inline-flex items-center gap-0.5 rounded-md bg-[#16213e]/8 px-1.5 py-0.5 text-[10px] font-bold"
                      >
                        <MapPin className="h-2.5 w-2.5 text-[#e53935]" />
                        {lm}
                      </span>
                    ))}
                  </div>

                  {isPlayable && (
                    <div className="mt-2 text-[10px] font-black text-[#15803d]">
                      Landmarks Discovered: {discoveredCount} / {city.landmarks.length}
                    </div>
                  )}

                  <div className="mt-auto pt-3">
                    {isPlayable ? (
                      <button
                        type="button"
                        onClick={() => {
                          selectCity(city.id);
                          onCitySelected?.();
                          onClose();
                        }}
                        className={`arcade-btn flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#16213e] py-2 font-display text-sm font-black uppercase ${
                          isSelected ? "bg-[#2ecc71]" : "bg-[#ffd166]"
                        }`}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {isSelected ? "Selected · Explore Kolkata" : `Select ${city.name}`}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#16213e]/25 bg-gray-200 py-2 font-display text-xs font-black uppercase text-gray-600 cursor-not-allowed"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        In Development
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

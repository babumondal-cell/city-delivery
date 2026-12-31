"use client";

import React from "react";
import { CheckCircle2, MapPin, Navigation, Sparkles, X } from "lucide-react";
import { ALL_CITIES } from "@/data/cities/registry";
import { CityId } from "@/data/cities/types";
import { useGameStore } from "@/store/gameStore";

interface CitySelectionModalProps {
  open: boolean;
  onClose: () => void;
  onCitySelected?: (cityId: CityId) => void;
}

export function CitySelectionModal({ open, onClose, onCitySelected }: CitySelectionModalProps) {
  const selectedCityId = useGameStore((s) => s.selectedCityId);
  const discoveredLandmarks = useGameStore((s) => s.discoveredLandmarks);
  const playMode = useGameStore((s) => s.playMode);
  const selectCity = useGameStore((s) => s.selectCity);
  const setPlayMode = useGameStore((s) => s.setPlayMode);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#16213e]/70 p-2 sm:p-5 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Select Indian City"
        className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border-[4px] border-[#16213e] bg-[#fff8eb] text-[#16213e] arcade-shadow"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Polished Arcade Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-[#16213e]/15 bg-gradient-to-r from-[#ff9f1c]/35 via-[#ffd166]/30 to-[#38bdf8]/25 px-5 py-3.5">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#16213e] bg-[#2ecc71] px-3 py-0.5 text-[10px] font-black uppercase tracking-wider">
              <Navigation className="h-3 w-3" />
              All 7 Indian Cities Playable
            </div>
            <h2 className="font-display mt-0.5 text-2xl sm:text-3xl font-black uppercase tracking-tight">
              Choose Your City
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Mode Switcher: Delivery Race vs Free Ride */}
            <div className="flex items-center rounded-xl border-2 border-[#16213e] bg-white p-0.5 text-[11px] font-black uppercase">
              <button
                type="button"
                onClick={() => setPlayMode("race")}
                className={`rounded-lg px-2.5 py-1 transition-colors ${
                  playMode === "race" ? "bg-[#ff9f1c] text-[#16213e]" : "text-[#16213e]/65 hover:text-[#16213e]"
                }`}
              >
                Delivery Race
              </button>
              <button
                type="button"
                onClick={() => setPlayMode("free_ride")}
                className={`rounded-lg px-2.5 py-1 transition-colors ${
                  playMode === "free_ride" ? "bg-[#38bdf8] text-[#16213e]" : "text-[#16213e]/65 hover:text-[#16213e]"
                }`}
              >
                Free Ride
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close City Selector"
              className="arcade-btn flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#16213e] bg-white"
            >
              <X className="h-5 w-5 stroke-[2.6]" />
            </button>
          </div>
        </div>

        {/* High-Quality City Cards Grid */}
        <div className="grid flex-1 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 overflow-y-auto p-4 sm:p-5">
          {ALL_CITIES.map((city) => {
            const isSelected = selectedCityId === city.id;
            const discoveredCount = city.landmarks.filter((l) =>
              discoveredLandmarks.includes(l.id)
            ).length;

            return (
              <div
                key={city.id}
                onClick={() => {
                  selectCity(city.id);
                  onCitySelected?.(city.id);
                  onClose();
                }}
                className={`group flex cursor-pointer flex-col overflow-hidden rounded-2xl border-[3px] bg-white transition-all duration-150 ${
                  isSelected
                    ? "border-[#16213e] ring-4 ring-[#ff9f1c] shadow-xl -translate-y-0.5"
                    : "border-[#16213e]/80 hover:border-[#16213e] hover:-translate-y-1 hover:shadow-xl"
                }`}
              >
                {/* Actual High-Quality City Artwork Thumbnail */}
                <div className="relative h-32 w-full shrink-0 overflow-hidden border-b-[3px] border-[#16213e] bg-[#16213e]">
                  <img
                    src={city.thumbnailUrl}
                    alt={`${city.name}, ${city.state}`}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#16213e]/88 via-[#16213e]/15 to-[#16213e]/20" />

                  <span className="absolute left-2.5 top-2 inline-flex items-center gap-1 rounded-full border-2 border-[#16213e] bg-[#2ecc71] px-2 py-0.5 text-[9px] font-black uppercase text-[#16213e] shadow">
                    <Sparkles className="h-2.5 w-2.5" />
                    Playable
                  </span>

                  <div className="absolute bottom-2 left-3 right-3 text-[#fff8eb]">
                    <h3 className="font-display text-lg font-black uppercase leading-tight drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)]">
                      {city.name}
                    </h3>
                    <span className="block text-[10px] font-bold text-[#ffd166] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                      {city.state} · {city.tagline}
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-3 text-xs">
                  <p className="line-clamp-2 font-bold leading-snug text-[#16213e]/80">
                    {city.description}
                  </p>

                  {/* Traffic Difficulty Bar */}
                  <div className="mt-2.5 flex items-center justify-between text-[10px] font-black uppercase text-[#16213e]/75">
                    <span>Traffic</span>
                    <span className="flex items-center gap-1">
                      <span className="text-[9px] font-bold text-[#16213e]/60">{city.trafficLabel}</span>
                      <span className="flex gap-0.5">
                        {[1, 2, 3, 4, 5].map((pip) => (
                          <span
                            key={pip}
                            className={`h-2 w-2.5 rounded-sm border border-[#16213e] ${
                              pip <= city.trafficDifficulty ? "bg-[#ff5c4d]" : "bg-gray-200"
                            }`}
                          />
                        ))}
                      </span>
                    </span>
                  </div>

                  {/* Famous Landmarks Pills */}
                  <div className="mt-2 flex flex-wrap gap-1">
                    {city.landmarkPreviewList.slice(0, 5).map((lm) => (
                      <span
                        key={lm}
                        className="inline-flex items-center gap-0.5 rounded-md bg-[#16213e]/8 px-1.5 py-0.5 text-[9.5px] font-extrabold"
                      >
                        <MapPin className="h-2.5 w-2.5 text-[#e53935]" />
                        {lm}
                      </span>
                    ))}
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[10px] font-black text-[#15803d]">
                    <span>
                      Discovered: {discoveredCount}/{city.landmarks.length}
                    </span>
                    <span className="text-[#16213e]/55">
                      {city.segments.length} Roads
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      selectCity(city.id);
                      onCitySelected?.(city.id);
                      onClose();
                    }}
                    className={`arcade-btn mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#16213e] py-2 font-display text-xs font-black uppercase ${
                      isSelected ? "bg-[#2ecc71]" : "bg-[#ffd166] group-hover:bg-[#ff9f1c]"
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {isSelected ? `Playing ${city.name}` : `Ride ${city.name}`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

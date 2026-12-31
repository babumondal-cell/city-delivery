"use client";

import React, { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Flame, Megaphone, Octagon, Zap } from "lucide-react";
import { TouchInputState } from "@/systems/input/inputManager";

interface MobileControlsProps {
  onControl: (key: keyof TouchInputState, pressed: boolean) => void;
}

interface TouchBtnProps {
  label: string;
  controlKey: keyof TouchInputState;
  onControl: (key: keyof TouchInputState, pressed: boolean) => void;
  className: string;
  children: React.ReactNode;
}

/**
 * Isolated pointer-captured button so steering left/right, gas, brake, drift,
 * and horn all work simultaneously under multi-touch without cross-talk.
 */
function TouchBtn({ label, controlKey, onControl, className, children }: TouchBtnProps) {
  const [active, setActive] = useState(false);
  const pointerIdRef = useRef<number | null>(null);

  const handleDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (pointerIdRef.current !== null) return;
    pointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors in synthetic test environments
    }
    setActive(true);
    onControl(controlKey, true);
  };

  const handleRelease = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (pointerIdRef.current !== e.pointerId) return;
    pointerIdRef.current = null;
    setActive(false);
    onControl(controlKey, false);
  };

  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={handleDown}
      onPointerUp={handleRelease}
      onPointerCancel={handleRelease}
      onLostPointerCapture={() => {
        if (pointerIdRef.current !== null) {
          pointerIdRef.current = null;
          setActive(false);
          onControl(controlKey, false);
        }
      }}
      style={{ touchAction: "none" }}
      className={`${className} select-none flex flex-col items-center justify-center rounded-2xl border-[3px] border-[#16213e] font-display font-bold transition-transform duration-75 ${
        active ? "scale-95 brightness-110" : "scale-100"
      }`}
    >
      {children}
    </button>
  );
}

export function MobileControls({ onControl }: MobileControlsProps) {
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between p-3 sm:p-5"
      style={{ touchAction: "none" }}
    >
      {/* Left Thumb: Steering */}
      <div className="pointer-events-auto flex items-center gap-3">
        <TouchBtn
          label="Steer Left"
          controlKey="left"
          onControl={onControl}
          className="h-16 w-16 sm:h-20 sm:w-20 bg-[#fff8eb]/85 text-[#16213e] backdrop-blur-sm arcade-shadow"
        >
          <ChevronLeft className="h-9 w-9 sm:h-11 sm:w-11 stroke-[3]" />
        </TouchBtn>
        <TouchBtn
          label="Steer Right"
          controlKey="right"
          onControl={onControl}
          className="h-16 w-16 sm:h-20 sm:w-20 bg-[#fff8eb]/85 text-[#16213e] backdrop-blur-sm arcade-shadow"
        >
          <ChevronRight className="h-9 w-9 sm:h-11 sm:w-11 stroke-[3]" />
        </TouchBtn>
      </div>

      {/* Right Thumb: Drift, Action, Brake, Gas */}
      <div className="pointer-events-auto flex flex-col items-end gap-2.5">
        <div className="flex items-center gap-2.5">
          <TouchBtn
            label="Horn Action"
            controlKey="action"
            onControl={onControl}
            className="h-12 w-12 sm:h-14 sm:w-14 bg-[#ffd166]/90 text-[#16213e] arcade-shadow"
          >
            <Megaphone className="h-5 w-5 sm:h-6 sm:w-6 stroke-[2.5]" />
            <span className="text-[9px] leading-none uppercase mt-0.5">Horn</span>
          </TouchBtn>
          <TouchBtn
            label="Drift"
            controlKey="drift"
            onControl={onControl}
            className="h-12 w-16 sm:h-14 sm:w-20 bg-[#00b4d8]/90 text-[#fff8eb] arcade-shadow"
          >
            <Flame className="h-5 w-5 stroke-[2.5]" />
            <span className="text-[10px] leading-none uppercase tracking-wide mt-0.5">Drift</span>
          </TouchBtn>
        </div>

        <div className="flex items-center gap-3">
          <TouchBtn
            label="Brake or Reverse"
            controlKey="brake"
            onControl={onControl}
            className="h-16 w-16 sm:h-18 sm:w-18 bg-[#e53935]/90 text-[#fff8eb] arcade-shadow"
          >
            <Octagon className="h-6 w-6 stroke-[2.5]" />
            <span className="text-[10px] leading-none uppercase tracking-wide mt-1">Brake</span>
          </TouchBtn>
          <TouchBtn
            label="Accelerate"
            controlKey="throttle"
            onControl={onControl}
            className="h-20 w-20 sm:h-22 sm:w-22 bg-[#2ecc71]/95 text-[#16213e] arcade-shadow"
          >
            <Zap className="h-8 w-8 stroke-[2.8]" />
            <span className="text-[11px] leading-none uppercase tracking-wide mt-1">Gas</span>
          </TouchBtn>
        </div>
      </div>
    </div>
  );
}

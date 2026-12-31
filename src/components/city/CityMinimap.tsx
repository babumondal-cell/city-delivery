"use client";

import React, { useEffect, useRef, useState } from "react";
import { Compass, Minus, Plus } from "lucide-react";
import { HOOGHLY_RIVER, KOLKATA_SPEC } from "@/data/cities/kolkata";
import { CityLandmark } from "@/data/cities/types";

export interface MinimapFrameData {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  traffic: Array<{ x: number; z: number }>;
  rivals: Array<{ x: number; z: number; color: string }>;
  parcelX: number;
  parcelZ: number;
  goalX: number;
  goalZ: number;
  holdingParcel: boolean;
  routePoints: Array<{ x: number; z: number }>;
  discoveredIds: string[];
  waypointId: string | null;
}

interface CityMinimapProps {
  dataRef: React.MutableRefObject<MinimapFrameData>;
  onSelectDestination: (landmark: CityLandmark | null) => void;
}

/**
 * High-performance canvas minimap with zoom controls, live traffic/AI dots,
 * Hooghly River & bridges, landmark pins, active route GPS line & destination picker.
 */
export function CityMinimap({ dataRef, onSelectDestination }: CityMinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoom, setZoom] = useState(0.56); // px per meter
  const [destOpen, setDestOpen] = useState(false);

  useEffect(() => {
    let raf = 0;
    const render = () => {
      raf = requestAnimationFrame(render);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const size = 168;
      if (canvas.width !== size || canvas.height !== size) {
        canvas.width = size;
        canvas.height = size;
      }

      const d = dataRef.current;
      const cx = size * 0.5;
      const cy = size * 0.5;

      // World -> Canvas mapping aligned to right-handed +Z forward (+X is left, -X is right)
      const toSX = (wx: number) => cx - (wx - d.playerX) * zoom;
      const toSY = (wz: number) => cy - (wz - d.playerZ) * zoom;

      // Background turf
      ctx.fillStyle = "#5f9d57";
      ctx.fillRect(0, 0, size, size);

      // Hooghly River (x ∈ [minX, maxX] -> inverted X left edge is maxX!)
      ctx.fillStyle = "#2b82a1";
      ctx.fillRect(toSX(HOOGHLY_RIVER.maxX), 0, HOOGHLY_RIVER.width * zoom, size);

      // Roads from KOLKATA_SPEC
      const nodeMap = new Map(KOLKATA_SPEC.nodes.map((n) => [n.id, n]));
      ctx.lineCap = "round";
      KOLKATA_SPEC.segments.forEach((seg) => {
        const a = nodeMap.get(seg.from);
        const b = nodeMap.get(seg.to);
        if (!a || !b) return;
        ctx.strokeStyle = seg.isBridge ? "#cbd5e1" : "#374151";
        ctx.lineWidth = Math.max(4, seg.width * zoom * 0.65);
        ctx.beginPath();
        ctx.moveTo(toSX(a.x), toSY(a.z));
        ctx.lineTo(toSX(b.x), toSY(b.z));
        ctx.stroke();
      });

      // Active GPS route path
      if (d.routePoints.length > 1) {
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 3;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(toSX(d.routePoints[0].x), toSY(d.routePoints[0].z));
        for (let i = 1; i < d.routePoints.length; i++) {
          ctx.lineTo(toSX(d.routePoints[i].x), toSY(d.routePoints[i].z));
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Landmark pins
      KOLKATA_SPEC.landmarks.forEach((lm) => {
        const sx = toSX(lm.x);
        const sy = toSY(lm.z);
        if (sx < -8 || sx > size + 8 || sy < -8 || sy > size + 8) return;
        const found = d.discoveredIds.includes(lm.id);
        ctx.fillStyle = d.waypointId === lm.id ? "#38bdf8" : found ? "#facc15" : "#fff8eb";
        ctx.strokeStyle = "#16213e";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sx, sy, d.waypointId === lm.id ? 4.5 : 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // Normal AI traffic dots
      ctx.fillStyle = "rgba(254, 240, 138, 0.8)";
      for (let i = 0; i < d.traffic.length; i++) {
        const t = d.traffic[i];
        ctx.fillRect(toSX(t.x) - 1.2, toSY(t.z) - 1.2, 2.4, 2.4);
      }

      // Competitive AI riders
      d.rivals.forEach((r) => {
        ctx.fillStyle = r.color;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(toSX(r.x), toSY(r.z), 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // Active parcel / destination target marker
      const gx = toSX(d.goalX);
      const gy = toSY(d.goalZ);
      ctx.fillStyle = d.holdingParcel ? "#22c55e" : "#ff9f1c";
      ctx.strokeStyle = "#16213e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(
        Math.max(8, Math.min(size - 8, gx)),
        Math.max(8, Math.min(size - 8, gy)),
        5.5,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.stroke();

      // Player heading arrow at center (+yaw turns left = counter-clockwise on canvas!)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-d.playerYaw);
      ctx.fillStyle = "#ef4444";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(6, 6);
      ctx.lineTo(0, 3);
      ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [dataRef, zoom]);

  return (
    <div className="pointer-events-auto relative flex flex-col items-start gap-1">
      <div className="relative overflow-hidden rounded-2xl border-[3px] border-[#16213e] bg-[#16213e] arcade-shadow">
        <canvas ref={canvasRef} className="block h-[132px] w-[132px] sm:h-[168px] sm:w-[168px]" />
        <span className="pointer-events-none absolute left-1.5 top-1 rounded bg-[#16213e]/80 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-[#ffd166]">
          Kolkata
        </span>

        {/* Zoom controls */}
        <div className="absolute right-1.5 top-1.5 flex flex-col gap-1">
          <button
            type="button"
            aria-label="Zoom minimap in"
            onClick={() => setZoom((z) => Math.min(1.2, z + 0.16))}
            className="flex h-5 w-5 items-center justify-center rounded border border-[#16213e] bg-[#fff8eb]/92 text-[#16213e]"
          >
            <Plus className="h-3 w-3 stroke-[3]" />
          </button>
          <button
            type="button"
            aria-label="Zoom minimap out"
            onClick={() => setZoom((z) => Math.max(0.26, z - 0.16))}
            className="flex h-5 w-5 items-center justify-center rounded border border-[#16213e] bg-[#fff8eb]/92 text-[#16213e]"
          >
            <Minus className="h-3 w-3 stroke-[3]" />
          </button>
        </div>

        {/* Route destination picker button */}
        <button
          type="button"
          onClick={() => setDestOpen((v) => !v)}
          className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-center gap-1 rounded-lg border border-[#16213e] bg-[#fff8eb]/92 py-0.5 text-[9px] font-black uppercase text-[#16213e]"
        >
          <Compass className="h-3 w-3 text-[#2563eb]" />
          Set GPS Destination
        </button>
      </div>

      {destOpen && (
        <div className="absolute bottom-[142px] sm:bottom-[178px] left-0 z-30 w-48 rounded-2xl border-[2.5px] border-[#16213e] bg-[#fff8eb] p-2 text-[11px] arcade-shadow">
          <div className="mb-1 px-1 text-[9px] font-black uppercase tracking-wider text-[#16213e]/65">
            Route to Landmark
          </div>
          <div className="max-h-44 overflow-y-auto space-y-0.5">
            <button
              type="button"
              onClick={() => {
                onSelectDestination(null);
                setDestOpen(false);
              }}
              className="w-full rounded-lg px-2 py-1 text-left font-bold hover:bg-[#ffd166]/45"
            >
              Auto: Active Parcel
            </button>
            {KOLKATA_SPEC.landmarks.map((lm) => (
              <button
                key={lm.id}
                type="button"
                onClick={() => {
                  onSelectDestination(lm);
                  setDestOpen(false);
                }}
                className="w-full truncate rounded-lg px-2 py-1 text-left font-extrabold hover:bg-[#ffd166]/45"
              >
                {lm.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

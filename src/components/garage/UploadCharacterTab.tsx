"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Image as ImageIcon,
  Info,
  Trash2,
  Upload,
} from "lucide-react";
import {
  clearCustomModel,
  clearCustomPortrait,
  saveCustomModel,
  saveCustomPortrait,
} from "@/utils/assetStorage";
import {
  parseAndInspectModel,
  validateImageFile,
} from "@/utils/uploadValidator";
import { useGameStore } from "@/store/gameStore";

interface UploadCharacterTabProps {
  onSelectCustomSlot: () => void;
  onRequestModelPreview: (enabled: boolean) => void;
}

export function UploadCharacterTab({
  onSelectCustomSlot,
  onRequestModelPreview,
}: UploadCharacterTabProps) {
  const customPortraitMeta = useGameStore((s) => s.customPortraitMeta);
  const customPortraitUrl = useGameStore((s) => s.customPortraitUrl);
  const customModelMeta = useGameStore((s) => s.customModelMeta);
  const useCustomModelInRace = useGameStore((s) => s.useCustomModelInRace);
  const setCustomPortrait = useGameStore((s) => s.setCustomPortrait);
  const setCustomModel = useGameStore((s) => s.setCustomModel);
  const setUseCustomModelInRace = useGameStore((s) => s.setUseCustomModelInRace);

  // Image crop state
  const [consentChecked, setConsentChecked] = useState(false);
  const [rawImageObj, setRawImageObj] = useState<HTMLImageElement | null>(null);
  const [rawImageMeta, setRawImageMeta] = useState<{ name: string; mime: string } | null>(null);
  const [cropZoom, setCropZoom] = useState(1.2);
  const [cropX, setCropX] = useState(0);
  const [cropY, setCropY] = useState(0);
  const [imgProgress, setImgProgress] = useState(0);
  const [imgError, setImgError] = useState<string | null>(null);
  const cropCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Model upload state
  const [modelProgress, setModelProgress] = useState(0);
  const [modelError, setModelError] = useState<string | null>(null);
  const [isInspecting, setIsInspecting] = useState(false);

  // Redraw interactive circular crop preview
  useEffect(() => {
    const canvas = cropCanvasRef.current;
    if (!canvas || !rawImageObj) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const size = 256;
    canvas.width = size;
    canvas.height = size;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = "#16213e";
    ctx.fillRect(0, 0, size, size);

    const baseScale = Math.max(size / rawImageObj.width, size / rawImageObj.height);
    const scale = baseScale * cropZoom;
    const dw = rawImageObj.width * scale;
    const dh = rawImageObj.height * scale;
    const dx = (size - dw) * 0.5 + cropX;
    const dy = (size - dh) * 0.5 + cropY;
    ctx.drawImage(rawImageObj, dx, dy, dw, dh);
  }, [rawImageObj, cropZoom, cropX, cropY]);

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImgError(null);
    setImgProgress(20);

    const check = await validateImageFile(file);
    if (!check.ok) {
      setImgError(check.error);
      setImgProgress(0);
      return;
    }

    setImgProgress(60);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setRawImageObj(img);
      setRawImageMeta({ name: check.safeName, mime: check.mimeType });
      setCropZoom(1.1);
      setCropX(0);
      setCropY(0);
      setImgProgress(100);
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      setImgError("Could not decode image file. It may be corrupted.");
      setImgProgress(0);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const handleSaveCroppedPortrait = async () => {
    const canvas = cropCanvasRef.current;
    if (!canvas || !rawImageMeta) return;
    if (!consentChecked) {
      setImgError("Please confirm you have permission to use this image and it contains appropriate content.");
      return;
    }
    setImgError(null);
    setImgProgress(45);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/webp", 0.9)
    );
    if (!blob) {
      setImgError("Failed to export cropped portrait.");
      return;
    }

    await saveCustomPortrait(blob, rawImageMeta.name, "image/webp");
    const url = URL.createObjectURL(blob);
    setCustomPortrait(
      { filename: rawImageMeta.name, mimeType: "image/webp", updatedAt: Date.now() },
      url
    );
    onSelectCustomSlot();
    setRawImageObj(null);
    setRawImageMeta(null);
    setImgProgress(100);
  };

  const handleRemovePortrait = async () => {
    await clearCustomPortrait();
    setCustomPortrait(null, null);
    setRawImageObj(null);
    setImgProgress(0);
  };

  const handleModelPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!consentChecked) {
      setModelError("Please confirm you own or have permission for uploaded likenesses/models below.");
      return;
    }
    setModelError(null);
    setIsInspecting(true);
    setModelProgress(25);

    try {
      const buffer = await file.arrayBuffer();
      setModelProgress(55);
      const parsed = await parseAndInspectModel(buffer, file.name);
      setModelProgress(85);
      await saveCustomModel(buffer, parsed.report.filename, parsed.report.ext);
      parsed.dispose();

      setCustomModel({
        filename: parsed.report.filename,
        ext: parsed.report.ext,
        sizeBytes: parsed.report.sizeBytes,
        report: parsed.report,
        updatedAt: Date.now(),
      });
      onSelectCustomSlot();
      onRequestModelPreview(true);
      setModelProgress(100);
    } catch (err) {
      setModelError(err instanceof Error ? err.message : "Failed to inspect 3D model.");
      setModelProgress(0);
    } finally {
      setIsInspecting(false);
    }
  };

  const handleRemoveModel = async () => {
    await clearCustomModel();
    setCustomModel(null);
    onRequestModelPreview(false);
    setModelProgress(0);
  };

  return (
    <div className="space-y-4">
      {/* Content permission / moderation acknowledgment */}
      <label className="flex items-start gap-2 rounded-2xl border-2 border-[#16213e]/25 bg-[#ffd166]/35 p-2.5 text-[11px] font-bold leading-snug cursor-pointer">
        <input
          type="checkbox"
          checked={consentChecked}
          onChange={(e) => setConsentChecked(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-[#16213e]"
        />
        <span>
          I confirm I have permission to use any uploaded likeness/asset, and it is appropriate for
          all audiences (stored locally in IndexedDB only — never sent to third-party servers).
        </span>
      </label>

      {/* --- A. Personal Photo Portrait Upload --- */}
      <section className="rounded-2xl border-2 border-[#16213e]/20 bg-white/85 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 font-display text-sm font-black uppercase">
            <ImageIcon className="h-4 w-4 text-[#ff9f1c]" />
            A. Personal Photo Portrait
          </h3>
          <span className="rounded bg-[#16213e]/10 px-1.5 py-0.5 text-[10px] font-bold">
            JPG / PNG / WebP · Max 5 MB
          </span>
        </div>

        <p className="flex items-start gap-1.5 rounded-xl bg-[#dbeafe] p-2 text-[10px] font-bold text-[#1e3a8a]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Your photo updates your <strong>Custom Profile Portrait</strong>. Generating a full
            rigged 3D character from a flat photo requires an external image-to-3D service — a flat
            image is never presented as an animated 3D model.
          </span>
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <label className="arcade-btn inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#16213e] bg-[#ffd166] px-3 py-1.5 text-xs font-black uppercase">
            <Upload className="h-3.5 w-3.5" />
            {customPortraitUrl ? "Replace Photo" : "Choose Photo"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleImagePick}
              className="hidden"
            />
          </label>
          {customPortraitUrl && (
            <button
              type="button"
              onClick={handleRemovePortrait}
              className="arcade-btn inline-flex items-center gap-1 rounded-xl border-2 border-[#16213e] bg-white px-2.5 py-1.5 text-xs font-black text-[#e53935]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove
            </button>
          )}
        </div>

        {imgProgress > 0 && imgProgress < 100 && (
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#16213e]/15">
            <div className="h-full bg-[#2ecc71] transition-all" style={{ width: `${imgProgress}%` }} />
          </div>
        )}
        {imgError && <p className="text-[11px] font-extrabold text-[#e53935]">{imgError}</p>}

        {/* Crop & Reposition Tool */}
        {rawImageObj && (
          <div className="flex flex-col sm:flex-row items-center gap-3 rounded-xl border-2 border-[#16213e]/15 bg-[#fff8eb] p-2.5">
            <canvas
              ref={cropCanvasRef}
              className="h-28 w-28 shrink-0 rounded-2xl border-2 border-[#16213e]"
            />
            <div className="w-full space-y-1.5 text-[11px] font-bold">
              <label className="flex items-center gap-2">
                <span className="w-12">Zoom</span>
                <input
                  type="range"
                  min={1}
                  max={2.6}
                  step={0.05}
                  value={cropZoom}
                  onChange={(e) => setCropZoom(Number(e.target.value))}
                  className="arcade-range flex-1"
                />
              </label>
              <label className="flex items-center gap-2">
                <span className="w-12">Pan X</span>
                <input
                  type="range"
                  min={-90}
                  max={90}
                  step={1}
                  value={cropX}
                  onChange={(e) => setCropX(Number(e.target.value))}
                  className="arcade-range flex-1"
                />
              </label>
              <label className="flex items-center gap-2">
                <span className="w-12">Pan Y</span>
                <input
                  type="range"
                  min={-90}
                  max={90}
                  step={1}
                  value={cropY}
                  onChange={(e) => setCropY(Number(e.target.value))}
                  className="arcade-range flex-1"
                />
              </label>
              <button
                type="button"
                onClick={handleSaveCroppedPortrait}
                className="arcade-btn mt-1 rounded-xl border-2 border-[#16213e] bg-[#2ecc71] px-3 py-1 text-xs font-black uppercase"
              >
                Save Portrait
              </button>
            </div>
          </div>
        )}

        {customPortraitUrl && !rawImageObj && customPortraitMeta && (
          <div className="flex items-center gap-2.5 text-xs font-bold">
            <img
              src={customPortraitUrl}
              alt="Custom uploaded portrait"
              className="h-12 w-12 rounded-xl border-2 border-[#16213e] object-cover"
            />
            <div>
              <div className="font-black text-[#16213e]">Saved: {customPortraitMeta.filename}</div>
              <div className="text-[11px] text-[#2ecc71] font-extrabold">Active on Custom Rider slot</div>
            </div>
          </div>
        )}
      </section>

      {/* --- B. 3D Character Model Upload (.GLB / .GLTF) --- */}
      <section className="rounded-2xl border-2 border-[#16213e]/20 bg-white/85 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 font-display text-sm font-black uppercase">
            <Box className="h-4 w-4 text-[#3a86ff]" />
            B. Upload 3D Model (.GLB / .GLTF)
          </h3>
          <span className="rounded bg-[#16213e]/10 px-1.5 py-0.5 text-[10px] font-bold">
            Max 15 MB · Local Check
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="arcade-btn inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#16213e] bg-[#3a86ff] px-3 py-1.5 text-xs font-black uppercase text-white">
            <Upload className="h-3.5 w-3.5" />
            {isInspecting ? "Inspecting..." : customModelMeta ? "Replace 3D Model" : "Upload GLB / GLTF"}
            <input
              type="file"
              accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
              onChange={handleModelPick}
              className="hidden"
            />
          </label>

          {customModelMeta && (
            <button
              type="button"
              onClick={handleRemoveModel}
              className="arcade-btn inline-flex items-center gap-1 rounded-xl border-2 border-[#16213e] bg-white px-2.5 py-1.5 text-xs font-black text-[#e53935]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          )}
        </div>

        {modelProgress > 0 && modelProgress < 100 && (
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#16213e]/15">
            <div className="h-full bg-[#3a86ff] transition-all" style={{ width: `${modelProgress}%` }} />
          </div>
        )}
        {modelError && <p className="text-[11px] font-extrabold text-[#e53935]">{modelError}</p>}

        {customModelMeta && (
          <div className="space-y-2 rounded-xl border-2 border-[#16213e]/20 bg-[#fff8eb] p-3 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-black">{customModelMeta.filename}</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black uppercase border border-[#16213e] ${
                  customModelMeta.report.compatStatus === "compatible"
                    ? "bg-[#2ecc71] text-[#16213e]"
                    : customModelMeta.report.compatStatus === "partial"
                    ? "bg-[#ffd166] text-[#16213e]"
                    : "bg-[#ff5c4d] text-white"
                }`}
              >
                {customModelMeta.report.compatStatus === "compatible" ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : (
                  <AlertTriangle className="h-3 w-3" />
                )}
                {customModelMeta.report.compatStatus}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 font-bold text-[#16213e]/85">
              <div className="rounded bg-white p-1.5">
                Dims: {customModelMeta.report.width.toFixed(1)}×{customModelMeta.report.height.toFixed(1)}×
                {customModelMeta.report.depth.toFixed(1)}m
              </div>
              <div className="rounded bg-white p-1.5">
                Tris: {customModelMeta.report.triangleCount.toLocaleString()}
              </div>
              <div className="rounded bg-white p-1.5">
                Bones: {customModelMeta.report.boneCount} · Tex: {customModelMeta.report.textureCount}
              </div>
            </div>

            {customModelMeta.report.warnings.map((w, i) => (
              <p key={i} className="font-bold text-[#b45309]">
                • {w}
              </p>
            ))}

            <label className="flex items-center gap-2 pt-1 font-black cursor-pointer">
              <input
                type="checkbox"
                checked={useCustomModelInRace}
                onChange={(e) => {
                  setUseCustomModelInRace(e.target.checked);
                  onRequestModelPreview(e.target.checked);
                  if (e.target.checked) onSelectCustomSlot();
                }}
                className="h-4 w-4 accent-[#16213e]"
              />
              Equip this 3D model on the scooter during races
            </label>
          </div>
        )}
      </section>
    </div>
  );
}

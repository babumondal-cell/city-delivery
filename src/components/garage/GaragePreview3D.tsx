"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import {
  AnimationPreviewState,
  CHARACTER_MAP,
  CharacterCustomization,
  CharacterId,
  SCOOTER_MODEL_MAP,
} from "@/data/characters";
import { DEFAULT_SCOOTER_PALETTE } from "@/data/scooterConfig";
import { createProceduralTextures } from "@/components/environment/proceduralTextures";
import { buildScooterRig, ScooterRig } from "@/components/player/scooterModel";
import { buildCharacterRig, RiderRig } from "@/components/player/riderModel";
import { loadCustomModel } from "@/utils/assetStorage";
import { LoadedCustomModel, parseAndInspectModel } from "@/utils/uploadValidator";
import { ResourceTracker } from "@/utils/textures";

interface GaragePreview3DProps {
  characterId: CharacterId;
  customization: CharacterCustomization;
  animationState: AnimationPreviewState;
  showScooter: boolean;
  /** Preview raw uploaded GLB/GLTF model if available */
  previewUploadedModel: boolean;
  modelRevision: number;
}

/**
 * Interactive 3D showroom turntable inside the Garage modal.
 * Supports drag-to-rotate, wheel zoom, standing vs scooter preview, all 11 animations,
 * and live preview of user-uploaded .GLB / .GLTF models.
 */
export function GaragePreview3D({
  characterId,
  customization,
  animationState,
  showScooter,
  previewUploadedModel,
  modelRevision,
}: GaragePreview3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({
    animationState,
    showScooter,
    yaw: 0.55,
    pitch: 0.14,
    distance: 4.3,
    autoSpin: true,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    stateRef.current.animationState = animationState;
    stateRef.current.showScooter = showScooter;
  }, [animationState, showScooter]);

  const rebuildFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const sceneTracker = new ResourceTracker();
    let riderTracker = new ResourceTracker();
    let customModelRef: LoadedCustomModel | null = null;
    let loadToken = 0;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.cursor = "grab";
    renderer.domElement.style.touchAction = "none";
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, Math.max(1, el.clientWidth) / Math.max(1, el.clientHeight), 0.1, 40);

    // Warm sunlit studio lighting
    scene.add(new THREE.HemisphereLight("#c8ecff", "#e8c49a", 1.35));
    const key = new THREE.DirectionalLight("#fff7e2", 2.0);
    key.position.set(4, 7, 5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    scene.add(key);
    const rim = new THREE.DirectionalLight("#7bdff2", 0.85);
    rim.position.set(-4, 3, -5);
    scene.add(rim);

    // Circular showroom podium
    const podium = new THREE.Mesh(
      sceneTracker.trackGeometry(new THREE.CylinderGeometry(1.75, 1.9, 0.22, 36)),
      sceneTracker.trackMaterial(new THREE.MeshStandardMaterial({ color: "#fff4df", roughness: 0.55 }))
    );
    podium.position.y = -0.11;
    podium.receiveShadow = true;
    scene.add(podium);

    const ring = new THREE.Mesh(
      sceneTracker.trackGeometry(new THREE.TorusGeometry(1.76, 0.05, 10, 48)),
      sceneTracker.trackMaterial(new THREE.MeshStandardMaterial({ color: "#ff9f1c", roughness: 0.35 }))
    );
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = 0.01;
    scene.add(ring);

    const turntable = new THREE.Group();
    scene.add(turntable);

    const textures = createProceduralTextures(sceneTracker);
    const scooter: ScooterRig = buildScooterRig(DEFAULT_SCOOTER_PALETTE, textures, sceneTracker);
    turntable.add(scooter.root);

    const standMount = new THREE.Group();
    standMount.position.set(0, 0.775, 0);
    turntable.add(standMount);

    let activeRider: RiderRig | null = null;

    const clearActors = () => {
      while (scooter.riderMount.children.length > 0) {
        scooter.riderMount.remove(scooter.riderMount.children[0]);
      }
      while (standMount.children.length > 0) {
        standMount.remove(standMount.children[0]);
      }
      activeRider = null;
      riderTracker.dispose();
      riderTracker = new ResourceTracker();
      if (customModelRef) {
        customModelRef.dispose();
        customModelRef = null;
      }
    };

    const rebuild = () => {
      const myToken = ++loadToken;
      clearActors();

      const spec = CHARACTER_MAP[latestPropsRef.current.characterId] ?? CHARACTER_MAP.raju_rush;
      const custom = latestPropsRef.current.customization;
      const sModel = SCOOTER_MODEL_MAP[custom.scooterModelId] ?? SCOOTER_MODEL_MAP.city_classic;

      scooter.setColors(custom.scooterColor, sModel.accentCream, sModel.boxAccent);
      scooter.root.visible = latestPropsRef.current.showScooter;

      const mount = latestPropsRef.current.showScooter ? scooter.riderMount : standMount;

      if (latestPropsRef.current.previewUploadedModel && spec.id === "custom_user") {
        void (async () => {
          const rec = await loadCustomModel();
          if (!rec || myToken !== loadToken) return;
          try {
            const parsed = await parseAndInspectModel(rec.buffer, rec.filename);
            if (myToken !== loadToken) {
              parsed.dispose();
              return;
            }
            clearActors();
            customModelRef = parsed;
            const sc = parsed.report.recommendedScale * (latestPropsRef.current.showScooter ? 0.92 : 1.05);
            parsed.scene.scale.setScalar(sc);
            parsed.scene.position.set(
              0,
              latestPropsRef.current.showScooter ? -0.5 : -0.62,
              0
            );
            mount.add(parsed.scene);
          } catch {
            // Leave fallback rig
          }
        })();
        return;
      }

      activeRider = buildCharacterRig(spec, custom, riderTracker);
      mount.add(activeRider.root);
    };

    rebuildFnRef.current = rebuild;
    rebuild();

    // Pointer drag & wheel zoom
    const onDown = (e: PointerEvent) => {
      stateRef.current.dragging = true;
      stateRef.current.autoSpin = false;
      stateRef.current.lastX = e.clientX;
      stateRef.current.lastY = e.clientY;
      renderer.domElement.style.cursor = "grabbing";
    };
    const onMove = (e: PointerEvent) => {
      if (!stateRef.current.dragging) return;
      const dx = e.clientX - stateRef.current.lastX;
      const dy = e.clientY - stateRef.current.lastY;
      stateRef.current.lastX = e.clientX;
      stateRef.current.lastY = e.clientY;
      stateRef.current.yaw += dx * 0.011;
      stateRef.current.pitch = Math.max(-0.15, Math.min(0.65, stateRef.current.pitch + dy * 0.008));
    };
    const onUp = () => {
      stateRef.current.dragging = false;
      renderer.domElement.style.cursor = "grab";
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      stateRef.current.distance = Math.max(2.4, Math.min(7.2, stateRef.current.distance + Math.sign(e.deltaY) * 0.3));
    };

    renderer.domElement.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    renderer.domElement.addEventListener("wheel", onWheel, { passive: false });

    const resizeObs = new ResizeObserver(() => {
      const w = Math.max(1, el.clientWidth);
      const h = Math.max(1, el.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObs.observe(el);
    renderer.setSize(Math.max(1, el.clientWidth), Math.max(1, el.clientHeight), false);

    const gripLWorld = new THREE.Vector3();
    const gripRWorld = new THREE.Vector3();
    const gripLLocal = new THREE.Vector3();
    const gripRLocal = new THREE.Vector3();

    let raf = 0;
    const start = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const t = (now - start) / 1000;
      const st = stateRef.current;

      if (st.autoSpin && !st.dragging) {
        st.yaw += 0.0038;
      }

      turntable.rotation.y = st.yaw;
      const focusY = st.showScooter ? 0.92 : 0.85;
      const dist = st.distance;
      camera.position.set(0, focusY + dist * Math.sin(st.pitch) + 0.35, dist * Math.cos(st.pitch));
      camera.lookAt(0, focusY, 0);

      const anim = st.animationState;
      scooter.root.visible = st.showScooter;

      // Subtle animated scooter lean / wheel spin for dynamic previews
      const steer =
        anim === "steering"
          ? Math.sin(t * 2.4) * 0.42
          : anim === "turning"
          ? Math.sin(t * 2.5) * 0.38
          : anim === "drifting"
          ? 0.44
          : 0;
      scooter.steerPivot.rotation.y = steer;

      const rolling = anim === "acceleration" || anim === "steering" || anim === "turning" || anim === "drifting";
      if (rolling) {
        scooter.frontWheelSpin.rotation.x += 0.16;
        scooter.rearWheelSpin.rotation.x += 0.16;
      }
      scooter.bodyPivot.rotation.set(
        anim === "acceleration" ? -0.06 : anim === "braking" ? 0.09 : 0,
        0,
        anim === "drifting" ? -0.26 : -steer * 0.35
      );
      scooter.bodyPivot.position.y = anim === "falling" ? Math.sin(t * 9) * 0.05 : 0;

      scooter.bodyPivot.updateMatrixWorld(true);
      scooter.leftGripAnchor.getWorldPosition(gripLWorld);
      scooter.rightGripAnchor.getWorldPosition(gripRWorld);
      gripLLocal.copy(gripLWorld);
      gripRLocal.copy(gripRWorld);
      scooter.bodyPivot.worldToLocal(gripLLocal);
      scooter.bodyPivot.worldToLocal(gripRLocal);

      activeRider?.updatePose({
        steerRatio: steer / 0.56,
        speedRatio: rolling ? 0.8 : 0,
        isDrifting: anim === "drifting",
        accelInput: anim === "acceleration" ? 1 : 0,
        brakeInput: anim === "braking",
        bumpOffset: 0,
        time: t,
        actionTimer: 0,
        leftGripInBody: gripLLocal,
        rightGripInBody: gripRLocal,
        previewState: anim,
        standingMode: !st.showScooter,
      });

      if (customModelRef && !st.showScooter) {
        customModelRef.scene.rotation.y = anim === "victory" ? Math.sin(t * 3) * 0.35 : 0;
        customModelRef.scene.position.y = -0.62 + (anim === "victory" ? Math.abs(Math.sin(t * 6)) * 0.1 : 0);
      }

      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      resizeObs.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      renderer.domElement.removeEventListener("wheel", onWheel);
      clearActors();
      sceneTracker.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement);
      }
      rebuildFnRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const latestPropsRef = useRef({
    characterId,
    customization,
    showScooter,
    previewUploadedModel,
    modelRevision,
  });

  useEffect(() => {
    latestPropsRef.current = {
      characterId,
      customization,
      showScooter,
      previewUploadedModel,
      modelRevision,
    };
    rebuildFnRef.current?.();
  }, [characterId, customization, showScooter, previewUploadedModel, modelRevision]);

  return (
    <div
      ref={hostRef}
      className="relative h-full w-full min-h-[240px] rounded-2xl border-[3px] border-[#16213e] bg-gradient-to-b from-[#6bc5ff] via-[#b8e4ff] to-[#ffe7c2] overflow-hidden"
      aria-label="3D Character Preview Turntable"
    />
  );
}

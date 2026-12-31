import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_MODEL_BYTES = 15 * 1024 * 1024; // 15 MB

export type ModelCompatStatus = "compatible" | "partial" | "unrigged";

export interface ModelInspectionReport {
  filename: string;
  ext: "glb" | "gltf";
  sizeBytes: number;
  width: number;
  height: number;
  depth: number;
  meshCount: number;
  triangleCount: number;
  materialCount: number;
  textureCount: number;
  boneCount: number;
  detectedBones: string[];
  matchedHumanoidSlots: string[];
  missingHumanoidSlots: string[];
  compatStatus: ModelCompatStatus;
  recommendedScale: number;
  warnings: string[];
}

export interface LoadedCustomModel {
  scene: THREE.Group;
  report: ModelInspectionReport;
  dispose: () => void;
}

/** Strips directory traversal & unsafe characters for safe display/storage. */
export function sanitizeFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "upload";
  return base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80) || "upload";
}

/** Validates actual image magic bytes + MIME + size limit (does not trust extension alone). */
export async function validateImageFile(
  file: File
): Promise<{ ok: true; mimeType: string; safeName: string } | { ok: false; error: string }> {
  const safeName = sanitizeFilename(file.name);
  if (file.size === 0) return { ok: false, error: "File is empty." };
  if (file.size > MAX_IMAGE_BYTES) {
    return { ok: false, error: `Image is too large (${(file.size / 1048576).toFixed(1)} MB). Max size is 5 MB.` };
  }

  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const isJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  const isPng =
    header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47;
  const isWebp =
    header[0] === 0x52 &&
    header[1] === 0x49 &&
    header[2] === 0x46 &&
    header[3] === 0x46 &&
    header[8] === 0x57 &&
    header[9] === 0x45 &&
    header[10] === 0x42 &&
    header[11] === 0x50;

  if (!isJpeg && !isPng && !isWebp) {
    return { ok: false, error: "Invalid image format. Only real JPG, JPEG, PNG, or WebP files are allowed." };
  }

  const mimeType = isJpeg ? "image/jpeg" : isPng ? "image/png" : "image/webp";
  return { ok: true, mimeType, safeName };
}

/**
 * Validates GLB binary header (`glTF`) or JSON `.gltf` file structure,
 * blocking external http/https resource references for security.
 */
export function validateModelBuffer(
  buffer: ArrayBuffer,
  rawName: string
): { ok: true; ext: "glb" | "gltf"; safeName: string } | { ok: false; error: string } {
  const safeName = sanitizeFilename(rawName);
  const lower = safeName.toLowerCase();
  if (buffer.byteLength === 0) return { ok: false, error: "Model file is empty." };
  if (buffer.byteLength > MAX_MODEL_BYTES) {
    return {
      ok: false,
      error: `Model exceeds 15 MB limit (${(buffer.byteLength / 1048576).toFixed(1)} MB). Please compress textures or decimate geometry.`,
    };
  }

  if (lower.endsWith(".glb")) {
    if (buffer.byteLength < 12) return { ok: false, error: "Malformed GLB file (header too short)." };
    const magic = new DataView(buffer).getUint32(0, true);
    // ASCII "glTF" little-endian = 0x46546C67
    if (magic !== 0x46546c67) {
      return { ok: false, error: "Invalid GLB file signature (corrupted or renamed file)." };
    }
    return { ok: true, ext: "glb", safeName };
  }

  if (lower.endsWith(".gltf")) {
    try {
      const text = new TextDecoder("utf-8").decode(buffer);
      const json = JSON.parse(text) as {
        asset?: { version?: string };
        buffers?: Array<{ uri?: string }>;
        images?: Array<{ uri?: string }>;
      };
      if (!json.asset?.version) {
        return { ok: false, error: "Invalid GLTF JSON (missing asset.version)." };
      }

      // Security: reject external remote URIs inside uploaded GLTF
      const externalRef = [...(json.buffers ?? []), ...(json.images ?? [])].some((item) => {
        const uri = item.uri ?? "";
        return /^https?:|^file:|^\/\//i.test(uri.trim());
      });
      if (externalRef) {
        return {
          ok: false,
          error:
            "Unsafe or external URL references detected inside GLTF. Please export a self-contained embedded .GLB instead.",
        };
      }

      return { ok: true, ext: "gltf", safeName };
    } catch {
      return { ok: false, error: "Malformed GLTF JSON file." };
    }
  }

  return { ok: false, error: "Unsupported format. Please upload a .GLB or .GLTF 3D model." };
}

const HUMANOID_SLOT_PATTERNS: Array<{ slot: string; regex: RegExp }> = [
  { slot: "Hips", regex: /hips|pelvis|root/i },
  { slot: "Spine", regex: /spine|torso|chest/i },
  { slot: "Head", regex: /head/i },
  { slot: "LeftArm", regex: /(left|l_).*(arm|shoulder|forearm|hand)/i },
  { slot: "RightArm", regex: /(right|r_).*(arm|shoulder|forearm|hand)/i },
  { slot: "LeftLeg", regex: /(left|l_).*(leg|thigh|upleg|foot|shin)/i },
  { slot: "RightLeg", regex: /(right|r_).*(leg|thigh|upleg|foot|shin)/i },
];

/** Recursively disposes all geometries, materials, and textures on a Three.js Object3D. */
export function disposeObject3D(root: THREE.Object3D): void {
  const mats = new Set<THREE.Material>();
  const geos = new Set<THREE.BufferGeometry>();
  const texs = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) geos.add(mesh.geometry);
    if (mesh.material) {
      const arr = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      arr.forEach((m) => {
        mats.add(m);
        const rec = m as unknown as Record<string, unknown>;
        Object.values(rec).forEach((val) => {
          if (val && val instanceof THREE.Texture) {
            texs.add(val);
          }
        });
      });
    }
  });

  geos.forEach((g) => g.dispose());
  texs.forEach((t) => t.dispose());
  mats.forEach((m) => m.dispose());
}

/**
 * Parses an ArrayBuffer GLB/GLTF locally with `GLTFLoader` and runs full compatibility inspection.
 */
export async function parseAndInspectModel(
  buffer: ArrayBuffer,
  rawName: string
): Promise<LoadedCustomModel> {
  const check = validateModelBuffer(buffer, rawName);
  if (!check.ok) {
    throw new Error(check.error);
  }

  const loader = new GLTFLoader();
  // Clone buffer since GLTFLoader may transfer/detach in workers
  const cloned = buffer.slice(0);

  const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
    loader.parse(
      cloned,
      "",
      (parsed) => resolve(parsed),
      (err) => reject(err instanceof Error ? err : new Error("Failed to parse 3D model."))
    );
  });

  const root = gltf.scene;
  root.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const boneNames = new Set<string>();
  let meshCount = 0;
  let triangleCount = 0;

  root.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      boneNames.add(obj.name || "UnnamedBone");
    }
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      meshCount++;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const geo = mesh.geometry;
      if (geo) {
        triangleCount += geo.index
          ? Math.floor(geo.index.count / 3)
          : Math.floor((geo.attributes.position?.count ?? 0) / 3);
      }
      const mList = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
      mList.forEach((m) => {
        materials.add(m);
        Object.values(m as unknown as Record<string, unknown>).forEach((v) => {
          if (v && v instanceof THREE.Texture) textures.add(v);
        });
      });
    }
    const skinned = obj as THREE.SkinnedMesh;
    if (skinned.isSkinnedMesh && skinned.skeleton) {
      skinned.skeleton.bones.forEach((b) => boneNames.add(b.name || "UnnamedBone"));
    }
  });

  const detectedBones = Array.from(boneNames);
  const matchedHumanoidSlots: string[] = [];
  const missingHumanoidSlots: string[] = [];

  for (const { slot, regex } of HUMANOID_SLOT_PATTERNS) {
    if (detectedBones.some((name) => regex.test(name))) matchedHumanoidSlots.push(slot);
    else missingHumanoidSlots.push(slot);
  }

  let compatStatus: ModelCompatStatus = "unrigged";
  if (detectedBones.length === 0) compatStatus = "unrigged";
  else if (missingHumanoidSlots.length <= 1) compatStatus = "compatible";
  else compatStatus = "partial";

  const warnings: string[] = [];
  const targetRiderHeight = 1.42;
  const maxDim = Math.max(size.y, size.x, size.z, 0.001);
  const recommendedScale = size.y > 0.01 ? targetRiderHeight / size.y : 1 / maxDim;

  if (compatStatus === "unrigged") {
    warnings.push(
      "No skeleton/bones detected. This model will render as a static figure on the scooter without arm/leg animations. Auto-rig it in Mixamo or Blender Rigify for full riding animation."
    );
  } else if (compatStatus === "partial") {
    warnings.push(
      `Skeleton found (${detectedBones.length} bones), but missing standard humanoid slots: ${missingHumanoidSlots.join(", ")}. Riding pose retargeting may be limited.`
    );
  }
  if (triangleCount > 35000) {
    warnings.push(
      `High polygon count (${triangleCount.toLocaleString()} tris). Consider decimating below 20,000 tris for smooth mobile FPS.`
    );
  }
  if (size.y > 5 || size.y < 0.25) {
    warnings.push(
      `Unusual height (${size.y.toFixed(2)}m). Preview & scooter mount auto-scale by ${recommendedScale.toFixed(2)}x to fit naturally.`
    );
  }
  if (textures.size === 0) {
    warnings.push("No image textures embedded (uses vertex/material colors).");
  }

  // Wrap in normalized container centered at XZ=(0,0) with feet resting on y=0
  const wrapper = new THREE.Group();
  root.position.set(-center.x, -box.min.y, -center.z);
  wrapper.add(root);

  return {
    scene: wrapper,
    report: {
      filename: check.safeName,
      ext: check.ext,
      sizeBytes: buffer.byteLength,
      width: size.x,
      height: size.y,
      depth: size.z,
      meshCount,
      triangleCount,
      materialCount: materials.size,
      textureCount: textures.size,
      boneCount: detectedBones.length,
      detectedBones: detectedBones.slice(0, 32),
      matchedHumanoidSlots,
      missingHumanoidSlots,
      compatStatus,
      recommendedScale,
      warnings,
    },
    dispose: () => disposeObject3D(wrapper),
  };
}

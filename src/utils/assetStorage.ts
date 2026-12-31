/**
 * Safe IndexedDB storage for user-uploaded portraits & GLB/GLTF 3D model binaries.
 * Never stuffs large binary blobs into localStorage!
 */

const DB_NAME = "city-delivery-rush-assets-v1";
const DB_VERSION = 1;
const STORE_NAME = "uploads";

export interface StoredPortraitRecord {
  key: "custom_portrait";
  blob: Blob;
  filename: string;
  mimeType: string;
  updatedAt: number;
}

export interface StoredModelRecord {
  key: "custom_model";
  buffer: ArrayBuffer;
  filename: string;
  sizeBytes: number;
  ext: "glb" | "gltf";
  updatedAt: number;
}

type StoredAsset = StoredPortraitRecord | StoredModelRecord;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Failed to open asset database."));
  });
}

async function putAsset(record: StoredAsset): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Failed to save asset."));
    });
  } finally {
    db.close();
  }
}

async function getAsset<T extends StoredAsset>(key: T["key"]): Promise<T | null> {
  try {
    const db = await openDb();
    try {
      return await new Promise<T | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
        req.onerror = () => reject(req.error);
      });
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

async function deleteAsset(key: StoredAsset["key"]): Promise<void> {
  try {
    const db = await openDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  } catch {
    // Ignore deletion failure
  }
}

export const saveCustomPortrait = (blob: Blob, filename: string, mimeType: string) =>
  putAsset({
    key: "custom_portrait",
    blob,
    filename,
    mimeType,
    updatedAt: Date.now(),
  });

export const loadCustomPortrait = () => getAsset<StoredPortraitRecord>("custom_portrait");
export const clearCustomPortrait = () => deleteAsset("custom_portrait");

export const saveCustomModel = (buffer: ArrayBuffer, filename: string, ext: "glb" | "gltf") =>
  putAsset({
    key: "custom_model",
    buffer,
    filename,
    sizeBytes: buffer.byteLength,
    ext,
    updatedAt: Date.now(),
  });

export const loadCustomModel = () => getAsset<StoredModelRecord>("custom_model");
export const clearCustomModel = () => deleteAsset("custom_model");

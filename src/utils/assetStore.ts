import { useEffect, useState } from 'react';
import { Deck, Slide } from '../types/presentation';

const DB_NAME = 'kroma-deck-assets-v1';
const DB_VERSION = 1;
const STORE_NAME = 'assets';

interface StoredAssetRecord {
  id: string;
  blob: Blob;
  mimeType: string;
  name?: string;
  createdAt: string;
}

const objectUrlCache = new Map<string, string>();
const syncedServerAssetIds = new Set<string>();
const inFlightUploads = new Map<string, Promise<boolean>>();
const inFlightDownloads = new Map<string, Promise<Blob | null>>();
let assetSyncEndpointUnavailable = false;
let dbPromise: Promise<IDBDatabase> | null = null;

function openAssetDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no está disponible en este navegador.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('No se pudo abrir IndexedDB.'));
  });
  return dbPromise;
}

function canUseAssetSyncEndpoint(): boolean {
  if (assetSyncEndpointUnavailable) return false;
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return false;
  const proto = window.location.protocol;
  return proto === 'http:' || proto === 'https:';
}

function getAssetSyncEndpointUrl(assetId: string): string {
  return `/api/sync-assets/${encodeURIComponent(assetId)}`;
}

async function persistBlobToIndexedDb(
  assetId: string,
  blob: Blob,
  name?: string
): Promise<void> {
  try {
    const db = await openAssetDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const record: StoredAssetRecord = {
        id: assetId,
        blob,
        mimeType: blob.type || 'application/octet-stream',
        name,
        createdAt: new Date().toISOString(),
      };
      store.put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Error guardando asset en IndexedDB.'));
    });
  } catch {
    // Keep in-memory objectUrl working even if IndexedDB is blocked in private mode
  }
}

/**
 * Uploads an IndexedDB asset in the background to `/api/sync-assets/:assetId` if the
 * Vite dev server does not yet cache it, allowing LAN mobile clients to fetch it cleanly.
 */
export async function uploadAssetToSyncServer(
  assetId: string,
  providedBlob?: Blob
): Promise<boolean> {
  if (!assetId || !canUseAssetSyncEndpoint()) return false;
  if (syncedServerAssetIds.has(assetId)) return true;

  const existingTask = inFlightUploads.get(assetId);
  if (existingTask) return existingTask;

  const task = (async (): Promise<boolean> => {
    try {
      const url = getAssetSyncEndpointUrl(assetId);

      // Fast HEAD check so we avoid re-uploading large videos/images already cached on the server
      const headRes = await fetch(url, { method: 'HEAD' });
      if (headRes.ok) {
        syncedServerAssetIds.add(assetId);
        return true;
      }
      if (headRes.status === 405 || headRes.status === 501) {
        assetSyncEndpointUnavailable = true;
        return false;
      }

      const blob = providedBlob ?? (await getAssetBlob(assetId));
      if (!blob) return false;

      const postRes = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': blob.type || 'application/octet-stream',
        },
        body: blob,
      });

      if (postRes.ok) {
        syncedServerAssetIds.add(assetId);
        return true;
      }
      if (postRes.status === 404 || postRes.status === 405) {
        assetSyncEndpointUnavailable = true;
      }
      return false;
    } catch {
      return false;
    } finally {
      inFlightUploads.delete(assetId);
    }
  })();

  inFlightUploads.set(assetId, task);
  return task;
}

/**
 * Downloads a missing `assetId` from `/api/sync-assets/:assetId` (when a remote LAN
 * device does not have the binary in its own IndexedDB) and caches it locally.
 */
async function fetchAssetBlobFromSyncServer(assetId: string): Promise<Blob | null> {
  if (!assetId || !canUseAssetSyncEndpoint()) return null;

  const existingTask = inFlightDownloads.get(assetId);
  if (existingTask) return existingTask;

  const task = (async (): Promise<Blob | null> => {
    try {
      const res = await fetch(getAssetSyncEndpointUrl(assetId), { method: 'GET' });
      if (!res.ok) return null;
      const contentType = res.headers.get('content-type') || '';
      // Guard against SPA HTML fallback returning index.html on static hosts
      if (contentType.includes('text/html')) {
        assetSyncEndpointUnavailable = true;
        return null;
      }
      const blob = await res.blob();
      if (!blob || blob.size === 0) return null;

      syncedServerAssetIds.add(assetId);
      await persistBlobToIndexedDb(assetId, blob);
      return blob;
    } catch {
      return null;
    } finally {
      inFlightDownloads.delete(assetId);
    }
  })();

  inFlightDownloads.set(assetId, task);
  return task;
}

/**
 * Triggers non-blocking background uploads for every `assetId` referenced by a slide.
 */
export function syncSlideAssetsToServer(slide: Slide | null | undefined): void {
  if (!slide || !canUseAssetSyncEndpoint()) return;
  if (slide.videoData?.assetId) {
    void uploadAssetToSyncServer(slide.videoData.assetId);
  }
  if (slide.elements) {
    for (const el of slide.elements) {
      if (el.assetId) {
        void uploadAssetToSyncServer(el.assetId);
      }
    }
  }
}

export async function saveAssetBlob(
  blob: Blob,
  meta?: { name?: string; id?: string; skipServerSync?: boolean }
): Promise<{ assetId: string; objectUrl: string }> {
  const assetId =
    meta?.id || `asset-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const objectUrl = URL.createObjectURL(blob);
  objectUrlCache.set(assetId, objectUrl);

  await persistBlobToIndexedDb(assetId, blob, meta?.name);

  if (!meta?.skipServerSync) {
    void uploadAssetToSyncServer(assetId, blob);
  }

  return { assetId, objectUrl };
}

export async function getAssetBlob(assetId: string): Promise<Blob | null> {
  if (!assetId) return null;
  try {
    const db = await openAssetDb();
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(assetId);
      req.onsuccess = () => {
        const rec = req.result as StoredAssetRecord | undefined;
        resolve(rec?.blob ?? null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function getAssetObjectUrl(assetId: string): Promise<string | null> {
  if (!assetId) return null;
  const cached = objectUrlCache.get(assetId);
  if (cached) {
    void uploadAssetToSyncServer(assetId);
    return cached;
  }

  const localBlob = await getAssetBlob(assetId);
  if (localBlob) {
    const url = URL.createObjectURL(localBlob);
    objectUrlCache.set(assetId, url);
    void uploadAssetToSyncServer(assetId, localBlob);
    return url;
  }

  // Automatic LAN fallback: fetch binary from Vite dev server if absent in local IndexedDB
  const remoteBlob = await fetchAssetBlobFromSyncServer(assetId);
  if (!remoteBlob) return null;
  const url = URL.createObjectURL(remoteBlob);
  objectUrlCache.set(assetId, url);
  return url;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('No se pudo convertir el asset a data URL.'));
    reader.readAsDataURL(blob);
  });
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

/**
 * React hook resolving a local IndexedDB `assetId` to a live object URL,
 * with automatic LAN sync fallback (`/api/sync-assets/:assetId`) and `fallbackSrc`.
 */
export function useAssetUrl(assetId?: string, fallbackSrc?: string): string {
  const cachedSync = assetId ? objectUrlCache.get(assetId) : undefined;
  const [resolvedUrl, setResolvedUrl] = useState<string>(cachedSync || fallbackSrc || '');

  useEffect(() => {
    let cancelled = false;

    if (!assetId) {
      setResolvedUrl(fallbackSrc || '');
      return;
    }

    const immediate = objectUrlCache.get(assetId);
    if (immediate) {
      setResolvedUrl(immediate);
      void uploadAssetToSyncServer(assetId);
      return;
    }

    getAssetObjectUrl(assetId).then((url) => {
      if (cancelled) return;
      if (url) {
        setResolvedUrl(url);
      } else {
        setResolvedUrl(fallbackSrc || '');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [assetId, fallbackSrc]);

  return resolvedUrl;
}

/**
 * Exports a Deck JSON either keeping lightweight `assetId` references or embedding binary blobs as data URLs.
 */
export async function exportDeckWithAssetsOption(
  deck: Deck,
  embedAssets: boolean
): Promise<string> {
  const cloned = JSON.parse(JSON.stringify(deck)) as Deck;
  if (embedAssets) {
    for (const slide of cloned.slides) {
      if (slide.videoData?.assetId) {
        const blob = await getAssetBlob(slide.videoData.assetId);
        if (blob) {
          slide.videoData.src = await blobToDataUrl(blob);
        }
      }
      if (slide.elements) {
        for (const el of slide.elements) {
          if (el.assetId) {
            const blob = await getAssetBlob(el.assetId);
            if (blob) {
              const dataUrl = await blobToDataUrl(blob);
              if (el.type === 'image') el.imageSrc = dataUrl;
              else if (el.type === 'video') el.videoSrc = dataUrl;
            }
          }
        }
      }
    }
  } else {
    // Strip transient blob: URLs when keeping lightweight assetId references
    for (const slide of cloned.slides) {
      if (slide.videoData?.assetId && slide.videoData.src?.startsWith('blob:')) {
        slide.videoData.src = '';
      }
      if (slide.elements) {
        for (const el of slide.elements) {
          if (el.assetId && el.imageSrc?.startsWith('blob:')) el.imageSrc = '';
          if (el.assetId && el.videoSrc?.startsWith('blob:')) el.videoSrc = '';
        }
      }
    }
  }
  return JSON.stringify(cloned, null, 2);
}

/**
 * Re-ingests embedded data URLs from an imported slide/deck into IndexedDB so localStorage stays lightweight.
 */
export async function offloadSlideDataUrlsToIndexedDb(slide: Slide): Promise<Slide> {
  const cloned = JSON.parse(JSON.stringify(slide)) as Slide;
  if (cloned.elements) {
    for (const el of cloned.elements) {
      if (el.type === 'image' && el.imageSrc?.startsWith('data:image/') && !el.assetId) {
        try {
          const blob = await dataUrlToBlob(el.imageSrc);
          const { assetId } = await saveAssetBlob(blob, { name: el.imageAlt || el.label });
          el.assetId = assetId;
          el.imageSrc = '';
        } catch {
          // Keep dataUrl if offloading fails
        }
      }
      if (el.type === 'video' && el.videoSrc?.startsWith('data:video/') && !el.assetId) {
        try {
          const blob = await dataUrlToBlob(el.videoSrc);
          const { assetId } = await saveAssetBlob(blob, { name: el.videoFilename || el.label });
          el.assetId = assetId;
          el.videoSrc = '';
        } catch {
          // Keep dataUrl if offloading fails
        }
      }
    }
  }
  return cloned;
}

export async function offloadDeckDataUrlsToIndexedDb(deck: Deck): Promise<Deck> {
  const slides = await Promise.all(deck.slides.map((s) => offloadSlideDataUrlsToIndexedDb(s)));
  return { ...deck, slides };
}


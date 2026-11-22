import { createElement } from 'react';
import { isTauri, saveBlobNative } from './tauri';
import { toast } from 'react-toastify';
let isDownloadInProgress = false;
const DOWNLOAD_TOAST_ID = 'png-download-toast';
const TOAST_DURATION = 1500;

function toastContent(message: string) {
  return createElement(
    'div',
    { className: 'android-toast-content' },
    createElement('img', { src: '/favicon.svg', alt: 'app icon', className: 'c' }),
    createElement('span', { className: 'd' }, message),
  );
}

/**
 * IndexedDB-backed image cache for Tauri + React apps.
 *
 * Change-detection strategy used by redownloadImage():
 *
 *   0. TTL guard — if the record is younger than `minTtlMs` (default 24 h),
 *      return the cached blob immediately. Zero network activity.
 *
 *   1. Conditional GET (If-None-Match / If-Modified-Since) — the server can
 *      reply 304 Not Modified with no body at all if it recognizes the
 *      previous ETag / Last-Modified. One round trip, no bytes downloaded.
 *
 *   2. Full body + SHA-256 hash comparison — authoritative, server-independent.
 *      Triggered whenever the server sends a 200 instead of a 304 (either it
 *      doesn't support conditional requests, or the content really changed).
 *      Hash matches stored hash → unchanged (discard downloaded bytes).
 *      Hash differs             → convert to WebP, replace cache entry.
 *
 * This means:
 *   - Within the TTL window: instant, zero network.
 *   - After TTL, server supports conditional GET and content is unchanged:
 *     one round trip, zero-byte response.
 *   - After TTL, conditional GET unsupported or content changed: one full
 *     GET, with the hash as final arbiter of "did it actually change".
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * Header signals captured from a response.
 * All fields are `null` when the server did not send that header.
 */
interface HeadSignals {
  contentLength: number | null;
  lastModified: string | null;
  etag: string | null;
}

/** A record stored in IndexedDB for each cached image. */
export interface CacheRecord {
  /** Remote URL — used as the primary key. */
  url: string;
  /** Image stored as a WebP blob (falls back to original format if canvas is unavailable). */
  blob: Blob;
  /**
   * Hex-encoded SHA-256 of the **raw server bytes** (before WebP conversion).
   * Hashing raw bytes keeps the value stable across re-encodes.
   */
  hash: string;
  /** Header signals saved from the last successful download, used for conditional GETs. */
  headSignals: HeadSignals;
  /** Unix timestamp (ms) of when this record was last written. */
  cachedAt: number;
}

/** Metadata returned by {@link getCacheInfo} — blob excluded for efficiency. */
export type CacheRecordMeta = Omit<CacheRecord, 'blob'>;

/** Return value of {@link redownloadImage}. */
export interface RedownloadResult {
  objectUrl: string;
  changed: boolean;
}

/** Options accepted by {@link getCachedImage} and {@link redownloadImage}. */
export interface CacheOptions {
  quality?: number;
  minTtlMs?: number;
}

/** Outcome of a network fetch attempt for an image. */
type FetchOutcome =
  { unchanged: true } | { unchanged: false; rawBlob: Blob; hash: string; headSignals: HeadSignals };

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const DB_NAME = 'img-cache' as const;
const DB_VERSION = 3 as const;
const STORE_NAME = 'images' as const;

export const DEFAULT_MIN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
export const DEFAULT_QUALITY = 0.85;

// ---------------------------------------------------------------------------
// IndexedDB layer
// ---------------------------------------------------------------------------

let dbPromise: Promise<IDBDatabase> | null = null;

/** Opens (or reuses) the single shared IndexedDB connection for this module. */
function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (event: IDBVersionChangeEvent) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (db.objectStoreNames.contains(STORE_NAME)) {
        db.deleteObjectStore(STORE_NAME);
      }
      db.createObjectStore(STORE_NAME, { keyPath: 'url' });
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null; // allow a retry on the next call instead of caching a broken connection
      reject(new Error(`Failed to open IndexedDB: ${String(req.error)}`));
    };
  });

  return dbPromise;
}

async function dbGet(url: string): Promise<CacheRecord | null> {
  const db = await openDB();
  return new Promise<CacheRecord | null>((resolve, reject) => {
    const req: IDBRequest<CacheRecord> = db
      .transaction(STORE_NAME, 'readonly')
      .objectStore(STORE_NAME)
      .get(url);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(new Error(`Failed to get ${url}: ${String(req.error)}`));
  });
}

async function dbPut(record: CacheRecord): Promise<void> {
  const db = await openDB();
  return new Promise<void>((resolve, reject) => {
    const req = db.transaction(STORE_NAME, 'readwrite').objectStore(STORE_NAME).put(record);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(new Error(`Failed to put ${record.url}: ${String(req.error)}`));
  });
}

async function dbDelete(url: string): Promise<void> {
  const db = await openDB();
  return new Promise<void>((resolve, reject) => {
    const req = db.transaction(STORE_NAME, 'readwrite').objectStore(STORE_NAME).delete(url);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(new Error(`Failed to delete ${url}: ${String(req.error)}`));
  });
}

async function dbGetAll(): Promise<CacheRecord[]> {
  const db = await openDB();
  return new Promise<CacheRecord[]>((resolve, reject) => {
    const req: IDBRequest<CacheRecord[]> = db
      .transaction(STORE_NAME, 'readonly')
      .objectStore(STORE_NAME)
      .getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(new Error(`Failed to get all records: ${String(req.error)}`));
  });
}

/** Updates only `cachedAt` on an existing record, resetting its TTL window. */
async function touchCachedAt(record: CacheRecord): Promise<void> {
  await dbPut({ ...record, cachedAt: Date.now() });
}

// ---------------------------------------------------------------------------
// TTL
// ---------------------------------------------------------------------------

/** Returns `true` if the record is still within its TTL window (safe to serve with no network activity). */
function isWithinTtl(record: CacheRecord, minTtlMs: number): boolean {
  return Date.now() - record.cachedAt < minTtlMs;
}

// ---------------------------------------------------------------------------
// Hashing
// ---------------------------------------------------------------------------

/** Returns a hex-encoded SHA-256 digest of the given blob's bytes. */
async function sha256Hex(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

// ---------------------------------------------------------------------------
// WebP conversion
// ---------------------------------------------------------------------------

/**
 * Converts any image Blob to WebP using an off-screen bitmap + canvas.
 * Falls back to the original blob on decode failure or missing canvas support.
 */
async function convertToWebP(blob: Blob, quality: number = DEFAULT_QUALITY): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(blob);
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) return blob;

    ctx.drawImage(bitmap, 0, 0);
    return await canvas.convertToBlob({ type: 'image/webp', quality });
  } catch {
    return blob;
  }
}

// ---------------------------------------------------------------------------
// Network layer
// ---------------------------------------------------------------------------

/** Extracts the signals we care about from a response's headers, `null` when absent. */
function extractHeadSignals(headers: Headers): HeadSignals {
  const rawLength = headers.get('Content-Length');
  return {
    contentLength: rawLength === null ? null : Number.parseInt(rawLength, 10),
    lastModified: headers.get('Last-Modified'),
    etag: headers.get('ETag'),
  };
}

/** Builds conditional-request headers from previously stored signals, if any. */
function buildConditionalHeaders(priorSignals?: HeadSignals): HeadersInit {
  const headers: HeadersInit = {};
  if (priorSignals?.etag) headers['If-None-Match'] = priorSignals.etag;
  if (priorSignals?.lastModified) headers['If-Modified-Since'] = priorSignals.lastModified;
  return headers;
}

/**
 * Fetches an image, using conditional headers when `priorSignals` are given so
 * the server can reply 304 without a body.
 *
 * - 304 Not Modified → `{ unchanged: true }`, zero bytes downloaded.
 * - 200 OK           → body is read and hashed, `{ unchanged: false, ... }`.
 */
async function fetchImage(url: string, priorSignals?: HeadSignals): Promise<FetchOutcome> {
  const response = await fetch(url, { headers: buildConditionalHeaders(priorSignals) });

  if (response.status === 304) {
    return { unchanged: true };
  }
  if (!response.ok) {
    throw new Error(`GET ${url} failed: ${response.status.toString()} ${response.statusText}`);
  }

  const rawBlob = await response.blob();
  const hash = await sha256Hex(rawBlob);
  return { unchanged: false, rawBlob, hash, headSignals: extractHeadSignals(response.headers) };
}

// ---------------------------------------------------------------------------
// Cache-write helper
// ---------------------------------------------------------------------------

/**
 * Converts a freshly downloaded image to WebP and writes it to the cache.
 * Shared by every code path that ends in "we downloaded new bytes, store them".
 */
async function cacheDownloadedImage(
  url: string,
  rawBlob: Blob,
  hash: string,
  headSignals: HeadSignals,
  quality: number,
): Promise<Blob> {
  const blob = await convertToWebP(rawBlob, quality);
  await dbPut({ url, blob, hash, headSignals, cachedAt: Date.now() });
  return blob;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Returns a cached Object URL for the image at `url`.
 *
 * - Cache hit  → serves from IndexedDB instantly, zero network requests.
 * - Cache miss → downloads, converts to WebP, stores, returns Object URL.
 */
export async function getCachedImage(
  url: string,
  { quality = DEFAULT_QUALITY }: CacheOptions = {},
): Promise<string> {
  const existing = await dbGet(url);
  if (existing) {
    return URL.createObjectURL(existing.blob);
  }

  const fetched = await fetchImage(url);
  if (fetched.unchanged) {
    // No prior signals were sent, so the server has no basis for a 304 — treat as a bug if it happens.
    throw new Error(`Unexpected 304 response on first fetch of ${url}`);
  }

  const blob = await cacheDownloadedImage(
    url,
    fetched.rawBlob,
    fetched.hash,
    fetched.headSignals,
    quality,
  );
  return URL.createObjectURL(blob);
}

/**
 * Checks whether the remote image has changed and updates the cache if so.
 * See the change-detection strategy documented at the top of this file.
 *
 * If a cached copy already exists but the network check itself fails (e.g. no
 * internet connection), the cached blob is returned with `changed: false`
 * rather than throwing — a stale image beats no image. The TTL is left
 * untouched in that case, so a real check is attempted again next time.
 */
export async function redownloadImage(
  url: string,
  { quality = DEFAULT_QUALITY, minTtlMs = DEFAULT_MIN_TTL_MS }: CacheOptions = {},
): Promise<RedownloadResult> {
  const existing = await dbGet(url);

  // No cached entry yet — this is a first-time download, not a re-check.
  if (!existing) {
    const fetched = await fetchImage(url);
    if (fetched.unchanged) {
      throw new Error(`Unexpected 304 response on first fetch of ${url}`);
    }
    const blob = await cacheDownloadedImage(
      url,
      fetched.rawBlob,
      fetched.hash,
      fetched.headSignals,
      quality,
    );
    return { objectUrl: URL.createObjectURL(blob), changed: true };
  }

  // Step 0: TTL guard — skip the network entirely if the cache is still fresh.
  if (minTtlMs > 0 && isWithinTtl(existing, minTtlMs)) {
    return { objectUrl: URL.createObjectURL(existing.blob), changed: false };
  }

  // Step 1: conditional GET — the server may reply 304 with no body at all.
  // If the request itself fails (offline, DNS failure, server unreachable, etc.)
  // fall back to serving the cached blob rather than throwing away a valid image.
  // `cachedAt` is intentionally left untouched so a real check is retried next time.
  let fetched: FetchOutcome;
  try {
    fetched = await fetchImage(url, existing.headSignals);
  } catch {
    return { objectUrl: URL.createObjectURL(existing.blob), changed: false };
  }

  if (fetched.unchanged) {
    await touchCachedAt(existing);
    return { objectUrl: URL.createObjectURL(existing.blob), changed: false };
  }

  // Step 2: server sent a full body — hash is the final arbiter of "did it really change".
  if (fetched.hash === existing.hash) {
    await dbPut({ ...existing, headSignals: fetched.headSignals, cachedAt: Date.now() });
    return { objectUrl: URL.createObjectURL(existing.blob), changed: false };
  }

  const blob = await cacheDownloadedImage(
    url,
    fetched.rawBlob,
    fetched.hash,
    fetched.headSignals,
    quality,
  );
  return { objectUrl: URL.createObjectURL(blob), changed: true };
}

// ---------------------------------------------------------------------------
// PNG export / download
// ---------------------------------------------------------------------------

/** Converts any image Blob to PNG using an off-screen bitmap + canvas. */
async function convertToPng(blob: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.drawImage(bitmap, 0, 0);
  return canvas.convertToBlob({ type: 'image/png' }); // PNG ignores quality
}

/** Derives a reasonable filename from a URL, defaulting to `<hostname>.png`. */
function filenameFromUrl(url: string): string {
  try {
    const { pathname, hostname } = new URL(url);
    const base = pathname.split('/').findLast(Boolean);
    return `${(base ?? hostname).replace(/\.[^./]+$/, '')}.png`;
  } catch {
    return 'image.png';
  }
}

/** Triggers a browser "Save As" download for the given blob. */
function triggerDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoke on next tick so the click's navigation has time to pick it up.
  setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
}

/**
 * Downloads a cached image as a PNG file, converting on the fly if the
 * cached blob is WebP (or anything else non-PNG).
 *
 * Only one download can run at a time — calling this again while a
 * download is already in progress shows a toast and returns immediately
 * without starting a second one. The lock releases once the in-flight
 * download settles, whether it succeeds or fails.
 *
 * Throws if the image isn't in the cache — call `getCachedImage` /
 * `redownloadImage` first if you need to guarantee it's there.
 */
export async function downloadImageAsPng(url: string, filename?: string): Promise<void> {
  if (isDownloadInProgress) {
    toast(toastContent('A download is already in progress'), {
      toastId: DOWNLOAD_TOAST_ID,
      autoClose: TOAST_DURATION,
    });
    return;
  }

  isDownloadInProgress = true;

  toast(toastContent('Downloading image'), {
    toastId: DOWNLOAD_TOAST_ID,
    autoClose: TOAST_DURATION,
  });

  try {
    const record = await dbGet(url);
    if (!record) {
      throw new Error(
        `No cached entry for ${url}; fetch it first with getCachedImage/redownloadImage`,
      );
    }

    const pngBlob =
      record.blob.type === 'image/png' ? record.blob : await convertToPng(record.blob);

    if (isTauri) {
      const savedPath = await saveBlobNative(pngBlob, filename ?? filenameFromUrl(url));
      if (savedPath === null) {
        toast.update(DOWNLOAD_TOAST_ID, {
          render: toastContent('Download cancelled'),
          autoClose: 2000,
        });
        return;
      }
    } else {
      triggerDownload(pngBlob, filename ?? filenameFromUrl(url));
    }

    toast.update(DOWNLOAD_TOAST_ID, {
      render: toastContent('Download complete'),
      autoClose: TOAST_DURATION,
    });
  } catch (err) {
    toast.update(DOWNLOAD_TOAST_ID, {
      render: toastContent('Download failed. Please try again.'),
      autoClose: TOAST_DURATION,
    });
    throw err;
  } finally {
    isDownloadInProgress = false;
  }
}

export interface DownloadFirstAvailableOptions extends CacheOptions {
  /** Passed through to getCachedImage/redownloadImage. */
  autoRefresh?: boolean;
  /** Custom filename for the downloaded file. Defaults to one derived from the winning URL. */
  filename?: string;
}

/**
 * Tries each URL in `srcList`, in order, until one resolves successfully
 * through the image cache, then triggers a PNG download of that image.
 *
 * Mirrors the fallback behavior of ImageWithMultipleFallback: each URL is
 * attempted independently, and a failure on one just moves on to the next.
 *
 * @returns the URL that succeeded.
 * @throws if every URL in the list fails.
 */
export async function downloadFirstAvailableImage(
  srcList: string[],
  {
    autoRefresh = false,
    quality = DEFAULT_QUALITY,
    minTtlMs = DEFAULT_MIN_TTL_MS,
    filename,
  }: DownloadFirstAvailableOptions = {},
): Promise<string> {
  for (const url of srcList) {
    try {
      // Ensure it's actually fetchable/cacheable before committing to it —
      // this is what "encounters" means: first one that successfully loads.
      let objectUrl: string | null = null;
      if (autoRefresh) {
        const result = await redownloadImage(url, { quality, minTtlMs });
        objectUrl = result.objectUrl;
      } else {
        objectUrl = await getCachedImage(url, { quality });
      }

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }

      await downloadImageAsPng(url, filename);
      return url;
    } catch {
      // This URL failed (network error, decode error, etc.) — try the next one.
      continue;
    }
  }

  throw new Error(`All ${srcList.length.toString()} image sources failed`);
}

/** Removes a single image from the cache. */
export async function evictImage(url: string): Promise<void> {
  await dbDelete(url);
}

/** Removes all cached images from IndexedDB. */
export async function clearCache(): Promise<void> {
  const db = await openDB();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(new Error(`Failed to clear cache: ${String(tx.error)}`));
  });
}

/** Returns lightweight metadata for every cached image. Blobs are excluded to avoid loading large binary data into memory. */
export async function getCacheInfo(): Promise<CacheRecordMeta[]> {
  const records = await dbGetAll();
  return records.map(({ url, cachedAt, hash, headSignals }) => ({
    url,
    cachedAt,
    hash,
    headSignals,
  }));
}

// ---------------------------------------------------------------------------
// Diagnostics
// ---------------------------------------------------------------------------

function formatBytes(bytes: number): string {
  if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(2)} MB`;
  if (bytes >= 1_024) return `${(bytes / 1_024).toFixed(1)} KB`;
  return `${bytes} B`;
}

function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Logs a breakdown of the image cache size to the console.
 *
 * Output includes total size, per-image sizes, and the percentage each
 * image represents of the total — sorted largest first.
 *
 * Example output:
 *   [ImageCache] Total: 3 images — 2.31 MB
 *   ┌─────────────────────────────────────────┬──────────┬───────┐
 *   │ URL                                     │ Size     │ Share │
 *   ├─────────────────────────────────────────┼──────────┼───────┤
 *   │ https://example.com/hero.jpg            │ 1.20 MB  │  52%  │
 *   │ https://example.com/thumb.jpg           │ 890.3 KB │  38%  │
 *   │ https://example.com/icon.png            │ 231.0 KB │  10%  │
 *   └─────────────────────────────────────────┴──────────┴───────┘
 */
export async function logCacheSize(): Promise<void> {
  const records = await dbGetAll();

  if (records.length === 0) {
    return;
  }

  const rows = records
    .map((record) => ({ url: record.url, bytes: record.blob.size, cachedAt: record.cachedAt }))
    .sort((a, b) => b.bytes - a.bytes);

  const totalBytes = rows.reduce((sum, row) => sum + row.bytes, 0);
  const label = (count: number) => `${count.toString()} image${count === 1 ? '' : 's'}`;

  console.group(`[ImageCache] Total: ${label(records.length)} — ${formatBytes(totalBytes)}`);

  console.table(
    Object.fromEntries([
      ...rows.map((row) => [
        row.url,
        {
          size: formatBytes(row.bytes),
          share: `${Math.round((row.bytes / totalBytes) * 100).toString()}%`,
          cachedAt: formatDate(row.cachedAt),
        },
      ]),
      [
        `TOTAL (${label(records.length)})`,
        { size: formatBytes(totalBytes), share: '100%', cachedAt: '—' },
      ],
    ]),
  );

  console.groupEnd();
}

/**
 * IndexedDB-backed image cache for Tauri + React apps.
 *
 * Change-detection strategy used by redownloadImage():
 *
 *   0. TTL guard — if the record is younger than `minTtlMs` (default 24 h),
 *      return the cached blob immediately. Zero network activity.
 *
 *   1. HEAD request (no body) — cheap, just bytes of headers.
 *      Compares Content-Length + Last-Modified / ETag against stored values.
 *      If all available signals match → declare unchanged immediately (no GET).
 *      If signals differ or are absent → proceed to step 2.
 *
 *   2. Full GET + SHA-256 hash comparison — authoritative, server-independent.
 *      Downloads the full image and hashes the raw bytes.
 *      Hash matches stored hash → unchanged (discard downloaded bytes).
 *      Hash differs             → convert to WebP, replace cache entry.
 *
 * This means:
 *   - Within the TTL window: instant, zero network.
 *   - After TTL, server sends reliable headers: one tiny HEAD round-trip.
 *   - After TTL, headers missing/unreliable: full GET with hash as arbiter.
 */

// Types

/**
 * Header signals captured from the HEAD response.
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
  /**
   * Header signals saved from the last successful download.
   * Used by the HEAD pre-check to avoid a full GET when headers are reliable.
   */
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

// Constants

const DB_NAME = 'img-cache' as const;
const DB_VERSION = 3 as const;
const STORE_NAME = 'images' as const;

export const DEFAULT_MIN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours in ms
export const DEFAULT_QUALITY = 0.85;

// IndexedDB helpers

function openDB(): Promise<IDBDatabase> {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req: IDBOpenDBRequest = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (e: IDBVersionChangeEvent) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (db.objectStoreNames.contains(STORE_NAME)) {
        db.deleteObjectStore(STORE_NAME);
      }
      db.createObjectStore(STORE_NAME, { keyPath: 'url' });
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(new Error(`Failed to open IndexedDB: ${req.error}`));
  });
}

async function dbGet(url: string): Promise<CacheRecord | null> {
  const db = await openDB();
  return new Promise<CacheRecord | null>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req: IDBRequest<CacheRecord> = tx.objectStore(STORE_NAME).get(url);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(new Error(`Failed to get ${url}: ${req.error}`));
  });
}

async function dbPut(record: CacheRecord): Promise<void> {
  const db = await openDB();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const req: IDBRequest<IDBValidKey> = tx.objectStore(STORE_NAME).put(record);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(new Error(`Failed to put ${record.url}: ${req.error}`));
  });
}

async function dbDelete(url: string): Promise<void> {
  const db = await openDB();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const req: IDBRequest<undefined> = tx.objectStore(STORE_NAME).delete(url);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(new Error(`Failed to delete ${url}: ${req.error}`));
  });
}

async function dbGetAll(): Promise<CacheRecord[]> {
  const db = await openDB();
  return new Promise<CacheRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req: IDBRequest<CacheRecord[]> = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(new Error(`Failed to get all records: ${req.error}`));
  });
}

async function dbGetAllKeys(): Promise<string[]> {
  const db = await openDB();
  return new Promise<string[]>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req: IDBRequest<IDBValidKey[]> = tx.objectStore(STORE_NAME).getAllKeys();
    req.onsuccess = () => resolve(req.result as string[]);
    req.onerror = () => reject(new Error(`Failed to get all keys: ${req.error}`));
  });
}

// TTL

/**
 * Returns `true` if the record is still within its minimum TTL window,
 * meaning we can serve it as-is without any network activity.
 */
function isWithinTtl(record: CacheRecord, minTtlMs: number): boolean {
  return Date.now() - record.cachedAt < minTtlMs;
}

// Hashing

/**
 * Returns a hex-encoded SHA-256 digest of the given blob's bytes.
 * `crypto.subtle` is available in all modern browsers and in Tauri's WebView.
 */
async function sha256Hex(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// WebP conversion

/**
 * Converts any image Blob to WebP via an off-screen canvas.
 * Falls back to the original blob on decode failure or missing canvas support.
 */
function convertToWebP(blob: Blob, quality: number = DEFAULT_QUALITY): Promise<Blob> {
  return new Promise<Blob>((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(blob);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(blob);
        return;
      }

      ctx.drawImage(img, 0, 0);
      canvas.toBlob((webpBlob: Blob | null) => resolve(webpBlob ?? blob), 'image/webp', quality);
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(blob);
    };

    img.src = objectUrl;
  });
}

// HEAD pre-check

/**
 * Extracts the signals we care about from a response's headers.
 * Any header the server omits is stored as `null`.
 */
function extractHeadSignals(headers: Headers): HeadSignals {
  const rawLength = headers.get('Content-Length');
  return {
    contentLength: rawLength === null ? null : Number.parseInt(rawLength, 10),
    lastModified: headers.get('Last-Modified'),
    etag: headers.get('ETag'),
  };
}

/**
 * Returns `true` when every signal present in **both** `fresh` and `stored`
 * agrees, giving us enough evidence to skip a full GET.
 *
 * If any shared signal disagrees → `false` (must GET).
 * If no shared signals exist at all → `false` (can't tell, must GET).
 */
function headSignalsMatch(fresh: HeadSignals, stored: HeadSignals): boolean {
  let comparisons = 0;

  if (fresh.etag !== null && stored.etag !== null) {
    comparisons++;
    if (fresh.etag !== stored.etag) return false;
  }

  if (fresh.lastModified !== null && stored.lastModified !== null) {
    comparisons++;
    if (fresh.lastModified !== stored.lastModified) return false;
  }

  if (fresh.contentLength !== null && stored.contentLength !== null) {
    comparisons++;
    if (fresh.contentLength !== stored.contentLength) return false;
  }

  return comparisons > 0;
}

// Core fetch helpers

/** Issues a HEAD request and returns the parsed signals. Throws on network error. */
async function headRequest(url: string): Promise<HeadSignals> {
  const response = await fetch(url, { method: 'HEAD' });
  if (!response.ok) {
    throw new Error(`HEAD ${url} failed: ${response.status.toString()} ${response.statusText}`);
  }
  return extractHeadSignals(response.headers);
}

/** Issues a GET, reads the full body, and returns blob + hash + signals. */
async function getRequest(url: string): Promise<{ rawBlob: Blob; hash: string; headSignals: HeadSignals }> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`GET ${url} failed: ${response.status.toString()} ${response.statusText}`);
  }
  const rawBlob = await response.blob();
  const hash = await sha256Hex(rawBlob);
  return { rawBlob, hash, headSignals: extractHeadSignals(response.headers) };
}

// Public API

/**
 * Returns a cached Object URL for the image at `url`.
 *
 * * Cache hit - serves from IndexedDB instantly, zero network requests.
 * * Cache miss - downloads, converts to WebP, stores, returns Object URL.
 *
 * @param url     - Remote image URL (used as cache key)
 * @param options - {@link CacheOptions}
 */
export async function getCachedImage(url: string, { quality = DEFAULT_QUALITY }: CacheOptions = {}): Promise<string> {
  const existing = await dbGet(url);
  if (existing) {
    return URL.createObjectURL(existing.blob);
  }

  const { rawBlob, hash, headSignals } = await getRequest(url);
  const blob = await convertToWebP(rawBlob, quality);
  await dbPut({ url, blob, hash, headSignals, cachedAt: Date.now() });
  return URL.createObjectURL(blob);
}

/**
 * Checks whether the remote image has changed and updates the cache if so.
 *
 * * Step 0 — TTL guard (zero network):**
 * If the record was cached within the last `minTtlMs` milliseconds (default
 * 24 h), return the cached blob immediately without any network activity.
 * Pass `minTtlMs: 0` to bypass this and always check the network.
 *
 * * Step 1 — HEAD pre-check (cheap):**
 * Sends a HEAD request (headers only, no body). If the server returns
 * `Content-Length`, `Last-Modified`, and/or `ETag` and all available signals
 * match what was stored, declare unchanged and return immediately.
 *
 * * Step 2 — Full GET + SHA-256 (authoritative):**
 * Triggered when the HEAD signals differ, are missing, or the server doesn't
 * support HEAD. Downloads the full image and hashes the raw bytes. The hash
 * is the final source of truth — immune to servers that lie with headers.
 *
 * @param url     - Remote image URL
 * @param options - {@link CacheOptions}
 */
export async function redownloadImage(
  url: string,
  { quality = DEFAULT_QUALITY, minTtlMs = DEFAULT_MIN_TTL_MS }: CacheOptions = {},
): Promise<RedownloadResult> {
  const existing = await dbGet(url);

  // No cached entry: first-time download
  if (!existing) {
    const { rawBlob, hash, headSignals } = await getRequest(url);
    const blob = await convertToWebP(rawBlob, quality);
    await dbPut({ url, blob, hash, headSignals, cachedAt: Date.now() });
    return { objectUrl: URL.createObjectURL(blob), changed: true };
  }

  // Step 0: TTL guard
  if (minTtlMs > 0 && isWithinTtl(existing, minTtlMs)) {
    return { objectUrl: URL.createObjectURL(existing.blob), changed: false };
  }

  // Step 1: HEAD pre-check
  // HEAD can fail (405 Method Not Allowed, network error, etc.) so we catch and fall through to the full GET rather than surfacing the error.
  let skipGet = false;
  try {
    const freshSignals = await headRequest(url);
    if (headSignalsMatch(freshSignals, existing.headSignals)) {
      skipGet = true;
    }
  } catch {
    // HEAD unsupported or failed — proceed to full GET
  }

  if (skipGet) {
    // Bump cachedAt so the TTL window resets from now
    await dbPut({ ...existing, cachedAt: Date.now() });
    return { objectUrl: URL.createObjectURL(existing.blob), changed: false };
  }

  // Step 2: Full GET + hash comparison
  const { rawBlob, hash, headSignals } = await getRequest(url);

  if (hash === existing.hash) {
    // Bytes identical — refresh signals and reset TTL, keep existing blob
    await dbPut({ ...existing, headSignals, cachedAt: Date.now() });
    return { objectUrl: URL.createObjectURL(existing.blob), changed: false };
  }

  // Content genuinely changed — convert and replace
  const blob = await convertToWebP(rawBlob, quality);
  await dbPut({ url, blob, hash, headSignals, cachedAt: Date.now() });
  return { objectUrl: URL.createObjectURL(blob), changed: true };
}

/**
 * Removes a single image from the cache.
 * @param url - Remote image URL to evict
 */
export async function evictImage(url: string): Promise<void> {
  await dbDelete(url);
}

// Removes **all** cached images from IndexedDB.
export async function clearCache(): Promise<void> {
  const keys = await dbGetAllKeys();
  await Promise.all(keys.map(dbDelete));
}

// Returns lightweight metadata for every cached image. Blobs are excluded to avoid loading large binary data into memory.
export async function getCacheInfo(): Promise<CacheRecordMeta[]> {
  const records = await dbGetAll();
  return records.map(({ url, cachedAt, hash, headSignals }) => ({
    url,
    cachedAt,
    hash,
    headSignals,
  }));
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
    console.log('[ImageCache] Cache is empty.');
    return;
  }

  const rows = records.map((r) => ({ url: r.url, bytes: r.blob.size, cachedAt: r.cachedAt })).sort((a, b) => b.bytes - a.bytes);

  const totalBytes = rows.reduce((sum, r) => sum + r.bytes, 0);

  const formatBytes = (bytes: number): string => {
    if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(2)} MB`;
    if (bytes >= 1_024) return `${(bytes / 1_024).toFixed(1)} KB`;
    return `${bytes} B`;
  };

  const formatDate = (ts: number): string =>
    new Date(ts).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  console.group(`[ImageCache] Total: ${records.length.toString()} image${records.length === 1 ? '' : 's'} — ${formatBytes(totalBytes)}`);

  console.table(
    Object.fromEntries([
      ...rows.map((r) => [
        r.url,
        {
          size: formatBytes(r.bytes),
          share: `${Math.round((r.bytes / totalBytes) * 100).toString()}%`,
          cachedAt: formatDate(r.cachedAt),
        },
      ]),
      [
        `TOTAL (${records.length.toString()} image${records.length === 1 ? '' : 's'})`,
        {
          size: formatBytes(totalBytes),
          share: '100%',
          cachedAt: '—',
        },
      ],
    ]),
  );

  console.groupEnd();
}

/**
 *
 * Persists Apollo's InMemoryCache to IndexedDB so that GraphQL responses
 * survive page reloads and app restarts.
 *
 * Strategy:
 *   - On startup:    rehydrate InMemoryCache from IndexedDB if the stored
 *                    snapshot is within its TTL (default 24 h).
 *   - On every write: debounce a flush to IndexedDB. A SHA-256 hash of the
 *                    serialized cache is stored alongside the data so that
 *                    writes are skipped when nothing actually changed.
 *
 * Usage:
 *   const { client, persist } = await buildApolloClient({ uri: '/graphql' });
 *
 *   ! Wrap your app normally:
 *   <ApolloProvider client={client}>…</ApolloProvider>
 *
 *   ! Force an immediate flush before the window closes:
 *   window.addEventListener('beforeunload', () => persist.flush());
 *
 *   ! Wipe persisted cache:
 *   await persist.clear();
 *
 *   ! Log cache size to the console:
 *   await logCacheSize({ verbose: true });
 */

import { ApolloClient, InMemoryCache, type InMemoryCacheConfig, type Reference } from '@apollo/client';
import type { NormalizedCacheObject } from '@apollo/client/cache';

// Types

interface CacheSnapshot {
  /** Serialized InMemoryCache extract. */
  data: NormalizedCacheObject;
  /** SHA-256 hex of JSON.stringify(data) — used to skip redundant writes. */
  hash: string;
  /** Unix timestamp (ms) of when this snapshot was written. */
  cachedAt: number;
}

export interface ApolloCacheOptions {
  // Minimum cache lifetime in milliseconds. Default: 24 hours
  minTtlMs?: number;

  // How long to wait (ms) after the last cache write before flushing to IndexedDB. Default: 2 seconds
  debounceMs?: number;

  // Options forwarded to InMemoryCache (typePolicies, possibleTypes, etc)
  cacheConfig?: InMemoryCacheConfig;
}

export interface LogCacheSizeOptions {
  verbose?: boolean;
}

// Constants

const DB_NAME = 'apollo-cache' as const;
const DB_VERSION = 1 as const;
const STORE_NAME = 'snapshots' as const;
const CACHE_KEY = 'root' as const;

export const DEFAULT_MIN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const DEFAULT_DEBOUNCE_MS = 2000; // 2 seconds

// IndexedDB helpers

function openDB(): Promise<IDBDatabase> {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req: IDBOpenDBRequest = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (e: IDBVersionChangeEvent) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function dbGet(key: string): Promise<CacheSnapshot | null> {
  const db = await openDB();
  return new Promise<CacheSnapshot | null>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req: IDBRequest<CacheSnapshot> = tx.objectStore(STORE_NAME).get(key);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function dbPut(key: string, snapshot: CacheSnapshot): Promise<void> {
  const db = await openDB();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const req: IDBRequest<IDBValidKey> = tx.objectStore(STORE_NAME).put(snapshot, key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function dbDelete(key: string): Promise<void> {
  const db = await openDB();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const req: IDBRequest<undefined> = tx.objectStore(STORE_NAME).delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// Hashing

async function sha256Hex(text: string): Promise<string> {
  const buffer = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// TTL

function isWithinTtl(snapshot: CacheSnapshot, minTtlMs: number): boolean {
  return Date.now() - snapshot.cachedAt < minTtlMs;
}

// Persisted cache subclass

/**
 * Extends InMemoryCache to intercept all writes (`write`, `merge`, `evict`,
 * `reset`) and schedule a debounced flush to IndexedDB after each one.
 *
 * This is the correct interception point — it's called by Apollo internally
 * for every mutation result, query result, and optimistic update.
 */
class PersistedInMemoryCache extends InMemoryCache {
  private readonly scheduleFlush: () => void;

  constructor(config: InMemoryCacheConfig = {}, scheduleFlush: () => void) {
    super(config);
    this.scheduleFlush = scheduleFlush;
  }

  override write(options: Parameters<InMemoryCache['write']>[0]): Reference | undefined {
    const result = super.write(options);
    this.scheduleFlush();
    return result;
  }

  override evict(options: Parameters<InMemoryCache['evict']>[0]): boolean {
    const result = super.evict(options);
    if (result) this.scheduleFlush();
    return result;
  }

  override reset(options?: Parameters<InMemoryCache['reset']>[0]): Promise<void> {
    const result = super.reset(options);
    this.scheduleFlush();
    return result;
  }
}

// Flush logic

/**
 * Serializes the cache, hashes it, and writes to IndexedDB only if the content differs from the last stored snapshot.
 */
async function flushToDb(cache: InMemoryCache): Promise<void> {
  const data = cache.extract();
  const serialized = JSON.stringify(data);
  const hash = await sha256Hex(serialized);

  const existing = await dbGet(CACHE_KEY);
  if (existing?.hash === hash) return; // nothing changed

  await dbPut(CACHE_KEY, { data, hash, cachedAt: Date.now() });
}

function createDebouncedFlush(cache: InMemoryCache, debounceMs: number): { schedule: () => void; flush: () => void; cancel: () => void } {
  let timer: ReturnType<typeof setTimeout> | null = null;

  const doFlush = (): void => {
    timer = null;
    void flushToDb(cache);
  };

  const schedule = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(doFlush, debounceMs);
  };

  const flush = (): void => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    void flushToDb(cache);
  };

  const cancel = (): void => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  return { schedule, flush, cancel };
}

// Public API

/**
 * Builds an ApolloClient backed by a persisted InMemoryCache.
 *
 * - Rehydrates the cache from IndexedDB on startup if the snapshot is fresh.
 * - Automatically flushes cache writes to IndexedDB (debounced).
 * - Exposes `persist.flush()` for forcing an immediate write (e.g. on
 *   `beforeunload`) and `persist.clear()` to wipe the stored snapshot.
 *
 * @example
 * const { client, persist } = await buildApolloClient(
 *   { uri: '/graphql' },
 *   { minTtlMs: 6 * 60 * 60 * 1000 }, // 6-hour TTL
 * );
 *
 * window.addEventListener('beforeunload', () => persist.flush());
 */
export async function buildApolloClient(
  clientOptions: Omit<ApolloClient.Options, 'cache'>,
  { minTtlMs = DEFAULT_MIN_TTL_MS, debounceMs = DEFAULT_DEBOUNCE_MS, cacheConfig = {} }: ApolloCacheOptions = {},
): Promise<{
  client: ApolloClient;
  persist: {
    // Immediately writes the current cache state to IndexedDB
    flush: () => void;
    // Cancels any pending debounced flush without writing
    cancel: () => void;
    // Wipes the IndexedDB snapshot and resets the in-memory cache
    clear: () => Promise<void>;
  };
}> {
  // We need the debounced flush before constructing the cache (circular dep), so we use a late-binding wrapper.
  let cacheRef: InMemoryCache | null = null;
  const { schedule, flush, cancel } = createDebouncedFlush(
    // Proxy that resolves once cacheRef is set
    new Proxy({} as InMemoryCache, {
      get(_target, prop) {
        if (cacheRef === null) throw new Error('[ApolloCache] Cache not yet initialized.');
        return (cacheRef as unknown as Record<string, unknown>)[prop as string];
      },
    }),
    debounceMs,
  );

  const cache = new PersistedInMemoryCache(cacheConfig, schedule);
  cacheRef = cache;

  // Rehydrate
  const snapshot = await dbGet(CACHE_KEY);
  if (snapshot !== null && isWithinTtl(snapshot, minTtlMs)) {
    // restore() bypasses write() so it won't trigger a flush — correct, since we're loading data that's already persisted.
    cache.restore(snapshot.data);
  }

  const client: ApolloClient = new ApolloClient({
    ...clientOptions,
    cache,
  });

  return {
    client,
    persist: {
      flush,
      cancel,
      clear: async (): Promise<void> => {
        cancel();
        await client.clearStore();
        await dbDelete(CACHE_KEY);
      },
    },
  };
}

// Size logging

/**
 * Logs the size of the persisted Apollo cache snapshot to the console.
 *
 * @example
 * Compact summary:
 * await logCacheSize();
 * → [ApolloCache] 87 cache keys — 142.3 KB — cached Apr 27, 09:14 AM
 *
 * Verbose per-key breakdown:
 * await logCacheSize({ verbose: true });
 * → collapsible table sorted largest-first, with a TOTAL row
 */
export async function logCacheSize({ verbose = false }: LogCacheSizeOptions = {}): Promise<void> {
  const snapshot = await dbGet(CACHE_KEY);

  if (snapshot === null) {
    console.log('[ApolloCache] No persisted snapshot found.');
    return;
  }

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

  const serialized = JSON.stringify(snapshot.data);
  const totalBytes = new TextEncoder().encode(serialized).byteLength;
  const keyCount = Object.keys(snapshot.data).length;

  const label = `[ApolloCache] ${keyCount.toString()} cache key${keyCount === 1 ? '' : 's'} — ${formatBytes(totalBytes)} — cached ${formatDate(snapshot.cachedAt)}`;

  if (!verbose) {
    console.log(label);
    return;
  }

  const rows = Object.entries(snapshot.data)
    .map(([key, value]) => ({
      key,
      bytes: new TextEncoder().encode(JSON.stringify(value)).byteLength,
    }))
    .sort((a, b) => b.bytes - a.bytes);

  console.group(label);

  console.table(
    Object.fromEntries([
      ...rows.map(({ key, bytes }) => [
        key,
        {
          size: formatBytes(bytes),
          share: `${Math.round((bytes / totalBytes) * 100).toString()}%`,
        },
      ]),
      [
        `TOTAL (${keyCount.toString()} key${keyCount === 1 ? '' : 's'})`,
        {
          size: formatBytes(totalBytes),
          share: '100%',
        },
      ],
    ]),
  );

  console.groupEnd();
}

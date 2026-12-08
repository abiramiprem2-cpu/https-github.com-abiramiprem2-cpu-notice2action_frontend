interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const DEFAULT_TTL_MS = 15_000;
const responseCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();

/**
 * Deduplicates concurrent identical GET requests and caches recent responses
 * for a short TTL to eliminate duplicate API calls across route transitions.
 */
export async function cachedFetch<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: { ttlMs?: number; forceRefresh?: boolean } = {}
): Promise<T> {
  const { ttlMs = DEFAULT_TTL_MS, forceRefresh = false } = options;

  if (!forceRefresh) {
    const existing = responseCache.get(key);
    if (existing && existing.expiresAt > Date.now()) {
      return existing.value as T;
    }

    const pending = inFlightRequests.get(key);
    if (pending) {
      return pending as Promise<T>;
    }
  } else {
    responseCache.delete(key);
  }

  const promise = fetcher()
    .then((result) => {
      responseCache.set(key, {
        value: result,
        expiresAt: Date.now() + ttlMs,
      });
      return result;
    })
    .finally(() => {
      inFlightRequests.delete(key);
    });

  inFlightRequests.set(key, promise);
  return promise;
}

/**
 * Invalidates all cached entries matching the given prefix.
 */
export function invalidateCachePrefix(prefix: string): void {
  for (const key of responseCache.keys()) {
    if (key.startsWith(prefix)) {
      responseCache.delete(key);
    }
  }
  for (const key of inFlightRequests.keys()) {
    if (key.startsWith(prefix)) {
      inFlightRequests.delete(key);
    }
  }
}

/**
 * Clears all cached API responses and in-flight entries (e.g. on logout).
 */
export function clearApiCache(): void {
  responseCache.clear();
  inFlightRequests.clear();
}

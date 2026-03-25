/**
 * Simple in-memory cache for page data
 * Reduces database load during traffic surges
 */

interface CacheEntry<T> {
	data: T;
	expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();

// Default TTL: 30 seconds (closures don't change that often)
const DEFAULT_TTL_MS = 30 * 1000;

/**
 * Get cached data or fetch fresh data
 */
export async function getCached<T>(
	key: string,
	fetchFn: () => Promise<T>,
	ttlMs: number = DEFAULT_TTL_MS
): Promise<T> {
	const now = Date.now();
	const cached = cache.get(key) as CacheEntry<T> | undefined;

	if (cached && cached.expiresAt > now) {
		return cached.data;
	}

	// Fetch fresh data
	const data = await fetchFn();

	// Store in cache
	cache.set(key, {
		data,
		expiresAt: now + ttlMs
	});

	return data;
}

/**
 * Invalidate a specific cache key
 */
export function invalidateCache(key: string): void {
	cache.delete(key);
}

/**
 * Invalidate all cache entries matching a prefix
 */
export function invalidateCachePrefix(prefix: string): void {
	for (const key of cache.keys()) {
		if (key.startsWith(prefix)) {
			cache.delete(key);
		}
	}
}

/**
 * Clear entire cache
 */
export function clearCache(): void {
	cache.clear();
}

/**
 * Get cache stats for monitoring
 */
export function getCacheStats(): { size: number; keys: string[] } {
	return {
		size: cache.size,
		keys: Array.from(cache.keys())
	};
}

// Clean up expired entries every minute
setInterval(() => {
	const now = Date.now();
	for (const [key, entry] of cache.entries()) {
		if (entry.expiresAt < now) {
			cache.delete(key);
		}
	}
}, 60 * 1000);

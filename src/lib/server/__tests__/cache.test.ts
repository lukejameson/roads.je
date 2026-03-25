import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import {
	getCached,
	invalidateCache,
	invalidateCachePrefix,
	clearCache,
	getCacheStats
} from '../cache';

describe('cache', () => {
	beforeEach(() => {
		clearCache();
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	describe('getCached', () => {
		it('should fetch and cache data on first call', async () => {
			const fetchFn = vi.fn().mockResolvedValue({ data: 'test' });
			const key = `test-${Date.now()}`;

			const result = await getCached(key, fetchFn);

			expect(result).toEqual({ data: 'test' });
			expect(fetchFn).toHaveBeenCalledTimes(1);
		});

		it('should return cached data on subsequent calls', async () => {
			const fetchFn = vi.fn().mockResolvedValue({ data: 'test' });
			const key = `cache-test-${Date.now()}`;

			await getCached(key, fetchFn);
			const result = await getCached(key, fetchFn);

			expect(result).toEqual({ data: 'test' });
			expect(fetchFn).toHaveBeenCalledTimes(1); // Only called once
		});

		it('should refetch after TTL expires', async () => {
			const fetchFn = vi
				.fn()
				.mockResolvedValueOnce({ data: 'first' })
				.mockResolvedValueOnce({ data: 'second' });
			const key = `ttl-test-${Date.now()}`;
			const ttl = 5000;

			const first = await getCached(key, fetchFn, ttl);
			expect(first).toEqual({ data: 'first' });

			// Advance time past TTL
			vi.advanceTimersByTime(6000);

			const second = await getCached(key, fetchFn, ttl);
			expect(second).toEqual({ data: 'second' });
			expect(fetchFn).toHaveBeenCalledTimes(2);
		});

		it('should use default TTL of 30 seconds', async () => {
			const fetchFn = vi
				.fn()
				.mockResolvedValueOnce({ data: 'first' })
				.mockResolvedValueOnce({ data: 'second' });
			const key = `default-ttl-${Date.now()}`;

			await getCached(key, fetchFn);

			// Should still be cached at 25 seconds
			vi.advanceTimersByTime(25000);
			await getCached(key, fetchFn);
			expect(fetchFn).toHaveBeenCalledTimes(1);

			// Should refetch after 31 seconds total
			vi.advanceTimersByTime(6000);
			await getCached(key, fetchFn);
			expect(fetchFn).toHaveBeenCalledTimes(2);
		});

		it('should cache different keys independently', async () => {
			const fetchFn1 = vi.fn().mockResolvedValue({ key: 'one' });
			const fetchFn2 = vi.fn().mockResolvedValue({ key: 'two' });

			const key1 = `key1-${Date.now()}`;
			const key2 = `key2-${Date.now()}`;

			const result1 = await getCached(key1, fetchFn1);
			const result2 = await getCached(key2, fetchFn2);

			expect(result1).toEqual({ key: 'one' });
			expect(result2).toEqual({ key: 'two' });
		});

		it('should handle async fetch errors', async () => {
			const error = new Error('Fetch failed');
			const fetchFn = vi.fn().mockRejectedValue(error);
			const key = `error-test-${Date.now()}`;

			await expect(getCached(key, fetchFn)).rejects.toThrow('Fetch failed');
		});
	});

	describe('invalidateCache', () => {
		it('should invalidate specific cache key', async () => {
			const fetchFn = vi
				.fn()
				.mockResolvedValueOnce({ data: 'first' })
				.mockResolvedValueOnce({ data: 'second' });
			const key = `invalidate-${Date.now()}`;

			await getCached(key, fetchFn);
			invalidateCache(key);
			const result = await getCached(key, fetchFn);

			expect(result).toEqual({ data: 'second' });
			expect(fetchFn).toHaveBeenCalledTimes(2);
		});

		it('should not affect other cache keys', async () => {
			const fetchFn = vi.fn().mockResolvedValue({ data: 'test' });
			const key1 = `keep-${Date.now()}`;
			const key2 = `remove-${Date.now()}`;

			await getCached(key1, fetchFn);
			await getCached(key2, fetchFn);

			invalidateCache(key2);

			// key1 should still be cached
			await getCached(key1, fetchFn);
			expect(fetchFn).toHaveBeenCalledTimes(2); // Initial 2 calls only
		});

		it('should handle invalidating non-existent key', () => {
			expect(() => invalidateCache('non-existent')).not.toThrow();
		});
	});

	describe('invalidateCachePrefix', () => {
		it('should invalidate all keys with prefix', async () => {
			const fetchFn = vi.fn().mockResolvedValue({ data: 'test' });
			const prefix = `prefix-${Date.now()}`;

			await getCached(`${prefix}-one`, fetchFn);
			await getCached(`${prefix}-two`, fetchFn);
			await getCached(`other-key`, fetchFn);

			invalidateCachePrefix(prefix);

			// Prefix keys should be invalidated
			await getCached(`${prefix}-one`, fetchFn);
			await getCached(`${prefix}-two`, fetchFn);
			// Other key should still be cached
			await getCached(`other-key`, fetchFn);

			// 3 initial + 2 refetched = 5
			expect(fetchFn).toHaveBeenCalledTimes(5);
		});

		it('should handle no matching prefixes', () => {
			expect(() => invalidateCachePrefix('non-existent-prefix')).not.toThrow();
		});
	});

	describe('clearCache', () => {
		it('should remove all cached entries', async () => {
			const fetchFn = vi.fn().mockResolvedValue({ data: 'test' });
			const ts = Date.now();

			await getCached(`key1-${ts}`, fetchFn);
			await getCached(`key2-${ts}`, fetchFn);
			await getCached(`key3-${ts}`, fetchFn);

			clearCache();

			await getCached(`key1-${ts}`, fetchFn);
			await getCached(`key2-${ts}`, fetchFn);
			await getCached(`key3-${ts}`, fetchFn);

			// 3 initial + 3 after clear = 6
			expect(fetchFn).toHaveBeenCalledTimes(6);
		});
	});

	describe('getCacheStats', () => {
		it('should return empty stats for empty cache', () => {
			const stats = getCacheStats();

			expect(stats.size).toBe(0);
			expect(stats.keys).toEqual([]);
		});

		it('should return correct size', async () => {
			const fetchFn = vi.fn().mockResolvedValue({ data: 'test' });
			const ts = Date.now();

			await getCached(`stat1-${ts}`, fetchFn);
			await getCached(`stat2-${ts}`, fetchFn);

			const stats = getCacheStats();

			expect(stats.size).toBe(2);
		});

		it('should return all keys', async () => {
			const fetchFn = vi.fn().mockResolvedValue({ data: 'test' });
			const ts = Date.now();

			await getCached(`keyA-${ts}`, fetchFn);
			await getCached(`keyB-${ts}`, fetchFn);

			const stats = getCacheStats();

			expect(stats.keys).toContain(`keyA-${ts}`);
			expect(stats.keys).toContain(`keyB-${ts}`);
		});
	});
});

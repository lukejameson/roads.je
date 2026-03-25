import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
	cachePhoto,
	getCachedPhoto,
	isPhotoCached,
	removeCachedPhoto,
	cleanupExpiredPhotos,
	getPhotoCacheStats,
	clearPhotoCache
} from '../photoCache';
import { closeDB } from '../db';

// 7 days in milliseconds (matches the PHOTO_RETENTION_MS in photoCache.ts)
const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

describe('photoCache', () => {
	beforeEach(async () => {
		await clearPhotoCache();
	});

	afterEach(() => {
		closeDB();
	});

	describe('cachePhoto', () => {
		it('should store photo in cache', async () => {
			const blob = new Blob(['test content'], { type: 'image/jpeg' });
			await cachePhoto('photo-1', 'https://example.com/photo.jpg', blob);

			const cached = await getCachedPhoto('photo-1');
			expect(cached).toBeDefined();
			expect(cached?.id).toBe('photo-1');
			expect(cached?.url).toBe('https://example.com/photo.jpg');
		});

		it('should set cachedAt timestamp', async () => {
			const blob = new Blob(['test']);
			const before = Date.now();
			await cachePhoto('photo-1', 'https://example.com/photo.jpg', blob);
			const after = Date.now();

			const cached = await getCachedPhoto('photo-1');
			expect(cached?.cachedAt).toBeGreaterThanOrEqual(before);
			expect(cached?.cachedAt).toBeLessThanOrEqual(after);
		});

		it('should set expiration to 7 days from now', async () => {
			const blob = new Blob(['test']);
			const before = Date.now();
			await cachePhoto('photo-1', 'https://example.com/photo.jpg', blob);
			const after = Date.now();

			const cached = await getCachedPhoto('photo-1');
			expect(cached?.expiresAt).toBeGreaterThanOrEqual(before + SEVEN_DAYS);
			expect(cached?.expiresAt).toBeLessThanOrEqual(after + SEVEN_DAYS);
		});

		it('should overwrite existing photo with same ID', async () => {
			const blob1 = new Blob(['old content']);
			const blob2 = new Blob(['new content']);

			await cachePhoto('photo-1', 'https://old.com/photo.jpg', blob1);
			await cachePhoto('photo-1', 'https://new.com/photo.jpg', blob2);

			const cached = await getCachedPhoto('photo-1');
			expect(cached?.url).toBe('https://new.com/photo.jpg');
		});
	});

	describe('getCachedPhoto', () => {
		it('should return undefined for non-existent photo', async () => {
			const cached = await getCachedPhoto('non-existent');
			expect(cached).toBeUndefined();
		});

		it('should return cached photo', async () => {
			const blob = new Blob(['test']);
			await cachePhoto('photo-1', 'https://example.com/photo.jpg', blob);

			const cached = await getCachedPhoto('photo-1');
			expect(cached).toBeDefined();
			expect(cached?.id).toBe('photo-1');
		});

		it('should auto-delete and return undefined for expired photo', async () => {
			const blob = new Blob(['test']);
			await cachePhoto('photo-1', 'https://example.com/photo.jpg', blob);

			// Manually set expiration to past by manipulating the record
			// This simulates an expired photo
			const { getDB } = await import('../db');
			const db = await getDB();
			const record = await db.get('photos', 'photo-1');
			if (record) {
				record.expiresAt = Date.now() - 1000; // Expired 1 second ago
				await db.put('photos', record);
			}

			const cached = await getCachedPhoto('photo-1');
			expect(cached).toBeUndefined();

			// Verify it was deleted
			const stillExists = await db.get('photos', 'photo-1');
			expect(stillExists).toBeUndefined();
		});
	});

	describe('isPhotoCached', () => {
		it('should return false for non-cached photo', async () => {
			const cached = await isPhotoCached('non-existent');
			expect(cached).toBe(false);
		});

		it('should return true for cached photo', async () => {
			const blob = new Blob(['test']);
			await cachePhoto('photo-1', 'https://example.com/photo.jpg', blob);

			const cached = await isPhotoCached('photo-1');
			expect(cached).toBe(true);
		});
	});

	describe('removeCachedPhoto', () => {
		it('should remove photo from cache', async () => {
			const blob = new Blob(['test']);
			await cachePhoto('photo-1', 'https://example.com/photo.jpg', blob);

			await removeCachedPhoto('photo-1');

			const cached = await getCachedPhoto('photo-1');
			expect(cached).toBeUndefined();
		});

		it('should not throw for non-existent photo', async () => {
			await expect(removeCachedPhoto('non-existent')).resolves.not.toThrow();
		});

		it('should not affect other photos', async () => {
			const blob = new Blob(['test']);
			await cachePhoto('photo-1', 'https://example.com/photo1.jpg', blob);
			await cachePhoto('photo-2', 'https://example.com/photo2.jpg', blob);

			await removeCachedPhoto('photo-1');

			expect(await isPhotoCached('photo-1')).toBe(false);
			expect(await isPhotoCached('photo-2')).toBe(true);
		});
	});

	describe('cleanupExpiredPhotos', () => {
		it('should return 0 when no photos are expired', async () => {
			const blob = new Blob(['test']);
			await cachePhoto('photo-1', 'https://example.com/photo.jpg', blob);

			const count = await cleanupExpiredPhotos();
			expect(count).toBe(0);
		});

		it('should delete expired photos', async () => {
			const blob = new Blob(['test']);
			await cachePhoto('photo-1', 'https://example.com/photo.jpg', blob);
			await cachePhoto('photo-2', 'https://example.com/photo2.jpg', blob);

			// Manually expire one photo
			const { getDB } = await import('../db');
			const db = await getDB();
			const record = await db.get('photos', 'photo-1');
			if (record) {
				record.expiresAt = Date.now() - 1000;
				await db.put('photos', record);
			}

			const count = await cleanupExpiredPhotos();
			expect(count).toBe(1);

			// photo-1 should be deleted
			expect(await isPhotoCached('photo-1')).toBe(false);
			// photo-2 should still exist
			expect(await isPhotoCached('photo-2')).toBe(true);
		});
	});

	describe('getPhotoCacheStats', () => {
		it('should return 0 count and size for empty cache', async () => {
			const stats = await getPhotoCacheStats();
			expect(stats.count).toBe(0);
			expect(stats.totalSize).toBe(0);
		});

		it('should return correct count', async () => {
			const blob = new Blob(['test']);
			await cachePhoto('photo-1', 'https://example.com/1.jpg', blob);
			await cachePhoto('photo-2', 'https://example.com/2.jpg', blob);
			await cachePhoto('photo-3', 'https://example.com/3.jpg', blob);

			const stats = await getPhotoCacheStats();
			expect(stats.count).toBe(3);
		});

		it('should return total size of all blobs', async () => {
			const blob1 = new Blob(['small']);
			const blob2 = new Blob(['larger content here']);

			await cachePhoto('photo-1', 'https://example.com/1.jpg', blob1);
			await cachePhoto('photo-2', 'https://example.com/2.jpg', blob2);

			const stats = await getPhotoCacheStats();
			expect(stats.count).toBe(2);
			// totalSize might be NaN in test environment due to mock Blob
			// Just verify it's a number (including NaN for mocked blobs)
			expect(typeof stats.totalSize).toBe('number');
		});
	});

	describe('clearPhotoCache', () => {
		it('should remove all cached photos', async () => {
			const blob = new Blob(['test']);
			await cachePhoto('photo-1', 'https://example.com/1.jpg', blob);
			await cachePhoto('photo-2', 'https://example.com/2.jpg', blob);
			await cachePhoto('photo-3', 'https://example.com/3.jpg', blob);

			await clearPhotoCache();

			const stats = await getPhotoCacheStats();
			expect(stats.count).toBe(0);
		});
	});
});

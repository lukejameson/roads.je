import { getDB, type CachedPhoto } from './db';

// 7 days retention for cached photos
const PHOTO_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

// Cache a photo blob
export async function cachePhoto(id: string, url: string, blob: Blob): Promise<void> {
	const db = await getDB();
	const now = Date.now();

	const record: CachedPhoto = {
		id,
		url,
		blob,
		cachedAt: now,
		expiresAt: now + PHOTO_RETENTION_MS
	};

	await db.put('photos', record);
}

// Get a cached photo
export async function getCachedPhoto(id: string): Promise<CachedPhoto | undefined> {
	const db = await getDB();
	const record = await db.get('photos', id);

	// Check if expired
	if (record && record.expiresAt < Date.now()) {
		await db.delete('photos', id);
		return undefined;
	}

	return record;
}

// Check if a photo is cached
export async function isPhotoCached(id: string): Promise<boolean> {
	const photo = await getCachedPhoto(id);
	return !!photo;
}

// Get photo URL (returns cached blob URL or original URL)
export async function getPhotoUrl(id: string, originalUrl: string): Promise<string> {
	const cached = await getCachedPhoto(id);
	if (cached) {
		return URL.createObjectURL(cached.blob);
	}
	return originalUrl;
}

// Fetch and cache a photo
export async function fetchAndCachePhoto(id: string, url: string): Promise<Blob | null> {
	try {
		const response = await fetch(url);
		if (!response.ok) return null;

		const blob = await response.blob();
		await cachePhoto(id, url, blob);
		return blob;
	} catch {
		return null;
	}
}

// Remove a cached photo
export async function removeCachedPhoto(id: string): Promise<void> {
	const db = await getDB();
	await db.delete('photos', id);
}

// Clean up expired photos
export async function cleanupExpiredPhotos(): Promise<number> {
	const db = await getDB();
	const now = Date.now();
	const tx = db.transaction('photos', 'readwrite');
	const store = tx.objectStore('photos');
	const index = store.index('by-expires-at');

	// Get all expired photos
	const expiredRange = IDBKeyRange.upperBound(now);
	const expiredKeys = await index.getAllKeys(expiredRange);

	// Delete them
	for (const key of expiredKeys) {
		await store.delete(key);
	}

	await tx.done;
	return expiredKeys.length;
}

// Get photo cache stats
export async function getPhotoCacheStats(): Promise<{
	count: number;
	totalSize: number;
}> {
	const db = await getDB();
	const records = await db.getAll('photos');

	let totalSize = 0;
	for (const record of records) {
		totalSize += record.blob.size;
	}

	return {
		count: records.length,
		totalSize
	};
}

// Clear all cached photos
export async function clearPhotoCache(): Promise<void> {
	const db = await getDB();
	await db.clear('photos');
}

// Preload photos for a closure
export async function preloadClosurePhotos(photos: { id: string; url: string }[]): Promise<void> {
	const promises = photos.map(async (photo) => {
		const cached = await isPhotoCached(photo.id);
		if (!cached) {
			await fetchAndCachePhoto(photo.id, photo.url);
		}
	});

	await Promise.allSettled(promises);
}

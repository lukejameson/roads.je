import { getDB, type OfflineClosureRecord } from './db';
import type { OfficialClosure, UserClosure } from '$lib/types';

// Deep clone to remove Svelte 5 Proxy objects (IndexedDB can't clone proxies)
function toPlainObject<T>(obj: T): T {
	return JSON.parse(JSON.stringify(obj));
}

// Cache closures to IndexedDB
export async function cacheClosures(
	closures: (OfficialClosure | UserClosure)[],
	type: 'official' | 'user'
): Promise<void> {
	const db = await getDB();
	const tx = db.transaction('closures', 'readwrite');
	const store = tx.objectStore('closures');
	const now = Date.now();

	// Clear existing closures of this type
	const index = store.index('by-type');
	const existingKeys = await index.getAllKeys(type);
	for (const key of existingKeys) {
		await store.delete(key);
	}

	// Add new closures (convert to plain objects to avoid Proxy cloning issues)
	for (const closure of closures) {
		const record: OfflineClosureRecord = {
			id: `${type}-${closure.id}`,
			type,
			data: toPlainObject(closure),
			syncedAt: now
		};
		await store.put(record);
	}

	await tx.done;
}

// Get cached closures from IndexedDB
export async function getCachedClosures(type: 'official' | 'user'): Promise<(OfficialClosure | UserClosure)[]> {
	const db = await getDB();
	const index = db.transaction('closures', 'readonly').objectStore('closures').index('by-type');
	const records = await index.getAll(type);
	return records.map((record) => record.data);
}

// Get all cached closures (both official and user)
export async function getAllCachedClosures(): Promise<{
	official: OfficialClosure[];
	user: UserClosure[];
}> {
	const db = await getDB();
	const records = await db.getAll('closures');

	const official: OfficialClosure[] = [];
	const user: UserClosure[] = [];

	for (const record of records) {
		if (record.type === 'official') {
			official.push(record.data as OfficialClosure);
		} else {
			user.push(record.data as UserClosure);
		}
	}

	return { official, user };
}

// Update a single closure in cache
export async function updateCachedClosure(
	closure: OfficialClosure | UserClosure,
	type: 'official' | 'user'
): Promise<void> {
	const db = await getDB();
	const record: OfflineClosureRecord = {
		id: `${type}-${closure.id}`,
		type,
		data: toPlainObject(closure),
		syncedAt: Date.now()
	};
	await db.put('closures', record);
}

// Remove a closure from cache
export async function removeCachedClosure(id: string, type: 'official' | 'user'): Promise<void> {
	const db = await getDB();
	await db.delete('closures', `${type}-${id}`);
}

// Clear all cached closures
export async function clearClosureCache(): Promise<void> {
	const db = await getDB();
	await db.clear('closures');
}

// Get cache stats
export async function getClosureCacheStats(): Promise<{
	officialCount: number;
	userCount: number;
	lastSyncedAt: number | null;
}> {
	const db = await getDB();
	const records = await db.getAll('closures');

	let officialCount = 0;
	let userCount = 0;
	let lastSyncedAt: number | null = null;

	for (const record of records) {
		if (record.type === 'official') {
			officialCount++;
		} else {
			userCount++;
		}
		if (!lastSyncedAt || record.syncedAt > lastSyncedAt) {
			lastSyncedAt = record.syncedAt;
		}
	}

	return { officialCount, userCount, lastSyncedAt };
}

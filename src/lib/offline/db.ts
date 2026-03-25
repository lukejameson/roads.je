import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { OfficialClosure, UserClosure } from '$lib/types';

const DB_NAME = 'roads-gg-offline';
const DB_VERSION = 2; // Incremented to handle version mismatch

export interface OfflineClosureRecord {
	id: string;
	type: 'official' | 'user';
	data: OfficialClosure | UserClosure;
	syncedAt: number;
}

export interface PendingSubmission {
	id: string;
	type: 'closure' | 'vote' | 'voteOfficial' | 'photo' | 'comment' | 'comment_delete' | 'comment_report' | 'photo_delete' | 'contact';
	payload: Record<string, unknown>;
	createdAt: number;
	retryCount: number;
	lastError?: string;
}

export interface CachedPhoto {
	id: string;
	url: string;
	blob: Blob;
	cachedAt: number;
	expiresAt: number;
}

export interface OfflineMetadata {
	key: string;
	value: string | number | boolean;
	updatedAt: number;
}

interface RoadsDBSchema extends DBSchema {
	closures: {
		key: string;
		value: OfflineClosureRecord;
		indexes: { 'by-type': string; 'by-synced-at': number };
	};
	pendingSubmissions: {
		key: string;
		value: PendingSubmission;
		indexes: { 'by-type': string; 'by-created-at': number };
	};
	photos: {
		key: string;
		value: CachedPhoto;
		indexes: { 'by-expires-at': number };
	};
	metadata: {
		key: string;
		value: OfflineMetadata;
	};
}

let db: IDBPDatabase<RoadsDBSchema> | null = null;

export async function getDB(): Promise<IDBPDatabase<RoadsDBSchema>> {
	if (db) return db;

	db = await openDB<RoadsDBSchema>(DB_NAME, DB_VERSION, {
		upgrade(database) {
			// Closures store
			if (!database.objectStoreNames.contains('closures')) {
				const closuresStore = database.createObjectStore('closures', { keyPath: 'id' });
				closuresStore.createIndex('by-type', 'type');
				closuresStore.createIndex('by-synced-at', 'syncedAt');
			}

			// Pending submissions store
			if (!database.objectStoreNames.contains('pendingSubmissions')) {
				const submissionsStore = database.createObjectStore('pendingSubmissions', { keyPath: 'id' });
				submissionsStore.createIndex('by-type', 'type');
				submissionsStore.createIndex('by-created-at', 'createdAt');
			}

			// Photos store
			if (!database.objectStoreNames.contains('photos')) {
				const photosStore = database.createObjectStore('photos', { keyPath: 'id' });
				photosStore.createIndex('by-expires-at', 'expiresAt');
			}

			// Metadata store
			if (!database.objectStoreNames.contains('metadata')) {
				database.createObjectStore('metadata', { keyPath: 'key' });
			}
		}
	});

	return db;
}

// Metadata helpers
export async function getMetadata(key: string): Promise<string | number | boolean | null> {
	const database = await getDB();
	const record = await database.get('metadata', key);
	return record?.value ?? null;
}

export async function setMetadata(key: string, value: string | number | boolean): Promise<void> {
	const database = await getDB();
	await database.put('metadata', {
		key,
		value,
		updatedAt: Date.now()
	});
}

export async function getLastSyncTime(): Promise<number | null> {
	const value = await getMetadata('lastSyncTime');
	return typeof value === 'number' ? value : null;
}

export async function setLastSyncTime(time: number): Promise<void> {
	await setMetadata('lastSyncTime', time);
}

// Close database connection
export function closeDB(): void {
	if (db) {
		db.close();
		db = null;
	}
}

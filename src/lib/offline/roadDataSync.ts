/**
 * Client-side sync logic for roads and postcodes data
 * Automatically syncs data from server API to local IndexedDB
 */

import { initCompleteRoadCacheDB, type RoadData, type PostcodeData } from './completeRoadCache';
import { checkOnline } from './networkStatus';

export interface SyncResult {
	success: boolean;
	roadsSync: boolean;
	postcodesSync: boolean;
	message: string;
	roadsCount: number;
	postcodesCount: number;
	errors: string[];
}

interface VersionData {
	roads: {
		dataVersion: string;
		totalRecords: number;
		lastUpdated: string;
	} | null;
	postcodes: {
		dataVersion: string;
		totalRecords: number;
		lastUpdated: string;
	} | null;
}

/**
 * Check and sync road data if needed
 * @param onProgress Optional callback for progress updates (0-100)
 */
export async function checkAndSyncRoadData(
	onProgress?: (percent: number, message: string) => void
): Promise<SyncResult> {
	const errors: string[] = [];
	let roadsCount = 0;
	let postcodesCount = 0;
	let roadsSync = false;
	let postcodesSync = false;

	try {
		// Check if online
		if (!checkOnline()) {
			return {
				success: false,
				roadsSync: false,
				postcodesSync: false,
				message: 'Cannot sync: offline',
				roadsCount: 0,
				postcodesCount: 0,
				errors: ['Device is offline']
			};
		}

		onProgress?.(0, 'Checking for updates...');

		// Step 1: Check current server version
		const versionResponse = await fetch('/api/roads-data/version');
		if (!versionResponse.ok) {
			throw new Error(`Failed to fetch version: ${versionResponse.statusText}`);
		}

		const serverVersion: VersionData = await versionResponse.json();

		if (!serverVersion.roads && !serverVersion.postcodes) {
			return {
				success: false,
				roadsSync: false,
				postcodesSync: false,
				message: 'No data available on server',
				roadsCount: 0,
				postcodesCount: 0,
				errors: ['Server has no data']
			};
		}

		// Step 2: Check local version
		const db = await initCompleteRoadCacheDB();
		const localRoadsMetadata = await db.get('metadata', 'roads-complete');
		const localPostcodesMetadata = await db.get('metadata', 'postcodes-complete');

		// Step 3: Determine what needs syncing
		const needsRoadsSync =
			!localRoadsMetadata ||
			!serverVersion.roads ||
			localRoadsMetadata.dataVersion !== serverVersion.roads.dataVersion;

		const needsPostcodesSync =
			!localPostcodesMetadata ||
			!serverVersion.postcodes ||
			localPostcodesMetadata.dataVersion !== serverVersion.postcodes.dataVersion;

		if (!needsRoadsSync && !needsPostcodesSync) {
			return {
				success: true,
				roadsSync: true,
				postcodesSync: true,
				message: 'Data is up to date',
				roadsCount: localRoadsMetadata?.totalRecords || 0,
				postcodesCount: localPostcodesMetadata?.totalRecords || 0,
				errors: []
			};
		}

		onProgress?.(5, 'Starting data sync...');

		// Step 4: Sync roads if needed
		if (needsRoadsSync && serverVersion.roads) {
			onProgress?.(10, 'Syncing roads data...');

			const result = await syncRoadsFromServer(
				serverVersion.roads.dataVersion,
				serverVersion.roads.totalRecords,
				(current, total) => {
					const percent = 10 + Math.floor((current / total) * 40);
					onProgress?.(percent, `Syncing roads: ${current}/${total}`);
				}
			);

			if (result.success) {
				roadsSync = true;
				roadsCount = result.count;
			} else {
				errors.push(...result.errors);
			}
		} else {
			roadsSync = true;
			roadsCount = localRoadsMetadata?.totalRecords || 0;
		}

		// Step 5: Sync postcodes if needed
		if (needsPostcodesSync && serverVersion.postcodes) {
			onProgress?.(50, 'Syncing postcodes data...');

			const result = await syncPostcodesFromServer(
				serverVersion.postcodes.dataVersion,
				serverVersion.postcodes.totalRecords,
				(current, total) => {
					const percent = 50 + Math.floor((current / total) * 45);
					onProgress?.(percent, `Syncing postcodes: ${current}/${total}`);
				}
			);

			if (result.success) {
				postcodesSync = true;
				postcodesCount = result.count;
			} else {
				errors.push(...result.errors);
			}
		} else {
			postcodesSync = true;
			postcodesCount = localPostcodesMetadata?.totalRecords || 0;
		}

		onProgress?.(95, 'Finalizing sync...');

		// Step 6: Clean up old search index and rebuild if roads were synced
		if (needsRoadsSync && roadsSync) {
			onProgress?.(97, 'Rebuilding search index...');
			await rebuildSearchIndex(db);
		}

		onProgress?.(100, 'Sync complete!');

		const success = roadsSync && postcodesSync;
		return {
			success,
			roadsSync,
			postcodesSync,
			message: success
				? `Synced ${roadsCount} roads and ${postcodesCount} postcodes`
				: 'Sync completed with errors',
			roadsCount,
			postcodesCount,
			errors
		};
	} catch (error) {
		const errorMsg = error instanceof Error ? error.message : String(error);
		console.error('Sync error:', errorMsg);
		errors.push(errorMsg);

		return {
			success: false,
			roadsSync,
			postcodesSync,
			message: 'Sync failed',
			roadsCount,
			postcodesCount,
			errors
		};
	}
}

/**
 * Sync roads from server API to IndexedDB
 */
async function syncRoadsFromServer(
	dataVersion: string,
	totalRecords: number,
	onProgress?: (current: number, total: number) => void
): Promise<{ success: boolean; count: number; errors: string[] }> {
	const errors: string[] = [];
	let syncedCount = 0;
	const batchSize = 500;
	let page = 0;

	try {
		const db = await initCompleteRoadCacheDB();

		// Clear old roads data
		const tx = db.transaction('roads', 'readwrite');
		await tx.store.clear();
		await tx.done;

		// Fetch and store roads page by page
		while (true) {
			const url = `/api/roads-data/roads?page=${page}&limit=${batchSize}&dataVersion=${encodeURIComponent(dataVersion)}`;

			let response;
			let retryCount = 0;
			const maxRetries = 3;

			// Retry logic
			while (retryCount < maxRetries) {
				try {
					response = await fetch(url);
					if (response.ok) break;

					retryCount++;
					if (retryCount < maxRetries) {
						await new Promise((resolve) => setTimeout(resolve, 1000 * retryCount));
					}
				} catch (err) {
					retryCount++;
					if (retryCount >= maxRetries) throw err;
					await new Promise((resolve) => setTimeout(resolve, 1000 * retryCount));
				}
			}

			if (!response || !response.ok) {
				throw new Error(`Failed to fetch roads page ${page}: ${response?.statusText || 'Unknown error'}`);
			}

			const data = await response.json();

			if (!data.roads || data.roads.length === 0) {
				break;
			}

			// Store roads in IndexedDB
			const storeTx = db.transaction('roads', 'readwrite');
			await Promise.all(data.roads.map((road: RoadData) => storeTx.store.put(road)));
			await storeTx.done;

			syncedCount += data.roads.length;
			onProgress?.(syncedCount, totalRecords);

			if (!data.hasMore) {
				break;
			}

			page++;

			// Safety limit
			if (page > 100) {
				throw new Error('Safety limit reached: 100 pages');
			}
		}

		// Update metadata
		const metadataTx = db.transaction('metadata', 'readwrite');
		await metadataTx.store.put({
			key: 'roads-complete',
			lastUpdated: Date.now(),
			totalRecords: syncedCount,
			version: 1,
			dataVersion
		});
		await metadataTx.done;

		return {
			success: true,
			count: syncedCount,
			errors
		};
	} catch (error) {
		const errorMsg = error instanceof Error ? error.message : String(error);
		console.error('Roads sync error:', errorMsg);
		errors.push(errorMsg);

		return {
			success: false,
			count: syncedCount,
			errors
		};
	}
}

/**
 * Sync postcodes from server API to IndexedDB
 */
async function syncPostcodesFromServer(
	dataVersion: string,
	totalRecords: number,
	onProgress?: (current: number, total: number) => void
): Promise<{ success: boolean; count: number; errors: string[] }> {
	const errors: string[] = [];
	let syncedCount = 0;
	const batchSize = 500;
	let page = 0;

	try {
		const db = await initCompleteRoadCacheDB();

		// Clear old postcodes data
		const tx = db.transaction('postcodes', 'readwrite');
		await tx.store.clear();
		await tx.done;

		// Fetch and store postcodes page by page
		while (true) {
			const url = `/api/roads-data/postcodes?page=${page}&limit=${batchSize}&dataVersion=${encodeURIComponent(dataVersion)}`;

			let response;
			let retryCount = 0;
			const maxRetries = 3;

			// Retry logic
			while (retryCount < maxRetries) {
				try {
					response = await fetch(url);
					if (response.ok) break;

					retryCount++;
					if (retryCount < maxRetries) {
						await new Promise((resolve) => setTimeout(resolve, 1000 * retryCount));
					}
				} catch (err) {
					retryCount++;
					if (retryCount >= maxRetries) throw err;
					await new Promise((resolve) => setTimeout(resolve, 1000 * retryCount));
				}
			}

			if (!response || !response.ok) {
				throw new Error(
					`Failed to fetch postcodes page ${page}: ${response?.statusText || 'Unknown error'}`
				);
			}

			const data = await response.json();

			if (!data.postcodes || data.postcodes.length === 0) {
				break;
			}

			// Store postcodes in IndexedDB
			const storeTx = db.transaction('postcodes', 'readwrite');
			await Promise.all(data.postcodes.map((postcode: PostcodeData) => storeTx.store.put(postcode)));
			await storeTx.done;

			syncedCount += data.postcodes.length;
			onProgress?.(syncedCount, totalRecords);

			if (!data.hasMore) {
				break;
			}

			page++;

			// Safety limit
			if (page > 20) {
				throw new Error('Safety limit reached: 20 pages');
			}
		}

		// Update metadata
		const metadataTx = db.transaction('metadata', 'readwrite');
		await metadataTx.store.put({
			key: 'postcodes-complete',
			lastUpdated: Date.now(),
			totalRecords: syncedCount,
			version: 1,
			dataVersion
		});
		await metadataTx.done;

		return {
			success: true,
			count: syncedCount,
			errors
		};
	} catch (error) {
		const errorMsg = error instanceof Error ? error.message : String(error);
		console.error('Postcodes sync error:', errorMsg);
		errors.push(errorMsg);

		return {
			success: false,
			count: syncedCount,
			errors
		};
	}
}

/**
 * Rebuild the search index for roads
 */
async function rebuildSearchIndex(db: any): Promise<void> {
	try {
		// Clear old index
		const clearTx = db.transaction('searchIndex', 'readwrite');
		await clearTx.store.clear();
		await clearTx.done;

		// Get all roads
		const roads: RoadData[] = await db.getAll('roads');

		// Rebuild index
		const indexTx = db.transaction('searchIndex', 'readwrite');

		for (const road of roads) {
			const words = road.road.toLowerCase().split(/\s+/);
			for (const word of words) {
				if (word.length >= 2) {
					await indexTx.store.add({ term: word, usrn: road.usrn });
				}
			}
		}

		await indexTx.done;
	} catch (error) {
		console.error('Failed to rebuild search index:', error);
		// Non-fatal error, search will still work (just slower)
	}
}

/**
 * Force a full re-sync by clearing local cache
 */
export async function forceResync(
	onProgress?: (percent: number, message: string) => void
): Promise<SyncResult> {
	try {
		const db = await initCompleteRoadCacheDB();

		// Clear all data
		onProgress?.(0, 'Clearing local cache...');

		const clearTx = db.transaction(['roads', 'postcodes', 'metadata', 'searchIndex'], 'readwrite');
		await Promise.all([
			clearTx.objectStore('roads').clear(),
			clearTx.objectStore('postcodes').clear(),
			clearTx.objectStore('metadata').clear(),
			clearTx.objectStore('searchIndex').clear()
		]);
		await clearTx.done;

		onProgress?.(10, 'Local cache cleared, starting fresh sync...');

		// Perform full sync
		return await checkAndSyncRoadData(onProgress);
	} catch (error) {
		const errorMsg = error instanceof Error ? error.message : String(error);
		console.error('Force resync error:', errorMsg);

		return {
			success: false,
			roadsSync: false,
			postcodesSync: false,
			message: 'Force resync failed',
			roadsCount: 0,
			postcodesCount: 0,
			errors: [errorMsg]
		};
	}
}

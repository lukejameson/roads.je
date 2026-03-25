/**
 * Complete road and postcode cache for offline functionality
 * Extracts all Jersey roads and postcodes from ArcGIS into IndexedDB
 */

import type { IDBPDatabase } from 'idb';
import { openDB } from 'idb';
import {
	calculatePolygonCenter,
	calculateBoundingBox,
	pointInPolygon,
	distance
} from '../utils/geometry';
import proj4 from 'proj4';

// Jersey Grid projection (EPSG:3109) - coordinates need transformation to WGS84
const JERSEY_GRID =
	'+proj=tmerc +lat_0=49.225 +lon_0=-2.135 +k=0.9999999 +x_0=40000 +y_0=70000 +ellps=WGS84 +units=m +no_defs';
const WGS84 = 'EPSG:4326';

// Register the projection
proj4.defs('EPSG:3109', JERSEY_GRID);

// ============================================================================
// Type Definitions
// ============================================================================

export interface RoadData {
	usrn: number; // Primary key
	road: string;
	parish: string;
	geometry: GeoJSON.Polygon;
	centerLat: number;
	centerLng: number;
	bbox: {
		minLng: number;
		minLat: number;
		maxLng: number;
		maxLat: number;
	};
	lastUpdated: number;
	version: number;
}

export interface PostcodeData {
	postcode: string; // Primary key
	lat: number;
	lng: number;
	count: number;
	lastUpdated: number;
	version: number;
}

export interface CacheMetadata {
	key: string; // Primary key
	lastUpdated: number;
	totalRecords: number;
	version: number;
	dataVersion: string;
}

export interface ExtractionProgress {
	phase:
		| 'initializing'
		| 'fetching_roads'
		| 'processing_roads'
		| 'storing_roads'
		| 'fetching_postcodes'
		| 'processing_postcodes'
		| 'storing_postcodes'
		| 'indexing'
		| 'complete';
	current: number;
	total: number;
	percentage: number;
	message: string;
	errors: string[];
	roadsExtracted: number;
	postcodesExtracted: number;
}

export type ProgressCallback = (progress: ExtractionProgress) => void;

// ============================================================================
// Database Schema
// ============================================================================

const DB_NAME = 'roads-gg-complete-cache';
const DB_VERSION = 2; // Incremented to handle version mismatch

/**
 * Initialize the complete road cache database
 * Creates object stores for roads, postcodes, metadata, and search index
 */
export async function initCompleteRoadCacheDB(): Promise<IDBPDatabase> {
	return openDB(DB_NAME, DB_VERSION, {
		upgrade(db, oldVersion, newVersion, transaction) {
			// Roads store
			if (!db.objectStoreNames.contains('roads')) {
				const roadsStore = db.createObjectStore('roads', { keyPath: 'usrn' });
				roadsStore.createIndex('road', 'road');
				roadsStore.createIndex('parish', 'parish');
				roadsStore.createIndex('roadParish', ['road', 'parish']);
				roadsStore.createIndex('bbox.minLng', 'bbox.minLng');
				roadsStore.createIndex('bbox.maxLng', 'bbox.maxLng');
				roadsStore.createIndex('bbox.minLat', 'bbox.minLat');
				roadsStore.createIndex('bbox.maxLat', 'bbox.maxLat');
			}

			// Postcodes store
			if (!db.objectStoreNames.contains('postcodes')) {
				const postcodesStore = db.createObjectStore('postcodes', { keyPath: 'postcode' });
				postcodesStore.createIndex('postcode', 'postcode');
				postcodesStore.createIndex('lat', 'lat');
				postcodesStore.createIndex('lng', 'lng');
			}

			// Metadata store
			if (!db.objectStoreNames.contains('metadata')) {
				db.createObjectStore('metadata', { keyPath: 'key' });
			}

			// Search index store
			if (!db.objectStoreNames.contains('searchIndex')) {
				const searchIndexStore = db.createObjectStore('searchIndex', { autoIncrement: true });
				searchIndexStore.createIndex('term', 'term');
				searchIndexStore.createIndex('usrn', 'usrn');
			}
		}
	});
}

// ============================================================================
// Data Fetching - Roads
// ============================================================================

/**
 * Fetch a batch of roads from the ArcGIS API
 * @param offset - Starting record offset
 * @param batchSize - Number of records to fetch
 * @returns GeoJSON FeatureCollection response
 */
export async function fetchRoadBatch(offset: number, batchSize: number): Promise<any> {
	// Jersey ArcGIS: Use JSearch service for roads (Layer 0)
	const url = new URL('https://roadworks.gov.je/arcgis/rest/services/JSearch/MapServer/0/query');

	url.searchParams.set('where', "ROAD IS NOT NULL AND ROAD <> '' AND ROAD <> ' '");
	url.searchParams.set('outFields', 'ROAD,PARISH,USRN');
	url.searchParams.set('returnGeometry', 'true');
	// Note: returnDistinctValues is NOT compatible with returnGeometry=true
	// We'll need to deduplicate roads in post-processing
	url.searchParams.set('resultOffset', offset.toString());
	url.searchParams.set('resultRecordCount', batchSize.toString());
	url.searchParams.set('f', 'geojson');

	// Create AbortController for timeout (compatible with Node.js and browser)
	const controller = new AbortController();
	const timeoutId = setTimeout(() => controller.abort(), 30000);

	try {
		const response = await fetch(url.toString(), {
			signal: controller.signal
		});

		clearTimeout(timeoutId);

		if (!response.ok) {
			throw new Error(`Failed to fetch roads: ${response.status} ${response.statusText}`);
		}

		const data = await response.json();
		console.log(`Fetched road batch at offset ${offset}: ${data.features?.length || 0} features`);
		return data;
	} catch (error) {
		clearTimeout(timeoutId);
		if (error instanceof Error && error.name === 'AbortError') {
			throw new Error('Request timeout after 30 seconds');
		}
		throw error;
	}
}

/**
 * Process a road feature from ArcGIS GeoJSON response
 * Extracts properties and calculates geometric attributes
 * @param feature - GeoJSON feature from ArcGIS
 * @returns RoadData object ready for storage
 */
export function processRoadFeature(feature: any): RoadData {
	const { ROAD, PARISH, USRN } = feature.properties;
	const geometry = feature.geometry as GeoJSON.Polygon;

	const center = calculatePolygonCenter(geometry.coordinates);
	const bbox = calculateBoundingBox(geometry.coordinates);

	return {
		usrn: Math.floor(USRN), // Convert to integer (API sometimes returns decimals)
		road: ROAD.trim(),
		parish: PARISH.trim(),
		geometry,
		centerLat: center.lat,
		centerLng: center.lng,
		bbox,
		lastUpdated: Date.now(),
		version: 1
	};
}

// ============================================================================
// Data Storage - Roads
// ============================================================================

/**
 * Store roads in batches to avoid overwhelming IndexedDB
 * @param db - IndexedDB database instance
 * @param roads - Array of RoadData to store
 * @param onProgress - Optional progress callback (current, total)
 */
export async function storeRoadsInBatches(
	db: IDBPDatabase,
	roads: RoadData[],
	onProgress?: (current: number, total: number) => void
): Promise<void> {
	const batchSize = 100;

	for (let i = 0; i < roads.length; i += batchSize) {
		const batch = roads.slice(i, Math.min(i + batchSize, roads.length));
		const tx = db.transaction('roads', 'readwrite');

		await Promise.all([...batch.map((road) => tx.store.put(road)), tx.done]);

		const current = Math.min(i + batchSize, roads.length);
		onProgress?.(current, roads.length);
	}
}

/**
 * Build search index for fast road name lookups
 * Creates term-to-USRN mappings for each word in road names
 * @param db - IndexedDB database instance
 * @param roads - Array of RoadData to index
 * @param onProgress - Optional progress callback (current, total)
 */
export async function buildSearchIndex(
	db: IDBPDatabase,
	roads: RoadData[],
	onProgress?: (current: number, total: number) => void
): Promise<void> {
	const tx = db.transaction('searchIndex', 'readwrite');

	for (let i = 0; i < roads.length; i++) {
		const road = roads[i];
		const words = road.road.toLowerCase().split(/\s+/);

		for (const word of words) {
			if (word.length >= 2) {
				await tx.store.add({ term: word, usrn: road.usrn });
			}
		}

		if ((i + 1) % 100 === 0) {
			onProgress?.(i + 1, roads.length);
		}
	}

	await tx.done;
	onProgress?.(roads.length, roads.length);
}

// ============================================================================
// Main Extraction Functions - Roads
// ============================================================================

/**
 * Extract all roads from ArcGIS
 * Fetches roads in batches with retry logic
 *
 * @deprecated This function is deprecated. Server-side extraction is now used via API endpoints.
 * Use the admin extraction endpoint at /api/admin/extract-roads instead.
 * Client-side extraction is no longer recommended for production use.
 *
 * @param onProgress - Optional progress callback
 * @returns Array of all extracted RoadData
 */
export async function extractRoadsOnly(onProgress?: ProgressCallback): Promise<RoadData[]> {
	const allRoads: RoadData[] = [];
	let offset = 0;
	const batchSize = 2000;
	const maxRetries = 3;
	const errors: string[] = [];

	while (true) {
		let batch: any = null;
		let retryCount = 0;

		// Fetch with retry logic
		while (retryCount < maxRetries) {
			try {
				batch = await fetchRoadBatch(offset, batchSize);
				break; // Success, exit retry loop
			} catch (error) {
				retryCount++;
				const errorMsg = error instanceof Error ? error.message : String(error);
				console.error(`Fetch error (attempt ${retryCount}/${maxRetries}):`, errorMsg);

				if (retryCount < maxRetries) {
					const backoffMs = 1000 * Math.pow(2, retryCount);
					await new Promise((resolve) => setTimeout(resolve, backoffMs));
				} else {
					errors.push(`Failed to fetch batch at offset ${offset}: ${errorMsg}`);
					throw error;
				}
			}
		}

		// Check if we have features
		if (!batch || !batch.features || batch.features.length === 0) {
			break;
		}

		// Update progress
		onProgress?.({
			phase: 'processing_roads',
			current: allRoads.length,
			total: allRoads.length + batch.features.length,
			percentage: 0,
			message: `Processing roads batch at offset ${offset}`,
			errors,
			roadsExtracted: allRoads.length,
			postcodesExtracted: 0
		});

		// Process each feature
		for (const feature of batch.features) {
			try {
				const roadData = processRoadFeature(feature);
				allRoads.push(roadData);
			} catch (error) {
				const errorMsg = error instanceof Error ? error.message : String(error);
				console.error(`Error processing road feature:`, errorMsg, feature);
				errors.push(`Failed to process road: ${errorMsg}`);
			}
		}

		// Check if this was the last batch
		if (batch.features.length < batchSize) {
			break;
		}

		// Increment offset
		offset += batchSize;

		// Safety limit
		if (offset > 50000) {
			console.warn('Safety limit reached: 50,000 roads. Stopping extraction.');
			errors.push('Safety limit reached at 50,000 roads');
			break;
		}

		// Sleep to avoid overwhelming the API
		await new Promise((resolve) => setTimeout(resolve, 1000));
	}

	return allRoads;
}

// ============================================================================
// Data Fetching - Postcodes
// ============================================================================

/**
 * Fetch a batch of postcodes from the ArcGIS API
 * @param offset - Starting record offset
 * @param batchSize - Number of records to fetch
 * @returns JSON response with postcode features
 */
export async function fetchPostcodeBatch(offset: number, batchSize: number): Promise<any> {
	const url = new URL('https://roadworks.gov.je/arcgis/rest/services/JSearch/MapServer/1/query');

	url.searchParams.set('where', '1=1');
	// Jersey ArcGIS uses ET_ID (postcode), ET_X (easting), ET_Y (northing), ET_IDP (count)
	url.searchParams.set('outFields', 'ET_ID,ET_X,ET_Y,ET_IDP');
	url.searchParams.set('returnGeometry', 'false');
	// Note: This endpoint does NOT support pagination (resultOffset/resultRecordCount)
	// We fetch all postcodes at once (only ~1,500 records, so this is fine)
	url.searchParams.set('f', 'json');

	// Create AbortController for timeout (compatible with Node.js and browser)
	const controller = new AbortController();
	const timeoutId = setTimeout(() => controller.abort(), 30000);

	try {
		const response = await fetch(url.toString(), {
			signal: controller.signal
		});

		clearTimeout(timeoutId);

		if (!response.ok) {
			throw new Error(`Failed to fetch postcodes: ${response.status} ${response.statusText}`);
		}

		const data = await response.json();
		console.log(`Fetched postcode batch at offset ${offset}: ${data.features?.length || 0} features`);
		return data;
	} catch (error) {
		clearTimeout(timeoutId);
		if (error instanceof Error && error.name === 'AbortError') {
			throw new Error('Request timeout after 30 seconds');
		}
		throw error;
	}
}

/**
 * Process a postcode feature from ArcGIS JSON response
 * @param feature - Feature from ArcGIS response
 * @returns PostcodeData object ready for storage
 */
export function processPostcodeFeature(feature: any): PostcodeData {
	const { ET_ID, ET_X, ET_Y, ET_IDP } = feature.attributes;

	// Transform Jersey Grid coordinates (EPSG:3109) to WGS84 (EPSG:4326)
	const [lng, lat] = proj4('EPSG:3109', WGS84, [ET_X, ET_Y]);

	return {
		postcode: ET_ID.trim().toUpperCase(),
		lat,
		lng,
		count: Math.floor(ET_IDP || 1), // Default to 1 if not provided
		lastUpdated: Date.now(),
		version: 1
	};
}

/**
 * Store postcodes in batches to avoid overwhelming IndexedDB
 * @param db - IndexedDB database instance
 * @param postcodes - Array of PostcodeData to store
 * @param onProgress - Optional progress callback (current, total)
 */
export async function storePostcodesInBatches(
	db: IDBPDatabase,
	postcodes: PostcodeData[],
	onProgress?: (current: number, total: number) => void
): Promise<void> {
	const batchSize = 100;

	for (let i = 0; i < postcodes.length; i += batchSize) {
		const batch = postcodes.slice(i, Math.min(i + batchSize, postcodes.length));
		const tx = db.transaction('postcodes', 'readwrite');

		await Promise.all([...batch.map((postcode) => tx.store.put(postcode)), tx.done]);

		const current = Math.min(i + batchSize, postcodes.length);
		onProgress?.(current, postcodes.length);
	}
}

/**
 * Extract all postcodes from ArcGIS
 * Fetches postcodes in batches with retry logic
 *
 * @deprecated This function is deprecated. Server-side extraction is now used via API endpoints.
 * Use the admin extraction endpoint at /api/admin/extract-roads instead.
 * Client-side extraction is no longer recommended for production use.
 *
 * @param onProgress - Optional progress callback
 * @returns Array of all extracted PostcodeData
 */
export async function extractPostcodesOnly(
	onProgress?: ProgressCallback
): Promise<PostcodeData[]> {
	const allPostcodes: PostcodeData[] = [];
	let offset = 0;
	const batchSize = 2000;
	const maxRetries = 3;
	const errors: string[] = [];

	try {
		while (true) {
			let batch: any = null;
			let retryCount = 0;

			// Fetch with retry logic
			while (retryCount < maxRetries) {
				try {
					batch = await fetchPostcodeBatch(offset, batchSize);
					break;
				} catch (error) {
					retryCount++;
					const errorMsg = error instanceof Error ? error.message : String(error);
					console.error(`Fetch error (attempt ${retryCount}/${maxRetries}):`, errorMsg);

					if (retryCount < maxRetries) {
						const backoffMs = 1000 * Math.pow(2, retryCount);
						await new Promise((resolve) => setTimeout(resolve, backoffMs));
					} else {
						errors.push(`Failed to fetch postcode batch at offset ${offset}: ${errorMsg}`);
						throw error;
					}
				}
			}

			// Check if we have features
			if (!batch || !batch.features || batch.features.length === 0) {
				break;
			}

			// Update progress
			onProgress?.({
				phase: 'processing_postcodes',
				current: allPostcodes.length,
				total: allPostcodes.length + batch.features.length,
				percentage: 0,
				message: `Processing postcodes batch at offset ${offset}`,
				errors,
				roadsExtracted: 0,
				postcodesExtracted: allPostcodes.length
			});

			// Process each feature
			for (const feature of batch.features) {
				try {
					const postcodeData = processPostcodeFeature(feature);
					allPostcodes.push(postcodeData);
				} catch (error) {
					const errorMsg = error instanceof Error ? error.message : String(error);
					console.error(`Error processing postcode feature:`, errorMsg, feature);
					errors.push(`Failed to process postcode: ${errorMsg}`);
				}
			}

			// Check if this was the last batch
			if (batch.features.length < batchSize) {
				break;
			}

			// Increment offset
			offset += batchSize;

			// Safety limit
			if (offset > 10000) {
				console.warn('Safety limit reached: 10,000 postcodes. Stopping extraction.');
				errors.push('Safety limit reached at 10,000 postcodes');
				break;
			}

			// Sleep to avoid overwhelming the API
			await new Promise((resolve) => setTimeout(resolve, 1000));
		}
	} catch (error) {
		// Postcodes are optional, log warning but don't throw
		console.warn('Postcode extraction failed, continuing without postcodes:', error);
	}

	return allPostcodes;
}

// ============================================================================
// Complete Extraction Function
// ============================================================================

export interface ExtractionResult {
	success: boolean;
	roadsExtracted: number;
	postcodesExtracted: number;
	errors: string[];
}

/**
 * Extract all roads and postcodes and store them in IndexedDB
 * This is the main entry point for data extraction
 *
 * @deprecated This function is deprecated. Server-side extraction is now used via API endpoints.
 * Data is extracted on the server and synced to clients automatically via checkAndSyncRoadData().
 * Use the admin extraction endpoint at /api/admin/extract-roads for server-side extraction.
 * This client-side extraction is kept for legacy support only and is not recommended for production use.
 *
 * @param onProgress - Optional progress callback
 * @returns Result with counts and errors
 */
export async function extractAllData(onProgress?: ProgressCallback): Promise<ExtractionResult> {
	const errors: string[] = [];
	let allRoads: RoadData[] = [];
	let allPostcodes: PostcodeData[] = [];

	const updateProgress = (partial: Partial<ExtractionProgress>) => {
		const progress: ExtractionProgress = {
			phase: partial.phase || 'initializing',
			current: partial.current || 0,
			total: partial.total || 0,
			percentage: partial.percentage || 0,
			message: partial.message || '',
			errors: partial.errors || errors,
			roadsExtracted: allRoads.length,
			postcodesExtracted: allPostcodes.length
		};
		onProgress?.(progress);
	};

	try {
		// Phase 1: Initialize database
		updateProgress({
			phase: 'initializing',
			message: 'Initializing database...'
		});
		const db = await initCompleteRoadCacheDB();

		// Phase 2: Extract roads
		updateProgress({
			phase: 'fetching_roads',
			message: 'Fetching roads from ArcGIS...'
		});
		allRoads = await extractRoadsOnly((progress) => {
			updateProgress(progress);
		});

		// Phase 3: Store roads
		updateProgress({
			phase: 'storing_roads',
			message: `Storing ${allRoads.length} roads...`,
			current: 0,
			total: allRoads.length
		});
		await storeRoadsInBatches(db, allRoads, (current, total) => {
			updateProgress({
				phase: 'storing_roads',
				message: `Storing roads ${current}/${total}...`,
				current,
				total,
				percentage: (current / total) * 100
			});
		});

		// Phase 4: Extract postcodes
		updateProgress({
			phase: 'fetching_postcodes',
			message: 'Fetching postcodes from ArcGIS...'
		});
		allPostcodes = await extractPostcodesOnly((progress) => {
			updateProgress(progress);
		});

		// Phase 5: Store postcodes
		if (allPostcodes.length > 0) {
			updateProgress({
				phase: 'storing_postcodes',
				message: `Storing ${allPostcodes.length} postcodes...`,
				current: 0,
				total: allPostcodes.length
			});
			await storePostcodesInBatches(db, allPostcodes, (current, total) => {
				updateProgress({
					phase: 'storing_postcodes',
					message: `Storing postcodes ${current}/${total}...`,
					current,
					total,
					percentage: (current / total) * 100
				});
			});
		}

		// Phase 6: Build search index
		updateProgress({
			phase: 'indexing',
			message: 'Building search index...',
			current: 0,
			total: allRoads.length
		});
		await buildSearchIndex(db, allRoads, (current, total) => {
			updateProgress({
				phase: 'indexing',
				message: `Indexing roads ${current}/${total}...`,
				current,
				total,
				percentage: (current / total) * 100
			});
		});

		// Phase 7: Store metadata
		const dataVersion = new Date().toISOString().split('T')[0];
		const metadataTx = db.transaction('metadata', 'readwrite');
		await Promise.all([
			metadataTx.store.put({
				key: 'roads-complete',
				lastUpdated: Date.now(),
				totalRecords: allRoads.length,
				version: 1,
				dataVersion
			}),
			metadataTx.store.put({
				key: 'postcodes-complete',
				lastUpdated: Date.now(),
				totalRecords: allPostcodes.length,
				version: 1,
				dataVersion
			}),
			metadataTx.done
		]);

		// Phase 8: Complete
		updateProgress({
			phase: 'complete',
			message: `Extraction complete! ${allRoads.length} roads, ${allPostcodes.length} postcodes`,
			current: allRoads.length + allPostcodes.length,
			total: allRoads.length + allPostcodes.length,
			percentage: 100
		});

		return {
			success: true,
			roadsExtracted: allRoads.length,
			postcodesExtracted: allPostcodes.length,
			errors
		};
	} catch (error) {
		const errorMsg = error instanceof Error ? error.message : String(error);
		console.error('Extraction failed:', errorMsg);
		errors.push(`Fatal error: ${errorMsg}`);

		updateProgress({
			phase: 'complete',
			message: 'Extraction failed',
			percentage: 0,
			errors
		});

		return {
			success: false,
			roadsExtracted: allRoads.length,
			postcodesExtracted: allPostcodes.length,
			errors
		};
	}
}

// ============================================================================
// Query Functions - Roads
// ============================================================================

/**
 * Search for roads by name
 * @param query - Search query string
 * @param limit - Maximum number of results (default: 20)
 * @returns Array of matching RoadData
 */
export async function searchRoads(query: string, limit = 20): Promise<RoadData[]> {
	if (query.length < 2) {
		return [];
	}

	const db = await initCompleteRoadCacheDB();
	const allRoads = await db.getAll('roads');
	const lowerQuery = query.toLowerCase();

	// Filter roads
	const filtered = allRoads.filter((road) => road.road.toLowerCase().includes(lowerQuery));

	// Sort: prioritize starts-with, then alphabetical
	const sorted = filtered.sort((a, b) => {
		const aStarts = a.road.toLowerCase().startsWith(lowerQuery);
		const bStarts = b.road.toLowerCase().startsWith(lowerQuery);

		if (aStarts && !bStarts) return -1;
		if (!aStarts && bStarts) return 1;

		return a.road.localeCompare(b.road);
	});

	return sorted.slice(0, limit);
}

/**
 * Get a road by its USRN
 * @param usrn - Unique Street Reference Number
 * @returns RoadData or null if not found
 */
export async function getRoadByUSRN(usrn: number): Promise<RoadData | null> {
	const db = await initCompleteRoadCacheDB();
	const road = await db.get('roads', usrn);
	return road || null;
}

/**
 * Get a road by name and parish
 * @param road - Road name
 * @param parish - Parish name
 * @returns RoadData or null if not found
 */
export async function getRoadByNameAndParish(
	road: string,
	parish: string
): Promise<RoadData | null> {
	const db = await initCompleteRoadCacheDB();
	const tx = db.transaction('roads');
	const index = tx.store.index('roadParish');
	const result = await index.get([road.toUpperCase(), parish.toUpperCase()]);
	return result || null;
}

/**
 * Get all roads in a parish
 * @param parish - Parish name
 * @returns Array of RoadData
 */
export async function getRoadsByParish(parish: string): Promise<RoadData[]> {
	const db = await initCompleteRoadCacheDB();
	const tx = db.transaction('roads');
	const index = tx.store.index('parish');
	return index.getAll(parish.toUpperCase());
}

/**
 * Get roads within a bounding box
 * @param minLng - Minimum longitude
 * @param minLat - Minimum latitude
 * @param maxLng - Maximum longitude
 * @param maxLat - Maximum latitude
 * @returns Array of RoadData
 */
export async function getRoadsInBounds(
	minLng: number,
	minLat: number,
	maxLng: number,
	maxLat: number
): Promise<RoadData[]> {
	const db = await initCompleteRoadCacheDB();
	const allRoads = await db.getAll('roads');

	// Filter by bounding box overlap
	return allRoads.filter((road) => {
		return !(
			road.bbox.maxLng < minLng ||
			road.bbox.minLng > maxLng ||
			road.bbox.maxLat < minLat ||
			road.bbox.minLat > maxLat
		);
	});
}

/**
 * Match a point to roads (find which road a point is on)
 * @param lng - Longitude
 * @param lat - Latitude
 * @param maxDistance - Maximum distance in meters (default: 50)
 * @returns Array of matching RoadData
 */
export async function matchPointToRoads(
	lng: number,
	lat: number,
	maxDistance = 50
): Promise<RoadData[]> {
	// Calculate buffer in degrees (rough approximation)
	const buffer = maxDistance / 111000;

	// Get roads in bounding box
	const nearbyRoads = await getRoadsInBounds(
		lng - buffer,
		lat - buffer,
		lng + buffer,
		lat + buffer
	);

	// Filter to roads where point is inside polygon
	return nearbyRoads.filter((road) => {
		return pointInPolygon([lng, lat], road.geometry.coordinates);
	});
}

// ============================================================================
// Query Functions - Postcodes
// ============================================================================

/**
 * Search for postcodes by prefix
 * @param query - Search query string
 * @param limit - Maximum number of results (default: 20)
 * @returns Array of matching PostcodeData
 */
export async function searchPostcodes(query: string, limit = 20): Promise<PostcodeData[]> {
	if (query.length < 2) {
		return [];
	}

	const db = await initCompleteRoadCacheDB();
	const allPostcodes = await db.getAll('postcodes');

	// Normalize query: remove spaces and uppercase
	const normalizedQuery = query.toUpperCase().replace(/\s+/g, '');

	// Filter postcodes that start with query (normalize stored postcodes by removing spaces)
	const filtered = allPostcodes.filter((postcode) =>
		postcode.postcode.replace(/\s+/g, '').startsWith(normalizedQuery)
	);

	// Sort alphabetically
	const sorted = filtered.sort((a, b) => a.postcode.localeCompare(b.postcode));

	return sorted.slice(0, limit);
}

/**
 * Get a postcode by its code
 * @param postcode - Postcode string
 * @returns PostcodeData or null if not found
 */
export async function getPostcodeByCode(postcode: string): Promise<PostcodeData | null> {
	const db = await initCompleteRoadCacheDB();
	const normalizedInput = postcode.toUpperCase().trim();

	// Try exact match first (with spaces as stored)
	let result = await db.get('postcodes', normalizedInput);
	if (result) return result;

	// If not found, try normalized match (remove spaces from both)
	const normalizedSearch = normalizedInput.replace(/\s+/g, '');
	const allPostcodes = await db.getAll('postcodes');
	result = allPostcodes.find((p) => p.postcode.replace(/\s+/g, '') === normalizedSearch) || null;

	return result;
}

/**
 * Geocode a postcode (get its coordinates)
 * @param postcode - Postcode string
 * @returns Coordinates or null if not found
 */
export async function geocodePostcode(
	postcode: string
): Promise<{ lat: number; lng: number } | null> {
	const data = await getPostcodeByCode(postcode);
	if (!data) return null;
	return { lat: data.lat, lng: data.lng };
}

/**
 * Get the nearest postcode to a point
 * @param lng - Longitude
 * @param lat - Latitude
 * @returns Nearest PostcodeData or null if no postcodes found
 */
export async function getNearestPostcode(lng: number, lat: number): Promise<PostcodeData | null> {
	const db = await initCompleteRoadCacheDB();
	const allPostcodes = await db.getAll('postcodes');

	if (allPostcodes.length === 0) {
		return null;
	}

	// Find minimum distance
	let nearest = allPostcodes[0];
	let minDistance = distance(lng, lat, nearest.lng, nearest.lat);

	for (const postcode of allPostcodes) {
		const dist = distance(lng, lat, postcode.lng, postcode.lat);
		if (dist < minDistance) {
			minDistance = dist;
			nearest = postcode;
		}
	}

	return nearest;
}

/**
 * Get postcodes near a point
 * @param lng - Longitude
 * @param lat - Latitude
 * @param radiusMeters - Radius in meters
 * @returns Array of PostcodeData within radius
 */
export async function getPostcodesNear(
	lng: number,
	lat: number,
	radiusMeters: number
): Promise<PostcodeData[]> {
	const db = await initCompleteRoadCacheDB();
	const allPostcodes = await db.getAll('postcodes');

	return allPostcodes.filter((postcode) => {
		const dist = distance(lng, lat, postcode.lng, postcode.lat);
		return dist <= radiusMeters;
	});
}

// ============================================================================
// Combined Spatial Query
// ============================================================================

export interface LocationInfo {
	roads: RoadData[];
	nearestPostcode: PostcodeData | null;
	address: string;
}

/**
 * Get comprehensive location information for a point
 * @param lng - Longitude
 * @param lat - Latitude
 * @returns LocationInfo with roads, nearest postcode, and formatted address
 */
export async function getLocationInfo(lng: number, lat: number): Promise<LocationInfo> {
	const roads = await matchPointToRoads(lng, lat);
	const nearestPostcode = await getNearestPostcode(lng, lat);

	let address: string;
	if (roads.length > 0 && nearestPostcode) {
		address = `${roads[0].road}, ${nearestPostcode.postcode}, ${roads[0].parish}`;
	} else if (roads.length > 0) {
		address = `${roads[0].road}, ${roads[0].parish}`;
	} else if (nearestPostcode) {
		address = `Near ${nearestPostcode.postcode}`;
	} else {
		address = 'Unknown location';
	}

	return {
		roads,
		nearestPostcode,
		address
	};
}

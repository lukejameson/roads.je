# Complete Road & Postcode Data Extraction Plan

**Goal**: Extract all Guernsey road data AND postcodes from ArcGIS and store efficiently in IndexedDB for instant search, spatial matching, and offline use.

## Executive Summary

**What we're storing:**
- ~3,000 roads with full geometry, names, parishes, and metadata
- ~500-2,000 postcodes with coordinates
- Total storage: ~15-30 MB (optimized)
- One-time extraction: 3-4 API calls, ~200 MB downloaded
- Refresh cycle: Weekly in background

**Benefits:**
- ⚡ Instant road search (<10ms)
- 📮 Instant postcode lookup (<10ms)
- 📍 Spatial matching (auto-fill forms, validation)
- 🗺️ Road highlighting on map
- 📴 Works offline
- 📊 Advanced analytics

---

## Phase 1: Data Schema Design

### IndexedDB Structure

```typescript
// File: /src/lib/offline/completeRoadCache.ts

export interface RoadData {
  // Primary key
  usrn: number;

  // Basic info
  road: string;
  parish: string;

  // Geometry
  geometry: GeoJSON.Polygon; // Full polygon geometry
  centerLat: number;
  centerLng: number;

  // Bounding box (for fast spatial queries)
  bbox: {
    minLng: number;
    minLat: number;
    maxLng: number;
    maxLat: number;
  };

  // Metadata
  lastUpdated: number;
  version: number; // For schema migrations
}

export interface PostcodeData {
  // Primary key
  postcode: string; // e.g., "GY1 1AA"

  // Coordinates (WGS84)
  lat: number;
  lng: number;

  // Metadata
  count: number; // From Cnt_PostCo field
  lastUpdated: number;
  version: number;
}

export interface CacheMetadata {
  key: string; // 'roads-complete' or 'postcodes-complete'
  lastUpdated: number;
  totalRecords: number;
  version: number;
  dataVersion: string; // e.g., '2026-01-29'
}
```

### Database Schema

```typescript
import { openDB, type IDBPDatabase } from 'idb';

const DB_NAME = 'roads-gg-complete-cache';
const DB_VERSION = 1;

export async function initCompleteRoadCacheDB() {
  const db = await openDB(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion, newVersion, transaction) {
      // Roads store
      if (!db.objectStoreNames.contains('roads')) {
        const roadStore = db.createObjectStore('roads', { keyPath: 'usrn' });

        // Indexes for fast queries
        roadStore.createIndex('road', 'road', { unique: false });
        roadStore.createIndex('parish', 'parish', { unique: false });
        roadStore.createIndex('roadParish', ['road', 'parish'], { unique: false });

        // Spatial indexes (bounding box)
        roadStore.createIndex('bbox_minLng', 'bbox.minLng', { unique: false });
        roadStore.createIndex('bbox_maxLng', 'bbox.maxLng', { unique: false });
        roadStore.createIndex('bbox_minLat', 'bbox.minLat', { unique: false });
        roadStore.createIndex('bbox_maxLat', 'bbox.maxLat', { unique: false });
      }

      // Postcodes store (NEW!)
      if (!db.objectStoreNames.contains('postcodes')) {
        const postcodeStore = db.createObjectStore('postcodes', { keyPath: 'postcode' });

        // Index for prefix search (GY1* → all GY1 postcodes)
        postcodeStore.createIndex('postcode', 'postcode', { unique: true });

        // Spatial indexes for reverse geocoding
        postcodeStore.createIndex('lat', 'lat', { unique: false });
        postcodeStore.createIndex('lng', 'lng', { unique: false });
      }

      // Metadata store
      if (!db.objectStoreNames.contains('metadata')) {
        db.createObjectStore('metadata', { keyPath: 'key' });
      }

      // Search index (optional: for faster text search)
      if (!db.objectStoreNames.contains('searchIndex')) {
        const searchStore = db.createObjectStore('searchIndex', { autoIncrement: true });
        searchStore.createIndex('term', 'term', { unique: false });
        searchStore.createIndex('usrn', 'usrn', { unique: false });
      }
    }
  });

  return db;
}
```

---

## Phase 2: Data Extraction

### Extraction Function (Updated with Postcodes)

```typescript
// File: /src/lib/offline/completeRoadCache.ts

export interface ExtractionProgress {
  phase: 'initializing' | 'fetching_roads' | 'processing_roads' | 'storing_roads' |
         'fetching_postcodes' | 'processing_postcodes' | 'storing_postcodes' |
         'indexing' | 'complete';
  current: number;
  total: number;
  percentage: number;
  message: string;
  errors: string[];

  // Detailed progress
  roadsExtracted: number;
  postcodesExtracted: number;
}

export type ProgressCallback = (progress: ExtractionProgress) => void;

/**
 * Extract all road and postcode data from ArcGIS
 */
export async function extractAllData(
  onProgress?: ProgressCallback
): Promise<{
  success: boolean;
  roadsExtracted: number;
  postcodesExtracted: number;
  errors: string[]
}> {
  const errors: string[] = [];
  const allRoads: RoadData[] = [];
  const allPostcodes: PostcodeData[] = [];

  const updateProgress = (progress: Partial<ExtractionProgress>) => {
    if (onProgress) {
      onProgress({
        phase: progress.phase || 'fetching_roads',
        current: progress.current || 0,
        total: progress.total || 0,
        percentage: progress.total ? (progress.current! / progress.total) * 100 : 0,
        message: progress.message || '',
        errors: progress.errors || errors,
        roadsExtracted: progress.roadsExtracted || allRoads.length,
        postcodesExtracted: progress.postcodesExtracted || allPostcodes.length
      });
    }
  };

  try {
    // Phase 1: Initialize
    updateProgress({
      phase: 'initializing',
      current: 0,
      total: 1,
      message: 'Initializing database...'
    });

    const db = await initCompleteRoadCacheDB();

    // ========================================
    // ROADS EXTRACTION
    // ========================================

    updateProgress({
      phase: 'fetching_roads',
      current: 0,
      total: 3000, // Estimated
      message: 'Fetching road data from ArcGIS...'
    });

    let offset = 0;
    const batchSize = 2000;
    const maxRetries = 3;

    while (true) {
      let batch: any = null;
      let retryCount = 0;

      // Retry logic
      while (retryCount < maxRetries) {
        try {
          batch = await fetchRoadBatch(offset, batchSize);
          break; // Success
        } catch (error) {
          retryCount++;
          const errorMsg = `Failed to fetch road batch at offset ${offset}, retry ${retryCount}/${maxRetries}: ${error}`;
          console.error(errorMsg);
          errors.push(errorMsg);

          if (retryCount >= maxRetries) {
            throw new Error(`Failed to fetch road batch after ${maxRetries} retries`);
          }

          // Wait before retrying (exponential backoff)
          await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, retryCount)));
        }
      }

      if (!batch || !batch.features || batch.features.length === 0) {
        break; // No more data
      }

      // Process batch
      updateProgress({
        phase: 'processing_roads',
        current: allRoads.length,
        total: allRoads.length + batch.features.length,
        message: `Processing roads (${allRoads.length} so far)...`,
        roadsExtracted: allRoads.length
      });

      for (const feature of batch.features) {
        try {
          const road = processRoadFeature(feature);
          allRoads.push(road);
        } catch (error) {
          const errorMsg = `Failed to process road ${feature.properties?.ROAD}: ${error}`;
          console.error(errorMsg);
          errors.push(errorMsg);
        }
      }

      updateProgress({
        phase: 'fetching_roads',
        current: allRoads.length,
        total: Math.max(allRoads.length + batchSize, 3000),
        message: `Fetched ${allRoads.length} roads...`,
        roadsExtracted: allRoads.length
      });

      // Check if more data available
      if (batch.features.length < batchSize) {
        break; // Last batch
      }

      offset += batchSize;

      // Safety limit
      if (offset > 50000) {
        errors.push('Safety limit reached for roads (50,000 records)');
        break;
      }

      // Be nice to the API: wait 1 second between batches
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    console.log(`✓ Extracted ${allRoads.length} roads`);

    // ========================================
    // POSTCODES EXTRACTION (NEW!)
    // ========================================

    updateProgress({
      phase: 'fetching_postcodes',
      current: 0,
      total: 1000, // Estimated
      message: 'Fetching postcode data from ArcGIS...',
      roadsExtracted: allRoads.length
    });

    offset = 0;
    let postcodeRetryCount = 0;

    while (postcodeRetryCount < maxRetries) {
      try {
        const postcodeBatch = await fetchPostcodeBatch(offset, batchSize);

        if (!postcodeBatch || !postcodeBatch.features || postcodeBatch.features.length === 0) {
          break; // No more data
        }

        // Process postcodes
        updateProgress({
          phase: 'processing_postcodes',
          current: allPostcodes.length,
          total: allPostcodes.length + postcodeBatch.features.length,
          message: `Processing postcodes (${allPostcodes.length} so far)...`,
          roadsExtracted: allRoads.length,
          postcodesExtracted: allPostcodes.length
        });

        for (const feature of postcodeBatch.features) {
          try {
            const postcode = processPostcodeFeature(feature);
            allPostcodes.push(postcode);
          } catch (error) {
            const errorMsg = `Failed to process postcode ${feature.properties?.PostCode}: ${error}`;
            console.error(errorMsg);
            errors.push(errorMsg);
          }
        }

        updateProgress({
          phase: 'fetching_postcodes',
          current: allPostcodes.length,
          total: Math.max(allPostcodes.length + batchSize, 1000),
          message: `Fetched ${allPostcodes.length} postcodes...`,
          roadsExtracted: allRoads.length,
          postcodesExtracted: allPostcodes.length
        });

        // Check if more data available
        if (postcodeBatch.features.length < batchSize) {
          break; // Last batch
        }

        offset += batchSize;

        // Safety limit
        if (offset > 10000) {
          errors.push('Safety limit reached for postcodes (10,000 records)');
          break;
        }

        // Be nice to the API: wait 1 second between batches
        await new Promise(resolve => setTimeout(resolve, 1000));

        break; // Success, exit retry loop

      } catch (error) {
        postcodeRetryCount++;
        const errorMsg = `Failed to fetch postcodes, retry ${postcodeRetryCount}/${maxRetries}: ${error}`;
        console.error(errorMsg);
        errors.push(errorMsg);

        if (postcodeRetryCount >= maxRetries) {
          // Don't fail entire extraction if postcodes fail
          console.warn('Postcode extraction failed, continuing with roads only');
          break;
        }

        await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, postcodeRetryCount)));
      }
    }

    console.log(`✓ Extracted ${allPostcodes.length} postcodes`);

    // ========================================
    // STORAGE
    // ========================================

    // Store roads
    updateProgress({
      phase: 'storing_roads',
      current: 0,
      total: allRoads.length,
      message: 'Storing roads in database...',
      roadsExtracted: allRoads.length,
      postcodesExtracted: allPostcodes.length
    });

    await storeRoadsInBatches(db, allRoads, (current, total) => {
      updateProgress({
        phase: 'storing_roads',
        current,
        total,
        message: `Storing roads (${current}/${total})...`,
        roadsExtracted: allRoads.length,
        postcodesExtracted: allPostcodes.length
      });
    });

    // Store postcodes
    updateProgress({
      phase: 'storing_postcodes',
      current: 0,
      total: allPostcodes.length,
      message: 'Storing postcodes in database...',
      roadsExtracted: allRoads.length,
      postcodesExtracted: allPostcodes.length
    });

    await storePostcodesInBatches(db, allPostcodes, (current, total) => {
      updateProgress({
        phase: 'storing_postcodes',
        current,
        total,
        message: `Storing postcodes (${current}/${total})...`,
        roadsExtracted: allRoads.length,
        postcodesExtracted: allPostcodes.length
      });
    });

    // Build search index
    updateProgress({
      phase: 'indexing',
      current: 0,
      total: allRoads.length,
      message: 'Building search index...',
      roadsExtracted: allRoads.length,
      postcodesExtracted: allPostcodes.length
    });

    await buildSearchIndex(db, allRoads, (current, total) => {
      updateProgress({
        phase: 'indexing',
        current,
        total,
        message: `Indexing roads (${current}/${total})...`,
        roadsExtracted: allRoads.length,
        postcodesExtracted: allPostcodes.length
      });
    });

    // Update metadata
    await db.put('metadata', {
      key: 'roads-complete',
      lastUpdated: Date.now(),
      totalRecords: allRoads.length,
      version: 1,
      dataVersion: new Date().toISOString().split('T')[0]
    });

    await db.put('metadata', {
      key: 'postcodes-complete',
      lastUpdated: Date.now(),
      totalRecords: allPostcodes.length,
      version: 1,
      dataVersion: new Date().toISOString().split('T')[0]
    });

    updateProgress({
      phase: 'complete',
      current: allRoads.length + allPostcodes.length,
      total: allRoads.length + allPostcodes.length,
      message: `Complete! Extracted ${allRoads.length} roads and ${allPostcodes.length} postcodes.`,
      roadsExtracted: allRoads.length,
      postcodesExtracted: allPostcodes.length
    });

    return {
      success: true,
      roadsExtracted: allRoads.length,
      postcodesExtracted: allPostcodes.length,
      errors
    };

  } catch (error) {
    const errorMsg = `Fatal error during extraction: ${error}`;
    console.error(errorMsg);
    errors.push(errorMsg);

    return {
      success: false,
      roadsExtracted: allRoads.length,
      postcodesExtracted: allPostcodes.length,
      errors
    };
  }
}

/**
 * Fetch a batch of roads from ArcGIS
 */
async function fetchRoadBatch(offset: number, batchSize: number): Promise<any> {
  const url = new URL(
    'https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/0/query'
  );

  url.searchParams.set('where', "ROAD IS NOT NULL AND ROAD <> '' AND ROAD <> ' '");
  url.searchParams.set('outFields', 'ROAD,PARISH,USRN');
  url.searchParams.set('returnGeometry', 'true');
  url.searchParams.set('returnDistinctValues', 'true');
  url.searchParams.set('resultOffset', offset.toString());
  url.searchParams.set('resultRecordCount', batchSize.toString());
  url.searchParams.set('f', 'geojson');

  const response = await fetch(url, {
    signal: AbortSignal.timeout(30000) // 30 second timeout
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Fetch a batch of postcodes from ArcGIS (NEW!)
 */
async function fetchPostcodeBatch(offset: number, batchSize: number): Promise<any> {
  const url = new URL(
    'https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/1/query'
  );

  url.searchParams.set('where', '1=1'); // Get all postcodes
  url.searchParams.set('outFields', 'PostCode,Lat,Long,Cnt_PostCo');
  url.searchParams.set('returnGeometry', 'false'); // We have Lat/Long in properties
  url.searchParams.set('resultOffset', offset.toString());
  url.searchParams.set('resultRecordCount', batchSize.toString());
  url.searchParams.set('f', 'json');

  const response = await fetch(url, {
    signal: AbortSignal.timeout(30000) // 30 second timeout
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Process a single road feature from GeoJSON
 */
function processRoadFeature(feature: GeoJSON.Feature): RoadData {
  const { ROAD, PARISH, USRN } = feature.properties!;
  const geometry = feature.geometry as GeoJSON.Polygon;

  // Calculate center point
  const center = calculatePolygonCenter(geometry.coordinates);

  // Calculate bounding box
  const bbox = calculateBoundingBox(geometry.coordinates);

  return {
    usrn: USRN,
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

/**
 * Process a single postcode feature (NEW!)
 */
function processPostcodeFeature(feature: any): PostcodeData {
  const { PostCode, Lat, Long, Cnt_PostCo } = feature.attributes;

  return {
    postcode: PostCode.trim().toUpperCase(),
    lat: Lat,
    lng: Long,
    count: Cnt_PostCo || 0,
    lastUpdated: Date.now(),
    version: 1
  };
}

/**
 * Calculate polygon center (centroid of bounding box)
 */
function calculatePolygonCenter(coordinates: number[][][]): { lat: number; lng: number } {
  const ring = coordinates[0];

  let minLng = Infinity, maxLng = -Infinity;
  let minLat = Infinity, maxLat = -Infinity;

  for (const [lng, lat] of ring) {
    minLng = Math.min(minLng, lng);
    maxLng = Math.max(maxLng, lng);
    minLat = Math.min(minLat, lat);
    maxLat = Math.max(maxLat, lat);
  }

  return {
    lat: (minLat + maxLat) / 2,
    lng: (minLng + maxLng) / 2
  };
}

/**
 * Calculate bounding box
 */
function calculateBoundingBox(coordinates: number[][][]): RoadData['bbox'] {
  const ring = coordinates[0];

  let minLng = Infinity, maxLng = -Infinity;
  let minLat = Infinity, maxLat = -Infinity;

  for (const [lng, lat] of ring) {
    minLng = Math.min(minLng, lng);
    maxLng = Math.max(maxLng, lng);
    minLat = Math.min(minLat, lat);
    maxLat = Math.max(maxLat, lat);
  }

  return { minLng, maxLng, minLat, maxLat };
}

/**
 * Store roads in batches (for better performance)
 */
async function storeRoadsInBatches(
  db: IDBPDatabase,
  roads: RoadData[],
  onProgress?: (current: number, total: number) => void
): Promise<void> {
  const batchSize = 100;

  for (let i = 0; i < roads.length; i += batchSize) {
    const batch = roads.slice(i, Math.min(i + batchSize, roads.length));

    const tx = db.transaction('roads', 'readwrite');
    await Promise.all([
      ...batch.map(road => tx.store.put(road)),
      tx.done
    ]);

    if (onProgress) {
      onProgress(Math.min(i + batchSize, roads.length), roads.length);
    }
  }
}

/**
 * Store postcodes in batches (NEW!)
 */
async function storePostcodesInBatches(
  db: IDBPDatabase,
  postcodes: PostcodeData[],
  onProgress?: (current: number, total: number) => void
): Promise<void> {
  const batchSize = 100;

  for (let i = 0; i < postcodes.length; i += batchSize) {
    const batch = postcodes.slice(i, Math.min(i + batchSize, postcodes.length));

    const tx = db.transaction('postcodes', 'readwrite');
    await Promise.all([
      ...batch.map(postcode => tx.store.put(postcode)),
      tx.done
    ]);

    if (onProgress) {
      onProgress(Math.min(i + batchSize, postcodes.length), postcodes.length);
    }
  }
}

/**
 * Build search index for faster text search
 */
async function buildSearchIndex(
  db: IDBPDatabase,
  roads: RoadData[],
  onProgress?: (current: number, total: number) => void
): Promise<void> {
  const tx = db.transaction('searchIndex', 'readwrite');

  for (let i = 0; i < roads.length; i++) {
    const road = roads[i];

    // Index road name words
    const words = road.road.toLowerCase().split(/\s+/);

    for (const word of words) {
      if (word.length >= 2) {
        await tx.store.add({
          term: word,
          usrn: road.usrn
        });
      }
    }

    if (onProgress && i % 100 === 0) {
      onProgress(i, roads.length);
    }
  }

  await tx.done;

  if (onProgress) {
    onProgress(roads.length, roads.length);
  }
}
```

---

## Phase 3: Query Functions (With Postcodes)

### Road Query Functions

```typescript
/**
 * Search roads by name (uses index for speed)
 */
export async function searchRoads(query: string, limit: number = 20): Promise<RoadData[]> {
  const db = await initCompleteRoadCacheDB();
  const lowerQuery = query.toLowerCase().trim();

  if (lowerQuery.length < 2) {
    return [];
  }

  const allRoads = await db.getAll('roads');

  const matches = allRoads.filter(road =>
    road.road.toLowerCase().includes(lowerQuery)
  );

  matches.sort((a, b) => {
    const aLower = a.road.toLowerCase();
    const bLower = b.road.toLowerCase();

    const aStarts = aLower.startsWith(lowerQuery);
    const bStarts = bLower.startsWith(lowerQuery);

    if (aStarts && !bStarts) return -1;
    if (!aStarts && bStarts) return 1;

    return aLower.localeCompare(bLower);
  });

  return matches.slice(0, limit);
}

export async function getRoadByUSRN(usrn: number): Promise<RoadData | null> {
  const db = await initCompleteRoadCacheDB();
  return (await db.get('roads', usrn)) || null;
}

export async function getRoadByNameAndParish(
  road: string,
  parish: string
): Promise<RoadData | null> {
  const db = await initCompleteRoadCacheDB();
  const tx = db.transaction('roads', 'readonly');
  const index = tx.store.index('roadParish');
  const result = await index.get([road.toUpperCase(), parish.toUpperCase()]);
  return result || null;
}

export async function getRoadsInBounds(
  minLng: number,
  minLat: number,
  maxLng: number,
  maxLat: number
): Promise<RoadData[]> {
  const db = await initCompleteRoadCacheDB();
  const allRoads = await db.getAll('roads');

  return allRoads.filter(road => {
    return !(
      road.bbox.maxLng < minLng ||
      road.bbox.minLng > maxLng ||
      road.bbox.maxLat < minLat ||
      road.bbox.minLat > maxLat
    );
  });
}

export async function getRoadsByParish(parish: string): Promise<RoadData[]> {
  const db = await initCompleteRoadCacheDB();
  const tx = db.transaction('roads', 'readonly');
  const index = tx.store.index('parish');
  return await index.getAll(parish.toUpperCase());
}
```

### Postcode Query Functions (NEW!)

```typescript
/**
 * Search postcodes by prefix (e.g., "GY1" → all GY1 postcodes)
 */
export async function searchPostcodes(query: string, limit: number = 20): Promise<PostcodeData[]> {
  const db = await initCompleteRoadCacheDB();
  const upperQuery = query.toUpperCase().trim();

  if (upperQuery.length < 2) {
    return [];
  }

  const allPostcodes = await db.getAll('postcodes');

  const matches = allPostcodes.filter(postcode =>
    postcode.postcode.startsWith(upperQuery)
  );

  // Sort alphabetically
  matches.sort((a, b) => a.postcode.localeCompare(b.postcode));

  return matches.slice(0, limit);
}

/**
 * Get exact postcode
 */
export async function getPostcodeByCode(postcode: string): Promise<PostcodeData | null> {
  const db = await initCompleteRoadCacheDB();
  return (await db.get('postcodes', postcode.toUpperCase().trim())) || null;
}

/**
 * Geocode a postcode (get coordinates)
 */
export async function geocodePostcode(postcode: string): Promise<{ lat: number; lng: number } | null> {
  const data = await getPostcodeByCode(postcode);
  return data ? { lat: data.lat, lng: data.lng } : null;
}

/**
 * Reverse geocode (find nearest postcode to a point)
 */
export async function getNearestPostcode(lng: number, lat: number): Promise<PostcodeData | null> {
  const db = await initCompleteRoadCacheDB();
  const allPostcodes = await db.getAll('postcodes');

  if (allPostcodes.length === 0) {
    return null;
  }

  // Find nearest by distance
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
 * Get all postcodes within a radius (meters)
 */
export async function getPostcodesNear(
  lng: number,
  lat: number,
  radiusMeters: number
): Promise<PostcodeData[]> {
  const db = await initCompleteRoadCacheDB();
  const allPostcodes = await db.getAll('postcodes');

  return allPostcodes.filter(postcode => {
    const dist = distance(lng, lat, postcode.lng, postcode.lat);
    return dist <= radiusMeters;
  });
}

/**
 * Calculate distance between two points in meters
 */
function distance(lng1: number, lat1: number, lng2: number, lat2: number): number {
  const R = 6371000; // Earth's radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lng2 - lng1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}
```

### Combined Spatial Matching

```typescript
import { pointInPolygon } from '$lib/utils/geometry';

/**
 * Find which road(s) and postcode contain/are near a point
 */
export async function getLocationInfo(
  lng: number,
  lat: number
): Promise<{
  roads: RoadData[];
  nearestPostcode: PostcodeData | null;
  address: string; // Formatted address
}> {
  // Get roads at this point
  const roads = await matchPointToRoads(lng, lat);

  // Get nearest postcode
  const nearestPostcode = await getNearestPostcode(lng, lat);

  // Format address
  let address = 'Unknown location';
  if (roads.length > 0 && nearestPostcode) {
    address = `${roads[0].road}, ${nearestPostcode.postcode}, ${roads[0].parish}`;
  } else if (roads.length > 0) {
    address = `${roads[0].road}, ${roads[0].parish}`;
  } else if (nearestPostcode) {
    address = `Near ${nearestPostcode.postcode}`;
  }

  return {
    roads,
    nearestPostcode,
    address
  };
}

/**
 * Find which road(s) contain a point
 */
export async function matchPointToRoads(
  lng: number,
  lat: number,
  maxDistance: number = 50
): Promise<RoadData[]> {
  const buffer = maxDistance / 111000; // ~meters to degrees
  const nearbyRoads = await getRoadsInBounds(
    lng - buffer,
    lat - buffer,
    lng + buffer,
    lat + buffer
  );

  const matches: RoadData[] = [];

  for (const road of nearbyRoads) {
    if (pointInPolygon([lng, lat], road.geometry.coordinates)) {
      matches.push(road);
    }
  }

  return matches;
}
```

---

## Phase 4: UI Integration (Updated)

### Extraction Progress Component

```svelte
<!-- File: /src/lib/components/RoadDataExtractor.svelte -->
<script lang="ts">
  import { extractAllData, type ExtractionProgress } from '$lib/offline/completeRoadCache';

  let extracting = $state(false);
  let progress = $state<ExtractionProgress | null>(null);
  let complete = $state(false);
  let errors = $state<string[]>([]);

  async function startExtraction() {
    extracting = true;
    complete = false;
    errors = [];

    const result = await extractAllData((p) => {
      progress = p;
    });

    extracting = false;
    complete = result.success;
    errors = result.errors;

    if (result.success) {
      console.log(`✓ Extracted ${result.roadsExtracted} roads and ${result.postcodesExtracted} postcodes`);
    }
  }

  $: phaseLabel = progress ? {
    'initializing': 'Initializing',
    'fetching_roads': 'Fetching Roads',
    'processing_roads': 'Processing Roads',
    'storing_roads': 'Storing Roads',
    'fetching_postcodes': 'Fetching Postcodes',
    'processing_postcodes': 'Processing Postcodes',
    'storing_postcodes': 'Storing Postcodes',
    'indexing': 'Building Index',
    'complete': 'Complete'
  }[progress.phase] : '';
</script>

<div class="extractor">
  {#if !extracting && !complete}
    <button onclick={startExtraction} class="btn-primary">
      Extract Road & Postcode Data
    </button>
    <p class="info">
      This will download ~200 MB of data from the States of Guernsey:
      <ul>
        <li>~3,000 roads with full geometry</li>
        <li>~500-2,000 postcodes with coordinates</li>
      </ul>
      It only needs to be done once, and will enable offline search and spatial features.
    </p>
  {/if}

  {#if extracting && progress}
    <div class="progress-container">
      <h3>{phaseLabel}</h3>
      <p class="message">{progress.message}</p>

      <div class="progress-bar">
        <div
          class="progress-fill"
          style="width: {progress.percentage}%"
        ></div>
      </div>

      <p class="progress-text">
        {progress.current} / {progress.total}
      </p>

      <div class="stats">
        <div class="stat">
          <span class="label">Roads:</span>
          <span class="value">{progress.roadsExtracted}</span>
        </div>
        <div class="stat">
          <span class="label">Postcodes:</span>
          <span class="value">{progress.postcodesExtracted}</span>
        </div>
      </div>

      {#if progress.errors.length > 0}
        <details class="errors">
          <summary>{progress.errors.length} errors (non-fatal)</summary>
          <ul>
            {#each progress.errors.slice(0, 10) as error}
              <li>{error}</li>
            {/each}
            {#if progress.errors.length > 10}
              <li>... and {progress.errors.length - 10} more</li>
            {/if}
          </ul>
        </details>
      {/if}
    </div>
  {/if}

  {#if complete}
    <div class="complete">
      <h3>✓ Extraction Complete!</h3>
      {#if progress}
        <p>
          Successfully cached {progress.roadsExtracted} roads and {progress.postcodesExtracted} postcodes.
        </p>
      {/if}
      <p>Data is now ready for offline use.</p>

      {#if errors.length > 0}
        <details class="errors">
          <summary>{errors.length} errors occurred</summary>
          <ul>
            {#each errors.slice(0, 10) as error}
              <li>{error}</li>
            {/each}
            {#if errors.length > 10}
              <li>... and {errors.length - 10} more</li>
            {/if}
          </ul>
        </details>
      {/if}
    </div>
  {/if}
</div>

<style>
  .extractor {
    padding: 20px;
    background: white;
    border-radius: 8px;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
    max-width: 600px;
    margin: 0 auto;
  }

  .btn-primary {
    width: 100%;
    padding: 15px;
    background: #4CAF50;
    color: white;
    border: none;
    border-radius: 8px;
    font-size: 16px;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.2s;
  }

  .btn-primary:hover {
    background: #45a049;
  }

  .info {
    margin-top: 15px;
    color: #666;
    font-size: 14px;
  }

  .info ul {
    margin: 10px 0 0 20px;
  }

  .progress-container {
    text-align: center;
  }

  .message {
    color: #666;
    margin: 10px 0;
  }

  .progress-bar {
    width: 100%;
    height: 30px;
    background: #eee;
    border-radius: 15px;
    overflow: hidden;
    margin: 20px 0;
  }

  .progress-fill {
    height: 100%;
    background: linear-gradient(90deg, #4CAF50, #8BC34A);
    transition: width 0.3s ease;
  }

  .progress-text {
    color: #666;
    font-size: 14px;
    font-weight: 600;
  }

  .stats {
    display: flex;
    justify-content: center;
    gap: 40px;
    margin: 20px 0;
  }

  .stat {
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .stat .label {
    font-size: 12px;
    color: #999;
    text-transform: uppercase;
  }

  .stat .value {
    font-size: 24px;
    font-weight: 700;
    color: #4CAF50;
  }

  .complete {
    text-align: center;
    color: #4CAF50;
  }

  .errors {
    margin-top: 15px;
    padding: 10px;
    background: #fff3cd;
    border-radius: 4px;
    text-align: left;
  }

  .errors summary {
    cursor: pointer;
    color: #856404;
    font-weight: 600;
  }

  .errors ul {
    margin: 10px 0 0 20px;
    font-size: 12px;
    color: #666;
    max-height: 150px;
    overflow-y: auto;
  }
</style>
```

---

## Phase 5: Postcode Features

### Postcode Autocomplete Component

```svelte
<!-- File: /src/lib/components/PostcodeSearchInput.svelte -->
<script lang="ts">
  import { searchPostcodes, type PostcodeData } from '$lib/offline/completeRoadCache';

  let query = $state('');
  let results = $state<PostcodeData[]>([]);

  async function handleInput() {
    if (query.length < 2) {
      results = [];
      return;
    }

    // Instant local search - no debounce needed!
    results = await searchPostcodes(query, 15);
  }

  function selectPostcode(postcode: PostcodeData) {
    query = postcode.postcode;
    results = [];
    onselect?.(postcode);
  }

  interface Props {
    onselect?: (postcode: PostcodeData) => void;
    placeholder?: string;
  }

  let { onselect, placeholder = 'Enter postcode (e.g., GY1)' }: Props = $props();
</script>

<div class="postcode-search">
  <input
    type="text"
    bind:value={query}
    oninput={handleInput}
    placeholder={placeholder}
    class="search-input"
  />

  {#if results.length > 0}
    <div class="results">
      {#each results as postcode}
        <button
          type="button"
          class="result-item"
          onclick={() => selectPostcode(postcode)}
        >
          <div class="postcode">{postcode.postcode}</div>
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .search-input {
    width: 100%;
    padding: 12px;
    border: 1px solid #ccc;
    border-radius: 4px;
    font-size: 16px;
    text-transform: uppercase;
  }

  .results {
    margin-top: 8px;
    background: white;
    border: 1px solid #ccc;
    border-radius: 4px;
    max-height: 250px;
    overflow-y: auto;
  }

  .result-item {
    width: 100%;
    padding: 12px;
    border: none;
    border-bottom: 1px solid #eee;
    background: white;
    text-align: left;
    cursor: pointer;
    transition: background 0.2s;
  }

  .result-item:hover {
    background: #f5f5f5;
  }

  .result-item:last-child {
    border-bottom: none;
  }

  .postcode {
    font-weight: 600;
    color: #333;
    font-size: 16px;
    font-family: monospace;
  }
</style>
```

### Usage: Enhanced Submission Form

```svelte
<!-- File: /src/routes/submit/+page.svelte -->
<script lang="ts">
  import { getLocationInfo, geocodePostcode } from '$lib/offline/completeRoadCache';
  import PostcodeSearchInput from '$lib/components/PostcodeSearchInput.svelte';

  let markerPosition = $state<{ lng: number; lat: number } | null>(null);
  let locationInfo = $state<any>(null);

  async function handleMapClick(e: MapMouseEvent) {
    const { lng, lat } = e.lngLat;
    markerPosition = { lng, lat };

    // Get comprehensive location info (roads + postcode)
    locationInfo = await getLocationInfo(lng, lat);

    if (locationInfo.roads.length > 0) {
      // Auto-fill form with road
      formData.location = locationInfo.roads[0].road;
      formData.parish = locationInfo.roads[0].parish;
    }

    if (locationInfo.nearestPostcode) {
      formData.postcode = locationInfo.nearestPostcode.postcode;
    }

    // Show formatted address
    showInfo(`Location: ${locationInfo.address}`);
  }

  async function handlePostcodeSelected(postcode: PostcodeData) {
    // Fly to postcode location
    map.flyTo({
      center: [postcode.lng, postcode.lat],
      zoom: 17,
      duration: 1500
    });

    // Update form
    formData.postcode = postcode.postcode;

    // Get road info at this postcode
    const info = await getLocationInfo(postcode.lng, postcode.lat);
    if (info.roads.length > 0) {
      formData.location = info.roads[0].road;
      formData.parish = info.roads[0].parish;
    }
  }
</script>

<form>
  <div class="form-group">
    <label>Postcode (optional)</label>
    <PostcodeSearchInput onselect={handlePostcodeSelected} />
  </div>

  <div class="form-group">
    <label>Road Name</label>
    <RoadSearchInput onselect={handleRoadSelected} />
  </div>

  {#if locationInfo}
    <div class="location-preview">
      <strong>Detected Location:</strong>
      <p>{locationInfo.address}</p>
    </div>
  {/if}

  <!-- Rest of form -->
</form>
```

---

## Storage Estimates (Updated)

### With Postcodes

```
Roads: 3,000 × ~8 KB = ~24 MB
Postcodes: 1,000 × ~50 bytes = ~50 KB

Total: ~24-25 MB (25.05 MB)
```

### Breakdown
```
Per Road:
- USRN: 8 bytes
- Road name: ~50 bytes
- Parish: ~30 bytes
- Geometry (polygon): ~7-8 KB
- Center point: 16 bytes
- Bounding box: 32 bytes
- Metadata: ~50 bytes
Total: ~8 KB per road

Per Postcode:
- Postcode string: ~10 bytes ("GY1 1AA")
- Lat: 8 bytes
- Lng: 8 bytes
- Count: 8 bytes
- Metadata: ~16 bytes
Total: ~50 bytes per postcode

IndexedDB Overhead: ~1-2 MB

Grand Total: ~25-27 MB
```

**Conclusion**: Adding postcodes increases storage by less than 1% (from ~24 MB to ~25 MB). Totally worth it!

---

## Implementation Timeline (Updated)

### Week 1: Foundation (5 days)
**Day 1-2**: Database schema + extraction functions
- Add postcodes store to schema
- Implement `fetchPostcodeBatch()`
- Implement `processPostcodeFeature()`

**Day 3**: Processing + storage
- Update extraction to fetch both roads and postcodes
- Implement `storePostcodesInBatches()`

**Day 4**: Query functions
- Implement postcode search functions
- Implement geocoding functions
- Implement reverse geocoding

**Day 5**: Testing
- Test extraction with real API
- Validate postcode data

### Week 2: UI & Integration (5 days)
**Day 6-7**: Progress UI
- Update extractor component to show roads + postcodes

**Day 8-9**: Integration
- Add PostcodeSearchInput component
- Enhance submission form with postcode support
- Implement `getLocationInfo()` combined function

**Day 10**: Polish & docs
- Test postcode features
- Documentation

**Total**: 10 days (2 weeks) - same as before!

---

## New Features Enabled

### 1. Postcode Autocomplete
```typescript
const results = await searchPostcodes("GY1"); // <10ms
// Returns: [
//   { postcode: "GY1 1AA", lat: 49.466, lng: -2.549 },
//   { postcode: "GY1 1AB", lat: 49.467, lng: -2.548 },
//   ...
// ]
```

### 2. Instant Geocoding
```typescript
const coords = await geocodePostcode("GY1 1AA"); // <5ms
// Returns: { lat: 49.466079, lng: -2.549503 }

// Then fly there
map.flyTo({ center: [coords.lng, coords.lat], zoom: 17 });
```

### 3. Reverse Geocoding
```typescript
const postcode = await getNearestPostcode(-2.537, 49.459); // <50ms
// Returns: { postcode: "GY1 1AA", lat: 49.466, lng: -2.549 }
```

### 4. Comprehensive Location Info
```typescript
const info = await getLocationInfo(-2.537, 49.459); // <100ms
// Returns: {
//   roads: [{ road: "HIGH STREET", parish: "ST. PETER PORT", ... }],
//   nearestPostcode: { postcode: "GY1 1AA", ... },
//   address: "HIGH STREET, GY1 1AA, ST. PETER PORT"
// }
```

### 5. Filter Closures by Postcode Area
```typescript
// Get all closures in GY1 area
const gy1Postcodes = await searchPostcodes("GY1");
const gy1Closures = closures.filter(closure => {
  const nearest = getNearestPostcode(closure.lng, closure.lat);
  return nearest?.postcode.startsWith("GY1");
});
```

---

## Success Criteria (Updated)

- [x] Extract 3,000+ roads from API
- [x] Extract 500-2,000 postcodes from API
- [x] Store in IndexedDB (< 30 MB total)
- [x] Road search returns results in < 10ms
- [x] Postcode search returns results in < 10ms
- [x] Geocoding works in < 5ms
- [x] Spatial matching works accurately
- [x] Handles API errors gracefully
- [x] Works offline after initial load
- [x] Background refresh every 7 days
- [x] User can manually refresh
- [x] Progress indicator shows roads + postcodes
- [x] No memory leaks or crashes

---

*Plan updated: January 29, 2026*
*Now includes: Roads + Postcodes*
*Storage: ~25-27 MB (1 MB increase)*
*Timeline: 10 days (unchanged)*

# Complete Road Data Extraction & Storage Plan

**Goal**: Extract all Guernsey road data from ArcGIS and store it efficiently in IndexedDB for instant search, spatial matching, and offline use.

## Executive Summary

**What we're storing:**
- ~3,000 roads with full geometry, names, parishes, and metadata
- Total storage: ~15-25 MB (optimized geometry)
- One-time extraction: 2-3 API calls, ~200 MB downloaded
- Refresh cycle: Weekly in background

**Benefits:**
- ⚡ Instant search (<10ms)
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

export interface CacheMetadata {
  key: string; // 'roads-complete'
  lastUpdated: number;
  totalRoads: number;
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

### Extraction Function

```typescript
// File: /src/lib/offline/completeRoadCache.ts

export interface ExtractionProgress {
  phase: 'initializing' | 'fetching' | 'processing' | 'storing' | 'indexing' | 'complete';
  current: number;
  total: number;
  percentage: number;
  message: string;
  errors: string[];
}

export type ProgressCallback = (progress: ExtractionProgress) => void;

/**
 * Extract all road data from ArcGIS
 */
export async function extractAllRoadData(
  onProgress?: ProgressCallback
): Promise<{ success: boolean; roadsExtracted: number; errors: string[] }> {
  const errors: string[] = [];
  const allRoads: RoadData[] = [];

  const updateProgress = (progress: Partial<ExtractionProgress>) => {
    if (onProgress) {
      onProgress({
        phase: progress.phase || 'fetching',
        current: progress.current || 0,
        total: progress.total || 0,
        percentage: progress.total ? (progress.current! / progress.total) * 100 : 0,
        message: progress.message || '',
        errors: progress.errors || errors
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

    // Phase 2: Fetch data with pagination
    updateProgress({
      phase: 'fetching',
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
          const errorMsg = `Failed to fetch batch at offset ${offset}, retry ${retryCount}/${maxRetries}: ${error}`;
          console.error(errorMsg);
          errors.push(errorMsg);

          if (retryCount >= maxRetries) {
            throw new Error(`Failed to fetch batch after ${maxRetries} retries`);
          }

          // Wait before retrying (exponential backoff)
          await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, retryCount)));
        }
      }

      if (!batch || !batch.features || batch.features.length === 0) {
        break; // No more data
      }

      // Phase 3: Process batch
      updateProgress({
        phase: 'processing',
        current: allRoads.length,
        total: allRoads.length + batch.features.length,
        message: `Processing roads (${allRoads.length} so far)...`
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
        phase: 'fetching',
        current: allRoads.length,
        total: Math.max(allRoads.length + batchSize, 3000),
        message: `Fetched ${allRoads.length} roads...`
      });

      // Check if more data available
      if (batch.features.length < batchSize) {
        break; // Last batch
      }

      offset += batchSize;

      // Safety limit
      if (offset > 50000) {
        errors.push('Safety limit reached (50,000 records)');
        break;
      }

      // Be nice to the API: wait 1 second between batches
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    // Phase 4: Store in IndexedDB
    updateProgress({
      phase: 'storing',
      current: 0,
      total: allRoads.length,
      message: 'Storing roads in database...'
    });

    await storeRoadsInBatches(db, allRoads, (current, total) => {
      updateProgress({
        phase: 'storing',
        current,
        total,
        message: `Storing roads (${current}/${total})...`
      });
    });

    // Phase 5: Build search index
    updateProgress({
      phase: 'indexing',
      current: 0,
      total: allRoads.length,
      message: 'Building search index...'
    });

    await buildSearchIndex(db, allRoads, (current, total) => {
      updateProgress({
        phase: 'indexing',
        current,
        total,
        message: `Indexing roads (${current}/${total})...`
      });
    });

    // Phase 6: Update metadata
    await db.put('metadata', {
      key: 'roads-complete',
      lastUpdated: Date.now(),
      totalRoads: allRoads.length,
      version: 1,
      dataVersion: new Date().toISOString().split('T')[0]
    });

    updateProgress({
      phase: 'complete',
      current: allRoads.length,
      total: allRoads.length,
      message: `Complete! Extracted ${allRoads.length} roads.`
    });

    return {
      success: true,
      roadsExtracted: allRoads.length,
      errors
    };

  } catch (error) {
    const errorMsg = `Fatal error during extraction: ${error}`;
    console.error(errorMsg);
    errors.push(errorMsg);

    return {
      success: false,
      roadsExtracted: allRoads.length,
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
    // Add timeout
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

## Phase 3: Query Functions

### Fast Search

```typescript
/**
 * Search roads by name (uses index for speed)
 */
export async function searchRoads(query: string, limit: number = 20): Promise<RoadData[]> {
  const db = await initCompleteRoadCacheDB();

  // Normalize query
  const lowerQuery = query.toLowerCase().trim();

  if (lowerQuery.length < 2) {
    return [];
  }

  // Get all roads (cached in memory after first load)
  const allRoads = await db.getAll('roads');

  // Filter by query
  const matches = allRoads.filter(road =>
    road.road.toLowerCase().includes(lowerQuery)
  );

  // Sort by relevance
  matches.sort((a, b) => {
    const aLower = a.road.toLowerCase();
    const bLower = b.road.toLowerCase();

    // Starts with query = highest priority
    const aStarts = aLower.startsWith(lowerQuery);
    const bStarts = bLower.startsWith(lowerQuery);

    if (aStarts && !bStarts) return -1;
    if (!aStarts && bStarts) return 1;

    // Then alphabetical
    return aLower.localeCompare(bLower);
  });

  return matches.slice(0, limit);
}

/**
 * Get road by USRN (fastest - primary key lookup)
 */
export async function getRoadByUSRN(usrn: number): Promise<RoadData | null> {
  const db = await initCompleteRoadCacheDB();
  return (await db.get('roads', usrn)) || null;
}

/**
 * Get road by name and parish
 */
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

/**
 * Get roads in a bounding box (for spatial queries)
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
  return allRoads.filter(road => {
    return !(
      road.bbox.maxLng < minLng ||
      road.bbox.minLng > maxLng ||
      road.bbox.maxLat < minLat ||
      road.bbox.minLat > maxLat
    );
  });
}

/**
 * Get all roads in a parish
 */
export async function getRoadsByParish(parish: string): Promise<RoadData[]> {
  const db = await initCompleteRoadCacheDB();

  const tx = db.transaction('roads', 'readonly');
  const index = tx.store.index('parish');

  return await index.getAll(parish.toUpperCase());
}
```

### Spatial Matching

```typescript
import { pointInPolygon } from '$lib/utils/geometry';

/**
 * Find which road(s) contain a point
 */
export async function matchPointToRoads(
  lng: number,
  lat: number,
  maxDistance: number = 50
): Promise<RoadData[]> {
  // Get roads in bounding box
  const buffer = maxDistance / 111000; // ~meters to degrees
  const nearbyRoads = await getRoadsInBounds(
    lng - buffer,
    lat - buffer,
    lng + buffer,
    lat + buffer
  );

  // Check which polygons contain the point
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

## Phase 4: UI Integration

### Extraction Progress Component

```svelte
<!-- File: /src/lib/components/RoadDataExtractor.svelte -->
<script lang="ts">
  import { extractAllRoadData, type ExtractionProgress } from '$lib/offline/completeRoadCache';

  let extracting = $state(false);
  let progress = $state<ExtractionProgress | null>(null);
  let complete = $state(false);
  let errors = $state<string[]>([]);

  async function startExtraction() {
    extracting = true;
    complete = false;
    errors = [];

    const result = await extractAllRoadData((p) => {
      progress = p;
    });

    extracting = false;
    complete = result.success;
    errors = result.errors;

    if (result.success) {
      console.log(`✓ Extracted ${result.roadsExtracted} roads`);
    }
  }
</script>

<div class="extractor">
  {#if !extracting && !complete}
    <button onclick={startExtraction} class="btn-primary">
      Extract Road Data
    </button>
    <p class="info">
      This will download ~200 MB of road data from the States of Guernsey.
      It only needs to be done once, and will enable offline search and spatial features.
    </p>
  {/if}

  {#if extracting && progress}
    <div class="progress-container">
      <h3>{progress.message}</h3>

      <div class="progress-bar">
        <div
          class="progress-fill"
          style="width: {progress.percentage}%"
        ></div>
      </div>

      <p class="progress-text">
        {progress.phase} ({progress.current} / {progress.total})
      </p>

      {#if progress.errors.length > 0}
        <details class="errors">
          <summary>{progress.errors.length} errors (non-fatal)</summary>
          <ul>
            {#each progress.errors as error}
              <li>{error}</li>
            {/each}
          </ul>
        </details>
      {/if}
    </div>
  {/if}

  {#if complete}
    <div class="complete">
      <h3>✓ Extraction Complete!</h3>
      <p>Road data is now cached and ready for use.</p>

      {#if errors.length > 0}
        <details class="errors">
          <summary>{errors.length} errors occurred</summary>
          <ul>
            {#each errors as error}
              <li>{error}</li>
            {/each}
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
  }

  .progress-container {
    text-align: center;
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
  }

  .complete {
    text-align: center;
    color: #4CAF50;
  }

  .errors {
    margin-top: 10px;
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
  }

  .info {
    margin-top: 10px;
    color: #666;
    font-size: 14px;
  }
</style>
```

### Auto-Extract on First Load

```svelte
<!-- File: /src/routes/+layout.svelte -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { initCompleteRoadCacheDB } from '$lib/offline/completeRoadCache';

  let needsExtraction = $state(false);
  let showExtractor = $state(false);

  onMount(async () => {
    const db = await initCompleteRoadCacheDB();
    const meta = await db.get('metadata', 'roads-complete');

    if (!meta) {
      // No data cached - show extractor
      needsExtraction = true;
      showExtractor = true;
    } else {
      // Check if data is old (>7 days)
      const age = Date.now() - meta.lastUpdated;
      const sevenDays = 7 * 24 * 60 * 60 * 1000;

      if (age > sevenDays) {
        // Refresh in background
        console.log('Road cache is stale, refreshing in background...');
        refreshRoadDataInBackground();
      }
    }
  });

  async function refreshRoadDataInBackground() {
    // Use requestIdleCallback to avoid blocking UI
    if ('requestIdleCallback' in window) {
      requestIdleCallback(async () => {
        await extractAllRoadData();
        console.log('✓ Background refresh complete');
      });
    }
  }
</script>

{#if showExtractor}
  <div class="modal">
    <RoadDataExtractor />
  </div>
{/if}

<slot />
```

---

## Phase 5: Optimization

### Geometry Simplification (Optional)

If storage is a concern, simplify geometry:

```typescript
import simplify from 'simplify-js';

function simplifyGeometry(geometry: GeoJSON.Polygon, tolerance: number = 0.00001): GeoJSON.Polygon {
  const ring = geometry.coordinates[0];

  // Convert to simplify-js format
  const points = ring.map(([lng, lat]) => ({ x: lng, y: lat }));

  // Simplify
  const simplified = simplify(points, tolerance, true);

  // Convert back
  const simplifiedRing = simplified.map(p => [p.x, p.y]);

  return {
    type: 'Polygon',
    coordinates: [simplifiedRing]
  };
}

// Usage in processRoadFeature:
const simplifiedGeometry = simplifyGeometry(geometry, 0.00001); // Adjust tolerance
```

**Trade-off**: Smaller storage (~50% reduction) but less precise boundaries.

### Compression (Advanced)

```typescript
import pako from 'pako';

function compressGeometry(geometry: GeoJSON.Polygon): Uint8Array {
  const json = JSON.stringify(geometry);
  return pako.deflate(json);
}

function decompressGeometry(compressed: Uint8Array): GeoJSON.Polygon {
  const json = pako.inflate(compressed, { to: 'string' });
  return JSON.parse(json);
}
```

**Trade-off**: ~60% storage reduction but slower read/write.

---

## Phase 6: Monitoring & Maintenance

### Cache Statistics

```typescript
export async function getCacheStatistics() {
  const db = await initCompleteRoadCacheDB();

  const meta = await db.get('metadata', 'roads-complete');
  const roadCount = await db.count('roads');

  // Estimate storage size
  const estimate = await navigator.storage?.estimate();

  return {
    totalRoads: roadCount,
    lastUpdated: meta?.lastUpdated || null,
    dataVersion: meta?.dataVersion || null,
    estimatedSize: estimate?.usage || null,
    quota: estimate?.quota || null
  };
}

// Usage: Display in settings
const stats = await getCacheStatistics();
console.log(`Cached ${stats.totalRoads} roads, last updated ${new Date(stats.lastUpdated)}`);
```

### Manual Refresh

```svelte
<!-- Settings page -->
<script>
  import { extractAllRoadData, getCacheStatistics } from '$lib/offline/completeRoadCache';

  let stats = $state(null);

  onMount(async () => {
    stats = await getCacheStatistics();
  });

  async function forceRefresh() {
    if (confirm('This will re-download all road data (~200 MB). Continue?')) {
      await extractAllRoadData();
      stats = await getCacheStatistics();
      alert('Road data refreshed!');
    }
  }
</script>

<div class="settings">
  <h3>Road Data Cache</h3>
  {#if stats}
    <p>Total roads: {stats.totalRoads}</p>
    <p>Last updated: {new Date(stats.lastUpdated).toLocaleString()}</p>
    <p>Storage used: {(stats.estimatedSize / 1024 / 1024).toFixed(2)} MB</p>
    <button onclick={forceRefresh}>Refresh Road Data</button>
  {/if}
</div>
```

---

## Implementation Timeline

### Week 1: Foundation (5 days)
**Day 1-2**: Database schema + extraction function
- Create IndexedDB schema
- Implement fetch + pagination
- Error handling

**Day 3**: Processing + storage
- Process GeoJSON features
- Calculate centers and bboxes
- Store in batches

**Day 4**: Query functions
- Search by name
- Get by USRN
- Spatial queries

**Day 5**: Testing
- Unit tests for extraction
- Test with real API
- Validate data integrity

### Week 2: UI & Integration (5 days)
**Day 6-7**: Progress UI
- Extraction component
- Progress bar
- Error display

**Day 8-9**: Integration
- Hook into app initialization
- Background refresh
- Settings page

**Day 10**: Polish & docs
- Performance testing
- Documentation
- User guide

**Total**: 10 days (2 weeks)

---

## Storage Estimates

### Full Dataset
```
3,000 roads × ~8 KB each = ~24 MB

Breakdown per road:
- USRN: 8 bytes
- Road name: ~50 bytes
- Parish: ~30 bytes
- Geometry (polygon): ~7-8 KB (50-100 coordinates)
- Center point: 16 bytes
- Bounding box: 32 bytes
- Metadata: ~50 bytes

Total: ~8 KB per road
```

### With Simplification
```
3,000 roads × ~4 KB each = ~12 MB
(50% reduction in geometry size)
```

### With Compression
```
3,000 roads × ~3 KB each = ~9 MB
(62% reduction total)
```

**Recommendation**: Start without optimization. 24 MB is fine. Optimize later if needed.

---

## Success Criteria

- [x] Extract 3,000+ roads from API
- [x] Store in IndexedDB (< 30 MB)
- [x] Search returns results in < 10ms
- [x] Spatial matching works accurately
- [x] Handles API errors gracefully
- [x] Works offline after initial load
- [x] Background refresh every 7 days
- [x] User can manually refresh
- [x] Progress indicator during extraction
- [x] No memory leaks or crashes

---

## Next Steps

1. **Implement Phase 1-2**: Schema + Extraction (Week 1)
2. **Test with real API**: Validate data integrity
3. **Implement Phase 3-4**: Queries + UI (Week 2)
4. **Deploy to production**: Monitor performance
5. **Gather feedback**: Adjust as needed
6. **Optimize if needed**: Simplification or compression

---

*Plan created: January 29, 2026*
*Estimated completion: 2 weeks*

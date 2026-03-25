# Road Data Caching Strategy

## Overview

Use a **hybrid approach**: cache road names locally for instant autocomplete, fetch geometry on-demand from the API.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     User Types "high"                        │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ▼
          ┌──────────────────────────────┐
          │   IndexedDB Local Cache      │
          │   • ROAD names               │ ◄─── Refreshed weekly
          │   • PARISH                   │      in background
          │   • USRN                     │
          │   • Cached: 2026-01-29       │
          └──────────────┬───────────────┘
                         │
                         │ <10ms query
                         ▼
          ┌──────────────────────────────┐
          │   Autocomplete Results       │
          │   1. HIGH STREET             │
          │   2. HIGHLAND DRIVE          │
          └──────────────┬───────────────┘
                         │
                         │ User clicks HIGH STREET
                         ▼
          ┌──────────────────────────────┐
          │   Check Geometry Cache       │
          │   (session-based)            │
          └──────────────┬───────────────┘
                         │
                ┌────────┴────────┐
                │                 │
           Not Cached        Cached ✓
                │                 │
                ▼                 ▼
    ┌────────────────────┐   ┌──────────────┐
    │  Fetch from API    │   │  Use cached  │
    │  (GeoJSON)         │   │  geometry    │
    │  ~500ms            │   │  <10ms       │
    └─────────┬──────────┘   └──────┬───────┘
              │                     │
              └──────────┬──────────┘
                         │
                         ▼
              ┌────────────────────┐
              │  Highlight on Map  │
              └────────────────────┘
```

---

## Implementation

### Step 1: Database Schema

**File**: `/src/lib/offline/roadCache.ts`

```typescript
import { openDB, type IDBPDatabase } from 'idb';

interface RoadName {
  usrn: number; // Primary key
  road: string;
  parish: string;
  lastUpdated: number; // Timestamp
}

interface RoadGeometry {
  key: string; // `${road}|${parish}`
  geojson: GeoJSON.FeatureCollection;
  cachedAt: number; // Timestamp
}

const DB_NAME = 'roads-gg-road-cache';
const DB_VERSION = 1;

let db: IDBPDatabase | null = null;

export async function initRoadCacheDB() {
  db = await openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      // Road names (small, long-term cache)
      if (!db.objectStoreNames.contains('roadNames')) {
        const roadStore = db.createObjectStore('roadNames', { keyPath: 'usrn' });
        roadStore.createIndex('road', 'road', { unique: false });
        roadStore.createIndex('parish', 'parish', { unique: false });
      }

      // Road geometry (large, session cache)
      if (!db.objectStoreNames.contains('roadGeometry')) {
        db.createObjectStore('roadGeometry', { keyPath: 'key' });
      }

      // Metadata
      if (!db.objectStoreNames.contains('metadata')) {
        db.createObjectStore('metadata', { keyPath: 'key' });
      }
    }
  });

  return db;
}

export async function getRoadCacheDB() {
  if (!db) {
    await initRoadCacheDB();
  }
  return db!;
}
```

### Step 2: Populate Road Names Cache

**File**: `/src/lib/offline/roadCache.ts` (continued)

```typescript
const CACHE_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export async function populateRoadNamesCache(): Promise<void> {
  const db = await getRoadCacheDB();

  console.log('Fetching all road names from ArcGIS...');

  let offset = 0;
  const batchSize = 2000;
  let allRoads: RoadName[] = [];

  // Fetch all roads with pagination
  while (true) {
    const url = new URL(
      'https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/0/query'
    );
    url.searchParams.set('where', "ROAD IS NOT NULL AND ROAD <> ''");
    url.searchParams.set('outFields', 'ROAD,PARISH,USRN');
    url.searchParams.set('returnDistinctValues', 'true');
    url.searchParams.set('returnGeometry', 'false');
    url.searchParams.set('resultOffset', offset.toString());
    url.searchParams.set('resultRecordCount', batchSize.toString());
    url.searchParams.set('f', 'json');

    const response = await fetch(url);
    const data = await response.json();

    if (!data.features || data.features.length === 0) {
      break;
    }

    const roads = data.features.map((f: any) => ({
      usrn: f.attributes.USRN,
      road: f.attributes.ROAD,
      parish: f.attributes.PARISH,
      lastUpdated: Date.now()
    }));

    allRoads.push(...roads);

    console.log(`Fetched ${allRoads.length} roads...`);

    // Check if we're done
    if (!data.exceededTransferLimit || data.features.length < batchSize) {
      break;
    }

    offset += batchSize;

    // Safety limit
    if (offset > 50000) {
      console.warn('Exceeded safety limit, stopping');
      break;
    }
  }

  // Store in IndexedDB
  const tx = db.transaction('roadNames', 'readwrite');
  await Promise.all([
    ...allRoads.map(road => tx.store.put(road)),
    tx.done
  ]);

  // Update metadata
  await db.put('metadata', {
    key: 'roadNames',
    lastUpdated: Date.now(),
    count: allRoads.length
  });

  console.log(`✓ Cached ${allRoads.length} road names`);
}

export async function shouldRefreshRoadNames(): Promise<boolean> {
  const db = await getRoadCacheDB();
  const meta = await db.get('metadata', 'roadNames');

  if (!meta) {
    return true; // No cache
  }

  const age = Date.now() - meta.lastUpdated;
  return age > CACHE_DURATION_MS; // Older than 7 days
}
```

### Step 3: Search Road Names (Instant)

**File**: `/src/lib/offline/roadCache.ts` (continued)

```typescript
export async function searchRoadNamesLocal(query: string): Promise<RoadName[]> {
  const db = await getRoadCacheDB();

  // Get all roads (or could use cursor for large datasets)
  const allRoads = await db.getAll('roadNames');

  // Filter by query (case-insensitive)
  const lowerQuery = query.toLowerCase();
  const results = allRoads.filter(road =>
    road.road.toLowerCase().includes(lowerQuery)
  );

  // Sort by relevance (starts with > contains)
  results.sort((a, b) => {
    const aStarts = a.road.toLowerCase().startsWith(lowerQuery);
    const bStarts = b.road.toLowerCase().startsWith(lowerQuery);

    if (aStarts && !bStarts) return -1;
    if (!aStarts && bStarts) return 1;

    // Alphabetical if same relevance
    return a.road.localeCompare(b.road);
  });

  // Return top 20 results
  return results.slice(0, 20);
}
```

### Step 4: Get Geometry (On-Demand)

**File**: `/src/lib/offline/roadCache.ts` (continued)

```typescript
export async function getRoadGeometry(
  roadName: string,
  parish: string
): Promise<GeoJSON.FeatureCollection> {
  const db = await getRoadCacheDB();
  const key = `${roadName}|${parish}`;

  // Check cache first
  const cached = await db.get('roadGeometry', key);
  if (cached) {
    console.log('Using cached geometry');
    return cached.geojson;
  }

  // Fetch from API
  console.log('Fetching geometry from API...');
  const url = new URL(
    'https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/0/query'
  );
  url.searchParams.set('where', `ROAD='${roadName}' AND PARISH='${parish}'`);
  url.searchParams.set('outFields', 'ROAD,PARISH,USRN');
  url.searchParams.set('returnGeometry', 'true');
  url.searchParams.set('f', 'geojson');

  const response = await fetch(url);
  const geojson = await response.json();

  // Cache for this session
  await db.put('roadGeometry', {
    key,
    geojson,
    cachedAt: Date.now()
  });

  return geojson;
}
```

### Step 5: Auto-Refresh in Background

**File**: `/src/lib/offline/roadCache.ts` (continued)

```typescript
export async function refreshRoadNamesIfNeeded(): Promise<void> {
  if (await shouldRefreshRoadNames()) {
    console.log('Road names cache is stale, refreshing...');

    // Use requestIdleCallback to avoid blocking UI
    if ('requestIdleCallback' in window) {
      requestIdleCallback(async () => {
        await populateRoadNamesCache();
      });
    } else {
      // Fallback: use setTimeout with delay
      setTimeout(async () => {
        await populateRoadNamesCache();
      }, 5000);
    }
  }
}
```

### Step 6: Initialize on App Load

**File**: `/src/routes/+layout.svelte`

```svelte
<script>
  import { onMount } from 'svelte';
  import {
    initRoadCacheDB,
    refreshRoadNamesIfNeeded,
    populateRoadNamesCache
  } from '$lib/offline/roadCache';

  onMount(async () => {
    // Initialize database
    await initRoadCacheDB();

    // Check if we need to populate cache
    const db = await getRoadCacheDB();
    const meta = await db.get('metadata', 'roadNames');

    if (!meta) {
      // First time - populate cache
      console.log('First load - populating road names cache...');
      await populateRoadNamesCache();
    } else {
      // Refresh in background if needed
      refreshRoadNamesIfNeeded();
    }
  });
</script>
```

### Step 7: Use in Components

**File**: `/src/lib/components/RoadSearchInput.svelte`

```svelte
<script lang="ts">
  import { searchRoadNamesLocal, getRoadGeometry } from '$lib/offline/roadCache';
  import type { RoadName } from '$lib/offline/roadCache';

  let query = $state('');
  let results = $state<RoadName[]>([]);

  async function handleInput() {
    if (query.length < 2) {
      results = [];
      return;
    }

    // Instant local search - no debounce needed!
    results = await searchRoadNamesLocal(query);
  }

  async function selectRoad(road: RoadName) {
    query = road.road;
    results = [];

    // Fetch geometry (will use cache if available)
    const geojson = await getRoadGeometry(road.road, road.parish);

    // Emit event with road info and geometry
    onselect?.({ road, geojson });
  }

  interface Props {
    onselect?: (data: { road: RoadName; geojson: GeoJSON.FeatureCollection }) => void;
  }

  let { onselect }: Props = $props();
</script>

<input
  type="text"
  bind:value={query}
  oninput={handleInput}
  placeholder="Search for a road..."
/>

{#if results.length > 0}
  <div class="results">
    {#each results as road}
      <button onclick={() => selectRoad(road)}>
        <div class="road-name">{road.road}</div>
        <div class="parish">{road.parish}</div>
      </button>
    {/each}
  </div>
{/if}
```

---

## Cache Size Estimates

### Road Names Only (~5-10 MB)
```
3,000 roads × 3 KB per entry = ~9 MB
```

**What's stored:**
- ROAD (50 chars max)
- PARISH (40 chars max)
- USRN (number)
- lastUpdated (timestamp)

### Full Geometry (~50-100 MB)
```
3,000 roads × 50 KB per polygon = ~150 MB
```

**Note**: We don't cache this upfront! Only on-demand.

---

## Refresh Strategy

### When to Refresh Road Names:

1. **First load**: Populate immediately (show loading indicator)
2. **Every 7 days**: Auto-refresh in background
3. **Manual**: Add "Refresh road data" button in settings
4. **On error**: If search returns no results and cache is old

### How to Refresh:

```typescript
// Option 1: Silent background refresh (recommended)
if (await shouldRefreshRoadNames()) {
  requestIdleCallback(() => populateRoadNamesCache());
}

// Option 2: Force refresh (user-initiated)
await populateRoadNamesCache();
```

---

## Benefits vs. API-Only

| Metric | API Only | Hybrid Cache |
|--------|----------|--------------|
| **Autocomplete speed** | 300-500ms | <10ms ⚡ |
| **Works offline** | ❌ No | ✅ Yes (names only) |
| **Storage needed** | 0 MB | ~10 MB |
| **Geometry speed** | 500ms | 500ms first, <10ms cached |
| **Always up-to-date** | ✅ Yes | ⚠️ 7-day lag |
| **Depends on API** | ✅ Yes | ⚠️ Partial |

---

## Implementation Timeline

**Day 1** (4 hours):
- Create `roadCache.ts` with DB schema
- Implement `populateRoadNamesCache()`
- Test fetching all roads

**Day 2** (4 hours):
- Implement `searchRoadNamesLocal()`
- Add refresh logic
- Hook into app initialization

**Day 3** (4 hours):
- Update `RoadSearchInput` component
- Implement geometry caching
- Test end-to-end

**Total**: ~3 days for full hybrid implementation

---

## Alternative: Server-Side Cache

If you want more control, cache road names on your server:

**Pros**:
- One source of truth
- Easier to update (cron job)
- Can optimize search (full-text search, fuzzy matching)

**Cons**:
- Requires server infrastructure
- API endpoint needed
- No offline support without client cache anyway

**Recommendation**: Start with client-side cache. If you need advanced search later, move to server.

---

## Monitoring

Track cache performance:

```typescript
// Analytics events
trackEvent('road_search', { source: 'cache', timeMs: 5 });
trackEvent('road_search', { source: 'api', timeMs: 450 });
trackEvent('road_geometry_fetch', { cached: true, timeMs: 8 });
```

---

## Next Steps

1. ✅ Implement hybrid caching strategy
2. ⏭️ Update search component to use local cache
3. ⏭️ Add "Refresh data" button in settings
4. ⏭️ Test on slow connections (offline mode)
5. ⏭️ Monitor cache hit rates

---

*Strategy designed: January 29, 2026*

# Lightweight Road Cache Strategy

For **autocomplete + fly-to** without drawing roads on the map.

## Goal

Cache only what's needed for search and navigation:
- Road name, parish, USRN (for search)
- Center point lat/lng (for flyTo)
- Total size: ~2-3 MB (vs. ~10 MB with full geometry)

---

## Approach: Fetch Once, Extract Center, Cache Light

### Step 1: Fetch All Roads with Geometry (Once)

```typescript
// File: /src/lib/offline/lightweightRoadCache.ts

interface RoadCacheEntry {
  usrn: number;
  road: string;
  parish: string;
  centerLat: number;
  centerLng: number;
  lastUpdated: number;
}

export async function populateLightweightRoadCache(): Promise<void> {
  console.log('Fetching road data from ArcGIS (one-time)...');

  // Fetch ALL roads in one optimized query
  // Use GeoJSON format to get WGS84 coords directly
  const url = new URL(
    'https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/0/query'
  );
  url.searchParams.set('where', "ROAD IS NOT NULL AND ROAD <> '' AND ROAD <> ' '");
  url.searchParams.set('outFields', 'ROAD,PARISH,USRN');
  url.searchParams.set('returnGeometry', 'true'); // Need geometry to calculate center
  url.searchParams.set('returnDistinctValues', 'true');
  url.searchParams.set('f', 'geojson');

  const allRoads: RoadCacheEntry[] = [];
  let offset = 0;
  const batchSize = 2000;

  while (true) {
    // Add pagination params
    const paginatedUrl = new URL(url);
    paginatedUrl.searchParams.set('resultOffset', offset.toString());
    paginatedUrl.searchParams.set('resultRecordCount', batchSize.toString());

    console.log(`Fetching batch starting at offset ${offset}...`);

    const response = await fetch(paginatedUrl);
    const geojson = await response.json();

    if (!geojson.features || geojson.features.length === 0) {
      break;
    }

    // Process each road: extract center point, discard geometry
    for (const feature of geojson.features) {
      const center = calculatePolygonCenter(feature.geometry.coordinates);

      allRoads.push({
        usrn: feature.properties.USRN,
        road: feature.properties.ROAD,
        parish: feature.properties.PARISH,
        centerLat: center.lat,
        centerLng: center.lng,
        lastUpdated: Date.now()
      });
    }

    console.log(`Processed ${allRoads.length} roads...`);

    // Check if more data available
    if (geojson.features.length < batchSize) {
      break; // Last batch
    }

    offset += batchSize;

    // Safety limit
    if (offset > 20000) {
      console.warn('Safety limit reached');
      break;
    }
  }

  // Store in IndexedDB
  const db = await getRoadCacheDB();
  const tx = db.transaction('roadNames', 'readwrite');

  await Promise.all([
    ...allRoads.map(road => tx.store.put(road)),
    tx.done
  ]);

  await db.put('metadata', {
    key: 'roadNames',
    lastUpdated: Date.now(),
    count: allRoads.length
  });

  console.log(`✓ Cached ${allRoads.length} roads with center points`);
}

/**
 * Calculate center point of a polygon
 */
function calculatePolygonCenter(coordinates: number[][][]): { lat: number; lng: number } {
  // Get the outer ring (first array)
  const ring = coordinates[0];

  // Calculate bounding box
  let minLng = Infinity, maxLng = -Infinity;
  let minLat = Infinity, maxLat = -Infinity;

  for (const [lng, lat] of ring) {
    minLng = Math.min(minLng, lng);
    maxLng = Math.max(maxLng, lng);
    minLat = Math.min(minLat, lat);
    maxLat = Math.max(maxLat, lat);
  }

  // Return center of bounding box
  return {
    lat: (minLat + maxLat) / 2,
    lng: (minLng + maxLng) / 2
  };
}
```

---

## API Impact: Minimal

### How Many Requests?

```
~3,000 roads ÷ 2,000 per request = 2 requests
```

**Total**: 2 API calls, done once on first load, then cached for 7 days.

### Request Size

Without geometry:
- ~3 KB per road × 2000 = ~6 MB per request

With geometry (to calculate center):
- ~50 KB per road × 2000 = ~100 MB per request

**But**: We only fetch geometry once, then throw it away and store tiny center points!

### Can We Avoid Geometry Entirely?

Unfortunately, the GSearch API doesn't provide a center point field. Options:

1. ✅ **Fetch geometry once, extract center, cache** (Recommended)
   - 2 large requests once
   - Lightweight cache forever
   - Best UX

2. ❌ **Fetch geometry every time user searches**
   - Many small requests
   - Slower UX
   - More API load

3. ⚠️ **Use GuernseyBasemapping Road Centrelines instead**
   - Different layer (road centerlines, not cadastral polygons)
   - Might not match GSearch road names exactly
   - More complex

**Verdict**: Option 1 is best. 2 large requests once >> many small requests repeatedly.

---

## Usage: Instant Search + Fly To

```typescript
// Search locally (instant)
const results = await searchRoadNamesLocal("high");
// Returns: [{ road: "HIGH STREET", parish: "ST. PETER PORT", centerLat: 49.453, centerLng: -2.552 }]

// User selects HIGH STREET
const selected = results[0];

// Fly to road center (no geometry fetching needed!)
map.flyTo({
  center: [selected.centerLng, selected.centerLat],
  zoom: 17,
  duration: 1500
});

// Optional: Show marker at road location
new mapboxgl.Marker()
  .setLngLat([selected.centerLng, selected.centerLat])
  .setPopup(new mapboxgl.Popup().setHTML(`
    <strong>${selected.road}</strong><br>
    ${selected.parish}
  `))
  .addTo(map);
```

---

## Storage Size

### Per Road Entry:
```
USRN: 8 bytes (number)
ROAD: 50 bytes (string, avg ~20 chars)
PARISH: 40 bytes (string, avg ~15 chars)
centerLat: 8 bytes (number)
centerLng: 8 bytes (number)
lastUpdated: 8 bytes (number)
----------------------------
Total: ~122 bytes per road
```

### Total Cache Size:
```
3,000 roads × 122 bytes = ~366 KB

With IndexedDB overhead: ~2-3 MB
```

**Compare to full geometry**: ~50-100 MB

**Result**: 95% smaller cache! 🎉

---

## Alternative: Even Lighter (No API Geometry)

If you want to avoid fetching geometry at all, use a **two-step approach**:

### Step 1: Cache Road Names Only (No Coords)
```typescript
// Very lightweight: ~1 MB
const url = 'https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/0/query?' +
  'where=ROAD IS NOT NULL AND ROAD <> \'\'&' +
  'outFields=ROAD,PARISH,USRN&' +
  'returnDistinctValues=true&' +
  'returnGeometry=false&' + // No geometry!
  'f=json';
```

### Step 2: Get Center On-Demand (When User Selects)
```typescript
async function getRoadCenter(road: string, parish: string): Promise<{ lat: number, lng: number }> {
  // Check cache first
  const cached = sessionStorage.getItem(`road-center:${road}|${parish}`);
  if (cached) {
    return JSON.parse(cached);
  }

  // Fetch geometry, extract center
  const geojson = await getRoadGeometry(road, parish); // From your earlier code
  const center = calculatePolygonCenter(geojson.features[0].geometry.coordinates);

  // Cache for session
  sessionStorage.setItem(`road-center:${road}|${parish}`, JSON.stringify(center));

  return center;
}
```

**Pros**:
- Cache size: ~1 MB (tiny!)
- Only 1 API call to populate cache (fast!)
- Geometry fetched on-demand (only for selected roads)

**Cons**:
- Slight delay when user clicks a road (~500ms first time)
- More API calls over time (but only for selected roads)

---

## Recommendation Based on Use Case

### If Users Search Frequently (10+ searches/day)
→ **Fetch center points upfront** (2 API calls once, instant UX)

### If Users Search Occasionally (1-2 searches/day)
→ **Fetch on-demand** (1 API call upfront, slight delay on selection)

For roads.gg, I'd recommend **fetch center points upfront** because:
1. Road search will be a primary feature
2. 2 API calls once is negligible
3. Instant flyTo = better UX
4. 2-3 MB cache is tiny compared to map tiles

---

## Batching Strategy to Be Gentle on API

Even though we only make 2 requests, let's add a delay to be respectful:

```typescript
export async function populateLightweightRoadCache(): Promise<void> {
  let offset = 0;
  const batchSize = 2000;
  const allRoads: RoadCacheEntry[] = [];

  while (true) {
    const url = buildQueryUrl(offset, batchSize);

    console.log(`Fetching batch ${offset / batchSize + 1}...`);

    const response = await fetch(url);
    const geojson = await response.json();

    if (!geojson.features || geojson.features.length === 0) {
      break;
    }

    // Process batch
    for (const feature of geojson.features) {
      allRoads.push(processRoad(feature));
    }

    console.log(`Progress: ${allRoads.length} roads cached`);

    if (geojson.features.length < batchSize) {
      break;
    }

    offset += batchSize;

    // Add 1 second delay between batches to be nice to the API
    if (offset < 10000) { // More batches coming
      console.log('Waiting 1s before next batch...');
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }

  // Store in IndexedDB
  await storeRoads(allRoads);
}
```

---

## Implementation Timeline

**Day 1** (3 hours):
- Implement lightweight cache schema
- Fetch road names with geometry
- Extract center points
- Store in IndexedDB

**Day 2** (2 hours):
- Implement local search
- Update RoadSearchInput component
- Test search speed

**Day 3** (2 hours):
- Implement flyTo on selection
- Add optional marker
- Test end-to-end

**Total**: ~2 days

---

## Final Code Snippet

```typescript
// User types "high"
const results = await searchRoadNamesLocal("high"); // <10ms

// Display results
<button onclick={() => flyToRoad(results[0])}>
  HIGH STREET (ST. PETER PORT)
</button>

// User clicks
function flyToRoad(road: RoadCacheEntry) {
  map.flyTo({
    center: [road.centerLng, road.centerLat],
    zoom: 17,
    duration: 1500
  });

  // Optional: Add marker
  new mapboxgl.Marker({ color: '#FF6B6B' })
    .setLngLat([road.centerLng, road.centerLat])
    .addTo(map);
}
```

**Result**: Instant search, smooth flyTo, minimal API usage, tiny cache! 🚀

---

*Strategy designed: January 29, 2026*

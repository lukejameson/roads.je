# Road Search Integration Guide

Quick reference for integrating the GSearch road name API into roads.gg.

## TL;DR - What You Need to Know

✅ **Roads have full polygon geometry**
✅ **Use `f=geojson` to get WGS84 coordinates** (no transformation needed)
✅ **Ready to use directly with Mapbox GL JS**
✅ **Response time: ~300-500ms** (fast enough for autocomplete)

---

## API Endpoints

### Search for Roads (Autocomplete)
```
GET https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/0/query
```

**Parameters**:
- `where`: SQL-like query (e.g., `UPPER(ROAD) LIKE UPPER('%search%')`)
- `outFields`: Comma-separated fields (e.g., `ROAD,PARISH,USRN`)
- `returnGeometry`: `true` for geometry, `false` for metadata only
- `returnDistinctValues`: `true` to deduplicate results
- `resultRecordCount`: Max results (default 2000, use 10-20 for autocomplete)
- `f`: Format - `geojson` (recommended) or `json`

### Get Road Geometry
```
GET https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/0/query?
  where=ROAD='HIGH STREET' AND PARISH='ST. PETER PORT'&
  outFields=ROAD,PARISH,USRN&
  returnGeometry=true&
  f=geojson
```

**Returns**: GeoJSON FeatureCollection with Polygon geometry in WGS84

---

## SvelteKit Integration Examples

### 1. Road Name Autocomplete

**File**: `/src/lib/api.ts`

```typescript
export interface RoadSearchResult {
  name: string;
  parish: string;
  usrn: number;
}

export async function searchRoads(query: string): Promise<RoadSearchResult[]> {
  if (query.length < 2) return [];

  const params = new URLSearchParams({
    where: `UPPER(ROAD) LIKE UPPER('%${query}%')`,
    outFields: 'ROAD,PARISH,USRN',
    returnDistinctValues: 'true',
    returnGeometry: 'false',
    resultRecordCount: '15',
    f: 'json'
  });

  const response = await fetch(
    `https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/0/query?${params}`
  );

  if (!response.ok) {
    throw new Error('Failed to search roads');
  }

  const data = await response.json();

  return (data.features || []).map((f: any) => ({
    name: f.attributes.ROAD,
    parish: f.attributes.PARISH,
    usrn: f.attributes.USRN
  }));
}
```

### 2. Get Road Geometry

**File**: `/src/lib/api.ts`

```typescript
export async function getRoadGeometry(
  roadName: string,
  parish: string
): Promise<GeoJSON.FeatureCollection> {
  const params = new URLSearchParams({
    where: `ROAD='${roadName}' AND PARISH='${parish}'`,
    outFields: 'ROAD,PARISH,USRN',
    returnGeometry: 'true',
    f: 'geojson'
  });

  const response = await fetch(
    `https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/0/query?${params}`
  );

  if (!response.ok) {
    throw new Error('Failed to fetch road geometry');
  }

  return response.json();
}
```

### 3. Autocomplete Component

**File**: `/src/lib/components/RoadSearchInput.svelte`

```svelte
<script lang="ts">
  import { searchRoads, type RoadSearchResult } from '$lib/api';

  let query = $state('');
  let results = $state<RoadSearchResult[]>([]);
  let loading = $state(false);
  let debounceTimer: NodeJS.Timeout;

  async function handleInput() {
    clearTimeout(debounceTimer);

    if (query.length < 2) {
      results = [];
      return;
    }

    loading = true;
    debounceTimer = setTimeout(async () => {
      try {
        results = await searchRoads(query);
      } catch (error) {
        console.error('Road search failed:', error);
        results = [];
      } finally {
        loading = false;
      }
    }, 300); // 300ms debounce
  }

  function selectRoad(road: RoadSearchResult) {
    query = road.name;
    results = [];
    // Dispatch event or call callback
    onselect?.(road);
  }

  interface Props {
    onselect?: (road: RoadSearchResult) => void;
  }

  let { onselect }: Props = $props();
</script>

<div class="road-search">
  <input
    type="text"
    bind:value={query}
    oninput={handleInput}
    placeholder="Search for a road..."
    class="search-input"
  />

  {#if loading}
    <div class="results loading">Searching...</div>
  {:else if results.length > 0}
    <div class="results">
      {#each results as road}
        <button
          type="button"
          class="result-item"
          onclick={() => selectRoad(road)}
        >
          <div class="road-name">{road.name}</div>
          <div class="parish">{road.parish}</div>
        </button>
      {/each}
    </div>
  {:else if query.length >= 2}
    <div class="results no-results">No roads found</div>
  {/if}
</div>

<style>
  .search-input {
    width: 100%;
    padding: 12px;
    border: 1px solid #ccc;
    border-radius: 4px;
    font-size: 16px;
  }

  .results {
    margin-top: 8px;
    background: white;
    border: 1px solid #ccc;
    border-radius: 4px;
    max-height: 300px;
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

  .road-name {
    font-weight: 600;
    color: #333;
  }

  .parish {
    font-size: 14px;
    color: #666;
    margin-top: 4px;
  }

  .loading,
  .no-results {
    padding: 12px;
    text-align: center;
    color: #999;
  }
</style>
```

### 4. Show Road on Map

**File**: `/src/lib/services/map/highlightRoad.ts`

```typescript
import type { Map } from 'mapbox-gl';
import { getRoadGeometry } from '$lib/api';

export async function highlightRoadOnMap(
  map: Map,
  roadName: string,
  parish: string
): Promise<void> {
  try {
    // Fetch road geometry as GeoJSON
    const geojson = await getRoadGeometry(roadName, parish);

    if (!geojson.features || geojson.features.length === 0) {
      console.warn('No geometry found for road');
      return;
    }

    // Remove existing highlight if present
    if (map.getLayer('highlighted-road-fill')) {
      map.removeLayer('highlighted-road-fill');
      map.removeLayer('highlighted-road-outline');
      map.removeSource('highlighted-road');
    }

    // Add road source
    map.addSource('highlighted-road', {
      type: 'geojson',
      data: geojson
    });

    // Add fill layer
    map.addLayer({
      id: 'highlighted-road-fill',
      type: 'fill',
      source: 'highlighted-road',
      paint: {
        'fill-color': '#FF6B6B',
        'fill-opacity': 0.3
      }
    });

    // Add outline layer
    map.addLayer({
      id: 'highlighted-road-outline',
      type: 'line',
      source: 'highlighted-road',
      paint: {
        'line-color': '#FF6B6B',
        'line-width': 3
      }
    });

    // Fit map to road bounds
    const coordinates = geojson.features[0].geometry.coordinates[0];
    const bounds = coordinates.reduce((bounds, coord) => {
      return bounds.extend(coord);
    }, new mapboxgl.LngLatBounds(coordinates[0], coordinates[0]));

    map.fitBounds(bounds, {
      padding: { top: 100, bottom: 100, left: 100, right: 100 },
      duration: 1000
    });

  } catch (error) {
    console.error('Failed to highlight road:', error);
    throw error;
  }
}
```

### 5. Usage in Submission Form

**File**: `/src/routes/submit/+page.svelte`

```svelte
<script lang="ts">
  import RoadSearchInput from '$lib/components/RoadSearchInput.svelte';
  import { highlightRoadOnMap } from '$lib/services/map/highlightRoad';
  import type { RoadSearchResult } from '$lib/api';

  let map = $state<Map | null>(null);
  let selectedRoad = $state<RoadSearchResult | null>(null);

  function handleRoadSelected(road: RoadSearchResult) {
    selectedRoad = road;

    // Auto-fill form fields
    formData.location = road.name;
    formData.parish = road.parish;

    // Highlight on map
    if (map) {
      highlightRoadOnMap(map, road.name, road.parish);
    }
  }
</script>

<form>
  <label>
    Road Name
    <RoadSearchInput onselect={handleRoadSelected} />
  </label>

  {#if selectedRoad}
    <div class="selected-info">
      ✓ Selected: {selectedRoad.name} ({selectedRoad.parish})
    </div>
  {/if}

  <!-- Rest of form -->
</form>
```

---

## Key Points

### Geometry Format
- Roads are **polygons**, not lines or points
- Each road segment may have multiple polygons
- Same road name can appear in multiple parishes

### Performance
- **Search**: ~300-500ms (acceptable for autocomplete)
- **Geometry fetch**: ~500-800ms (do this on selection, not on search)
- **Debounce**: Use 300ms debounce for search input

### Edge Cases
- Some roads have empty names (`ROAD = " "`) - filter these out
- Same road name across parishes - always include parish in queries
- Multiple USRN segments for one road - use `returnDistinctValues=true`

### Mobile Considerations
- Touch-friendly result items (min 44x44px)
- Show results in bottom sheet on mobile
- Clear search button for easy reset
- Consider showing parish prominently

### Offline Support
- Cache recent searches in IndexedDB
- Queue geometry requests if offline
- Show cached results with indicator
- Follow existing offline patterns in `/src/lib/offline/`

---

## Testing

Use the test scripts:

```bash
# Test road search
./test-road-search.sh "high"

# Test in browser
# Open test-road-map-demo.html (add your Mapbox token)
```

---

## Next Steps

1. **Phase 1**: Add autocomplete to `/submit` form (2-3 days)
   - Implement RoadSearchInput component
   - Auto-fill location and parish fields
   - Test on mobile

2. **Phase 2**: Add map search bar (2-3 days)
   - Search box on map page
   - Highlight selected road
   - Fly to road location

3. **Phase 3**: Reverse geocoding (1-2 days)
   - Click on map → find road name
   - Use `identify` endpoint
   - Auto-fill submission form

---

## Related Files

- API functions: `/src/lib/api.ts`
- Map utilities: `/src/lib/services/map/`
- Submission form: `/src/routes/submit/+page.svelte`
- Testing scripts: `/test-road-search.sh`
- Demo: `/test-road-map-demo.html`

---

*Last updated: January 29, 2026*

# Spatial Matching: Linking Closures to Official Roads

How to use road polygons for spatial queries and matching.

## Overview

Even though official road polygons don't perfectly align with Mapbox, they're invaluable for:
- Matching closure points to official road names
- Validating submission locations
- Filtering/searching by road
- Analytics and statistics

---

## Core Function: Point-in-Polygon

```typescript
// File: /src/lib/utils/geometry.ts

/**
 * Check if a point is inside a polygon
 * Uses ray-casting algorithm
 */
export function pointInPolygon(
  point: [number, number],
  polygon: number[][][]
): boolean {
  const [x, y] = point;
  const ring = polygon[0]; // Use outer ring

  let inside = false;

  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];

    const intersect = ((yi > y) !== (yj > y)) &&
      (x < (xj - xi) * (y - yi) / (yj - yi) + xi);

    if (intersect) inside = !inside;
  }

  return inside;
}

/**
 * Calculate distance between two points in meters
 */
export function distanceInMeters(
  point1: [number, number],
  point2: [number, number]
): number {
  const [lng1, lat1] = point1;
  const [lng2, lat2] = point2;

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

---

## Spatial Matching API

```typescript
// File: /src/lib/services/spatialMatching.ts

import { getRoadCacheDB } from '$lib/offline/roadCache';
import { getRoadGeometry } from '$lib/api';
import { pointInPolygon, distanceInMeters } from '$lib/utils/geometry';

export interface RoadMatch {
  road: string;
  parish: string;
  usrn: number;
  distanceToCenter: number; // meters
  confidence: 'high' | 'medium' | 'low';
}

/**
 * Find which road(s) a point is on or near
 */
export async function matchPointToRoads(
  lng: number,
  lat: number,
  options: {
    maxDistance?: number; // Max distance to consider (meters)
    includeNearby?: boolean; // Include nearby roads even if not on them
  } = {}
): Promise<RoadMatch[]> {
  const { maxDistance = 50, includeNearby = true } = options;

  // Step 1: Get all roads from cache
  const db = await getRoadCacheDB();
  const allRoads = await db.getAll('roadNames');

  // Step 2: Filter to nearby roads (by center point)
  const nearbyRoads = allRoads.filter(road => {
    const distance = distanceInMeters(
      [lng, lat],
      [road.centerLng, road.centerLat]
    );
    return distance < maxDistance * 5; // 5x buffer for initial filter
  });

  if (nearbyRoads.length === 0) {
    return [];
  }

  // Step 3: Check each nearby road's actual polygon
  const matches: RoadMatch[] = [];

  for (const road of nearbyRoads) {
    // Fetch geometry (will use cache if available)
    const geojson = await getRoadGeometry(road.road, road.parish);

    if (!geojson.features || geojson.features.length === 0) {
      continue;
    }

    const feature = geojson.features[0];
    const polygon = feature.geometry.coordinates;

    // Check if point is inside polygon
    const isInside = pointInPolygon([lng, lat], polygon);

    if (isInside) {
      matches.push({
        road: road.road,
        parish: road.parish,
        usrn: road.usrn,
        distanceToCenter: distanceInMeters(
          [lng, lat],
          [road.centerLng, road.centerLat]
        ),
        confidence: 'high'
      });
    } else if (includeNearby) {
      // Check distance to center
      const distance = distanceInMeters(
        [lng, lat],
        [road.centerLng, road.centerLat]
      );

      if (distance <= maxDistance) {
        matches.push({
          road: road.road,
          parish: road.parish,
          usrn: road.usrn,
          distanceToCenter: distance,
          confidence: distance < 10 ? 'medium' : 'low'
        });
      }
    }
  }

  // Sort by confidence, then distance
  matches.sort((a, b) => {
    const confidenceOrder = { high: 0, medium: 1, low: 2 };
    const confDiff = confidenceOrder[a.confidence] - confidenceOrder[b.confidence];
    if (confDiff !== 0) return confDiff;
    return a.distanceToCenter - b.distanceToCenter;
  });

  return matches;
}

/**
 * Get best single road match
 */
export async function getBestRoadMatch(
  lng: number,
  lat: number
): Promise<RoadMatch | null> {
  const matches = await matchPointToRoads(lng, lat, {
    maxDistance: 30,
    includeNearby: false
  });

  return matches.length > 0 ? matches[0] : null;
}

/**
 * Validate that a point is on a public road
 */
export async function isPointOnRoad(
  lng: number,
  lat: number,
  maxDistance: number = 20
): Promise<boolean> {
  const matches = await matchPointToRoads(lng, lat, {
    maxDistance,
    includeNearby: false
  });

  return matches.length > 0 && matches[0].confidence === 'high';
}
```

---

## Usage in Submission Form

```typescript
// File: /src/routes/submit/+page.svelte

<script lang="ts">
  import { matchPointToRoads, isPointOnRoad } from '$lib/services/spatialMatching';

  let markerPosition = $state<{ lng: number; lat: number } | null>(null);
  let roadMatches = $state<RoadMatch[]>([]);
  let validLocation = $state<boolean | null>(null);

  async function handleMapClick(e: MapMouseEvent) {
    const { lng, lat } = e.lngLat;
    markerPosition = { lng, lat };

    // Check if on a road
    validLocation = await isPointOnRoad(lng, lat);

    if (!validLocation) {
      showWarning('This location does not appear to be on a public road. Please adjust the marker.');
      roadMatches = await matchPointToRoads(lng, lat, {
        maxDistance: 100,
        includeNearby: true
      });
      return;
    }

    // Get matching roads
    roadMatches = await matchPointToRoads(lng, lat);

    if (roadMatches.length === 1) {
      // Auto-fill form
      formData.location = roadMatches[0].road;
      formData.parish = roadMatches[0].parish;
      showSuccess(`Location set to ${roadMatches[0].road}`);
    } else if (roadMatches.length > 1) {
      // Let user choose which road
      showRoadPicker(roadMatches);
    }
  }
</script>

<div class="map-container">
  <MapView onclick={handleMapClick} />

  {#if !validLocation && roadMatches.length > 0}
    <div class="warning-banner">
      ⚠️ Not on a road. Did you mean:
      <div class="suggestions">
        {#each roadMatches as match}
          <button onclick={() => selectRoad(match)}>
            {match.road} ({match.parish}) - {match.distanceToCenter.toFixed(0)}m away
          </button>
        {/each}
      </div>
    </div>
  {/if}
</div>
```

---

## Advanced: Get Closures on a Specific Road

```typescript
// File: /src/lib/services/closureFiltering.ts

export async function getClosuresOnRoad(
  roadName: string,
  parish: string
): Promise<Closure[]> {
  // Get road geometry
  const roadGeometry = await getRoadGeometry(roadName, parish);

  if (!roadGeometry.features || roadGeometry.features.length === 0) {
    return [];
  }

  const polygon = roadGeometry.features[0].geometry.coordinates;

  // Get all closures
  const allClosures = await getAllClosures();

  // Filter to closures on this road
  const closuresOnRoad = allClosures.filter(closure => {
    return pointInPolygon([closure.longitude, closure.latitude], polygon);
  });

  return closuresOnRoad;
}

// Usage in UI
async function showRoadClosures(road: string, parish: string) {
  const closures = await getClosuresOnRoad(road, parish);

  if (closures.length === 0) {
    showInfo(`No active closures on ${road}`);
    return;
  }

  showInfo(`${closures.length} closure(s) on ${road}:`);

  // Highlight road
  const geom = await getRoadGeometry(road, parish);
  highlightRoadOnMap(geom, { color: '#FFA500' });

  // Show closure markers
  for (const closure of closures) {
    addClosureMarker(closure);
  }

  // Fit map to show road + closures
  fitMapToBounds([geom, ...closures]);
}
```

---

## Statistics & Analytics

```typescript
// File: /src/lib/services/roadStatistics.ts

export async function getMostClosedRoads(
  timeRange: { start: Date; end: Date }
): Promise<Array<{ road: string; parish: string; count: number }>> {
  const closures = await getClosuresInTimeRange(timeRange);

  const roadCounts = new Map<string, { road: string; parish: string; count: number }>();

  for (const closure of closures) {
    const match = await getBestRoadMatch(closure.longitude, closure.latitude);

    if (!match) continue;

    const key = `${match.road}|${match.parish}`;

    if (roadCounts.has(key)) {
      roadCounts.get(key)!.count++;
    } else {
      roadCounts.set(key, {
        road: match.road,
        parish: match.parish,
        count: 1
      });
    }
  }

  return Array.from(roadCounts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);
}

// Usage: Show on /about or /stats page
const topRoads = await getMostClosedRoads({
  start: new Date('2026-01-01'),
  end: new Date('2026-12-31')
});

console.log('Top 5 most closed roads in 2026:');
topRoads.slice(0, 5).forEach((r, i) => {
  console.log(`${i + 1}. ${r.road} (${r.parish}): ${r.count} closures`);
});
```

---

## Performance Optimization

### Cache Geometry Locally

```typescript
// Cache geometry for frequently matched roads
const geometryCache = new Map<string, GeoJSON.FeatureCollection>();
const CACHE_SIZE = 100; // Keep 100 most recent

export async function getRoadGeometryWithCache(
  road: string,
  parish: string
): Promise<GeoJSON.FeatureCollection> {
  const key = `${road}|${parish}`;

  if (geometryCache.has(key)) {
    return geometryCache.get(key)!;
  }

  const geom = await getRoadGeometry(road, parish);

  // Add to cache (with LRU eviction)
  if (geometryCache.size >= CACHE_SIZE) {
    const firstKey = geometryCache.keys().next().value;
    geometryCache.delete(firstKey);
  }

  geometryCache.set(key, geom);

  return geom;
}
```

### Spatial Index for Fast Queries

For even better performance, use a spatial index library like [rbush](https://github.com/mourner/rbush):

```typescript
import RBush from 'rbush';

interface RoadBBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  road: string;
  parish: string;
  usrn: number;
}

const spatialIndex = new RBush<RoadBBox>();

// Populate on app init
export async function buildSpatialIndex() {
  const db = await getRoadCacheDB();
  const roads = await db.getAll('roadNames');

  const items: RoadBBox[] = roads.map(road => ({
    minX: road.centerLng - 0.005,
    minY: road.centerLat - 0.005,
    maxX: road.centerLng + 0.005,
    maxY: road.centerLat + 0.005,
    road: road.road,
    parish: road.parish,
    usrn: road.usrn
  }));

  spatialIndex.load(items);
}

// Fast spatial query
export function findNearbyRoads(lng: number, lat: number, buffer: number = 0.001) {
  return spatialIndex.search({
    minX: lng - buffer,
    minY: lat - buffer,
    maxX: lng + buffer,
    maxY: lat + buffer
  });
}
```

---

## Testing

```typescript
// Test spatial matching
import { describe, it, expect } from 'vitest';

describe('Spatial Matching', () => {
  it('matches point to correct road', async () => {
    // High Street, St Peter Port
    const matches = await matchPointToRoads(-2.537, 49.459);

    expect(matches.length).toBeGreaterThan(0);
    expect(matches[0].road).toBe('HIGH STREET');
    expect(matches[0].parish).toBe('ST. PETER PORT');
    expect(matches[0].confidence).toBe('high');
  });

  it('rejects point not on road', async () => {
    // Point in the ocean
    const isValid = await isPointOnRoad(-2.6, 49.5);
    expect(isValid).toBe(false);
  });

  it('finds multiple roads at junction', async () => {
    // Junction location
    const matches = await matchPointToRoads(-2.537, 49.460);

    expect(matches.length).toBeGreaterThanOrEqual(2);
  });
});
```

---

## Summary: When to Use Polygons

| Use Case | Use Polygons? | Why |
|----------|---------------|-----|
| Autocomplete search | ❌ No | Just need names |
| Fly to road | ❌ No | Just need center point |
| Match closure to road | ✅ Yes | Need accurate containment check |
| Validate location | ✅ Yes | Check if on road |
| Highlight specific road | ✅ Yes | Show exact boundary |
| Filter by road | ✅ Yes | Spatial query |
| Statistics | ✅ Yes | Road-level aggregation |
| Junction detection | ✅ Yes | Multiple polygon intersection |

**Recommendation**: Cache center points for search/flyTo, fetch polygons on-demand for spatial operations.

---

*Last updated: January 29, 2026*

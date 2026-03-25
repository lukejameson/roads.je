// Tile caching for offline map viewing
// Jersey bounds: lat 49.40-49.50, lng -2.71 to -2.48

const JERSEY_BOUNDS = {
  north: 49.273, // Sorel Point
  south: 49.169, // La Rocco Tower
  east: -2.000,  // La Coupe Point
  west: -2.251,  // La Corbière Lighthouse
};

// Convert lat/lng to tile coordinates at a given zoom level
function latLngToTile(
  lat: number,
  lng: number,
  zoom: number,
): { x: number; y: number } {
  const n = Math.pow(2, zoom);
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n,
  );
  return { x, y };
}

// Get all tile coordinates for Jersey at a given zoom level
function getTilesForZoom(
  zoom: number,
): Array<{ x: number; y: number; z: number }> {
  const tiles: Array<{ x: number; y: number; z: number }> = [];

  const nw = latLngToTile(JERSEY_BOUNDS.north, JERSEY_BOUNDS.west, zoom);
  const se = latLngToTile(JERSEY_BOUNDS.south, JERSEY_BOUNDS.east, zoom);

  for (let x = nw.x; x <= se.x; x++) {
    for (let y = nw.y; y <= se.y; y++) {
      tiles.push({ x, y, z: zoom });
    }
  }

  return tiles;
}

// Calculate total tiles for zoom range
// For Jersey (10km x 5km), zoom 11-14 provides good coverage
export function calculateTileCount(minZoom = 11, maxZoom = 14): number {
  let total = 0;
  for (let z = minZoom; z <= maxZoom; z++) {
    total += getTilesForZoom(z).length;
  }
  return total;
}

// Get the current tile cache name (matches service worker)
// IMPORTANT: This must match CACHE_VERSIONS.tiles in /static/service-worker.js
function getTileCacheName(): string {
  return "roads-tiles-v9";
}

// OpenFreeMap tile URL for a given tile coordinate
function getOpenFreeMapTileUrl(x: number, y: number, z: number): string {
  // OpenFreeMap uses standard tile URLs
  return `https://tiles.openfreemap.org/tiles/v3/${z}/${x}/${y}.pbf`;
}

// Pre-cache tiles for Jersey using OpenFreeMap
// NOTE: OpenFreeMap blocks bulk downloads (403 errors), so this function
// is disabled. Tiles are cached on-demand by the service worker as users
// browse the map. This is actually better for users since it only caches
// tiles they actually need.
//
// If you need offline support, users should browse the areas they need
// while online, and the service worker will cache those tiles automatically.
export async function precacheJerseyTiles(
  _minZoom = 11,
  _maxZoom = 14,
  onProgress?: (cached: number, total: number) => void,
): Promise<{ success: boolean; cached: number; failed: number }> {
  // OpenFreeMap blocks bulk tile downloads with 403 errors
  // Return immediately with a message explaining the limitation
  console.warn(
    "[TileCache] Bulk tile pre-caching is disabled. " +
    "OpenFreeMap blocks bulk downloads. Tiles are cached on-demand by the service worker as you browse.",
  );

  // Simulate progress completion
  onProgress?.(0, 0);

  return {
    success: true,
    cached: 0,
    failed: 0,
  };
}

// Check how many tiles are already cached
export async function getCachedTileCount(): Promise<number> {
  try {
    const cache = await caches.open(getTileCacheName());
    const keys = await cache.keys();
    return keys.filter((req) => req.url.includes("openfreemap.org")).length;
  } catch {
    return 0;
  }
}

// Clear cached tiles
export async function clearCachedTiles(): Promise<void> {
  try {
    await caches.delete(getTileCacheName());
  } catch {
    // Ignore errors
  }
}

// Estimate cache size (rough estimate based on average tile size)
export function estimateCacheSize(tileCount: number): string {
  // Average OpenFreeMap vector tile is ~10-20KB
  const avgTileSize = 15 * 1024; // 15KB
  const totalBytes = tileCount * avgTileSize;

  if (totalBytes < 1024 * 1024) {
    return `${Math.round(totalBytes / 1024)} KB`;
  }
  return `${(totalBytes / (1024 * 1024)).toFixed(1)} MB`;
}

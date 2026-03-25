import {
  GUERNSEY_BOUNDS,
  GUERNSEY_MIN_ZOOM_DESKTOP,
  GUERNSEY_MIN_ZOOM_MOBILE,
} from "$lib/types";

const MAP_POSITION_KEY = "roads_map_position";

interface MapPosition {
  center: [number, number];
  zoom: number;
}

// Debounce timer for save operations
let saveTimer: ReturnType<typeof setTimeout> | null = null;
const SAVE_DEBOUNCE_MS = 500;

/**
 * Check if a point is within Jersey bounds
 */
function isWithinBounds(lng: number, lat: number): boolean {
  const [[swLng, swLat], [neLng, neLat]] = GUERNSEY_BOUNDS;
  return lng >= swLng && lng <= neLng && lat >= swLat && lat <= neLat;
}

/**
 * Save map position to localStorage (immediate)
 */
function savePositionImmediate(
  center: { lng: number; lat: number },
  zoom: number,
): void {
  if (typeof localStorage === "undefined") return;

  try {
    localStorage.setItem(
      MAP_POSITION_KEY,
      JSON.stringify({
        lng: center.lng,
        lat: center.lat,
        zoom,
      }),
    );
  } catch (e) {
    // Ignore storage errors (quota exceeded, private browsing, etc.)
    console.warn("Failed to save map position:", e);
  }
}

/**
 * Save map position to localStorage (debounced)
 * Prevents excessive writes during rapid map movements
 */
function savePosition(
  center: { lng: number; lat: number },
  zoom: number,
): void {
  // Clear existing timer
  if (saveTimer) {
    clearTimeout(saveTimer);
  }

  // Set new timer
  saveTimer = setTimeout(() => {
    savePositionImmediate(center, zoom);
    saveTimer = null;
  }, SAVE_DEBOUNCE_MS);
}

/**
 * Get saved map position from localStorage
 */
function loadPosition(): MapPosition | null {
  if (typeof localStorage === "undefined") return null;

  try {
    const saved = localStorage.getItem(MAP_POSITION_KEY);
    if (saved) {
      const { lng, lat, zoom } = JSON.parse(saved);
      if (
        typeof lng === "number" &&
        typeof lat === "number" &&
        typeof zoom === "number"
      ) {
        // Validate position is within Jersey bounds
        if (isWithinBounds(lng, lat)) {
          return {
            center: [lng, lat],
            zoom: Math.max(
              zoom,
              Math.min(GUERNSEY_MIN_ZOOM_DESKTOP, GUERNSEY_MIN_ZOOM_MOBILE),
            ),
          };
        } else {
          // Clear invalid saved position
          localStorage.removeItem(MAP_POSITION_KEY);
        }
      }
    }
  } catch (e) {
    // Ignore parse errors
    console.warn("Failed to load map position:", e);
  }
  return null;
}

/**
 * Clear saved map position
 */
function clearPosition(): void {
  if (typeof localStorage === "undefined") return;

  try {
    localStorage.removeItem(MAP_POSITION_KEY);
  } catch (e) {
    console.warn("Failed to clear map position:", e);
  }
}

export const mapStorage = {
  savePosition,
  savePositionImmediate,
  loadPosition,
  clearPosition,
  isWithinBounds,
};

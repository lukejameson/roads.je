import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  GUERNSEY_CENTER,
  GUERNSEY_ZOOM,
  GUERNSEY_BOUNDS,
  GUERNSEY_MIN_ZOOM_DESKTOP,
  GUERNSEY_MIN_ZOOM_MOBILE,
} from "$lib/types";
import type { mapStorage as MapStorage } from "./index";

interface MapInitOptions {
  container: HTMLDivElement;
  token?: string;
  style: string;
  interactive?: boolean;
  initialCenter?: [number, number];
  initialZoom?: number;
  mapStorage: typeof MapStorage;
}

/**
 * Detect if device is mobile
 */
function isMobileDevice(): boolean {
  return (
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent,
    ) ||
    "ontouchstart" in window ||
    navigator.maxTouchPoints > 0
  );
}

/**
 * Initialize a new MapLibre map instance
 * Optimized for fast startup and minimal redundant operations
 */
export function initializeMap(options: MapInitOptions): maplibregl.Map {
  const {
    container,
    token,
    style,
    interactive = true,
    initialCenter: propCenter,
    initialZoom: propZoom,
    mapStorage,
  } = options;

  // Determine initial position (priority: props > saved > defaults)
  // Only load saved position if no props provided (optimization)
  let center: [number, number];
  let zoom: number;

  if (propCenter) {
    center = propCenter;
    zoom = propZoom ?? GUERNSEY_ZOOM;
  } else {
    const savedPosition = mapStorage.loadPosition();
    center = savedPosition?.center || GUERNSEY_CENTER;
    zoom = propZoom ?? savedPosition?.zoom ?? GUERNSEY_ZOOM;
  }

  // Create map with optimized settings
  const map = new maplibregl.Map({
    container,
    style,
    center,
    zoom,
    interactive,
    maxBounds: GUERNSEY_BOUNDS,
    minZoom: isMobileDevice()
      ? GUERNSEY_MIN_ZOOM_MOBILE
      : GUERNSEY_MIN_ZOOM_DESKTOP,
    maxZoom: 22, // Prevent zooming in too far
    // Performance optimizations
    trackResize: true, // Auto-handle container resize
    // Sharper text rendering on high-DPI displays
    pixelRatio: Math.min(window.devicePixelRatio, 2),
  });

  // Custom navigation controls are now handled in MapView.svelte
  // Removed default MapLibre controls for consistent styling

  // Save position when map stops moving (debounced by mapStorage)
  map.on("moveend", () => {
    const currentCenter = map.getCenter();
    const currentZoom = map.getZoom();
    mapStorage.savePosition(currentCenter, currentZoom);
  });

  // Hide POI labels after style loads
  map.on("style.load", () => {
    hidePOILabels(map);
  });

  // Handle missing images gracefully (OpenFreeMap Liberty style references images that may not exist)
  map.on("styleimagemissing", (e) => {
    // Silently ignore missing images to prevent console spam
    // This is expected with OpenFreeMap's Liberty style which references many POI icons
  });

  return map;
}

/**
 * Hide POI (Point of Interest) labels like business names
 */
function hidePOILabels(map: maplibregl.Map) {
  // Get all layers in the style
  const layers = map.getStyle()?.layers;
  if (!layers) return;

  // Filter out POI labels by layer ID patterns
  const poiLayerPatterns = [
    "poi-label", // Business/place labels
    "transit-label", // Transit station labels (often outdated)
  ];

  layers.forEach((layer) => {
    // Check if layer ID matches POI patterns
    const isPOILayer = poiLayerPatterns.some((pattern) =>
      layer.id.includes(pattern),
    );

    if (isPOILayer && layer.type === "symbol") {
      // Hide the layer by setting visibility to 'none'
      map.setLayoutProperty(layer.id, "visibility", "none");
    }
  });
}

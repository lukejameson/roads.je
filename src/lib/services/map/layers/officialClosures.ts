import maplibregl from "maplibre-gl";
import type { OfficialClosure, MapFilters } from "$lib/types";
import {
  OFFICIAL_SOURCE,
  OFFICIAL_LAYER,
  OFFICIAL_HIGHLIGHT_LAYER,
  OFFICIAL_HIT_AREA_LAYER,
} from "../constants";

/**
 * Cached time status for closures to avoid repeated date parsing
 */
interface CachedTimeStatus {
  isUpcoming: boolean;
  isTimeFinished: boolean;
  isTimeInactive: boolean;
  cachedAt: number;
}

/**
 * Manages the official closures layer on the map
 */
export class OfficialClosuresLayerManager {
  private map: maplibregl.Map;
  private closureMap: Map<string, OfficialClosure> = new Map();
  private visibleJobIds: Set<string | null> = new Set();
  private onMarkerClick?: (
    closures: OfficialClosure[],
    type: "official",
  ) => void;

  // Cache for time status calculations (valid for 60 seconds)
  private timeStatusCache: Map<string, CachedTimeStatus> = new Map();
  private readonly CACHE_TTL = 60000; // 60 seconds

  constructor(
    map: maplibregl.Map,
    onMarkerClick?: (closures: OfficialClosure[], type: "official") => void,
  ) {
    this.map = map;
    this.onMarkerClick = onMarkerClick;
  }

  /**
   * Get the set of visible job IDs (for filtering signs)
   */
  getVisibleJobIds(): Set<string | null> {
    return this.visibleJobIds;
  }

  /**
   * Get cached time status for a closure, calculating if needed
   */
  private getTimeStatus(
    closure: OfficialClosure,
    now: number,
  ): { isUpcoming: boolean; isTimeFinished: boolean; isTimeInactive: boolean } {
    const cacheKey = `${closure.id}-${closure.startDate}-${closure.endDate}`;
    const cached = this.timeStatusCache.get(cacheKey);

    // Return cached value if still valid
    if (cached && now - cached.cachedAt < this.CACHE_TTL) {
      return {
        isUpcoming: cached.isUpcoming,
        isTimeFinished: cached.isTimeFinished,
        isTimeInactive: cached.isTimeInactive,
      };
    }

    // Calculate time status
    const start = closure.startDate
      ? new Date(closure.startDate).getTime()
      : null;
    const end = closure.endDate ? new Date(closure.endDate).getTime() : null;

    const isUpcoming = start ? start > now : false;
    const isTimeFinished = end ? end < now : false;
    const isTimeInactive = isUpcoming || isTimeFinished;

    // Cache the result
    this.timeStatusCache.set(cacheKey, {
      isUpcoming,
      isTimeFinished,
      isTimeInactive,
      cachedAt: now,
    });

    return { isUpcoming, isTimeFinished, isTimeInactive };
  }

  /**
   * Clear expired cache entries
   */
  private clearExpiredCache(): void {
    const now = Date.now();
    for (const [key, value] of this.timeStatusCache.entries()) {
      if (now - value.cachedAt > this.CACHE_TTL) {
        this.timeStatusCache.delete(key);
      }
    }
  }

  /**
   * Update the official closures layer
   */
  update(
    closures: OfficialClosure[],
    filters: MapFilters | undefined,
    selectedIds: Set<string>,
  ): void {
    // Build closure lookup map
    this.closureMap.clear();
    closures.forEach((c) => this.closureMap.set(c.id, c));

    // Clear and rebuild visible job IDs
    this.visibleJobIds.clear();

    // Build GeoJSON features
    const features: GeoJSON.Feature[] = this.buildFeatures(
      closures,
      filters,
      selectedIds,
    );

    const geojson: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features,
    };

    // Update or create the source
    const source = this.map.getSource(OFFICIAL_SOURCE) as
      | maplibregl.GeoJSONSource
      | undefined;
    const hasLayers = this.map.getLayer(OFFICIAL_LAYER) !== undefined;

    if (source && hasLayers) {
      source.setData(geojson);
    } else {
      // Remove source if it exists without layers (incomplete setup)
      if (source && !hasLayers) {
        this.map.removeSource(OFFICIAL_SOURCE);
      }
      this.addSource(geojson);
      this.addLayers();
      this.addEventHandlers();
    }
  }

  /**
   * Build GeoJSON features from closures with filtering
   * Optimized with cached time status calculations
   */
  private buildFeatures(
    closures: OfficialClosure[],
    filters: MapFilters | undefined,
    selectedIds: Set<string>,
  ): GeoJSON.Feature[] {
    const features: GeoJSON.Feature[] = [];

    if (!filters?.showOfficial) {
      return features;
    }

    // Clear expired cache entries periodically
    if (Math.random() < 0.1) {
      // 10% chance to clean cache on each build
      this.clearExpiredCache();
    }

    const now = Date.now();
    const searchQuery = filters.searchQuery?.toLowerCase() || "";

    // Pre-compute search terms if search query exists
    const searchTerms = searchQuery ? searchQuery.split(/\s+/) : [];

    // Sort closures by severity (low severity first, high severity last)
    // This ensures road closures render on top of lane closures etc.
    const sortedClosures = [...closures].sort((a, b) => {
      const aSeverity = this.getClosureSeverityRank(a.type);
      const bSeverity = this.getClosureSeverityRank(b.type);
      return bSeverity - aSeverity; // Reverse: higher severity = last = on top
    });

    sortedClosures.forEach((closure) => {
      if (!closure.geometry) return;

      // Filter by TIA level
      if (
        closure.tia &&
        filters.tiaLevels &&
        !filters.tiaLevels.includes(closure.tia as any)
      ) {
        return;
      }

      // Filter by search query (optimized)
      if (searchQuery) {
        const searchText =
          `${closure.location || ""} ${closure.promoter || ""} ${closure.description || ""} ${closure.authority || ""}`.toLowerCase();
        const matchesSearch = searchTerms.every((term) =>
          searchText.includes(term),
        );
        if (!matchesSearch) return;
      }

      // Track this closure's jobId as visible
      if (closure.jobId) {
        this.visibleJobIds.add(closure.jobId);
      }

      // Get cached time status (avoids repeated date parsing)
      const { isUpcoming, isTimeFinished, isTimeInactive } = this.getTimeStatus(
        closure,
        now,
      );

      // Filter out time-inactive closures if showTimeInactive is false
      // Note: status="Finished" closures are already filtered out on the server
      if (isTimeInactive && filters?.showTimeInactive === false) {
        return;
      }

      // Check if selected
      const isSelected = selectedIds.has(`official-${closure.id}`) ? 1 : 0;

      // Normalize the closure type for consistent styling
      const normalizedType = this.normalizeClosureType(closure.type);

      features.push({
        type: "Feature",
        properties: {
          id: closure.id,
          type: normalizedType,
          rawType: closure.type || "",
          workType: closure.workType || "",
          jobId: closure.jobId || "",
          upcoming: isUpcoming ? 1 : 0,
          timeInactive: isTimeInactive ? 1 : 0,
          selected: isSelected,
          status: closure.status || "",
        },
        geometry: closure.geometry as GeoJSON.Geometry,
      });
    });

    return features;
  }

  /**
   * Add the GeoJSON source
   */
  private addSource(geojson: GeoJSON.FeatureCollection): void {
    this.map.addSource(OFFICIAL_SOURCE, {
      type: "geojson",
      data: geojson,
    });
  }

  /**
   * Add all layers for official closures
   */
  private addLayers(): void {
    // Ensure style is loaded before adding layers
    if (!this.map.isStyleLoaded()) {
      this.map.once("idle", () => {
        this.addLayers();
      });
      return;
    }

    // Check if layers already exist (prevent duplicate adds)
    if (this.map.getLayer(OFFICIAL_LAYER)) {
      return;
    }

    // Find the first road name layer to insert closures before it
    // This ensures road names render on top of closures
    const layers = this.map.getStyle()?.layers || [];
    const roadNameLayer = layers.find(
      (layer) =>
        layer.id.includes("highway-name") || layer.id.includes("road_name"),
    );
    const beforeId = roadNameLayer?.id;

    // Invisible hit area layer for easier tapping on mobile
    // Add before road names so names appear on top
    this.map.addLayer(
      {
        id: OFFICIAL_HIT_AREA_LAYER,
        type: "line",
        source: OFFICIAL_SOURCE,
        layout: {
          "line-join": "round",
          "line-cap": "round",
        },
        paint: {
          "line-color": "rgba(0, 0, 0, 0)",
          "line-width": 24,
          "line-opacity": 0,
        },
      },
      beforeId,
    );

    // Selection highlight layer
    this.map.addLayer(
      {
        id: OFFICIAL_HIGHLIGHT_LAYER,
        type: "line",
        source: OFFICIAL_SOURCE,
        filter: ["==", ["get", "selected"], 1],
        layout: {
          "line-join": "round",
          "line-cap": "round",
        },
        paint: {
          "line-color": "#2563eb",
          "line-width": 14,
          "line-opacity": 0.5,
        },
      },
      beforeId,
    );

    // Main closure layer
    this.map.addLayer(
      {
        id: OFFICIAL_LAYER,
        type: "line",
        source: OFFICIAL_SOURCE,

        layout: {
          "line-join": "round",
          "line-cap": "round",
        },
        paint: {
          "line-color": [
            "case",
            // Finished closures (timeInactive but NOT upcoming): gray
            [
              "all",
              ["==", ["get", "timeInactive"], 1],
              ["!=", ["get", "upcoming"], 1],
            ],
            "#9ca3af",
            // All other closures (active and upcoming): colors by type
            [
              "match",
              ["downcase", ["coalesce", ["get", "type"], ""]],
              // Red - Road Closure variations
              "road closure",
              "#dc2626",
              "road closed",
              "#dc2626",
              "closure",
              "#dc2626",
              // Yellow - Diversion variations
              "diversion",
              "#eab308",
              // Blue - One Way variations
              "one way",
              "#3b82f6",
              "one-way",
              "#3b82f6",
              // Green - Single Line Traffic / Lanes Reduced
              "portable signals",
              "#22c55e",
              "give/take",
              "#22c55e",
              "stop/go",
              "#22c55e",
              "lanes reduced",
              "#22c55e",
              "lane closed",
              "#22c55e",
              // Gray - Other
              "#6b7280",
            ],
          ],
          "line-width": [
            "case",
            // Planned closures: slightly thinner
            ["==", ["downcase", ["coalesce", ["get", "status"], ""]], "planned (reserved)"],
            5,
            // Upcoming closures: normal width
            ["==", ["get", "upcoming"], 1],
            6,
            // Finished closures: thinner
            ["==", ["get", "timeInactive"], 1],
            4,
            // Active closures: normal width
            6,
          ],
          "line-opacity": [
            "case",
            // Planned closures: more transparent (60% opacity)
            ["==", ["downcase", ["coalesce", ["get", "status"], ""]], "planned (reserved)"],
            0.6,
            // Finished closures: very subtle (80% opacity)
            ["==", ["get", "timeInactive"], 1],
            0.8,
            // All other closures: full opacity
            1.0,
          ],
          "line-dasharray": [
            "case",
            // Planned closures: dashed pattern [4, 4]
            ["==", ["downcase", ["coalesce", ["get", "status"], ""]], "planned (reserved)"],
            ["literal", [4, 4]],
            // Upcoming closures: lighter dashed [2, 2]
            ["==", ["get", "upcoming"], 1],
            ["literal", [2, 2]],
            // Default: solid line
            ["literal", [1, 0]],
          ],
        },
      },
      beforeId,
    );

    // Closure type labels - show at high zoom levels
    this.map.addLayer(
      {
        id: `${OFFICIAL_LAYER}-labels`,
        type: "symbol",
        source: OFFICIAL_SOURCE,
        minzoom: 15, // Only show at zoom 15+
        filter: ["!=", ["get", "timeInactive"], 1], // Don't show for finished closures
        layout: {
          "symbol-placement": "line",
          "symbol-spacing": 400,
          "text-field": [
            "case",
            // Planned closures: show "(Planned)" prefix
            ["==", ["downcase", ["coalesce", ["get", "status"], ""]], "planned (reserved)"],
            ["concat", "(Planned) ", ["to-string", ["get", "type"]]],
            // Shorten long type names for display
            ["==", ["downcase", ["coalesce", ["get", "type"], ""]], "diversion"],
            "Diversion",
            ["==", ["downcase", ["coalesce", ["get", "type"], ""]], "one way"],
            "One Way",
            ["==", ["downcase", ["coalesce", ["get", "type"], ""]], "one-way"],
            "One Way",
            ["==", ["downcase", ["coalesce", ["get", "type"], ""]], "portable signals"],
            "Signals",
            ["==", ["downcase", ["coalesce", ["get", "type"], ""]], "give/take"],
            "Give/Take",
            ["==", ["downcase", ["coalesce", ["get", "type"], ""]], "stop/go"],
            "Stop/Go",
            ["==", ["downcase", ["coalesce", ["get", "type"], ""]], "lanes reduced"],
            "Lanes Reduced",
            ["==", ["downcase", ["coalesce", ["get", "type"], ""]], "lane closed"],
            "Lane Closed",
            // Default: title case the type
            ["to-string", ["get", "type"]],
          ],
          "text-font": ["Noto Sans Bold"],
          "text-size": 11,
          "text-offset": [0, 1],
          "text-anchor": "top",
          "text-rotation-alignment": "map",
          "text-allow-overlap": false,
          "text-ignore-placement": false,
        },
        paint: {
          "text-color": "#000000",
          "text-halo-color": "#ffffff",
          "text-halo-width": 2,
        },
      },
      beforeId,
    );

    // Force a style refresh to ensure layers are rendered
    this.map.triggerRepaint();
  }

  /**
   * Normalize Jersey closure type variants to base types
   * Handles parenthetical vehicle restrictions like "One Way (Cars)"
   */
  private normalizeClosureType(type: string | null): string {
    if (!type) return "";
    const lower = type.toLowerCase().trim();

    // Handle Jersey's parenthetical vehicle restrictions
    if (lower.startsWith("one way")) return "one way";
    if (lower.startsWith("diversion")) return "diversion";
    if (lower.startsWith("road closed") || lower.startsWith("road closure")) return "road closed";
    if (lower.startsWith("closure")) return "closure";
    if (lower.startsWith("portable signals")) return "portable signals";
    if (lower.startsWith("give/take")) return "give/take";
    if (lower.startsWith("stop/go")) return "stop/go";
    if (lower.startsWith("lanes reduced")) return "lanes reduced";
    if (lower.startsWith("lane closed")) return "lane closed";

    return lower;
  }

  /**
   * Get severity rank for closure type (lower = more severe)
   */
  private getClosureSeverityRank(type: string | null): number {
    if (!type) return 99;

    // Normalize the type first to handle Jersey variants
    const normalizedType = this.normalizeClosureType(type);

    // Road Closure - Most severe (check before generic "closure")
    if (
      normalizedType.startsWith("road closure") ||
      normalizedType.startsWith("road closed")
    ) {
      return 1;
    }

    // Closure (generic) - Most severe
    if (normalizedType.startsWith("closure")) {
      return 1;
    }

    // Diversion - High severity
    if (normalizedType.startsWith("diversion")) {
      return 2;
    }

    // One Way - Medium severity
    if (normalizedType.startsWith("one way") || normalizedType.startsWith("one-way")) {
      return 3;
    }

    // Traffic Management - Low severity
    if (
      normalizedType.startsWith("portable signals") ||
      normalizedType.startsWith("give/take") ||
      normalizedType.startsWith("stop/go") ||
      normalizedType.startsWith("lanes reduced") ||
      normalizedType.startsWith("lane closed")
    ) {
      return 4;
    }

    // Signs Only / Other - Least severe
    return 5;
  }

  /**
   * Add event handlers for clicks and cursor changes
   */
  private addEventHandlers(): void {
    // Click handler - only register once on hit area layer
    this.map.on("click", OFFICIAL_HIT_AREA_LAYER, (e) => {
      if (e.features && e.features.length > 0 && this.onMarkerClick) {
        // Get all closures at the click point
        const closures: OfficialClosure[] = [];
        const seenIds = new Set<string>();

        // Use the features from the event (not a manual query)
        for (const feature of e.features) {
          const id = feature.properties?.id;
          if (id && !seenIds.has(id)) {
            const closure = this.closureMap.get(id);
            if (closure) {
              closures.push(closure);
              seenIds.add(id);
            }
          }
        }

        if (closures.length > 0) {
          // Sort closures: active first, then by severity, then by start date
          const now = new Date();
          const sortedClosures = closures.sort((a, b) => {
            const aStart = a.startDate ? new Date(a.startDate) : null;
            const aEnd = a.endDate ? new Date(a.endDate) : null;
            const bStart = b.startDate ? new Date(b.startDate) : null;
            const bEnd = b.endDate ? new Date(b.endDate) : null;

            // Check if active (started and not ended)
            const aActive =
              (!aStart || aStart <= now) && (!aEnd || aEnd >= now);
            const bActive =
              (!bStart || bStart <= now) && (!bEnd || bEnd >= now);

            // 1. Active closures come first
            if (aActive && !bActive) return -1;
            if (!aActive && bActive) return 1;

            // 2. Sort by severity (road closures before signs only)
            const aSeverity = this.getClosureSeverityRank(a.type);
            const bSeverity = this.getClosureSeverityRank(b.type);
            if (aSeverity !== bSeverity) {
              return aSeverity - bSeverity;
            }

            // 3. Sort by start date (earliest first)
            if (aStart && bStart) {
              return aStart.getTime() - bStart.getTime();
            }
            if (aStart) return -1;
            if (bStart) return 1;
            return 0;
          });

          this.onMarkerClick(sortedClosures, "official");
        }
      }
    });

    // Cursor handlers
    const setCursor = (cursor: string) => () => {
      this.map.getCanvas().style.cursor = cursor;
    };

    this.map.on("mouseenter", OFFICIAL_HIT_AREA_LAYER, setCursor("pointer"));
    this.map.on("mouseleave", OFFICIAL_HIT_AREA_LAYER, setCursor(""));
    this.map.on("mouseenter", OFFICIAL_LAYER, setCursor("pointer"));
    this.map.on("mouseleave", OFFICIAL_LAYER, setCursor(""));
  }
}

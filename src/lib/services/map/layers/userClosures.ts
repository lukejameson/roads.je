import maplibregl from "maplibre-gl";
import type { UserClosure, MapFilters } from "$lib/types";
import { CLOSURE_TYPE_COLORS, SEVERITY_COLORS } from "$lib/types";
import {
  USER_SOURCE,
  USER_LAYER,
  USER_CLUSTER_LAYER,
  USER_CLUSTER_COUNT_LAYER,
} from "../constants";

/**
 * Manages the user-submitted closures layer on the map with clustering
 */
export class UserClosuresLayerManager {
  private map: maplibregl.Map;
  private closureMap: Map<string, UserClosure> = new Map();
  private onMarkerClick?: (closures: UserClosure[], type: "user") => void;

  constructor(
    map: maplibregl.Map,
    onMarkerClick?: (closures: UserClosure[], type: "user") => void,
  ) {
    this.map = map;
    this.onMarkerClick = onMarkerClick;
  }

  /**
   * Update the user closures layer
   */
  update(
    closures: UserClosure[],
    filters: MapFilters | undefined,
    selectedIds: Set<string>,
  ): void {
    // Build closure lookup map
    this.closureMap.clear();
    closures.forEach((c) => this.closureMap.set(c.id, c));

    // Build GeoJSON features
    const features = this.buildFeatures(closures, filters, selectedIds);

    const geojson: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features,
    };

    // Update or create the source
    const source = this.map.getSource(USER_SOURCE) as
      | maplibregl.GeoJSONSource
      | undefined;
    if (source) {
      source.setData(geojson);
    } else {
      this.addSource(geojson);
      this.addLayers();
      this.addEventHandlers();
    }
  }

  /**
   * Build GeoJSON features from closures with filtering
   */
  private buildFeatures(
    closures: UserClosure[],
    filters: MapFilters | undefined,
    selectedIds: Set<string>,
  ): GeoJSON.Feature[] {
    const features: GeoJSON.Feature[] = [];
    const filterReasons: Record<string, number> = {};

    if (!filters?.showUser) {
      return features;
    }

    const searchQuery = filters.searchQuery?.toLowerCase() || "";

    closures.forEach((closure, index) => {
      // Filter by type
      if (!filters?.types.includes(closure.type)) {
        filterReasons["type"] = (filterReasons["type"] || 0) + 1;
        return;
      }

      // Filter by severity
      if (!filters?.severities.includes(closure.severity)) {
        filterReasons["severity"] = (filterReasons["severity"] || 0) + 1;
        return;
      }

      // Filter by trust score
      if (closure.trustScore < (filters?.minTrustScore ?? 0)) {
        filterReasons["trustScore"] = (filterReasons["trustScore"] || 0) + 1;
        return;
      }

      // Filter by search query
      if (searchQuery) {
        const matchesSearch =
          closure.locationName?.toLowerCase().includes(searchQuery) ||
          closure.description?.toLowerCase().includes(searchQuery);
        if (!matchesSearch) {
          filterReasons["search"] = (filterReasons["search"] || 0) + 1;
          return;
        }
      }

      const lat = parseFloat(closure.latitude);
      const lng = parseFloat(closure.longitude);
      if (isNaN(lat) || isNaN(lng)) {
        filterReasons["invalidCoords"] =
          (filterReasons["invalidCoords"] || 0) + 1;
        console.warn(
          "[UserClosures] Invalid coordinates for closure:",
          closure.id,
          { lat: closure.latitude, lng: closure.longitude },
        );
        return;
      }

      // Check time status (ignoring database status - only check actual time)
      // We check the time period regardless of whether it's marked as resolved
      const start = new Date(closure.startTime);
      const end = closure.endTime ? new Date(closure.endTime) : null;
      const now = new Date();

      // Determine if the closure is outside its time period
      const isUpcoming = start > now;
      const isTimeFinished = end ? end < now : false;
      const isTimeInactive = isUpcoming || isTimeFinished;

      // Filter out time-inactive closures if showTimeInactive is false
      // Note: This is separate from the closure's database status (active/resolved/hidden)
      // Resolved closures can still be shown if they're within their time period
      if (isTimeInactive && filters?.showTimeInactive === false) {
        filterReasons["timeInactive"] =
          (filterReasons["timeInactive"] || 0) + 1;
        return;
      }

      // Check if selected
      const isSelected = selectedIds.has(`user-${closure.id}`) ? 1 : 0;

      features.push({
        type: "Feature",
        properties: {
          id: closure.id,
          type: closure.type,
          severity: closure.severity,
          color: CLOSURE_TYPE_COLORS[closure.type],
          borderColor: SEVERITY_COLORS[closure.severity],
          timeInactive: isTimeInactive ? 1 : 0,
          selected: isSelected,
        },
        geometry: {
          type: "Point",
          coordinates: [lng, lat],
        },
      });
    });

    return features;
  }

  /**
   * Add the GeoJSON source with clustering enabled
   */
  private addSource(geojson: GeoJSON.FeatureCollection): void {
    this.map.addSource(USER_SOURCE, {
      type: "geojson",
      data: geojson,
      cluster: true,
      clusterMaxZoom: 14,
      clusterRadius: 50,
    });
  }

  /**
   * Add all layers for user closures (clusters and individual points)
   */
  private addLayers(): void {
    // Ensure style is loaded before adding text layers
    if (!this.map.isStyleLoaded()) {
      this.map.once("idle", () => this.addLayers());
      return;
    }

    // Cluster circles layer
    this.map.addLayer({
      id: USER_CLUSTER_LAYER,
      type: "circle",
      source: USER_SOURCE,
      filter: ["has", "point_count"],
      paint: {
        "circle-color": [
          "step",
          ["get", "point_count"],
          "#51bbd6",
          10,
          "#f1f075",
          25,
          "#f28cb1",
        ],
        "circle-radius": ["step", ["get", "point_count"], 20, 10, 25, 25, 30],
        "circle-stroke-width": 2,
        "circle-stroke-color": "#fff",
      },
    });

    // Cluster count labels - only add if style has glyphs
    try {
      this.map.addLayer({
        id: USER_CLUSTER_COUNT_LAYER,
        type: "symbol",
        source: USER_SOURCE,
        filter: ["has", "point_count"],
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-font": ["DIN Offc Pro Medium", "Arial Unicode MS Bold"],
          "text-size": 12,
        },
      });
    } catch (error) {
      console.warn("Failed to add cluster count layer:", error);
    }

    // Individual point circles (unclustered)
    this.map.addLayer({
      id: USER_LAYER,
      type: "circle",
      source: USER_SOURCE,
      filter: ["!", ["has", "point_count"]],
      paint: {
        "circle-radius": ["case", ["==", ["get", "selected"], 1], 14, 12],
        "circle-color": ["get", "color"],
        "circle-opacity": ["case", ["==", ["get", "timeInactive"], 1], 0.4, 1],
        "circle-stroke-width": ["case", ["==", ["get", "selected"], 1], 5, 3],
        "circle-stroke-color": [
          "case",
          ["==", ["get", "selected"], 1],
          "#2563eb",
          ["get", "borderColor"],
        ],
        "circle-stroke-opacity": [
          "case",
          ["==", ["get", "timeInactive"], 1],
          0.4,
          1,
        ],
      },
    });
  }

  /**
   * Add event handlers for clicks and cursor changes
   */
  private addEventHandlers(): void {
    // Click handler for clusters - zoom in
    this.map.on("click", USER_CLUSTER_LAYER, (e) => {
      const features = this.map.queryRenderedFeatures(e.point, {
        layers: [USER_CLUSTER_LAYER],
      });
      if (!features.length) return;

      const clusterId = features[0].properties?.cluster_id;
      const source = this.map.getSource(
        USER_SOURCE,
      ) as maplibregl.GeoJSONSource;

      source
        .getClusterExpansionZoom(clusterId)
        .then((zoom: number) => {
          const geometry = features[0].geometry as GeoJSON.Point;
          this.map.easeTo({
            center: geometry.coordinates as [number, number],
            zoom: zoom ?? 14,
          });
        })
        .catch(() => {
          // Silently handle error
        });
    });

    // Click handler for individual points
    this.map.on("click", USER_LAYER, (e) => {
      if (e.features && e.features.length > 0 && this.onMarkerClick) {
        // Get all closures at the click point (rare for points, but possible)
        const closures: UserClosure[] = [];
        const seenIds = new Set<string>();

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
          // Sort closures: active first, then by start time (earliest first)
          const now = new Date();
          const sortedClosures = closures.sort((a, b) => {
            const aStart = new Date(a.startTime);
            const aEnd = a.endTime ? new Date(a.endTime) : null;
            const bStart = new Date(b.startTime);
            const bEnd = b.endTime ? new Date(b.endTime) : null;

            // Check if active (started and not ended)
            const aActive = aStart <= now && (!aEnd || aEnd >= now);
            const bActive = bStart <= now && (!bEnd || bEnd >= now);

            // Active closures come first
            if (aActive && !bActive) return -1;
            if (!aActive && bActive) return 1;

            // If both active or both inactive, sort by start time (earliest first)
            return aStart.getTime() - bStart.getTime();
          });

          this.onMarkerClick(sortedClosures, "user");
        }
      }
    });

    // Cursor handlers
    const setCursor = (cursor: string) => () => {
      this.map.getCanvas().style.cursor = cursor;
    };

    this.map.on("mouseenter", USER_CLUSTER_LAYER, setCursor("pointer"));
    this.map.on("mouseleave", USER_CLUSTER_LAYER, setCursor(""));
    this.map.on("mouseenter", USER_LAYER, setCursor("pointer"));
    this.map.on("mouseleave", USER_LAYER, setCursor(""));
  }
}

import maplibregl from "maplibre-gl";
import {
  BUS_STOPS_SOURCE,
  BUS_STOPS_LAYER,
  BUS_ROUTES_SOURCE,
  BUS_ROUTES_LAYER,
  RESTRICTIONS_SOURCE,
  RESTRICTIONS_LAYER,
  SCHOOL_ZONES_SOURCE,
  SCHOOL_ZONES_LAYER,
  EMBARGOS_SOURCE,
  EMBARGOS_LAYER,
} from "../constants";

// Types for reference layers
interface BusStop {
  id: string;
  name: string;
  code: number | null;
  latitude: string;
  longitude: string;
}

interface BusRoute {
  id: string;
  routeName: string | null;
  geometry: { type: string; coordinates: number[][][] } | null;
}

interface RoadRestriction {
  id: string;
  roadName: string | null;
  parish: string | null;
  heightRestriction: string | null;
  widthRestriction: string | null;
  weightRestriction: string | null;
  geometry: { type: string; coordinates: number[][][] } | null;
}

interface SchoolZone {
  id: string;
  roadName: string | null;
  isSchoolRoute: boolean;
  geometry: { type: string; coordinates: number[][][] } | null;
}

interface RoadEmbargo {
  id: string;
  roadName: string | null;
  timing: string | null;
  geometry: { type: string; coordinates: number[][][] } | null;
}

export interface ReferenceLayers {
  visibility: {
    busStops: boolean;
    busRoutes: boolean;
    roadRestrictions: boolean;
    schoolZones: boolean;
    roadEmbargos: boolean;
  };
  busStops?: BusStop[];
  busRoutes?: BusRoute[];
  roadRestrictions?: RoadRestriction[];
  schoolZones?: SchoolZone[];
  roadEmbargos?: RoadEmbargo[];
}

/**
 * Manages all reference layers (bus stops, routes, restrictions, school zones, embargos)
 */
export class ReferenceLayersManager {
  private map: maplibregl.Map;
  private activePopup: maplibregl.Popup | null = null;

  constructor(map: maplibregl.Map) {
    this.map = map;
  }

  /**
   * Update all reference layers
   */
  update(referenceLayers: ReferenceLayers | null): void {
    if (!referenceLayers) return;

    // Ensure style is loaded before updating layers
    if (!this.map.isStyleLoaded()) {
      this.map.once("idle", () => this.update(referenceLayers));
      return;
    }

    this.updateBusStops(referenceLayers);
    this.updateBusRoutes(referenceLayers);
    this.updateRoadRestrictions(referenceLayers);
    this.updateSchoolZones(referenceLayers);
    this.updateRoadEmbargos(referenceLayers);
  }

  /**
   * Cleanup active popup and remove all layers/sources
   */
  cleanup(): void {
    if (this.activePopup) {
      this.activePopup.remove();
      this.activePopup = null;
    }

    // Remove all layers and sources to ensure clean state
    this.removeLayerAndSource(BUS_STOPS_LAYER, BUS_STOPS_SOURCE);
    this.removeLayerAndSource(BUS_ROUTES_LAYER, BUS_ROUTES_SOURCE);
    this.removeLayerAndSource(RESTRICTIONS_LAYER, RESTRICTIONS_SOURCE);
    this.removeLayerAndSource(SCHOOL_ZONES_LAYER, SCHOOL_ZONES_SOURCE);
    this.removeLayerAndSource(EMBARGOS_LAYER, EMBARGOS_SOURCE);
  }

  /**
   * Remove a layer and its source if they exist
   */
  private removeLayerAndSource(layerId: string, sourceId: string): void {
    if (this.map.getLayer(layerId)) {
      this.map.removeLayer(layerId);
    }
    if (this.map.getSource(sourceId)) {
      this.map.removeSource(sourceId);
    }
  }

  /**
   * Update bus stops layer
   */
  private updateBusStops(referenceLayers: ReferenceLayers): void {
    const features: GeoJSON.Feature[] = [];
    const isVisible = referenceLayers.visibility.busStops;

    if (isVisible && referenceLayers.busStops) {
      referenceLayers.busStops.forEach((stop) => {
        const lat = parseFloat(stop.latitude);
        const lng = parseFloat(stop.longitude);
        if (isNaN(lat) || isNaN(lng)) return;

        features.push({
          type: "Feature",
          properties: {
            id: stop.id,
            name: stop.name,
            code: stop.code,
          },
          geometry: {
            type: "Point",
            coordinates: [lng, lat],
          },
        });
      });
    }

    const geojson: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features,
    };
    const source = this.map.getSource(BUS_STOPS_SOURCE) as
      | maplibregl.GeoJSONSource
      | undefined;

    if (source) {
      source.setData(geojson);
      // Toggle layer visibility - always ensure visibility matches isVisible
      if (this.map.getLayer(BUS_STOPS_LAYER)) {
        this.map.setLayoutProperty(
          BUS_STOPS_LAYER,
          "visibility",
          isVisible ? "visible" : "none",
        );
      }
    } else if (isVisible) {
      // Only create layer if visible
      this.map.addSource(BUS_STOPS_SOURCE, { type: "geojson", data: geojson });

      this.map.addLayer({
        id: BUS_STOPS_LAYER,
        type: "symbol",
        source: BUS_STOPS_SOURCE,
        layout: {
          "icon-image": "bus-stop",
          "icon-size": 1,
          "icon-allow-overlap": true,
          visibility: "visible",
        },
      });

      this.addPopupHandler(
        BUS_STOPS_LAYER,
        (props, lngLat) => `
				<div style="padding: 12px; min-width: 150px;">
					<div style="font-weight: 600; color: #0ea5e9; margin-bottom: 4px;">Bus Stop</div>
					<div style="font-size: 14px; font-weight: 500;">${props?.name || "Unknown"}</div>
					${props?.code ? `<div style="font-size: 12px; color: #666;">Code: ${props.code}</div>` : ""}
				</div>
			`,
      );
    }
  }

  /**
   * Update bus routes layer
   */
  private updateBusRoutes(referenceLayers: ReferenceLayers): void {
    const features: GeoJSON.Feature[] = [];
    const isVisible = referenceLayers.visibility.busRoutes;

    if (isVisible && referenceLayers.busRoutes) {
      referenceLayers.busRoutes.forEach((route) => {
        if (!route.geometry) return;

        features.push({
          type: "Feature",
          properties: {
            id: route.id,
            routeName: route.routeName,
          },
          geometry: route.geometry as GeoJSON.Geometry,
        });
      });
    }

    const geojson: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features,
    };
    const source = this.map.getSource(BUS_ROUTES_SOURCE) as
      | maplibregl.GeoJSONSource
      | undefined;

    if (source) {
      source.setData(geojson);
      // Toggle layer visibility - ALWAYS update visibility property
      if (this.map.getLayer(BUS_ROUTES_LAYER)) {
        this.map.setLayoutProperty(
          BUS_ROUTES_LAYER,
          "visibility",
          isVisible ? "visible" : "none",
        );
      }
    } else if (isVisible) {
      // Only create layer if visible
      this.map.addSource(BUS_ROUTES_SOURCE, { type: "geojson", data: geojson });

      this.map.addLayer({
        id: BUS_ROUTES_LAYER,
        type: "line",
        source: BUS_ROUTES_SOURCE,
        layout: {
          "line-join": "round",
          "line-cap": "round",
          visibility: "visible",
        },
        paint: {
          "line-color": "#0ea5e9",
          "line-width": 3,
          "line-opacity": 0.7,
          "line-dasharray": [2, 1],
        },
      });

      this.addPopupHandler(
        BUS_ROUTES_LAYER,
        (props) => `
				<div style="padding: 12px; min-width: 150px;">
					<div style="font-weight: 600; color: #0ea5e9; margin-bottom: 4px;">Bus Route</div>
					<div style="font-size: 14px;">${props?.routeName || "Unknown Route"}</div>
				</div>
			`,
      );
    }
  }

  /**
   * Update road restrictions layer
   */
  private updateRoadRestrictions(referenceLayers: ReferenceLayers): void {
    const features: GeoJSON.Feature[] = [];
    const isVisible = referenceLayers.visibility.roadRestrictions;

    if (isVisible && referenceLayers.roadRestrictions) {
      referenceLayers.roadRestrictions.forEach((restriction) => {
        if (!restriction.geometry) return;

        features.push({
          type: "Feature",
          properties: {
            id: restriction.id,
            roadName: restriction.roadName,
            parish: restriction.parish,
            heightRestriction: restriction.heightRestriction,
            widthRestriction: restriction.widthRestriction,
            weightRestriction: restriction.weightRestriction,
          },
          geometry: restriction.geometry as GeoJSON.Geometry,
        });
      });
    }

    const geojson: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features,
    };
    const source = this.map.getSource(RESTRICTIONS_SOURCE) as
      | maplibregl.GeoJSONSource
      | undefined;

    if (source) {
      source.setData(geojson);
      // Always ensure layer visibility matches the isVisible flag
      const hasLayer = this.map.getLayer(RESTRICTIONS_LAYER);
      if (hasLayer) {
        this.map.setLayoutProperty(
          RESTRICTIONS_LAYER,
          "visibility",
          isVisible ? "visible" : "none",
        );
      }
      // If not visible, also clear the source data to ensure nothing renders
      if (!isVisible) {
        source.setData({
          type: "FeatureCollection",
          features: [],
        });
      }
    } else if (isVisible) {
      // Only create layer if visible
      this.map.addSource(RESTRICTIONS_SOURCE, {
        type: "geojson",
        data: geojson,
      });

      this.map.addLayer({
        id: RESTRICTIONS_LAYER,
        type: "line",
        source: RESTRICTIONS_SOURCE,
        layout: {
          "line-join": "round",
          "line-cap": "round",
          visibility: "visible",
        },
        paint: {
          "line-color": "#8b5cf6",
          "line-width": 4,
          "line-opacity": 0.8,
        },
      });

      this.addPopupHandler(RESTRICTIONS_LAYER, (props) => {
        let restrictions = "";
        if (props?.heightRestriction)
          restrictions += `<div>Height: ${props.heightRestriction}m</div>`;
        if (props?.widthRestriction)
          restrictions += `<div>Width: ${props.widthRestriction}</div>`;
        if (props?.weightRestriction)
          restrictions += `<div>Weight: ${props.weightRestriction}t</div>`;

        return `
					<div style="padding: 12px; min-width: 180px;">
						<div style="font-weight: 600; color: #8b5cf6; margin-bottom: 4px;">Road Restriction</div>
						<div style="font-size: 14px; font-weight: 500;">${props?.roadName || "Unknown Road"}</div>
						${props?.parish ? `<div style="font-size: 12px; color: #666; margin-bottom: 4px;">${props.parish}</div>` : ""}
						<div style="font-size: 13px; margin-top: 6px;">
							${restrictions || '<div style="color: #888;">No specific restrictions</div>'}
						</div>
					</div>
				`;
      });
    }
  }

  /**
   * Update school zones layer
   */
  private updateSchoolZones(referenceLayers: ReferenceLayers): void {
    const features: GeoJSON.Feature[] = [];
    const isVisible = referenceLayers.visibility.schoolZones;

    if (isVisible && referenceLayers.schoolZones) {
      referenceLayers.schoolZones.forEach((zone) => {
        if (!zone.geometry) return;

        features.push({
          type: "Feature",
          properties: {
            id: zone.id,
            roadName: zone.roadName,
            isSchoolRoute: zone.isSchoolRoute,
          },
          geometry: zone.geometry as GeoJSON.Geometry,
        });
      });
    }

    const geojson: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features,
    };
    const source = this.map.getSource(SCHOOL_ZONES_SOURCE) as
      | maplibregl.GeoJSONSource
      | undefined;

    if (source) {
      source.setData(geojson);
      // Toggle layer visibility - ALWAYS update visibility property
      if (this.map.getLayer(SCHOOL_ZONES_LAYER)) {
        this.map.setLayoutProperty(
          SCHOOL_ZONES_LAYER,
          "visibility",
          isVisible ? "visible" : "none",
        );
      }
    } else if (isVisible) {
      // Only create layer if visible
      this.map.addSource(SCHOOL_ZONES_SOURCE, {
        type: "geojson",
        data: geojson,
      });

      this.map.addLayer({
        id: SCHOOL_ZONES_LAYER,
        type: "line",
        source: SCHOOL_ZONES_SOURCE,
        layout: {
          "line-join": "round",
          "line-cap": "round",
          visibility: "visible",
        },
        paint: {
          "line-color": "#f59e0b",
          "line-width": 4,
          "line-opacity": 0.8,
        },
      });

      this.addPopupHandler(
        SCHOOL_ZONES_LAYER,
        (props) => `
				<div style="padding: 12px; min-width: 150px;">
					<div style="font-weight: 600; color: #f59e0b; margin-bottom: 4px;">School Zone</div>
					<div style="font-size: 14px; font-weight: 500;">${props?.roadName || "Unknown Road"}</div>
					${props?.isSchoolRoute ? '<div style="font-size: 12px; color: #666; margin-top: 4px;">School Route</div>' : ""}
				</div>
			`,
      );
    }
  }

  /**
   * Update road embargos layer
   */
  private updateRoadEmbargos(referenceLayers: ReferenceLayers): void {
    const features: GeoJSON.Feature[] = [];
    const isVisible = referenceLayers.visibility.roadEmbargos;

    if (isVisible && referenceLayers.roadEmbargos) {
      referenceLayers.roadEmbargos.forEach((embargo) => {
        if (!embargo.geometry) return;

        features.push({
          type: "Feature",
          properties: {
            id: embargo.id,
            roadName: embargo.roadName,
            timing: embargo.timing,
          },
          geometry: embargo.geometry as GeoJSON.Geometry,
        });
      });
    }

    const geojson: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features,
    };
    const source = this.map.getSource(EMBARGOS_SOURCE) as
      | maplibregl.GeoJSONSource
      | undefined;

    if (source) {
      source.setData(geojson);
      // Toggle layer visibility - ALWAYS update visibility property
      if (this.map.getLayer(EMBARGOS_LAYER)) {
        this.map.setLayoutProperty(
          EMBARGOS_LAYER,
          "visibility",
          isVisible ? "visible" : "none",
        );
      }
    } else if (isVisible) {
      // Only create layer if visible
      this.map.addSource(EMBARGOS_SOURCE, { type: "geojson", data: geojson });

      this.map.addLayer({
        id: EMBARGOS_LAYER,
        type: "line",
        source: EMBARGOS_SOURCE,
        layout: {
          "line-join": "round",
          "line-cap": "round",
          visibility: "visible",
        },
        paint: {
          "line-color": "#ef4444",
          "line-width": 4,
          "line-opacity": 0.8,
          "line-dasharray": [4, 2],
        },
      });

      this.addPopupHandler(
        EMBARGOS_LAYER,
        (props) => `
				<div style="padding: 12px; min-width: 150px;">
					<div style="font-weight: 600; color: #ef4444; margin-bottom: 4px;">Road Embargo</div>
					<div style="font-size: 14px; font-weight: 500;">${props?.roadName || "Unknown Road"}</div>
					${props?.timing ? `<div style="font-size: 12px; color: #666; margin-top: 4px;">${props.timing}</div>` : ""}
				</div>
			`,
      );
    }
  }

  /**
   * Add popup and cursor handlers for a layer
   */
  private addPopupHandler(
    layerId: string,
    getHTML: (props: any, lngLat?: maplibregl.LngLat) => string,
  ): void {
    // Click handler
    this.map.on("click", layerId, (e) => {
      if (e.features && e.features[0]) {
        const props = e.features[0].properties;
        const geometry = e.features[0].geometry;

        // For Point geometries, use the feature coordinates
        // For LineString/Polygon geometries, use the click location
        let lngLat: [number, number];
        if (geometry.type === "Point" && geometry.coordinates) {
          lngLat = [geometry.coordinates[0], geometry.coordinates[1]] as [
            number,
            number,
          ];
        } else {
          // Use click location for lines/polygons
          lngLat = [e.lngLat.lng, e.lngLat.lat];
        }

        if (this.activePopup) this.activePopup.remove();

        this.activePopup = new maplibregl.Popup({ closeOnClick: true })
          .setLngLat(lngLat)
          .setHTML(getHTML(props, e.lngLat))
          .addTo(this.map);
      }
    });

    // Cursor handlers
    this.map.on("mouseenter", layerId, () => {
      this.map.getCanvas().style.cursor = "pointer";
    });

    this.map.on("mouseleave", layerId, () => {
      this.map.getCanvas().style.cursor = "";
    });
  }
}

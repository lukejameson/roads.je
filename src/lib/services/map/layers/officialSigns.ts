import maplibregl from "maplibre-gl";
import type { OfficialSign, OfficialClosure, MapFilters } from "$lib/types";
import {
  SIGN_TYPE_ROTATIONS,
  isArrowSign,
  isRoadSign,
  getArrowType,
} from "$lib/types";
import { getTimeStatus } from "$lib/utils/timecheck";
import { calculateClosureAlignment } from "$lib/utils/geometry";
import type { ClosureAlignmentResult } from "$lib/utils/geometry";
import {
  SIGNS_SOURCE,
  SIGNS_ARROW_LAYER,
  SIGNS_MARKER_LAYER,
} from "../constants";

/**
 * Manages the official road signs layer on the map
 */
export class OfficialSignsLayerManager {
  private map: maplibregl.Map;
  // Distance threshold in meters for deduplicating signs from the same job
  private readonly DEDUPLICATION_DISTANCE_METERS = 50;
  // Cache for bearing calculations (key: signId-closureId)
  private bearingCache = new Map<
    string,
    {
      bearing: number;
      snappedLon: number;
      snappedLat: number;
    }
  >();

  constructor(map: maplibregl.Map) {
    this.map = map;
  }

  /**
   * Calculate distance between two points using Haversine formula
   */
  private calculateDistance(
    lat1: number,
    lng1: number,
    lat2: number,
    lng2: number,
  ): number {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lng2 - lng1) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c; // Distance in meters
  }

  /**
   * Deduplicate signs that are clustered together for the same job
   */
  private deduplicateSigns(signs: OfficialSign[]): OfficialSign[] {
    // Group signs by jobId
    const signsByJob = new Map<string, OfficialSign[]>();
    const signsWithoutJob: OfficialSign[] = [];

    signs.forEach((sign) => {
      if (sign.jobId) {
        if (!signsByJob.has(sign.jobId)) {
          signsByJob.set(sign.jobId, []);
        }
        signsByJob.get(sign.jobId)!.push(sign);
      } else {
        signsWithoutJob.push(sign);
      }
    });

    const deduplicatedSigns: OfficialSign[] = [...signsWithoutJob];

    // For each job, deduplicate clustered signs
    signsByJob.forEach((jobSigns, jobId) => {
      if (jobSigns.length <= 1) {
        deduplicatedSigns.push(...jobSigns);
        return;
      }

      // Cluster signs by proximity
      const clusters: OfficialSign[][] = [];
      const used = new Set<number>();

      jobSigns.forEach((sign, index) => {
        if (used.has(index)) return;

        const lat = parseFloat(sign.latitude);
        const lng = parseFloat(sign.longitude);
        if (isNaN(lat) || isNaN(lng)) return;

        // Start a new cluster with this sign
        const cluster: OfficialSign[] = [sign];
        used.add(index);

        // Find all other signs within the threshold distance
        jobSigns.forEach((otherSign, otherIndex) => {
          if (used.has(otherIndex)) return;

          const otherLat = parseFloat(otherSign.latitude);
          const otherLng = parseFloat(otherSign.longitude);
          if (isNaN(otherLat) || isNaN(otherLng)) return;

          const distance = this.calculateDistance(lat, lng, otherLat, otherLng);
          if (distance <= this.DEDUPLICATION_DISTANCE_METERS) {
            cluster.push(otherSign);
            used.add(otherIndex);
          }
        });

        clusters.push(cluster);
      });

      // For each cluster, keep only one representative sign
      clusters.forEach((cluster) => {
        if (cluster.length === 1) {
          deduplicatedSigns.push(cluster[0]);
        } else {
          // Keep the first sign in the cluster as the representative
          // (Could alternatively calculate centroid, but first sign is simpler)
          deduplicatedSigns.push(cluster[0]);
        }
      });
    });

    return deduplicatedSigns;
  }

  /**
   * Deduplicate arrow signs across different jobs at the same location.
   * When renewal jobs create new signs on the same road, the old job's sign
   * may still be in the DB pointing a different direction. Keep only the sign
   * from the most recent closure.
   */
  private deduplicateAcrossJobs(
    signs: OfficialSign[],
    closures: OfficialClosure[],
  ): OfficialSign[] {
    // Build a lookup for closure freshness (prefer In Progress > Approved > other, then latest end date)
    const closureByJob = new Map<string, OfficialClosure>();
    closures.forEach((c) => {
      if (c.jobId) {
        const existing = closureByJob.get(c.jobId);
        if (!existing || this.isClosureFresher(c, existing)) {
          closureByJob.set(c.jobId, c);
        }
      }
    });

    // Separate arrow signs from non-arrow signs
    const arrowSigns: OfficialSign[] = [];
    const nonArrowSigns: OfficialSign[] = [];

    signs.forEach((sign) => {
      if (isArrowSign(sign.signType)) {
        arrowSigns.push(sign);
      } else {
        nonArrowSigns.push(sign);
      }
    });

    // Cluster arrow signs by proximity (across all jobs)
    const result: OfficialSign[] = [...nonArrowSigns];
    const used = new Set<number>();

    arrowSigns.forEach((sign, index) => {
      if (used.has(index)) return;

      const lat = parseFloat(sign.latitude);
      const lng = parseFloat(sign.longitude);
      if (isNaN(lat) || isNaN(lng)) return;

      // Find all other arrow signs within threshold
      const cluster: { sign: OfficialSign; idx: number }[] = [
        { sign, idx: index },
      ];
      used.add(index);

      arrowSigns.forEach((other, otherIdx) => {
        if (used.has(otherIdx)) return;

        const otherLat = parseFloat(other.latitude);
        const otherLng = parseFloat(other.longitude);
        if (isNaN(otherLat) || isNaN(otherLng)) return;

        const distance = this.calculateDistance(lat, lng, otherLat, otherLng);
        if (distance <= this.DEDUPLICATION_DISTANCE_METERS) {
          cluster.push({ sign: other, idx: otherIdx });
          used.add(otherIdx);
        }
      });

      if (cluster.length === 1) {
        result.push(cluster[0].sign);
      } else {
        // Keep the sign from the freshest closure
        const best = cluster.reduce((a, b) => {
          const closureA = a.sign.jobId
            ? closureByJob.get(a.sign.jobId)
            : undefined;
          const closureB = b.sign.jobId
            ? closureByJob.get(b.sign.jobId)
            : undefined;
          if (!closureA) return b;
          if (!closureB) return a;
          return this.isClosureFresher(closureB, closureA) ? b : a;
        });
        result.push(best.sign);
      }
    });

    return result;
  }

  /**
   * Compare two closures to determine which is "fresher".
   * Prefers: In Progress > Approved > other status, then later end date.
   */
  private isClosureFresher(a: OfficialClosure, b: OfficialClosure): boolean {
    const statusRank = (s: string | null): number => {
      if (!s) return 0;
      const lower = s.toLowerCase();
      if (lower === "in progress") return 2;
      if (lower === "approved") return 1;
      return 0;
    };

    const rankA = statusRank(a.status);
    const rankB = statusRank(b.status);
    if (rankA !== rankB) return rankA > rankB;

    // Compare end dates — later end date is fresher
    const endA = a.endDate ? new Date(a.endDate).getTime() : 0;
    const endB = b.endDate ? new Date(b.endDate).getTime() : 0;
    return endA > endB;
  }

  /**
   * Update the official signs layer
   */
  update(
    signs: OfficialSign[],
    closures: OfficialClosure[],
    filters: MapFilters | undefined,
    visibleJobIds: Set<string | null>,
  ): void {
    // Clear bearing cache on data update to ensure fresh calculations
    this.bearingCache.clear();

    // Deduplicate signs: first within same job, then across jobs for arrow signs
    const jobDeduped = this.deduplicateSigns(signs);
    const deduplicatedSigns = this.deduplicateAcrossJobs(jobDeduped, closures);

    // Build jobId to time-inactive status lookup
    const jobIdToTimeInactive = this.buildJobIdTimeInactiveMap(closures);

    // Build jobId to closure lookup for bearing calculations
    const jobIdToClosure = this.buildJobIdClosureMap(closures);

    // Build GeoJSON features
    const features = this.buildFeatures(
      deduplicatedSigns,
      filters,
      visibleJobIds,
      jobIdToTimeInactive,
      jobIdToClosure,
    );

    const geojson: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features,
    };

    // Update or create the source
    const source = this.map.getSource(SIGNS_SOURCE) as
      | maplibregl.GeoJSONSource
      | undefined;
    if (source) {
      source.setData(geojson);
    } else {
      this.addSource(geojson);
      this.addLayers();
    }
  }

  /**
   * Build a map of jobId to time-inactive status
   */
  private buildJobIdTimeInactiveMap(
    closures: OfficialClosure[],
  ): Map<string, boolean> {
    const map = new Map<string, boolean>();
    closures.forEach((closure) => {
      if (closure.jobId) {
        const timeStatus = getTimeStatus(closure);
        const isFinished = timeStatus.status === "finished";
        map.set(closure.jobId, isFinished);
      }
    });
    return map;
  }

  /**
   * Build a map of jobId to closure for bearing calculations
   */
  private buildJobIdClosureMap(
    closures: OfficialClosure[],
  ): Map<string, OfficialClosure> {
    const map = new Map<string, OfficialClosure>();
    closures.forEach((closure) => {
      if (closure.jobId) {
        map.set(closure.jobId, closure);
      }
    });
    return map;
  }

  /**
   * Build GeoJSON features from signs with filtering
   */
  private buildFeatures(
    signs: OfficialSign[],
    filters: MapFilters | undefined,
    visibleJobIds: Set<string | null>,
    jobIdToTimeInactive: Map<string, boolean>,
    jobIdToClosure: Map<string, OfficialClosure>,
  ): GeoJSON.Feature[] {
    const features: GeoJSON.Feature[] = [];

    if (!filters?.showOfficial) {
      return features;
    }

    const hasSearchFilter =
      filters.searchQuery && filters.searchQuery.length > 0;

    signs.forEach((sign) => {
      // Filter by visible job IDs when search is active
      if (hasSearchFilter && sign.jobId && !visibleJobIds.has(sign.jobId)) {
        return;
      }

      let lat = parseFloat(sign.latitude);
      let lng = parseFloat(sign.longitude);
      if (isNaN(lat) || isNaN(lng)) return;

      // Determine if this sign's associated closure is time-inactive
      const isTimeInactive = sign.jobId
        ? jobIdToTimeInactive.get(sign.jobId) || false
        : false;

      // Calculate rotation and snapped position from closure geometry if available
      let rotation = SIGN_TYPE_ROTATIONS[sign.signType] || 0;

      if (sign.jobId && isArrowSign(sign.signType)) {
        const closure = jobIdToClosure.get(sign.jobId);
        if (closure?.geometry) {
          // Generate cache key
          const cacheKey = `${sign.id}-${closure.id}`;

          // Check cache first
          let cached = this.bearingCache.get(cacheKey);

          if (!cached) {
            // Cache miss - calculate bearing
            const alignment = calculateClosureAlignment(
              closure.geometry,
              lng,
              lat,
            );

            if (alignment !== null) {
              cached = {
                bearing: alignment.bearing,
                snappedLon: alignment.snappedLon,
                snappedLat: alignment.snappedLat,
              };
              this.bearingCache.set(cacheKey, cached);
            }
          }

          // Use cached values
          if (cached) {
            const typeRotation = SIGN_TYPE_ROTATIONS[sign.signType] ?? 0;
            const rawBearing = cached.bearing;
            const flippedBearing = (rawBearing + 180) % 360;

            // Angular distance between two bearings (0–180)
            const absDiff = (a: number, b: number) => {
              const d = Math.abs(a - b) % 360;
              return d > 180 ? 360 - d : d;
            };

            const diffRaw = absDiff(rawBearing, typeRotation);
            const diffFlipped = absDiff(flippedBearing, typeRotation);
            const bestDiff = Math.min(diffRaw, diffFlipped);

            if (bestDiff >= 45) {
              // Geometry bearing is from a different road – trust the sign type
              rotation = typeRotation;
            } else {
              // Use whichever geometry direction is closer to the sign type,
              // snapped to the nearest 22.5° to match type precision
              const bestBearing = diffRaw <= diffFlipped ? rawBearing : flippedBearing;
              rotation = Math.round(bestBearing / 22.5) * 22.5 % 360;
            }

            lng = cached.snappedLon;
            lat = cached.snappedLat;
          }
        }
      }

      // Determine which icon to use
      const arrowType = getArrowType(sign.signType);
      const iconImage =
        arrowType === "diversion"
          ? "arrow-diversion"
          : arrowType === "oneway"
            ? "arrow-oneway"
            : "roadworks"; // Fallback for road signs (201-205)

      const feature: GeoJSON.Feature = {
        type: "Feature",
        properties: {
          id: sign.id,
          signType: sign.signType,
          rotation: rotation,
          timeInactive: isTimeInactive ? 1 : 0,
          iconImage: iconImage,
          jobId: sign.jobId ?? null,
        },
        geometry: {
          type: "Point",
          coordinates: [lng, lat],
        },
      };

      features.push(feature);
    });

    return features;
  }

  /**
   * Add the GeoJSON source
   */
  private addSource(geojson: GeoJSON.FeatureCollection): void {
    this.map.addSource(SIGNS_SOURCE, {
      type: "geojson",
      data: geojson,
    });
  }

  /**
   * Add all layers for official signs
   */
  private addLayers(): void {
    // Ensure style is loaded before adding layers
    if (!this.map.isStyleLoaded()) {
      this.map.once("idle", () => this.addLayers());
      return;
    }

    // Arrow layer (directional signs) - uses dynamic icon from properties
    this.map.addLayer({
      id: SIGNS_ARROW_LAYER,
      type: "symbol",
      source: SIGNS_SOURCE,
      minzoom: 14,
      filter: [
        "any",
        [
          "all",
          [">=", ["get", "signType"], 101],
          ["<=", ["get", "signType"], 108],
        ],
        [
          "all",
          [">=", ["get", "signType"], 111],
          ["<=", ["get", "signType"], 118],
        ],
        [
          "all",
          [">=", ["get", "signType"], 121],
          ["<=", ["get", "signType"], 128],
        ],
        [
          "all",
          [">=", ["get", "signType"], 131],
          ["<=", ["get", "signType"], 138],
        ],
      ],
      layout: {
        "icon-image": ["get", "iconImage"], // Use dynamic icon from properties
        "icon-size": 0.6,
        "icon-rotate": ["get", "rotation"],
        "icon-rotation-alignment": "map",
        "icon-allow-overlap": true,
      },
      paint: {
        "icon-opacity": ["case", ["==", ["get", "timeInactive"], 1], 0.4, 1],
      },
    });

    // Debug: click an arrow to log sign info to console
    this.map.on("click", SIGNS_ARROW_LAYER, (e) => {
      const feature = e.features?.[0];
      if (!feature) return;
      const p = feature.properties as {
        id: string;
        signType: number;
        rotation: number;
        iconImage: string;
        jobId: string | null;
      };
      const coords = (feature.geometry as GeoJSON.Point).coordinates;
      console.group(`[Arrow Sign Debug] id=${p.id}`);
      console.log("signType:", p.signType);
      console.log("jobId:", p.jobId);
      console.log("rotation (applied):", p.rotation, "°");
      console.log("iconImage:", p.iconImage);
      console.log("coords (snapped):", coords[1].toFixed(6), coords[0].toFixed(6));
      console.log("SIGN_TYPE_ROTATIONS entry:", SIGN_TYPE_ROTATIONS[p.signType]);
      console.groupEnd();
    });

    // Road sign markers layer
    this.map.addLayer({
      id: SIGNS_MARKER_LAYER,
      type: "symbol",
      source: SIGNS_SOURCE,
      minzoom: 14,
      filter: [
        "all",
        [">=", ["get", "signType"], 201],
        ["<=", ["get", "signType"], 205],
      ],
      layout: {
        "icon-image": ["get", "iconImage"], // Use dynamic icon from properties
        "icon-size": 0.6,
        "icon-allow-overlap": true,
      },
      paint: {
        "icon-opacity": ["case", ["==", ["get", "timeInactive"], 1], 0.4, 1],
      },
    });
  }
}

/**
 * Map layer and source identifiers
 */

// Official closure layers
export const OFFICIAL_SOURCE = "official-closures";
export const OFFICIAL_LAYER = "official-closures-layer";
export const OFFICIAL_HIGHLIGHT_LAYER = "official-closures-highlight";
export const OFFICIAL_HIT_AREA_LAYER = "official-closures-hit-area";

// Official signs layers
export const SIGNS_SOURCE = "official-signs";
export const SIGNS_ARROW_LAYER = "official-signs-arrows";
export const SIGNS_MARKER_LAYER = "official-signs-markers";

// User closure layers
export const USER_SOURCE = "user-closures";
export const USER_LAYER = "user-closures-layer";
export const USER_CLUSTER_LAYER = "user-closures-clusters";
export const USER_CLUSTER_COUNT_LAYER = "user-closures-cluster-count";

// Reference layer sources and layers
export const BUS_STOPS_SOURCE = "bus-stops";
export const BUS_STOPS_LAYER = "bus-stops-layer";
export const BUS_ROUTES_SOURCE = "bus-routes";
export const BUS_ROUTES_LAYER = "bus-routes-layer";
export const RESTRICTIONS_SOURCE = "road-restrictions";
export const RESTRICTIONS_LAYER = "road-restrictions-layer";
export const SCHOOL_ZONES_SOURCE = "school-zones";
export const SCHOOL_ZONES_LAYER = "school-zones-layer";
export const EMBARGOS_SOURCE = "road-embargos";
export const EMBARGOS_LAYER = "road-embargos-layer";

/**
 * Custom clean map style - Based on OpenFreeMap but with less clutter
 * Optimized for displaying road closures clearly
 */
export const MAP_STYLE = "/map-style.json";

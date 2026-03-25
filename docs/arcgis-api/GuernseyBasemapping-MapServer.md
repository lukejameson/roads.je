# GuernseyBasemapping MapServer

Official States of Guernsey base mapping service with comprehensive geographic layers.

**Service URL**: `https://roadworks.gov.gg/arcgis/rest/services/GuernseyBasemapping/MapServer`

## Overview

This service provides official Guernsey government mapping data organized into 49 layers grouped by zoom level (scale ranges). It includes roads, parishes, water features, buildings, terrain, and natural features - everything needed for a complete base map of Guernsey.

**Key Use Cases**:
- Alternative to commercial base map tiles (Mapbox, Google Maps)
- Official parish boundaries and names
- Detailed road centrelines at multiple zoom levels
- Building footprints at high zoom
- Terrain visualization with hillshade
- Water features (streams, beaches, etc.)
- Enhanced offline mapping with government data

## Service Information

| Property | Value |
|----------|-------|
| **Version** | 11.2 (ArcGIS Server) |
| **CIM Version** | 3.2.0 |
| **Copyright** | States of Guernsey |
| **Description** | Basemap service for Guernsey |
| **Dynamic Layers** | Not supported |
| **Tile Cache** | Compact V2 format, 128 packet size |

## Coordinate System

**WKID**: 102070 (Guernsey Grid)
**Units**: Meters

**Proj4 Definition**:
```
+proj=tmerc +lat_0=49.5 +lon_0=-2.41666666666667 +k=0.999997 +x_0=47000 +y_0=50000 +datum=WGS84 +units=m +no_defs
```

**XY Tolerance**: 0.001
**Z Tolerance**: 0.001

**Extent** (Guernsey Grid coordinates):
- **Full Extent**: X: 25,713 – 46,625, Y: 38,578 – 52,639
- **Initial Extent**: X: 25,234 – 49,082, Y: 37,682 – 53,447

## Scale Ranges

The service is organized into 4 zoom level groups:

| Scale Group | Min Scale | Max Scale | Layers |
|-------------|-----------|-----------|--------|
| **Highest Detail** | < 2,257 | — | Buildings, detailed roads, parishes |
| **High Detail** | 2,258 – 4,514 | 2,258 | Road names, centrelines, features |
| **Medium Detail** | 4,515 – 9,028 | 4,515 | Road names, centrelines, features |
| **Low Detail** | 9,029 – 18,056 | 9,029 | Road names, basic features |
| **Overview** | > 18,056 | 18,056 | Parish names, major features |

**Service Scale Range**: 500 (max zoom) to 1,000,000 (min zoom)

## Layer Hierarchy

The service contains **49 layers** organized in a hierarchical group structure:

### Group 0: Guernsey (Root)
All layers are children of this root group.

### Group 1: < 2,257 (Highest Detail)
Visible at scales less than 1:2,257 (zoomed in close).

| ID | Name | Type | Geometry |
|----|------|------|----------|
| 2 | Road Names | Feature Layer | Polyline |
| 3 | Streams | Feature Layer | Polyline |
| 4 | Water Features | Feature Layer | Polygon |
| 5 | **Buildings** | Feature Layer | Polygon |
| 6 | Parish Line | Feature Layer | Polyline |
| 7 | **Roads** | Feature Layer | Polygon |
| 8 | Road Centrelines | Feature Layer | Polyline |
| 9 | Guernsey Beach | Feature Layer | Polygon |
| 10 | **Parishes** | Feature Layer | Polygon |

**Note**: Buildings and Roads polygons only appear at this highest zoom level.

### Group 11: 4,514 – 2,258 (High Detail)

| ID | Name | Type | Geometry |
|----|------|------|----------|
| 12 | Road Names | Feature Layer | Polyline |
| 13 | Parish Line | Feature Layer | Polyline |
| 14 | Streams | Feature Layer | Polyline |
| 15 | Water Features | Feature Layer | Polygon |
| 16 | Road Centrelines | Feature Layer | Polyline |
| 17 | Road Centrelines | Feature Layer | Polyline |
| 18 | Guernsey Beach | Feature Layer | Polygon |
| 19 | Natural Land | Feature Layer | Polygon |
| 20 | Hillshade | Raster Layer | Raster |

### Group 21: 9,028 – 4,515 (Medium Detail)

| ID | Name | Type | Geometry |
|----|------|------|----------|
| 22 | Road Names | Feature Layer | Polyline |
| 23 | Parish Line | Feature Layer | Polyline |
| 24 | Streams | Feature Layer | Polyline |
| 25 | Water Features | Feature Layer | Polygon |
| 26 | Road Centrelines | Feature Layer | Polyline |
| 27 | Road Centrelines | Feature Layer | Polyline |
| 28 | Guernsey Beach | Feature Layer | Polygon |
| 29 | Natural Land | Feature Layer | Polygon |
| 30 | Hillshade | Raster Layer | Raster |

### Group 31: 18,056 – 9,029 (Low Detail)

| ID | Name | Type | Geometry |
|----|------|------|----------|
| 32 | Road Names | Feature Layer | Polyline |
| 33 | Streams | Feature Layer | Polyline |
| 34 | Water Features | Feature Layer | Polygon |
| 35 | Road Centrelines | Feature Layer | Polyline |
| 36 | Parish Line | Feature Layer | Polyline |
| 37 | Guernsey Beach | Feature Layer | Polygon |
| 38 | Natural Land | Feature Layer | Polygon |
| 39 | Hillshade | Raster Layer | Raster |

### Group 40: > 18,056 (Overview)

| ID | Name | Type | Geometry |
|----|------|------|----------|
| 41 | Road Names | Feature Layer | Polyline |
| 42 | **Parish Names** | Feature Layer | Polyline |
| 43 | Water Features | Feature Layer | Polygon |
| 44 | Parish Line | Feature Layer | Polyline |
| 45 | Road Centrelines | Feature Layer | Polyline |
| 46 | Guernsey Beach | Feature Layer | Polygon |
| 47 | Natural Land | Feature Layer | Polygon |
| 48 | Hillshade | Raster Layer | Raster |

**Note**: Parish Names only appear at the lowest zoom (overview) level.

## Layer Descriptions

### Road Names (IDs: 2, 12, 22, 32, 41)
Polyline features showing road name labels at various zoom levels.

**Use Cases**:
- Road name labels on custom base maps
- Street identification
- Navigation aids

### Road Centrelines (IDs: 8, 16, 17, 26, 27, 35, 45)
Polyline features representing the center of road segments. Multiple instances per zoom group for different road classes.

**Use Cases**:
- Road network visualization
- Routing and navigation
- Snap-to-road functionality
- Distance calculations

### Roads (ID: 7)
Polygon features showing detailed road surfaces. Only visible at highest zoom (< 1:2,257).

**Use Cases**:
- Detailed road surface visualization
- Lane identification
- High-zoom street mapping

### Buildings (ID: 5)
Polygon features of building footprints. Only visible at highest zoom (< 1:2,257).

**Use Cases**:
- Detailed urban mapping
- Building context for closures
- Address location reference

### Parishes (ID: 10)
Polygon features for Guernsey's 10 parishes.

**Parishes**: St. Peter Port, St. Sampson, Vale, Castel, St. Saviour, St. Pierre du Bois, Torteval, Forest, St. Martin, St. Andrew

**Use Cases**:
- Administrative boundary display
- Parish-based filtering/statistics
- Geographic context

### Parish Line (IDs: 6, 13, 23, 36, 44)
Polyline features showing parish boundaries at various zoom levels.

**Use Cases**:
- Boundary visualization
- Parish overlay on maps

### Parish Names (ID: 42)
Polyline features for parish name labels. Only visible at overview zoom (> 1:18,056).

**Use Cases**:
- Low-zoom parish identification
- Overview map labeling

### Water Features (IDs: 4, 15, 25, 34, 43)
Polygon features for bodies of water, ponds, reservoirs, etc.

**Use Cases**:
- Water body visualization
- Geographic context
- Natural feature reference

### Streams (IDs: 3, 14, 24, 33)
Polyline features for streams and small waterways.

**Use Cases**:
- Drainage visualization
- Natural feature mapping
- Environmental context

### Guernsey Beach (IDs: 9, 18, 28, 37, 46)
Polygon features for beach areas around Guernsey.

**Use Cases**:
- Coastal visualization
- Beach location reference
- Tourist information

### Natural Land (IDs: 19, 29, 38, 47)
Polygon features for natural land areas (parks, fields, etc.).

**Use Cases**:
- Land use visualization
- Green space identification
- Environmental context

### Hillshade (IDs: 20, 30, 39, 48)
Raster layers showing terrain relief shading.

**Use Cases**:
- Terrain visualization
- Topographic context
- 3D-effect base maps

## Capabilities

| Capability | Supported |
|------------|-----------|
| **Map Export** | ✅ Yes |
| **Query** | ✅ Yes |
| **Data Export** | ✅ Yes |
| **Query Formats** | JSON, GeoJSON, PBF |
| **Image Formats** | PNG32, PNG24, JPG, TIFF, PDF, SVG, GIF, BMP |
| **Max Records** | 2,000 per request |
| **Max Image Size** | 4,096 × 4,096 pixels |
| **Spatial Filtering** | ✅ Yes |
| **Clipping** | ✅ Yes |
| **Datum Transformation** | ✅ Yes |

## Example Queries

### Export Map Image (PNG)
```
GET https://roadworks.gov.gg/arcgis/rest/services/GuernseyBasemapping/MapServer/export
  ?bbox=25713,38578,46625,52639
  &size=1024,768
  &dpi=96
  &format=png32
  &transparent=true
  &f=image
```

### Query Road Centrelines at High Zoom
```
GET https://roadworks.gov.gg/arcgis/rest/services/GuernseyBasemapping/MapServer/8/query
  ?where=1=1
  &outFields=*
  &geometryType=esriGeometryEnvelope
  &geometry={"xmin":25713,"ymin":38578,"xmax":46625,"ymax":52639}
  &spatialRel=esriSpatialRelIntersects
  &f=json
```

### Get Parish Polygons
```
GET https://roadworks.gov.gg/arcgis/rest/services/GuernseyBasemapping/MapServer/10/query
  ?where=1=1
  &outFields=*
  &f=geojson
```

### Get Buildings in Bounding Box
```
GET https://roadworks.gov.gg/arcgis/rest/services/GuernseyBasemapping/MapServer/5/query
  ?where=1=1
  &geometry={"xmin":40000,"ymin":48000,"xmax":42000,"ymax":50000}
  &geometryType=esriGeometryEnvelope
  &spatialRel=esriSpatialRelIntersects
  &outFields=*
  &f=json
```

## Integration Considerations

### As Alternative Base Map

**Advantages**:
- ✅ Official government data
- ✅ Free to use
- ✅ Can be cached for offline use
- ✅ Guernsey-specific detail
- ✅ Copyright-free for local use

**Challenges**:
- ⚠️ Requires coordinate transformation (EPSG:102070 → EPSG:4326)
- ⚠️ No global coverage (Guernsey only)
- ⚠️ Styled by server, limited client-side customization
- ⚠️ May be slower than commercial CDN-backed tiles

### Implementation Approach

**Option 1: Vector Tiles**
Query feature layers and render them client-side using Mapbox GL JS with custom styling.

```javascript
// Fetch roads as GeoJSON
const response = await fetch(
  'https://roadworks.gov.gg/arcgis/rest/services/GuernseyBasemapping/MapServer/8/query?where=1=1&f=geojson'
);
const roads = await response.json();

// Add to Mapbox map
map.addSource('guernsey-roads', {
  type: 'geojson',
  data: roads
});

map.addLayer({
  id: 'guernsey-roads-layer',
  type: 'line',
  source: 'guernsey-roads',
  paint: { 'line-color': '#333', 'line-width': 2 }
});
```

**Option 2: Raster Tiles**
Use the `/export` endpoint to fetch map images as tiles. Requires implementing a tile proxy or caching layer.

**Option 3: Hybrid Approach**
Use this service for specific layers (e.g., parish boundaries, buildings) overlaid on Mapbox base map.

### Offline Support

All layers can be queried and cached to IndexedDB for offline display. Parishes, road centrelines, and water features are relatively small datasets suitable for full caching.

**Estimated data sizes**:
- Parishes: ~50 KB (10 polygons)
- Road Centrelines (all): ~5-10 MB
- Buildings: ~20-50 MB (high zoom only)
- Full service data: ~100-200 MB

### Parish Overlay Example

The simplest integration would be to add parish boundaries as an optional overlay:

```typescript
// Fetch parishes once
const parishes = await fetchJson<GeoJSONFeatureCollection>(
  'https://roadworks.gov.gg/arcgis/rest/services/GuernseyBasemapping/MapServer/10/query?where=1=1&outFields=*&f=geojson'
);

// Add to map
map.addSource('parishes', { type: 'geojson', data: parishes });

map.addLayer({
  id: 'parish-boundaries',
  type: 'line',
  source: 'parishes',
  paint: {
    'line-color': '#333',
    'line-width': 2,
    'line-dasharray': [4, 2]
  }
});

map.addLayer({
  id: 'parish-labels',
  type: 'symbol',
  source: 'parishes',
  layout: {
    'text-field': ['get', 'PARISH_NAME'],
    'text-size': 14
  }
});
```

## Potential Features for roads.gg

1. **Parish Boundary Overlay**
   - Toggle layer showing Guernsey's 10 parishes
   - Filter closures by parish
   - "Show me all closures in St. Peter Port"

2. **Official Base Map Option**
   - Alternative to Mapbox Streets
   - Government-branded map style
   - Better for offline use

3. **Building Context**
   - Show buildings at high zoom
   - Better spatial awareness for closure locations

4. **Road Classification**
   - Visualize road hierarchy using centreline data
   - Highlight main routes vs. minor roads

5. **Terrain Context**
   - Add hillshade for topographic context
   - Help understand why certain roads close (steep hills, low-lying areas)

6. **Beach Closures**
   - Cross-reference beach polygons with closure locations
   - Beach access road closures

## Field Schemas

Field schemas are not documented for this service. To explore field names and types for a specific layer:

```
GET https://roadworks.gov.gg/arcgis/rest/services/GuernseyBasemapping/MapServer/{layerId}?f=json
```

## Related Services

- **GSW MapServer**: Road closures and traffic management → [GSW-MapServer.md](./GSW-MapServer.md)
- **GSearch MapServer**: Road and postcode search → [GSearch-MapServer.md](./GSearch-MapServer.md)

## References

- [ArcGIS REST API - Map Service](https://developers.arcgis.com/rest/services-reference/map-service.htm)
- [ArcGIS REST API - Export Map](https://developers.arcgis.com/rest/services-reference/export-map.htm)
- [ArcGIS REST API - Query (Map Service/Layer)](https://developers.arcgis.com/rest/services-reference/query-map-service-layer-.htm)

---

*Last updated: January 29, 2026*
*Service Version: 11.2*
*Maintained for: roads.gg*

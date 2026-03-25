# States of Guernsey ArcGIS Services

This directory contains documentation for all available ArcGIS REST services provided by the States of Guernsey at `roadworks.gov.gg`.

## Overview

The States of Guernsey provides public ArcGIS MapServer services with comprehensive road, geographic, and administrative data for Guernsey. These services are freely accessible and provide both real-time roadworks data and reference mapping layers.

**Base URL**: `https://roadworks.gov.gg/arcgis/rest/services/`

## Available Services

### 1. GSW MapServer ✅ Currently Used
**URL**: `https://roadworks.gov.gg/arcgis/rest/services/GSW/MapServer`

The primary roadworks and traffic management service. Contains 20 layers including road closures, signs, diversions, embargos, bus routes, and various reference data.

**Documentation**: [GSW-MapServer.md](./GSW-MapServer.md)

**Currently Implemented Layers**:
- Layer 0: Ad-hoc notices
- Layer 1: Traffic signs and directional arrows
- Layer 2: Road closures and roadworks
- Layer 3: Road embargos
- Layer 4: Project polygons (merged with Layer 2)
- Layer 8: Bus stops
- Layer 12: School zones
- Layer 15: Bus routes
- Layer 16: Width/height/weight restrictions

### 2. GuernseyBasemapping MapServer 🆕 Not Yet Used
**URL**: `https://roadworks.gov.gg/arcgis/rest/services/GuernseyBasemapping/MapServer`

Official Guernsey base mapping service with 49 layers organized by zoom level. Includes roads, parishes, water features, buildings, terrain, and more.

**Documentation**: [GuernseyBasemapping-MapServer.md](./GuernseyBasemapping-MapServer.md)

**Potential Uses**:
- Alternative base map tiles (replace/supplement Mapbox)
- Parish boundary overlays
- Official road centrelines
- Building footprints
- Terrain/hillshade layers
- Enhanced offline mapping

### 3. GSearch MapServer 🆕 Not Yet Used
**URL**: `https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer`

Search-focused service with 2 layers designed for location lookup and spatial queries.

**Documentation**: [GSearch-MapServer.md](./GSearch-MapServer.md)

**Layers**:
- Layer 0: Roads (polygons with road names, USRN, parish info)
- Layer 1: Postcodes (points with lat/long coordinates)

**Potential Uses**:
- Road name search and autocomplete
- Postcode lookup
- Address-based closure filtering
- Navigation and route planning

### 4. Utilities Folder
**URL**: `https://roadworks.gov.gg/arcgis/rest/services/Utilities/`

A folder containing additional utility services. Contents not yet explored.

### 5. SampleWorldCities MapServer
**URL**: `https://roadworks.gov.gg/arcgis/rest/services/SampleWorldCities/MapServer`

Sample world cities data. Likely not relevant to roads.gg.

## Common Technical Details

### Coordinate System
All services use **EPSG:102070** (Guernsey Grid projection), a custom Transverse Mercator projection for Guernsey.

**Proj4 Definition**:
```
+proj=tmerc +lat_0=49.5 +lon_0=-2.41666666666667 +k=0.999997 +x_0=47000 +y_0=50000 +datum=WGS84 +units=m +no_defs
```

**Note**: roads.gg transforms coordinates to WGS84 (EPSG:4326) using proj4 for display on Mapbox maps.

### API Limits
- **Maximum records per request**: 2,000
- **Pagination supported**: Use `resultOffset` and `resultRecordCount` for large datasets
- **Query formats**: JSON, GeoJSON, PBF
- **Image export formats**: PNG, JPG, PDF, TIFF, SVG, GIF, BMP

### Common Query Parameters

**Fetch all features**:
```
/{layerId}/query?where=1=1&outFields=*&f=json
```

**Date range query** (GSW service):
```
/{layerId}/query?where=(E_DATE >= '20260129' OR E_DATE IS NULL) AND (S_DATE <= '20260205' OR S_DATE IS NULL)&outFields=*&f=json
```

**Spatial query** (bounding box):
```
/{layerId}/query?where=1=1&geometry={"xmin":X,"ymin":Y,"xmax":X,"ymax":Y}&geometryType=esriGeometryEnvelope&spatialRel=esriSpatialRelIntersects&outFields=*&f=json
```

**Get layer metadata**:
```
/{layerId}?f=json
```

### Pagination Pattern

When `exceededTransferLimit: true` is returned:

```javascript
let offset = 0;
const limit = 2000;
const allFeatures = [];

while (true) {
  const response = await fetch(
    `/{layerId}/query?where=1=1&outFields=*&resultOffset=${offset}&resultRecordCount=${limit}&f=json`
  );
  const data = await response.json();

  allFeatures.push(...data.features);

  if (!data.exceededTransferLimit || data.features.length < limit) {
    break;
  }

  offset += limit;
}
```

## Implementation Status

| Service | Status | Integration |
|---------|--------|-------------|
| GSW MapServer | ✅ In Production | `/src/lib/server/arcgis.ts`, cron job every 15 min |
| GuernseyBasemapping | ❌ Not Used | Potential for base map tiles |
| GSearch | ❌ Not Used | Potential for search features |

## Future Enhancements

See [Future-Enhancements.md](./Future-Enhancements.md) for detailed proposals on how to leverage these services to improve roads.gg.

**High priority ideas**:
- Road name and postcode search using GSearch
- Official Guernsey base map option using GuernseyBasemapping
- One-way streets reference layer (GSW Layer 7)
- Pedestrian crossings layer (GSW Layer 5)
- Seasonal restriction layers (GSW Layers 9, 11, 14)

## Related Files in Codebase

- `/src/lib/server/arcgis.ts` - ArcGIS API integration functions
- `/src/lib/server/cron.ts` - Scheduled fetching of GSW data
- `/src/lib/server/db/schema.ts` - Database schema for official closures
- `/src/lib/services/map/layers/officialClosures.ts` - Map layer rendering
- `/src/routes/api/closures/official/+server.ts` - API endpoint for official data

## Testing & Development

**View service in browser**:
- Add `?f=pjson` for pretty-printed JSON
- Use ArcGIS REST Services Directory (HTML interface) without `f=json` parameter

**Useful tools**:
- [ArcGIS REST API Documentation](https://developers.arcgis.com/rest/)
- [Proj4js](https://proj4.org/) for coordinate transformations
- Browser DevTools Network tab to inspect requests

---

*Last updated: January 29, 2026*
*Maintained for: roads.gg*

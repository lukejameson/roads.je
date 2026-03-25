# GSearch MapServer

Search-focused ArcGIS service for Guernsey with roads and postcodes data.

**Service URL**: `https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer`

## Overview

This service provides two layers specifically designed for location-based search and spatial queries: Roads and Postcodes. It's optimized for "find" operations and supports advanced search capabilities including text search across fields.

**Key Use Cases**:
- Road name search and autocomplete
- Postcode lookup and geocoding
- Address-based filtering
- Location-to-postcode conversion
- Spatial queries (what road/postcode is at this point?)

## Service Information

| Property | Value |
|----------|-------|
| **Version** | 11.2 (ArcGIS Server) |
| **CIM Version** | 3.2.0 |
| **Map Name** | GSearch24 |
| **Description** | Guernsey Road Works (search functionality) |
| **Dynamic Layers** | ✅ Supported |

## Coordinate System

**WKID**: 102070 (Guernsey Grid)
**Units**: Meters

**Proj4 Definition**:
```
+proj=tmerc +lat_0=49.5 +lon_0=-2.41666666666667 +k=0.999997 +x_0=47000 +y_0=50000 +datum=WGS84 +units=m +no_defs
```

**XY Tolerance**: 0.001
**Z Tolerance**: 0.001
**False Easting**: -5,576,100
**False Northing**: -15,437,300

## Layers

### Layer 0: Roads

Polygon features representing road segments with detailed metadata.

**Geometry Type**: Polygon
**Default Visibility**: Enabled
**Scale Range**: Unrestricted (0-0)

#### Field Schema

| Field Name | Type | Alias | Length | Description |
|---|---|---|---|---|
| OBJECTID | OID | FID | — | Unique feature ID |
| Shape | Geometry | Shape | — | Polygon geometry |
| CADASTRE | String | CADASTRE | 10 | Cadastral reference |
| UPRN | Integer | UPRN | — | Unique Property Reference Number |
| USRN | Double | USRN | — | Unique Street Reference Number |
| X_USRN | Double | X_USRN | — | Alternative/extended USRN |
| **ROAD** | String | ROAD | 50 | **Road name** (primary search field) |
| CLASS | String | CLASS | 3 | Road classification code |
| L_USRN | Double | L_USRN | — | Link USRN |
| **PARISH** | String | PARISH | 40 | **Parish name** |
| AREA | Integer | AREA | — | Polygon area |
| PERIMETER | Integer | PERIMETER | — | Polygon perimeter |
| ROADS | String | ROADS | 50 | Additional road identifier |
| Shape_Length | Double | Shape_Length | — | Calculated length |
| Shape_Area | Double | Shape_Area | — | Calculated area |

**Key Fields**:
- `ROAD`: Road name for search and display
- `USRN`: Unique Street Reference Number for linking
- `PARISH`: Parish location (St. Peter Port, Vale, etc.)
- `CLASS`: Road classification (main roads, minor roads, etc.)

**No coded value domains** - all values are free text.

### Layer 1: Postcodes

Point features for Guernsey postcodes with coordinates.

**Geometry Type**: Point
**Default Visibility**: Enabled
**Scale Range**: Unrestricted (0-0)
**Display Field**: PostCode

#### Field Schema

| Field Name | Type | Alias | Length | Description |
|---|---|---|---|---|
| FID | OID | FID | — | Unique feature ID |
| Shape | Geometry | Shape | — | Point geometry |
| **PostCode** | String | PostCode | 254 | **Full postcode** (e.g., "GY1 1AA") |
| Cnt_PostCo | Integer | Cnt_PostCo | — | Count/frequency of postcode |
| **Long** | Double | Long | — | **Longitude** (decimal degrees) |
| **Lat** | Double | Lat | — | **Latitude** (decimal degrees) |

**Key Fields**:
- `PostCode`: Full Guernsey postcode for search
- `Lat`, `Long`: WGS84 coordinates for geocoding

**Note**: The `Lat` and `Long` fields appear to store WGS84 coordinates (EPSG:4326), not Guernsey Grid coordinates. This makes postcodes easier to use for geocoding.

## Capabilities

| Capability | Supported | Notes |
|------------|-----------|-------|
| **Map** | ✅ Yes | Export map images |
| **Query** | ✅ Yes | SQL-like queries on fields |
| **Data** | ✅ Yes | Export feature data |
| **Find** | ✅ Yes | Text search across layers |
| **Identify** | ✅ Yes | Get features at a point |
| **Query Domains** | ✅ Yes | Retrieve coded value domains |
| **Query Legends** | ✅ Yes | Get layer symbology |

### Query Configuration
- **Max Records**: 2,000 per request
- **Query Formats**: JSON, GeoJSON, PBF
- **Spatial Filtering**: ✅ Enabled
- **Datum Transformation**: ✅ Supported

### Image Export
- **Max Width**: 4,096 pixels
- **Max Height**: 4,096 pixels
- **Formats**: PNG32, PNG24, PNG, JPG, TIFF, PDF, GIF, SVG, BMP

## Search Operations

### Find Operation (Text Search)

The `/find` endpoint searches across all searchable fields in all layers.

**Search for a road name**:
```
GET https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/find
  ?searchText=Le%20Val%20des%20Terres
  &contains=true
  &layers=0
  &returnGeometry=true
  &f=json
```

**Search for a postcode**:
```
GET https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/find
  ?searchText=GY1
  &contains=true
  &layers=1
  &returnGeometry=true
  &f=json
```

**Parameters**:
- `searchText`: Text to search for
- `contains`: `true` for partial match, `false` for exact match
- `layers`: Comma-separated layer IDs (0 for Roads, 1 for Postcodes)
- `returnGeometry`: Include geometry in results
- `f`: Format (`json`, `geojson`, `pjson`)

### Query Operation (Field-Specific)

More precise queries using SQL-like WHERE clauses.

**Find roads matching a name**:
```
GET https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/0/query
  ?where=ROAD LIKE '%Val des Terres%'
  &outFields=ROAD,PARISH,USRN
  &returnGeometry=true
  &f=json
```

**Find roads in a specific parish**:
```
GET https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/0/query
  ?where=PARISH = 'St Peter Port'
  &outFields=ROAD,PARISH,USRN
  &returnGeometry=true
  &f=json
```

**Find all postcodes starting with GY1**:
```
GET https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/1/query
  ?where=PostCode LIKE 'GY1%'
  &outFields=PostCode,Lat,Long
  &returnGeometry=false
  &f=json
```

**Geocode a postcode**:
```
GET https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/1/query
  ?where=PostCode = 'GY1 1AA'
  &outFields=PostCode,Lat,Long
  &returnGeometry=true
  &f=json
```

### Identify Operation (Click to Find)

Get features at a specific map location (e.g., user clicked on map).

```
GET https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/identify
  ?geometry={"x":40000,"y":49000}
  &geometryType=esriGeometryPoint
  &layers=all
  &tolerance=5
  &mapExtent={"xmin":25000,"ymin":38000,"xmax":50000,"ymax":54000}
  &imageDisplay=800,600,96
  &returnGeometry=true
  &f=json
```

**Response**: Returns which road polygon and/or postcode point the user clicked on.

## Integration Examples

### Road Name Autocomplete

Implement a search-as-you-type input for road names.

```typescript
async function searchRoads(searchText: string): Promise<RoadResult[]> {
  const params = new URLSearchParams({
    where: `ROAD LIKE '%${searchText}%'`,
    outFields: 'ROAD,PARISH,USRN',
    returnGeometry: 'false',
    returnDistinctValues: 'true',
    f: 'json'
  });

  const response = await fetch(
    `https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/0/query?${params}`
  );

  const data = await response.json();

  return data.features.map(f => ({
    name: f.attributes.ROAD,
    parish: f.attributes.PARISH,
    usrn: f.attributes.USRN
  }));
}
```

**UI Component**:
```svelte
<script>
  let query = $state('');
  let results = $state([]);

  async function handleInput() {
    if (query.length < 2) {
      results = [];
      return;
    }
    results = await searchRoads(query);
  }
</script>

<input
  type="text"
  bind:value={query}
  oninput={handleInput}
  placeholder="Search for a road..."
/>

{#each results as road}
  <div class="result">
    <strong>{road.name}</strong>
    <span>{road.parish}</span>
  </div>
{/each}
```

### Postcode Lookup

Convert postcode to coordinates for map navigation.

```typescript
async function geocodePostcode(postcode: string): Promise<{ lat: number, lng: number } | null> {
  const params = new URLSearchParams({
    where: `PostCode = '${postcode.toUpperCase()}'`,
    outFields: 'Lat,Long',
    returnGeometry: 'false',
    f: 'json'
  });

  const response = await fetch(
    `https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/1/query?${params}`
  );

  const data = await response.json();

  if (data.features.length === 0) {
    return null;
  }

  const { Lat, Long } = data.features[0].attributes;
  return { lat: Lat, lng: Long };
}

// Usage:
const coords = await geocodePostcode('GY1 1AA');
if (coords) {
  map.flyTo({ center: [coords.lng, coords.lat], zoom: 16 });
}
```

### Reverse Geocode (Point to Road/Postcode)

Given map coordinates, find the road and postcode.

```typescript
async function reverseGeocode(lng: number, lat: number): Promise<{ road: string, postcode: string }> {
  // Convert WGS84 to Guernsey Grid first (using proj4)
  const [x, y] = proj4('EPSG:4326', guernseyGridProj4, [lng, lat]);

  // Identify road (polygon)
  const roadParams = new URLSearchParams({
    geometry: JSON.stringify({ x, y }),
    geometryType: 'esriGeometryPoint',
    layers: 'all:0',
    tolerance: '10',
    mapExtent: '25000,38000,50000,54000',
    imageDisplay: '800,600,96',
    returnGeometry: 'false',
    f: 'json'
  });

  const roadResponse = await fetch(
    `https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/identify?${roadParams}`
  );
  const roadData = await roadResponse.json();
  const road = roadData.results[0]?.attributes.ROAD || 'Unknown';

  // Find nearest postcode (point)
  const postcodeParams = new URLSearchParams({
    geometry: JSON.stringify({ x, y, spatialReference: { wkid: 102070 } }),
    geometryType: 'esriGeometryPoint',
    distance: '500', // Search within 500m
    units: 'esriSRUnit_Meter',
    outFields: 'PostCode',
    returnGeometry: 'false',
    orderByFields: 'DISTANCE',
    resultRecordCount: '1',
    f: 'json'
  });

  const postcodeResponse = await fetch(
    `https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/1/query?${postcodeParams}`
  );
  const postcodeData = await postcodeResponse.json();
  const postcode = postcodeData.features[0]?.attributes.PostCode || 'Unknown';

  return { road, postcode };
}
```

### Filter Closures by Parish

Allow users to filter community-submitted closures by parish.

```typescript
// 1. Get all roads in a parish
async function getRoadsInParish(parish: string): Promise<string[]> {
  const params = new URLSearchParams({
    where: `PARISH = '${parish}'`,
    outFields: 'ROAD',
    returnDistinctValues: 'true',
    returnGeometry: 'false',
    f: 'json'
  });

  const response = await fetch(
    `https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/0/query?${params}`
  );

  const data = await response.json();
  return data.features.map(f => f.attributes.ROAD);
}

// 2. Filter closures
const stPeterPortRoads = await getRoadsInParish('St Peter Port');
const parishClosures = allClosures.filter(c =>
  stPeterPortRoads.some(road =>
    c.location.toLowerCase().includes(road.toLowerCase())
  )
);
```

## Potential Features for roads.gg

### 1. Road Name Search Bar 🔍
Add a search input that autocompletes road names as users type.

**Implementation**:
- Query Layer 0 with `LIKE '%searchText%'`
- Show dropdown with matching road names
- On selection, fly to road location and highlight it

**Benefits**:
- Quick navigation to specific roads
- Better UX for finding closures on a particular street
- Helps users reporting closures spell road names correctly

### 2. Postcode Search & Filtering 📮
Let users search by postcode and see nearby closures.

**Implementation**:
- Input field for postcode (e.g., "GY1 1AA")
- Geocode using Layer 1 to get coordinates
- Fly to location and show closures within radius
- Filter closure list by postcode area

**Benefits**:
- "What closures affect my area?"
- Easier for non-locals to find relevant closures
- Can send postcode-specific notifications

### 3. Auto-Fill Road Details 📝
When users submit a closure, auto-populate parish and road details.

**Implementation**:
- User clicks on map to place closure marker
- Use reverse geocoding (identify operation) to find road
- Pre-fill road name and parish in submission form

**Benefits**:
- More accurate submissions
- Consistent road name spelling
- Less typing for users

### 4. Parish Filter Toggle 🗺️
Add toggle buttons to filter closures by parish.

**Implementation**:
- Fetch all unique parishes from Layer 0
- Create filter buttons: "All", "St. Peter Port", "Vale", etc.
- Filter map markers and closure list

**Benefits**:
- See only relevant closures for a specific area
- Parish-specific statistics
- Better for drivers who stay in one area

### 5. "Am I Affected?" Feature 📍
Let users enter their location and see closures on their route.

**Implementation**:
- Input: Start postcode, End postcode
- Geocode both using Layer 1
- Find roads on route using Layer 0
- Check which closures intersect the route

**Benefits**:
- Personalized closure alerts
- Route planning assistance
- Higher engagement

### 6. Road Classification Visualization 🛣️
Show road importance using the `CLASS` field.

**Implementation**:
- Query Layer 0 for `CLASS` field
- Style road lines differently (main roads thicker/brighter)
- Filter closures by road class (major roads only, etc.)

**Benefits**:
- Highlight major road closures
- Better understanding of closure severity
- Prioritize important routes

## Data Quality Notes

### Roads Layer
- Road names in the `ROAD` field appear to use proper capitalization (title case)
- Some roads may have multiple polygons if they span multiple cadastral units
- `USRN` can be used as a unique identifier for roads
- Parish names should match those in GuernseyBasemapping service

### Postcodes Layer
- Postcodes follow UK format: "GY" + digits + space + digits + letters
- Common patterns: `GY1`, `GY2`, `GY3`, etc.
- `Lat`/`Long` fields are in WGS84 (EPSG:4326), not Guernsey Grid
- `Cnt_PostCo` may indicate number of addresses or frequency

### Known Limitations
- Maximum 2,000 records per request (use pagination for large queries)
- Text search is case-sensitive unless using `LIKE` with proper wildcards
- No full-text search index (substring searches may be slower)
- Coordinate transformation required for Guernsey Grid queries

## Related Services

- **GSW MapServer**: Road closures and traffic management → [GSW-MapServer.md](./GSW-MapServer.md)
- **GuernseyBasemapping**: Base map layers with parishes → [GuernseyBasemapping-MapServer.md](./GuernseyBasemapping-MapServer.md)

## References

- [ArcGIS REST API - Find](https://developers.arcgis.com/rest/services-reference/find.htm)
- [ArcGIS REST API - Identify](https://developers.arcgis.com/rest/services-reference/identify-map-service-.htm)
- [ArcGIS REST API - Query](https://developers.arcgis.com/rest/services-reference/query-map-service-layer-.htm)
- [SQL WHERE Clause Reference](https://developers.arcgis.com/rest/services-reference/query-map-service-layer-.htm#GUID-62262E0D-60B6-4983-BFE4-79B21C8C6B49)

---

*Last updated: January 29, 2026*
*Service Version: 11.2*
*Maintained for: roads.gg*

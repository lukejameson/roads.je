# States of Guernsey ArcGIS API Reference

Base URL: `https://roadworks.gov.gg/arcgis/rest/services/GSW/MapServer`

## Overview

The States of Guernsey provides a public ArcGIS MapServer with road-related data. This document catalogues all available layers and their potential uses for roads.gg.

## Coordinate System

All data is returned in **EPSG:102070** (Guernsey Grid projection). Our app transforms coordinates to WGS84 (EPSG:4326) using proj4 for display on Mapbox.

```
Guernsey Grid: +proj=tmerc +lat_0=49.5 +lon_0=-2.41666666666667 +k=0.999997 +x_0=47000 +y_0=50000 +datum=WGS84 +units=m +no_defs test
```

## API Limits

- **Maximum records per request**: 2,000
- **Supported formats**: JSON, GeoJSON, PBF
- **Query endpoint**: `/{layerId}/query`

## Available Layers

### Currently Implemented

| Layer ID | Name | Geometry | Status | Description |
|----------|------|----------|--------|-------------|
| 0 | adhoc | Point | ✅ Used | Ad-hoc/emergency road notices (fetched with closures & signs) |
| 1 | Signs | Point | ✅ Used | Directional arrows (101-118) and road signs (201-205) |
| 2 | RoadWorks | Polyline | ✅ Used | Main road closures, diversions, roadworks |
| 3 | Embargos | Polyline | ✅ Used | Road embargos (reference layer, admin-controlled) |
| 4 | Projects | Polygon | ✅ Used | Merged with Layer 2 for enhanced descriptions via PROJID |
| 8 | Bus Stops | Point | ✅ Used | Bus stop locations (reference layer, admin-controlled) |
| 12 | Schools | Polyline | ✅ Used | School zone routes (reference layer, admin-controlled) |
| 15 | Bus Routes | Polyline | ✅ Used | Bus route lines (reference layer, admin-controlled) |
| 16 | Width Restriction | Polyline | ✅ Used | Road restrictions - width/height/weight/length (reference layer) |

### Not Yet Implemented

#### Medium Priority (Useful)

| Layer ID | Name | Geometry | Use Case |
|----------|------|----------|----------|
| 5 | Crossings | Polygon | Pedestrian crossing information |
| 7 | One Way Streets | Polyline | Permanent one-way street data for reference |

#### Seasonal Layers

| Layer ID | Name | Geometry | Use Case |
|----------|------|----------|----------|
| 9 | Summer Scaffolding | Polyline | Seasonal scaffolding restrictions |
| 11 | Summer Coastal | Polyline | Summer coastal route restrictions |
| 12 | Schools | Polyline | School zone routes (term-time restrictions?) |
| 14 | Christmas Shopping Routes | Polyline | Christmas shopping period routes |

#### Reference Data (Low Priority)

| Layer ID | Name | Geometry | Use Case |
|----------|------|----------|----------|
| 6 | ESU | Polyline | Elementary Street Units (road segments) |
| 10 | SPP and Bridge Main Routes | Polyline | Special routes and bridge routes |
| 13 | Hotels and Attractions | Polyline | Tourist route information |
| 17 | Road Class Hierarchy | Polyline | Detailed road classification |
| 18 | Road Class Simple | Polyline | Simplified road classification |
| 19 | Road Admin | Polyline | Road administration boundaries |

## Layer Details

### Layer 2: RoadWorks (Currently Used)

**Endpoint**: `/2/query`

**Fields**:
| Field | Type | Description |
|-------|------|-------------|
| FID | Integer | Unique feature ID |
| JOBID | String | Job ID (links to Signs layer) |
| S_DATE | String | Start date (format: "YYYYMMDD HHMM") |
| E_DATE | String | End date (format: "YYYYMMDD HHMM") |
| STATUS | String | Current status |
| Type | String | Closure type (Road Closure, Diversion, One Way, etc.) |
| Location | String | Location description |
| Promoter | String | Who is doing the work |
| WorkType | String | Type of work being done |
| Authority | String | Responsible authority |
| TIA | String | Traffic Impact Assessment (Low/Medium/High) |
| Timing | String | Timing info (24 Hours, Working Hours, etc.) |
| DESCRIPT | String | Full description |

**Known Type Values**:
- Road Closure
- Diversion (All Vehicles)
- One Way (All Vehicles)
- Lanes Reduced
- Single Lane Traffic
- Portable Signals
- Give/Take
- No TM
- Signing Only

### Layer 1: Signs (Currently Used)

**Endpoint**: `/1/query`

**Fields**:
| Field | Type | Description |
|-------|------|-------------|
| FID | Integer | Unique feature ID |
| JOBID | String | Job ID (links to RoadWorks layer) |
| S_DATE | String | Start date |
| E_DATE | String | End date |
| Type | Integer | Sign type code |
| Status | String | Current status |
| TIA | String | Traffic Impact Assessment |
| Timing | String | Timing info |

**Sign Type Codes**:
- 101-108: Cardinal direction arrows (N, NE, E, SE, S, SW, W, NW)
- 111-118: Inter-cardinal direction arrows (NNE, ENE, ESE, SSE, SSW, WSW, WNW, NNW)
- 201-205: Road signs (closed, diversion markers, etc.)

### Layer 0: adhoc (Currently Used)

**Endpoint**: `/0/query`

Ad-hoc notices for emergency and temporary road situations that may not be in the main roadworks system.

**Fields**:
| Field | Type | Description |
|-------|------|-------------|
| FID | Integer | Unique feature ID |
| JOBID | String | Job ID (optional) |
| S_DATE | String | Start date (format: "YYYYMMDD HHMM") |
| E_DATE | String | End date (format: "YYYYMMDD HHMM") |
| Status | String | Current status |
| Type | String | Notice type |
| Location | String | Location description |
| DESCRIPT | String | Description of the notice |

**Common Use Cases**:
- Emergency closures
- Temporary notices
- Quick updates not yet in the main RoadWorks system

**Implementation**: Fetched every 15 minutes alongside RoadWorks (Layer 2) and Signs (Layer 1) and displayed as point markers on the map.

### Layer 3: Embargos (Currently Used)

**Endpoint**: `/3/query`

Road embargos indicating restrictions on roadworks after resurfacing.

**Fields**:
| Field | Type | Description |
|-------|------|-------------|
| FID | Integer | Unique feature ID |
| E_ID | String | Embargo ID |
| ROADNAME | String | Road name |
| Timing | String | Timing info (e.g., "Under Embargo") |
| StartDate | String | Embargo start date |
| Notes | Text | Additional embargo notes |

**Implementation**: Available as an optional reference layer controlled via admin settings. Displayed as line geometry on the map.

### Layer 4: Projects (Currently Used - Merged with Layer 2)

**Endpoint**: `/4/query`

Project polygon data with enhanced descriptions. This layer is not displayed directly but is **automatically merged** with Layer 2 (RoadWorks) via PROJID to provide better description data.

**Key Fields Used**:
- `PROJID`: Links to Layer 2's PROJID field
- `PROJDESC`: Detailed project description (better than Layer 2's generic "Works")
- `Contractor` / `PROJCONTRA`: Contractor information
- `Info`: Additional project information

**Implementation**: Data is fetched in parallel with Layer 2 and merged by PROJID. The merged data provides richer closure descriptions for the user.

## Example Queries

### Fetch all active roadworks
```
/2/query?where=(E_DATE >= '20260113' OR E_DATE IS NULL) AND (S_DATE <= '20260120' OR S_DATE IS NULL)&outFields=*&f=json
```

### Fetch all signs for a date range
```
/1/query?where=(E_DATE >= '20260113' OR E_DATE IS NULL) AND (S_DATE <= '20260120' OR S_DATE IS NULL)&outFields=*&f=json
```

### Fetch layer metadata
```
/{layerId}?f=json
```

### Fetch all features (no date filter)
```
/{layerId}/query?where=1=1&outFields=*&f=json
```

## Implementation Notes

1. **Date Format**: ArcGIS uses "YYYYMMDD HHMM" format for dates - all queries use consistent format with times (e.g., `20260120 2359`)
2. **Pagination**: ✅ **Implemented** - All fetch functions handle `exceededTransferLimit` with automatic pagination using `resultOffset` and `resultRecordCount` (2000 records per batch, safety limit at 100,000)
3. **Geometry**: Always check for null geometry before processing
4. **Caching**: We cache data for 15 minutes to reduce API load (automatic refresh via cron job)
5. **JOBID Linking**: Use JOBID to link signs to their parent roadwork
6. **Layer 4 Merging**: Layer 4 (Projects) data is automatically merged with Layer 2 (RoadWorks) via PROJID to get enhanced descriptions (PROJDESC field)

## Future Considerations

1. **Real-time Updates**: Consider WebSocket or polling for live updates
2. **Historical Data**: API may support historical queries for analytics
3. **Spatial Queries**: Can filter by bounding box for performance
4. **Related Tables**: Some layers may have related tables with additional info

---

*Last updated: January 2026*
*Source: https://roadworks.gov.gg/arcgis/rest/services/GSW/MapServer*

# Road Width Matching Implementation Plan

## Overview

Match closure line widths to the underlying road widths for better visual integration with the map.

## Current State

- Closures render with fixed 6px width (main layer) and 14px width (highlight)
- Road data exists in database with geometry (GeoJSON Polygons)
- No road classification (primary/secondary/minor) currently stored

## Challenges

### 1. Road Classification Missing

- Road data doesn't include OSM road class (motorway/trunk/primary/secondary/tertiary/minor)
- Road names are inconsistent and can't reliably infer class
- Would need to either:
  - Add road classification field to database
  - Match closure geometries to OSM data on-the-fly
  - Use heuristics based on geometry size

### 2. Geometry Matching

- Closure geometries are LineStrings (road centerlines)
- Road geometries are Polygons (road areas)
- Need spatial matching to associate closures with roads
- Computationally expensive to do in real-time

### 3. Data Pre-processing

- Best approach: Pre-calculate road widths during data import
- Store road classification in database
- Match closures to roads during server-side processing

## Proposed Solutions

### Option A: Add OSM Road Classification

1. During road data import, query OSM for each road
2. Extract `highway` tag (motorway, trunk, primary, secondary, tertiary, minor, service)
3. Store in new `road_class` column
4. Use classification to set closure widths:
   - motorway/trunk: 10px
   - primary: 8px
   - secondary/tertiary: 6px
   - minor: 4px
   - service: 3px

**Pros:** Accurate, fast at runtime
**Cons:** Requires data migration, OSM matching complexity

### Option B: Geometry-Based Heuristics

1. Calculate road bounding box area
2. Larger area = wider road
3. Set thresholds:
   - Area > X: 8px
   - Area > Y: 6px
   - Area > Z: 4px
   - Default: 3px

**Pros:** No external data needed
**Cons:** Less accurate, may not match visual road width

### Option C: Closure Geometry Characteristics

1. Use closure's own properties:
   - Length (longer = wider)
   - Segment count (more segments = wider)
   - Work type ("road closure" vs "lane closed")
2. Map to widths:
   - Long + many segments: 8px
   - Medium: 6px
   - Short + single segment: 4px

**Pros:** Simple, no database changes
**Cons:** Doesn't actually match road width, just closure size

## Recommendation

**Go with Option A** for best results:

1. Add `road_class` VARCHAR column to `roads` table
2. Create migration to populate from OSM data
3. Update closure processing to join with roads table
4. Use road_class to set line-width in MapLibre style

## Implementation Steps

1. **Database Migration**

   ```sql
   ALTER TABLE roads ADD COLUMN road_class VARCHAR(20);
   CREATE INDEX roads_class_idx ON roads(road_class);
   ```

2. **Data Population Script**
   - Query OSM Overpass API for Guernsey roads
   - Match by road name + parish
   - Update road_class column

3. **Server-Side Processing**
   - Join closures with roads on spatial intersection
   - Add road_class to closure data

4. **Map Style Update**
   - Use data-driven line-width based on road_class
   - Match widths to base map road widths

## Future Considerations

- Road widths may vary by zoom level
- Consider dynamic width interpolation
- May need to handle unmatched closures (default width)
- Performance impact of spatial joins

## Status

**ON HOLD** - Awaiting decision on implementation approach

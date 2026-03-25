# GSearch API Testing Results

**Date**: January 29, 2026
**Service**: `https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer`

## Testing Summary

### ✅ Layer 0: Roads - FULLY FUNCTIONAL

**Status**: Production-ready for autocomplete/search features

#### What Works:
- ✅ Partial text search with `LIKE '%search%'`
- ✅ Case-insensitive search using `UPPER()`
- ✅ Returns road name, parish, USRN, and classification
- ✅ Supports `returnDistinctValues` for unique results
- ✅ Geometry retrieval works (polygons)
- ✅ Fast response times

#### Test Examples:

**Search "kings"**:
```bash
./test-road-search.sh "kings"
# Result: KINGS ROAD (ST. PETER PORT)
```

**Search "church"**:
```bash
./test-road-search.sh "church"
# Results:
#   - CHURCH SQUARE (ST. PETER PORT)
#   - CHURCH ROAD (ST. SAMPSON)
#   - CHURCH HILL (ST. PETER PORT)
#   - WINSTON CHURCHILL AVENUE (ST. PETER PORT)
#   - CHURCH LANE (ST. SAMPSON)
```

**Search "lane"**:
```bash
./test-road-search.sh "lane"
# Results: 15 unique roads including:
#   - HOSPITAL LANE, GREEN LANE, GAS LANE, etc.
```

#### Sample API Call:
```bash
curl "https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/0/query?\
where=UPPER(ROAD)+LIKE+UPPER('%25church%25')&\
outFields=ROAD,PARISH,USRN,CLASS&\
returnDistinctValues=true&\
returnGeometry=false&\
f=json"
```

#### Response Format:
```json
{
  "features": [
    {
      "attributes": {
        "ROAD": "CHURCH SQUARE",
        "PARISH": "ST. PETER PORT",
        "USRN": 401,
        "CLASS": null
      }
    }
  ]
}
```

#### Implementation Readiness:
🟢 **READY** - This can be implemented immediately for:
- Road name autocomplete in submission forms
- Search bar for finding roads on the map
- Auto-filling road names when users drop a pin
- Parish-based filtering

---

### ⚠️ Layer 1: Postcodes - LIMITED FUNCTIONALITY

**Status**: Exact lookup works, browsing/partial search has limitations

#### What Works:
- ✅ Exact postcode lookup (e.g., `PostCode = 'GY1 1AA'`)
- ✅ Returns WGS84 coordinates (Lat/Long fields)
- ✅ Geocoding individual postcodes

#### Test Result:
```bash
curl "https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/1/query?\
where=PostCode='GY1+1AA'&\
outFields=PostCode,Lat,Long&\
returnGeometry=false&\
f=json"

# Result: GY1 1AA at 49.466079, -2.549503
```

#### What Doesn't Work:
- ❌ Partial postcode search (`PostCode LIKE 'GY1%'`)
- ❌ Browsing all postcodes (`where=1=1`)
- ❌ Pagination is not supported
- ❌ General queries fail with "Failed to execute query" error

#### Possible Causes:
1. Layer may have query restrictions enabled
2. Data might require authentication for bulk access
3. Service configuration limits broad queries
4. Data may be sparse or incomplete

#### Implementation Considerations:
🟡 **PARTIAL** - Can be used for:
- ✅ Geocoding exact postcodes (if user enters full postcode)
- ❌ Postcode autocomplete (not possible)
- ❌ "Find nearby postcodes" feature (not possible)
- ❌ Browse/list all postcodes (not possible)

---

## Recommendations

### High Priority: Road Name Search ⭐⭐⭐
**Implement immediately** - This is production-ready and highly valuable.

**Features to Build**:
1. **Autocomplete in Submission Form**
   - User types "high" → suggests "HIGH STREET"
   - Pre-fills parish automatically
   - Improves data quality

2. **Map Search Bar**
   - Search box above map
   - Fly to road location on selection
   - Highlight road geometry

3. **Auto-Fill on Pin Drop**
   - User drops pin on map
   - Use reverse geocoding to find road name
   - Pre-fill submission form

**Estimated Effort**: 2-3 days per feature

### Low Priority: Postcode Geocoding ⭐
**Consider later** - Limited functionality, edge case usage.

**Possible Uses**:
- If user manually enters complete postcode, geocode it
- "Enter your postcode" field on contact form
- Not suitable for autocomplete or discovery

**Estimated Effort**: 1 day (simple exact lookup only)

---

## Testing Scripts

Two test scripts have been created:

### 1. Road Name Search Test
```bash
./test-road-search.sh "search term"
```

**Examples**:
- `./test-road-search.sh "high"`
- `./test-road-search.sh "church"`
- `./test-road-search.sh "lane"`

### 2. Postcode Search Test (Limited)
```bash
./test-postcode-search.sh "GY1 1AA"
```

**Note**: Only works with exact, complete postcodes.

---

## Technical Details

### Query Performance
- **Response time**: < 500ms for typical searches
- **Max results**: 2,000 per query (pagination not needed for autocomplete)
- **Coordinate system**: EPSG:102070 (Guernsey Grid) for geometry

### Data Quality
- **Road names**: Clean, properly capitalized (CHURCH ROAD, not church road)
- **Parishes**: Uppercase with periods (ST. PETER PORT, CASTEL, etc.)
- **Coverage**: Comprehensive - all public roads appear to be included
- **USRNs**: Unique Street Reference Numbers available for linking

### Limitations Discovered
1. Some roads have empty names (`ROAD = " "`) - these are likely private access roads or cadastral polygons without public names
2. Same road name can appear in multiple parishes (e.g., CANDIE ROAD in Castel, St. Andrew, and St. Peter Port)
3. Some roads have multiple USRN segments (e.g., CANDIE ROAD has USRNs 20011, 50015, 265)
4. Postcode layer has strict query restrictions

---

## Next Steps

1. ✅ **Done**: Document API capabilities
2. ✅ **Done**: Create test scripts
3. 🔲 **Todo**: Implement road name autocomplete in `/submit` form
4. 🔲 **Todo**: Add map search bar with road name lookup
5. 🔲 **Todo**: Implement reverse geocoding (click → road name)
6. 🔲 **Todo**: Add parish filter using road data

---

## Related Documentation

- [GSearch MapServer Documentation](./GSearch-MapServer.md)
- [Future Enhancements Roadmap](./Future-Enhancements.md)
- [API Overview](./README.md)

---

*Testing completed: January 29, 2026*
*Next review: When implementing features*

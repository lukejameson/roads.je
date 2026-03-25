# Road Data Extraction - Executive Summary

## What We're Building

A complete local cache of all Guernsey roads (~3,000) with full geometry, enabling:
- ⚡ Instant search (<10ms)
- 📍 Spatial matching (auto-fill forms, validation)
- 🗺️ Road highlighting
- 📴 Offline functionality
- 📊 Advanced analytics

## The Data

### What Gets Extracted
```
Source: https://roadworks.gov.gg/arcgis/rest/services/GSearch/MapServer/0

Per Road:
├── USRN (unique ID)
├── Road name
├── Parish
├── Full polygon geometry (50-100 coordinates)
├── Center point (lat/lng)
├── Bounding box (for fast queries)
└── Metadata (timestamp, version)

Total: ~3,000 roads
Storage: ~15-25 MB (optimized ~10 MB)
```

### Extraction Process
```
1. Fetch from API (2-3 requests × 2000 roads)
   └─ Download: ~200 MB
   └─ Time: 2-4 minutes

2. Process each road
   └─ Calculate center point
   └─ Calculate bounding box
   └─ Normalize data

3. Store in IndexedDB
   └─ Batch inserts (100 per transaction)
   └─ Build search indexes
   └─ Update metadata

4. Background refresh (every 7 days)
   └─ Auto-runs when stale
   └─ Uses requestIdleCallback
   └─ Silent to user
```

## Storage Strategy

### IndexedDB Schema

```typescript
Store: 'roads'
├─ Primary key: usrn
├─ Indexes:
│  ├─ road (for search)
│  ├─ parish (for filtering)
│  ├─ [road, parish] (compound)
│  └─ bbox.* (for spatial queries)
└─ Data: RoadData interface

Store: 'metadata'
├─ Key: 'roads-complete'
└─ Data: { lastUpdated, totalRoads, version }

Store: 'searchIndex' (optional)
├─ Auto-increment key
└─ Data: { term, usrn }
```

### Size Optimization Options

| Strategy | Size | Speed | Complexity |
|----------|------|-------|------------|
| **Full geometry (default)** | 24 MB | Fast | Low |
| Simplified geometry | 12 MB | Fast | Medium |
| Compressed | 9 MB | Slower | High |

**Recommendation**: Start with full geometry. Optimize later if needed.

## Implementation Phases

### Phase 1: Core (Days 1-3)
```
✓ Database schema
✓ Extraction function with retry logic
✓ Processing (center, bbox calculation)
✓ Batch storage
✓ Search index building
```

### Phase 2: Queries (Day 4)
```
✓ searchRoads(query) - instant search
✓ getRoadByUSRN(usrn) - primary key lookup
✓ getRoadByNameAndParish(road, parish)
✓ getRoadsInBounds(bbox) - spatial query
✓ matchPointToRoads(lng, lat) - spatial matching
```

### Phase 3: UI (Days 5-7)
```
✓ RoadDataExtractor component (progress bar)
✓ App initialization (check if cached)
✓ Background refresh (silent)
✓ Settings page (stats, manual refresh)
```

### Phase 4: Features (Days 8-9)
```
✓ Submission form auto-fill
✓ Location validation ("not on a road")
✓ Road search component
✓ Fly-to functionality
```

### Phase 5: Testing (Day 10)
```
✓ Performance benchmarks
✓ Cross-browser testing
✓ Error handling
✓ Documentation
```

**Total timeline: 10 days (2 weeks)**

## API Impact

### Initial Extraction
```
Requests: 2-3 (2000 roads per request)
Data downloaded: ~200 MB
Frequency: Once, then every 7 days
Time: 2-4 minutes
```

### Ongoing Use
```
Requests: 0 (all data cached)
Search speed: <10ms (local)
Spatial queries: <100ms (local)
Offline: ✅ Works completely offline
```

**Result**: 99% reduction in API calls after initial extraction.

## User Experience

### First Load
```
User opens app
  ↓
Check cache
  ↓
No cache found
  ↓
Show modal: "Download road data?" (with info)
  ↓
User clicks "Yes"
  ↓
Progress bar: "Fetching roads... (500/3000)"
  ↓
Progress bar: "Processing... (1500/3000)"
  ↓
Progress bar: "Storing... (2500/3000)"
  ↓
Complete: "✓ Ready!" (modal closes)
  ↓
App ready with full features
```

### Subsequent Loads
```
User opens app
  ↓
Check cache (found!)
  ↓
App ready instantly (no loading)
  ↓
Background: Check if stale (>7 days)
  ↓
If stale: Refresh silently via requestIdleCallback
```

### When User Searches
```
User types "high" in search box
  ↓
searchRoads("high") - <10ms
  ↓
Display results instantly:
  - HIGH STREET (ST. PETER PORT)
  - HIGHLAND DRIVE (CASTEL)
  ↓
User clicks HIGH STREET
  ↓
Map flies to center point (instant)
  ↓
Optional: Highlight road polygon
```

### When User Submits Closure
```
User drops pin on map
  ↓
matchPointToRoads(lng, lat) - <100ms
  ↓
Match found: "HIGH STREET"
  ↓
Auto-fill form:
  - Location: HIGH STREET
  - Parish: ST. PETER PORT
  ↓
Show: "✓ Location set to HIGH STREET"
```

## Key Features Enabled

### 1. Instant Search ⚡
```typescript
const results = await searchRoads("kings"); // <10ms
// Returns: [{ road: "KINGS ROAD", parish: "ST. PETER PORT", ... }]
```

### 2. Spatial Matching 📍
```typescript
const roads = await matchPointToRoads(-2.537, 49.459); // <100ms
// Returns: [{ road: "HIGH STREET", parish: "ST. PETER PORT", confidence: "high" }]
```

### 3. Auto-Fill Forms ✍️
```typescript
map.on('click', async (e) => {
  const match = await matchPointToRoads(e.lngLat.lng, e.lngLat.lat);
  if (match) {
    form.location = match.road;
    form.parish = match.parish;
  }
});
```

### 4. Validation ✅
```typescript
const isValid = await isPointOnRoad(lng, lat);
if (!isValid) {
  alert("This location is not on a public road");
}
```

### 5. Road Highlighting 🗺️
```typescript
const roadData = await getRoadByNameAndParish("HIGH STREET", "ST. PETER PORT");
map.addSource('road', { type: 'geojson', data: roadData.geometry });
map.addLayer({ id: 'road-fill', type: 'fill', paint: { ... } });
```

### 6. Advanced Search 🔍
```typescript
// Filter closures by road
const closuresOnHighStreet = await getClosuresOnRoad("HIGH STREET", "ST. PETER PORT");

// Get most closed roads
const topRoads = await getMostClosedRoads({ start, end });

// Get all roads in a parish
const castelRoads = await getRoadsByParish("CASTEL");
```

## Performance Targets

| Metric | Target | Typical |
|--------|--------|---------|
| Extraction time | <5 min | 2-4 min |
| Search speed | <10ms | 5-8ms |
| Spatial matching | <100ms | 50-80ms |
| Storage size | <30 MB | 15-25 MB |
| Memory usage | <100 MB | 50-80 MB |

## Risk Mitigation

### API Failures
- **Retry logic**: 3 attempts with exponential backoff
- **Timeout**: 30 seconds per request
- **Error collection**: Non-fatal errors logged, extraction continues

### Storage Quota
- **Check quota** before extraction
- **Prompt user** if low space
- **Fallback**: Use API-only mode if extraction fails

### Stale Data
- **Auto-refresh**: Every 7 days in background
- **Manual refresh**: Button in settings
- **Age indicator**: Show "Last updated: 3 days ago"

### Performance Issues
- **Batch processing**: 100 roads per transaction
- **Indexed queries**: Use IndexedDB indexes for speed
- **Lazy loading**: Only load geometry when needed

## Success Metrics

### Technical
- ✅ Extraction completes successfully (>99%)
- ✅ Search returns results in <10ms
- ✅ No memory leaks
- ✅ Works in all major browsers

### User Experience
- ✅ Users find roads faster than Mapbox search
- ✅ Submission forms auto-fill correctly (>95%)
- ✅ Offline mode works seamlessly
- ✅ No complaints about storage usage

### Business
- ✅ Improved data quality (fewer typos)
- ✅ Reduced API costs (99% fewer calls)
- ✅ Better analytics (road-level insights)
- ✅ Competitive advantage (offline-first)

## Next Steps

1. **Read the plan**: [COMPLETE-DATA-EXTRACTION-PLAN.md](./COMPLETE-DATA-EXTRACTION-PLAN.md)
2. **Follow checklist**: [IMPLEMENTATION-CHECKLIST.md](./IMPLEMENTATION-CHECKLIST.md)
3. **Start coding**: Begin with Phase 1 (database schema)
4. **Test incrementally**: Verify each phase before moving on
5. **Deploy carefully**: Test with small user group first

## Files to Create

```
/src/lib/offline/completeRoadCache.ts         (Core extraction & queries)
/src/lib/components/RoadDataExtractor.svelte  (Progress UI)
/src/lib/components/RoadSearchInput.svelte    (Search component)
/src/lib/services/spatialMatching.ts          (Spatial queries)
/src/lib/utils/geometry.ts                    (Point-in-polygon, distance)
```

## Documentation Index

1. **[COMPLETE-DATA-EXTRACTION-PLAN.md](./COMPLETE-DATA-EXTRACTION-PLAN.md)** - Full implementation guide
2. **[IMPLEMENTATION-CHECKLIST.md](./IMPLEMENTATION-CHECKLIST.md)** - Day-by-day checklist
3. **[SPATIAL-MATCHING-GUIDE.md](./SPATIAL-MATCHING-GUIDE.md)** - How to use polygons
4. **[LIGHTWEIGHT-CACHE-STRATEGY.md](./LIGHTWEIGHT-CACHE-STRATEGY.md)** - Alternative approach
5. **[CACHING-STRATEGY.md](./CACHING-STRATEGY.md)** - Hybrid approach
6. **[ROAD-SEARCH-INTEGRATION.md](./ROAD-SEARCH-INTEGRATION.md)** - Search integration
7. **[GSearch-MapServer.md](./GSearch-MapServer.md)** - API reference
8. **[API-TESTING-RESULTS.md](./API-TESTING-RESULTS.md)** - Testing results

## Questions?

- **How long will it take?** 10 days (2 weeks) full-time
- **What if extraction fails?** Retry logic + fallback to API-only mode
- **Can users skip extraction?** Yes, but features will be limited
- **How often to refresh?** Every 7 days in background
- **What about mobile?** Works great, ~25 MB is fine
- **Offline support?** 100% - search, matching, all work offline

---

## Ready to Start?

1. Review this summary ✅
2. Read the [full plan](./COMPLETE-DATA-EXTRACTION-PLAN.md)
3. Follow the [checklist](./IMPLEMENTATION-CHECKLIST.md)
4. Start coding Phase 1!

**Let's build something amazing!** 🚀

---

*Summary created: January 29, 2026*
*Estimated completion: 2 weeks*
*Expected impact: 🔥 Massive UX improvement*

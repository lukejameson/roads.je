# Road Data Extraction - Implementation Checklist

Quick checklist for implementing the complete road data cache.

## Prerequisites

- [ ] Review [COMPLETE-DATA-EXTRACTION-PLAN.md](./COMPLETE-DATA-EXTRACTION-PLAN.md)
- [ ] Install dependencies: `npm install idb`
- [ ] Confirm IndexedDB supported in target browsers

---

## Phase 1: Core Infrastructure (Days 1-3)

### Day 1: Database Schema

- [ ] Create `/src/lib/offline/completeRoadCache.ts`
- [ ] Define TypeScript interfaces:
  - [ ] `RoadData`
  - [ ] `CacheMetadata`
  - [ ] `ExtractionProgress`
- [ ] Implement `initCompleteRoadCacheDB()`
- [ ] Create object stores and indexes
- [ ] Test database initialization

### Day 2: Data Extraction

- [ ] Implement `fetchRoadBatch()`
  - [ ] Add retry logic (3 attempts)
  - [ ] Add timeout (30 seconds)
  - [ ] Handle pagination
- [ ] Implement `processRoadFeature()`
  - [ ] Extract properties
  - [ ] Calculate center point
  - [ ] Calculate bounding box
- [ ] Implement `extractAllRoadData()`
  - [ ] Progress callback support
  - [ ] Error collection
  - [ ] Batch processing
- [ ] Test extraction with 1 batch (2000 roads)

### Day 3: Storage & Processing

- [ ] Implement `storeRoadsInBatches()`
  - [ ] 100 roads per transaction
  - [ ] Progress updates
- [ ] Implement `buildSearchIndex()`
  - [ ] Tokenize road names
  - [ ] Index all terms
- [ ] Implement helper functions:
  - [ ] `calculatePolygonCenter()`
  - [ ] `calculateBoundingBox()`
- [ ] Test full extraction (all roads)
- [ ] Verify data in IndexedDB (use browser DevTools)

---

## Phase 2: Query Functions (Day 4)

- [ ] Implement `searchRoads(query, limit)`
  - [ ] Case-insensitive search
  - [ ] Relevance sorting (starts with > contains)
  - [ ] Limit results
- [ ] Implement `getRoadByUSRN(usrn)`
- [ ] Implement `getRoadByNameAndParish(road, parish)`
- [ ] Implement `getRoadsInBounds(minLng, minLat, maxLng, maxLat)`
- [ ] Implement `getRoadsByParish(parish)`
- [ ] Implement `matchPointToRoads(lng, lat, maxDistance)`
- [ ] Write unit tests for all query functions
- [ ] Test query performance (<10ms for search)

---

## Phase 3: UI Components (Days 5-7)

### Day 5: Progress Component

- [ ] Create `/src/lib/components/RoadDataExtractor.svelte`
- [ ] Display extraction phases
- [ ] Show progress bar
- [ ] Display current/total counts
- [ ] Show error list (collapsible)
- [ ] Test with mock progress data

### Day 6: Integration

- [ ] Update `/src/routes/+layout.svelte`
  - [ ] Check if data cached on mount
  - [ ] Show extractor if not cached
  - [ ] Schedule background refresh if stale (>7 days)
- [ ] Create modal/overlay for extractor
- [ ] Test first-load flow
- [ ] Test background refresh

### Day 7: Settings Page

- [ ] Add cache statistics section
- [ ] Display:
  - [ ] Total roads cached
  - [ ] Last updated timestamp
  - [ ] Storage size
- [ ] Add "Refresh Road Data" button
- [ ] Add "Clear Cache" button (optional)
- [ ] Test manual refresh flow

---

## Phase 4: Feature Integration (Days 8-9)

### Day 8: Submission Form Enhancement

- [ ] Update `/src/routes/submit/+page.svelte`
- [ ] On map click:
  - [ ] Call `matchPointToRoads()`
  - [ ] Auto-fill road name if match
  - [ ] Auto-fill parish
  - [ ] Show warning if not on road
- [ ] Show "nearby roads" if no exact match
- [ ] Test auto-fill accuracy

### Day 9: Search Enhancement

- [ ] Create `/src/lib/components/RoadSearchInput.svelte`
- [ ] Use `searchRoads()` for autocomplete
- [ ] Display results with road + parish
- [ ] On selection:
  - [ ] Fly to road center
  - [ ] Optionally highlight polygon
- [ ] Test search speed (<50ms user-perceived)

---

## Phase 5: Testing & Optimization (Day 10)

- [ ] Performance testing:
  - [ ] Extraction time (target: <5 minutes)
  - [ ] Search speed (target: <10ms)
  - [ ] Spatial matching (target: <100ms)
- [ ] Memory testing:
  - [ ] No leaks during extraction
  - [ ] Reasonable memory usage (<100 MB)
- [ ] Error handling:
  - [ ] API timeout
  - [ ] Network offline
  - [ ] Quota exceeded
- [ ] Browser testing:
  - [ ] Chrome/Edge
  - [ ] Firefox
  - [ ] Safari
  - [ ] Mobile browsers
- [ ] Write documentation:
  - [ ] User guide
  - [ ] API documentation
  - [ ] Troubleshooting guide

---

## Post-Launch Monitoring

### Week 1 After Launch
- [ ] Monitor extraction success rate
- [ ] Track search usage
- [ ] Check for errors in logs
- [ ] Gather user feedback

### Week 2-4
- [ ] Optimize based on usage data
- [ ] Consider simplification if storage is issue
- [ ] Add additional features (statistics, etc.)

---

## Rollback Plan

If extraction fails or causes issues:

1. **Disable auto-extraction**:
   ```typescript
   // In +layout.svelte
   const ENABLE_ROAD_CACHE = false;
   ```

2. **Clear broken cache**:
   ```typescript
   const db = await initCompleteRoadCacheDB();
   await db.clear('roads');
   await db.delete('metadata', 'roads-complete');
   ```

3. **Fall back to API-only mode**:
   - Use real-time API calls
   - Disable spatial matching
   - Reduce to basic search

---

## Optional Enhancements (Post-MVP)

- [ ] Geometry simplification (reduce storage by 50%)
- [ ] Compression (reduce storage by 60%)
- [ ] Spatial index with RBush (faster queries)
- [ ] Web Worker for extraction (non-blocking UI)
- [ ] Incremental updates (only fetch changed roads)
- [ ] Export/import cache (transfer between devices)
- [ ] Road statistics dashboard
- [ ] Heat map visualization

---

## File Structure

```
src/
├── lib/
│   ├── offline/
│   │   └── completeRoadCache.ts       ← Core extraction & queries
│   ├── components/
│   │   ├── RoadDataExtractor.svelte   ← Progress UI
│   │   └── RoadSearchInput.svelte     ← Search component
│   ├── services/
│   │   └── spatialMatching.ts         ← Spatial queries
│   └── utils/
│       └── geometry.ts                 ← Point-in-polygon, distance
├── routes/
│   ├── +layout.svelte                  ← App initialization
│   ├── submit/+page.svelte             ← Enhanced with auto-fill
│   └── settings/+page.svelte           ← Cache management
└── ...
```

---

## Success Metrics

| Metric | Target | How to Measure |
|--------|--------|----------------|
| Extraction time | <5 minutes | Monitor during first load |
| Search speed | <10ms | Log query duration |
| Spatial matching accuracy | >95% | User feedback + validation |
| Storage size | <30 MB | `navigator.storage.estimate()` |
| Extraction success rate | >99% | Error logs |
| User adoption | >80% use search | Analytics |

---

## Support & Troubleshooting

### Common Issues

**Extraction fails partway through:**
- Check network connection
- Verify API is accessible
- Look for quota errors in console

**Search returns no results:**
- Check if extraction completed
- Verify data in IndexedDB (DevTools > Application > IndexedDB)
- Check search query normalization

**"Quota exceeded" error:**
- User has limited storage
- Prompt to clear other site data
- Consider compression

**Slow queries:**
- Check if indexes are created
- Consider simplifying geometry
- Use spatial index (RBush)

---

## Questions/Decisions

- [ ] **Simplify geometry?** (Pro: smaller, Con: less precise)
- [ ] **Compress data?** (Pro: smaller, Con: slower)
- [ ] **Use Web Worker?** (Pro: non-blocking, Con: more complex)
- [ ] **Show progress on first load?** (Pro: transparent, Con: scary)
- [ ] **Allow skipping extraction?** (Pro: flexibility, Con: less features)

---

## Sign-Off

- [ ] Code reviewed
- [ ] Tested on production-like data
- [ ] Performance benchmarks met
- [ ] Documentation complete
- [ ] User guide written
- [ ] Rollback plan tested
- [ ] Ready to deploy ✅

---

*Checklist created: January 29, 2026*
*Estimated completion: 10 days*

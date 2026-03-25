# Mapbox Tile Optimization Roadmap

This document outlines strategies to reduce Mapbox Static Tiles API usage and avoid exceeding the 200K free tier limit.

## Current Status

- **API Usage**: 115,515 / 200,000 free tile requests (58% of quota used)
- **Current Implementation**: Opt-in tile caching at zoom levels 11-12 (reduced from 11-14)
- **Tiles per Download**: ~20 tiles for Guernsey coverage (reduced from ~340 with zoom 14)
- **Savings**: 94% reduction in tiles per download vs original implementation

## ✅ Implemented Optimizations

1. **Opt-In Tile Caching** (Saves ~95% of API calls)
   - Removed automatic background tile pre-caching
   - Users must explicitly download offline maps via Account page
   - Impact: Only users who need offline functionality will consume API requests

2. **Aggressive Zoom Reduction** (Saves ~94% of tiles)
   - Changed from zoom 14 → 13 → 12
   - Rationale: Guernsey is only 10km x 5km, zoom 11-12 provides full coverage
   - Impact: Each download now uses ~20 tiles instead of ~340 tiles
   - Higher zoom levels still work via on-demand caching when online

3. **Service Worker Caching** (Already implemented)
   - Tiles are cached on first view using cache-first strategy
   - Prevents redundant API calls for the same tile

## 🔄 Medium-Term Optimizations (1-3 months)

### 1. Switch to Alternative Tile Provider

**Effort**: Medium | **Impact**: High | **Cost**: Free-Low

Replace Mapbox with a more generous or cheaper tile provider:

#### Free Options:
- **OpenFreeMap** (https://openfreemap.org)
  - 100% free, no limits
  - Open-source, self-hostable
  - Vector tiles similar to Mapbox
  - May require style migration

- **Stadia Maps** (https://stadiamaps.com)
  - 200,000 free tiles/month (same as Mapbox but better pricing after)
  - $0.50 per 1,000 tiles after free tier (vs Mapbox's $5)
  - Drop-in Mapbox replacement

- **Maptiler** (https://www.maptiler.com)
  - 100,000 free tiles/month
  - Better pricing than Mapbox after free tier
  - Good Mapbox compatibility

#### Implementation Steps:
1. Research compatibility with current Mapbox GL JS implementation
2. Test tile quality and coverage for Guernsey
3. Update tile URLs in `tileCache.ts` and MapView component
4. Migrate map styles if needed
5. Clear existing cache and migrate users

**Recommendation**: Start with **OpenFreeMap** for zero ongoing costs.

---

### 2. Self-Host Tiles

**Effort**: High | **Impact**: Very High | **Cost**: Storage only

Generate and host your own tiles using OpenStreetMap data.

#### Tools & Setup:
- **Tippecanoe** - Generate vector tiles from OSM data
- **Tileserver-GL** - Serve tiles locally or via CDN
- **OSM Extract** - Download Guernsey-specific OSM data

#### Benefits:
- Zero API costs forever
- Full control over tile updates
- No rate limits
- Tiles optimized for your specific needs

#### Estimated Costs:
- Storage: ~50-100MB for Guernsey tiles (zoom 11-15)
- Bandwidth: Minimal (tiles cached in service worker)
- Generation: One-time setup, update monthly/quarterly

#### Implementation Steps:
1. Extract Guernsey OSM data from Geofabrik
2. Generate vector tiles using Tippecanoe
3. Host tiles on Vercel/Cloudflare/S3
4. Update map to use self-hosted tiles
5. Set up monthly update pipeline

**Recommendation**: Best long-term solution if you have time to set up infrastructure.

---

### 3. Implement Smart Tile Prefetching

**Effort**: Medium | **Impact**: Medium | **Cost**: Free

Only pre-cache tiles users are likely to view based on usage patterns.

#### Strategy:
- Track which areas users view most frequently
- Only pre-cache "hot zones" (e.g., St. Peter Port, main roads)
- Cache remaining tiles on-demand as users pan/zoom
- Use heatmap of closure locations to prioritize areas

#### Implementation:
```javascript
// Only cache tiles containing active closures
function getTilesForClosures(closures, zoom) {
  const tiles = new Set();
  for (const closure of closures) {
    const tile = latLngToTile(closure.lat, closure.lng, zoom);
    tiles.add(`${tile.x}-${tile.y}-${zoom}`);
  }
  return Array.from(tiles);
}
```

**Recommendation**: Good complement to opt-in caching.

---

### 4. Reduce Tile Quality/Style

**Effort**: Low | **Impact**: Low-Medium | **Cost**: Free

Use simpler tile styles that compress better and cache more efficiently.

#### Options:
- Switch from `streets-v12` to `streets-basic` (smaller tiles)
- Use raster tiles instead of vector tiles (but worse quality)
- Create custom minimal style with only roads/labels

**Recommendation**: Only if other options aren't viable.

---

## 🚀 Long-Term Optimizations (3-12 months)

### 1. Progressive Web App Manifest Caching

**Effort**: Medium | **Impact**: Medium

Add tile pre-caching to PWA install process:
- Prompt users to "Download for Offline Use" when installing PWA
- Cache tiles in background after installation
- Show storage quota and let users manage cache size

---

### 2. Hybrid Tile Strategy

**Effort**: High | **Impact**: High

Combine self-hosted tiles with CDN for best performance:
- Self-host base map tiles (roads, buildings)
- Use Mapbox only for satellite imagery (if needed)
- Reduce Mapbox usage by 80-90%

---

### 3. Dynamic Tile Generation

**Effort**: Very High | **Impact**: High

Generate tiles on-the-fly from vector data:
- Store Guernsey road network as GeoJSON (~1MB)
- Render tiles client-side using Canvas/WebGL
- Zero tile API calls
- Requires custom rendering engine

---

## 📊 Comparison Matrix

| Solution | Setup Time | API Savings | Ongoing Cost | User Impact |
|----------|------------|-------------|--------------|-------------|
| ✅ Opt-in caching | 2 hours | 95% | $0 | Minimal |
| ✅ Reduce zoom | 30 mins | 75% | $0 | Slight quality loss |
| Switch to OpenFreeMap | 1 week | 100% | $0 | Minimal |
| Switch to Stadia Maps | 1 week | 50%* | Low | None |
| Self-host tiles | 2-4 weeks | 100% | Storage | None |
| Smart prefetching | 1 week | 40-60% | $0 | Better UX |

\* Stadia has same free tier but cheaper overage

---

## 💡 Recommended Action Plan

### Immediate (This Week)
- ✅ **DONE**: Disable automatic tile caching
- ✅ **DONE**: Reduce max zoom from 14 to 13
- ✅ **DONE**: Add opt-in download on Account page

### Short-Term (Next Month)
1. **Monitor API usage** with current changes
2. **Test OpenFreeMap** compatibility
   - Compare tile quality with Mapbox
   - Test map rendering performance
   - Verify Guernsey coverage
3. **Implement smart prefetching** for frequently viewed areas

### Medium-Term (2-3 Months)
1. **Switch to OpenFreeMap** if tests are successful
2. OR **Evaluate Stadia Maps** as Mapbox alternative
3. Add analytics to track which tiles are most requested

### Long-Term (6-12 Months)
1. **Explore self-hosted tiles** for complete independence
2. Set up automated tile update pipeline
3. Optimize for storage costs vs API costs

---

## 🔍 Monitoring & Metrics

Track these metrics to measure optimization success:

1. **API Usage**: Monitor Mapbox API dashboard weekly
2. **Download Rate**: % of users who download offline maps
3. **Cache Hit Rate**: Tiles served from cache vs API
4. **Storage Usage**: Average cache size per user
5. **User Satisfaction**: Survey users on offline experience

---

## 📚 Resources

- **OpenFreeMap**: https://openfreemap.org
- **Stadia Maps**: https://docs.stadiamaps.com
- **Maptiler**: https://docs.maptiler.com
- **Tippecanoe**: https://github.com/mapbox/tippecanoe
- **Tileserver-GL**: https://github.com/maptiler/tileserver-gl
- **Geofabrik OSM Extracts**: https://download.geofabrik.de
- **Mapbox Pricing**: https://www.mapbox.com/pricing

---

## 🎯 Expected Outcomes

With current optimizations alone (opt-in + zoom 11-12):
- **Projected API Usage**: ~400-2,000 requests/month (down from 115K/month)
- **Percentage Reduction**: ~98-99%
- **Free Tier Headroom**: 198K+ requests remaining
- **Per-User Cost**: Only ~20 tiles per offline download vs 340 previously

With OpenFreeMap migration:
- **Projected API Usage**: 0 requests/month
- **Ongoing Costs**: $0
- **Performance**: Similar or better than Mapbox

---

## ❓ Questions to Consider

1. How many active users do you expect to download offline maps?
2. What's your tolerance for migration effort vs ongoing costs?
3. Do you need satellite imagery, or just street maps?
4. Are you planning to expand beyond Guernsey? (affects tile count)
5. What's your budget for tile hosting if self-hosting?

---

**Last Updated**: 2026-01-20
**Next Review**: Monitor API usage for 1 month, then revisit alternative providers

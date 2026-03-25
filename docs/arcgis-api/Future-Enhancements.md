# Future Enhancement Ideas Using ArcGIS Services

This document outlines potential features and improvements for roads.gg leveraging the available States of Guernsey ArcGIS services.

## Priority Framework

Enhancements are categorized by:
- **Value**: Impact on user experience
- **Effort**: Development complexity
- **Dependencies**: What needs to be built first

**Priority = High Value + Low Effort + Few Dependencies**

---

## 🌟 High Priority (High Value, Low-Medium Effort)

### 1. Road Name Search & Autocomplete
**Using**: [GSearch MapServer](./GSearch-MapServer.md) - Layer 0 (Roads)

**Feature**: Add a search bar that autocompletes Guernsey road names as users type.

**Implementation**:
```typescript
// Query roads with partial name match
const results = await fetch(
  `/arcgis/rest/services/GSearch/MapServer/0/query?` +
  `where=ROAD LIKE '%${searchText}%'&` +
  `outFields=ROAD,PARISH,USRN&` +
  `returnDistinctValues=true&` +
  `returnGeometry=true&` +
  `f=json`
);

// On selection:
// 1. Fly map to road location
// 2. Highlight road geometry
// 3. Show closures on that road
```

**Benefits**:
- Quick navigation to specific roads
- Helps users spell road names correctly when submitting
- Better for non-locals unfamiliar with Guernsey geography

**Effort**: Low (2-3 days)
- Search input component
- Debounced API query
- Result dropdown
- Map flyTo animation

**Dependencies**: None

---

### 2. Postcode Search & Geocoding
**Using**: [GSearch MapServer](./GSearch-MapServer.md) - Layer 1 (Postcodes)

**Feature**: Let users search by postcode to see nearby closures.

**Implementation**:
```typescript
// Geocode postcode to coordinates
const result = await fetch(
  `/arcgis/rest/services/GSearch/MapServer/1/query?` +
  `where=PostCode='${postcode.toUpperCase()}'&` +
  `outFields=Lat,Long&` +
  `f=json`
);

// Then:
// 1. Fly to location
// 2. Show 500m radius circle
// 3. Filter closures within radius
```

**Benefits**:
- "What closures affect GY1 1AA?"
- Easier for users to find local closures
- Can send postcode-based notifications

**Effort**: Low (2-3 days)
- Postcode input (with validation)
- Geocoding function
- Radius filter logic

**Dependencies**: None

---

### 3. One-Way Streets Reference Layer
**Using**: [GSW MapServer](./GSW-MapServer.md) - Layer 7 (One Way Streets)

**Feature**: Add a toggleable layer showing permanent one-way streets.

**Implementation**:
```typescript
// Fetch one-way streets
const oneWays = await fetch(
  `/arcgis/rest/services/GSW/MapServer/7/query?` +
  `where=1=1&` +
  `outFields=*&` +
  `f=geojson`
);

// Add to map as a reference layer
map.addLayer({
  id: 'one-way-streets',
  type: 'line',
  source: { type: 'geojson', data: oneWays },
  paint: {
    'line-color': '#FF6B6B',
    'line-width': 2,
    'line-dasharray': [2, 2]
  }
});
```

**Benefits**:
- Helps drivers plan alternative routes
- Context for understanding closures
- Useful for non-locals

**Effort**: Low (1-2 days)
- Fetch and cache layer
- Add to map with toggle
- Legend entry

**Dependencies**: None

---

### 4. Auto-Fill Road Name on Submission
**Using**: [GSearch MapServer](./GSearch-MapServer.md) - Layer 0 (Roads)

**Feature**: When users drop a pin to report a closure, auto-populate the road name field.

**Implementation**:
```typescript
// User clicks on map at [lng, lat]
// Convert to Guernsey Grid and identify road
const roadInfo = await identifyRoad(lng, lat);

// Pre-fill form
form.roadName = roadInfo.ROAD;
form.parish = roadInfo.PARISH;
```

**Benefits**:
- Fewer typos in submissions
- Consistent road name spelling
- Faster submission process

**Effort**: Low (1-2 days)
- Reverse geocoding function
- Form auto-fill logic
- Coordinate transformation

**Dependencies**: None

---

## 📊 Medium Priority (High Value, Medium-High Effort)

### 5. Parish Boundary Overlay & Filtering
**Using**: [GuernseyBasemapping MapServer](./GuernseyBasemapping-MapServer.md) - Layer 10 (Parishes)

**Feature**: Show Guernsey's 10 parishes on the map with filter toggles.

**Implementation**:
```typescript
// Fetch parish polygons once
const parishes = await fetch(
  `/arcgis/rest/services/GuernseyBasemapping/MapServer/10/query?` +
  `where=1=1&` +
  `outFields=*&` +
  `f=geojson`
);

// Add parish boundaries and labels
map.addLayer({
  id: 'parish-boundaries',
  type: 'line',
  paint: { 'line-color': '#333', 'line-dasharray': [4, 2] }
});

// Filter closures by parish
const parishRoads = await getRoadsInParish(selectedParish);
const filtered = closures.filter(c =>
  parishRoads.includes(c.roadName)
);
```

**Benefits**:
- "Show only St. Peter Port closures"
- Parish-based statistics
- Better geographic context

**Effort**: Medium (3-5 days)
- Fetch and render parishes
- Filter UI component
- Link closures to parishes (fuzzy matching)
- Parish statistics calculation

**Dependencies**: Road name search (#1) helpful for matching closures to parishes

---

### 6. Pedestrian Crossings Layer
**Using**: [GSW MapServer](./GSW-MapServer.md) - Layer 5 (Crossings)

**Feature**: Show pedestrian crossings and highlight those affected by closures.

**Implementation**:
```typescript
// Fetch crossings
const crossings = await fetch(
  `/arcgis/rest/services/GSW/MapServer/5/query?` +
  `where=1=1&` +
  `outFields=*&` +
  `f=geojson`
);

// Highlight crossings near closures
const affectedCrossings = crossings.features.filter(crossing =>
  isNearClosure(crossing.geometry, closures)
);
```

**Benefits**:
- Safety information for pedestrians
- Accessibility planning
- Better context for closure impact

**Effort**: Medium (2-4 days)
- Fetch and render crossings
- Proximity detection
- Visual styling (affected vs. normal)

**Dependencies**: None

---

### 7. Seasonal Restriction Layers
**Using**: [GSW MapServer](./GSW-MapServer.md) - Layers 9, 11, 14

**Feature**: Automatically show seasonal restrictions based on the current date.

**Layers**:
- Layer 9: Summer Scaffolding (June-September)
- Layer 11: Summer Coastal Routes (June-September)
- Layer 14: Christmas Shopping Routes (November-December)

**Implementation**:
```typescript
// Auto-enable based on month
const month = new Date().getMonth();
const issummer = month >= 5 && month <= 8; // June-Sept
const isChristmas = month >= 10 && month <= 11; // Nov-Dec

if (isChristmas) {
  enableLayer('christmas-routes');
  showNotification('Christmas shopping routes active');
}
```

**Benefits**:
- Timely, relevant information
- Fewer closures missed due to seasonal factors
- Contextual awareness

**Effort**: Medium (2-3 days per layer)
- Fetch seasonal layers
- Date-based auto-enable logic
- User notification system
- Legend entries

**Dependencies**: None

---

### 8. Road Classification Visualization
**Using**: [GSW MapServer](./GSW-MapServer.md) - Layers 17-18 (Road Class)

**Feature**: Highlight main routes vs. minor roads to show closure severity context.

**Implementation**:
```typescript
// Fetch road classification
const roadClass = await fetch(
  `/arcgis/rest/services/GSW/MapServer/17/query?` +
  `where=1=1&` +
  `f=geojson`
);

// Style by class
map.addLayer({
  id: 'road-hierarchy',
  type: 'line',
  paint: {
    'line-width': [
      'match',
      ['get', 'CLASS'],
      'Main', 3,
      'Secondary', 2,
      1 // default
    ]
  }
});
```

**Benefits**:
- Understand which closures are high-impact
- Better route planning
- Visual hierarchy on map

**Effort**: Medium (3-4 days)
- Fetch classification data
- Design visual hierarchy
- Legend and filtering
- Explore field schema (not documented)

**Dependencies**: None

---

## ✨ Nice to Have (Lower Value or High Effort)

### 9. Official Guernsey Base Map Option
**Using**: [GuernseyBasemapping MapServer](./GuernseyBasemapping-MapServer.md)

**Feature**: Let users toggle between Mapbox and official government base map.

**Implementation**:
- Query multiple layers (roads, water, buildings, terrain)
- Render as GeoJSON layers with custom styling
- OR use `/export` endpoint to fetch raster tiles
- Cache for offline use

**Benefits**:
- Official government branding
- Better offline support (cache government tiles)
- Guernsey-specific detail

**Challenges**:
- High effort to style 49 layers attractively
- Coordinate transformation overhead
- Slower than commercial CDN tiles
- Styling limitations with raster tiles

**Effort**: High (2-3 weeks)
- Layer fetching and transformation
- Custom map styling
- Tile caching system
- Toggle UI and state management

**Dependencies**: Good understanding of Mapbox GL JS layer styling

---

### 10. Width/Height/Weight Restriction Routing
**Using**: [GSW MapServer](./GSW-MapServer.md) - Layer 16 (Width Restriction)

**Feature**: Let users input vehicle dimensions and see restricted routes.

**Implementation**:
```typescript
// Fetch restrictions
const restrictions = await fetch(
  `/arcgis/rest/services/GSW/MapServer/16/query?` +
  `where=1=1&` +
  `outFields=*&` +
  `f=geojson`
);

// Filter by vehicle specs
const applicable = restrictions.features.filter(r => {
  const maxWidth = parseFloat(r.properties.MAX_WIDTH);
  return vehicleWidth > maxWidth;
});
```

**Benefits**:
- Helpful for delivery drivers, construction vehicles
- Avoid getting stuck under low bridges
- Niche but high-value for specific users

**Effort**: Medium (4-5 days)
- Vehicle dimension input form
- Restriction parsing and filtering
- Map visualization
- Explore field schema (not documented)

**Dependencies**: None

---

### 11. "Am I Affected?" Route Checker
**Using**: [GSearch MapServer](./GSearch-MapServer.md) + Closure data

**Feature**: Enter start/end postcodes and see closures on your route.

**Implementation**:
1. Geocode start and end postcodes
2. Query roads between points (buffered line)
3. Check which closures intersect the route
4. Display results: "Your route is affected by 2 closures"

**Benefits**:
- Personalized closure alerts
- Proactive route planning
- Higher user engagement

**Challenges**:
- Requires routing algorithm or external API
- Complex spatial queries
- Performance considerations

**Effort**: High (1-2 weeks)
- Routing logic (or integrate Mapbox Directions API)
- Spatial intersection detection
- UI for route display
- Result interpretation

**Dependencies**: Postcode search (#2)

---

### 12. Closure Heatmap by Parish
**Using**: [GuernseyBasemapping](./GuernseyBasemapping-MapServer.md) + Closure data

**Feature**: Show a heatmap of closure frequency by parish over time.

**Implementation**:
```typescript
// Aggregate closures by parish
const closuresByParish = closures.reduce((acc, closure) => {
  const parish = getParishFromLocation(closure.location);
  acc[parish] = (acc[parish] || 0) + 1;
  return acc;
}, {});

// Color parishes by closure count
map.setPaintProperty('parishes', 'fill-color', [
  'match',
  ['get', 'PARISH_NAME'],
  ...colorScale(closuresByParish)
]);
```

**Benefits**:
- Identify high-impact areas
- Data visualization for statistics page
- Interesting "insights" feature

**Effort**: Medium-High (5-7 days)
- Parish data integration
- Closure-to-parish matching
- Color scale and visualization
- Time range selector

**Dependencies**: Parish overlay (#5), closure history data

---

## Implementation Roadmap

### Phase 1: Quick Wins (2-3 weeks)
1. Road name search & autocomplete
2. Postcode search & geocoding
3. One-way streets layer
4. Auto-fill road name on submission

**Total Effort**: ~1.5-2 weeks
**Impact**: Immediate UX improvements, better data quality

---

### Phase 2: Geographic Context (4-6 weeks)
5. Parish boundaries & filtering
6. Pedestrian crossings layer
7. Road classification visualization

**Total Effort**: ~2-3 weeks
**Impact**: Better spatial understanding, more powerful filtering

---

### Phase 3: Seasonal & Specialty (4-6 weeks)
8. Seasonal restriction layers (3 layers)
9. Width/height/weight restrictions

**Total Effort**: ~2 weeks
**Impact**: Comprehensive coverage, niche user needs met

---

### Phase 4: Advanced Features (Optional)
10. Official base map option
11. "Am I Affected?" route checker
12. Closure heatmap by parish

**Total Effort**: ~4-5 weeks
**Impact**: Nice-to-have features, data visualization

---

## Technical Considerations

### Caching Strategy
- **Static data** (parishes, one-way streets): Cache indefinitely, refresh monthly
- **Semi-static** (road names, postcodes): Cache for 1 week
- **Dynamic data** (closures, signs): Current 15-minute refresh is good

### Offline Support
All new features should follow the [offline-first pattern](../OFFLINE_TESTING.md):
- Cache reference layers in IndexedDB
- Queue searches for later if offline
- Gracefully degrade features that require server queries

### Mobile-First Design
All new UI components must work well on mobile (see [CLAUDE.md](../../CLAUDE.md)):
- Touch-friendly inputs (44×44px minimum)
- Bottom sheet panels on mobile
- Search bars accessible via thumb
- Minimal typing required (autocomplete, dropdowns)

### Performance
- Debounce search inputs (300ms)
- Limit autocomplete results (10-15 items)
- Paginate long lists
- Use GeoJSON for vector layers (lighter than Esri JSON)
- Pre-fetch and cache common queries

### Coordinate Transformation
All services use EPSG:102070 (Guernsey Grid). Use proj4js for transformation:

```typescript
import proj4 from 'proj4';

const guernseyGrid = '+proj=tmerc +lat_0=49.5 +lon_0=-2.41666666666667 +k=0.999997 +x_0=47000 +y_0=50000 +datum=WGS84 +units=m +no_defs';

// WGS84 to Guernsey Grid
const [x, y] = proj4('EPSG:4326', guernseyGrid, [lng, lat]);

// Guernsey Grid to WGS84
const [lng, lat] = proj4(guernseyGrid, 'EPSG:4326', [x, y]);
```

### Error Handling
- Handle empty results gracefully ("No roads found")
- Timeout long-running queries (5s max)
- Fallback to cached data if API fails
- Log errors for debugging

---

## Measuring Success

### Metrics to Track
| Feature | Metric | Target |
|---------|--------|--------|
| Road search | Search usage, successful navigation | 100+ searches/week |
| Postcode search | Geocoding requests, radius filters used | 50+ lookups/week |
| Parish filter | Filter toggle usage | 30% of map sessions |
| Auto-fill road name | % of submissions with auto-filled road | >50% |
| One-way streets | Layer toggle-on rate | >20% |

### User Feedback
- Add "Was this helpful?" buttons to new features
- Monitor support requests related to new features
- A/B test different implementations

---

## Related Documentation

- [GSW MapServer](./GSW-MapServer.md) - Currently used roadworks service
- [GuernseyBasemapping MapServer](./GuernseyBasemapping-MapServer.md) - Base map layers
- [GSearch MapServer](./GSearch-MapServer.md) - Search service
- [CLAUDE.md](../../CLAUDE.md) - Development guidelines
- [OFFLINE_TESTING.md](../../OFFLINE_TESTING.md) - Offline testing guide

---

*Last updated: January 29, 2026*
*Maintained for: roads.gg*

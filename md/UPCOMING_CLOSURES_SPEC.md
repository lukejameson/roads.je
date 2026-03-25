# Upcoming Closures Feature Specification

## Overview
A dedicated mobile-first page (`/upcoming`) showing all road closures starting in the next 2 weeks, with intelligent grouping of related works, parish filtering, and geo-location filtering.

---

## Key Design Decisions

### 1. **Dedicated Page** (`/upcoming`)
- Separate from main map for focused planning view
- List-based UI optimized for mobile scanning
- Can be pre-cached for offline use

### 2. **Grouping by `jobId`**
- Closures with same `jobId` are related (road closure + diversions + one-ways)
- Primary closure shown with expandable related items
- Fallback: group by overlapping dates + location proximity (<500m)

### 3. **Parish Filtering via Location Text**
- Extract parish from `location` field (e.g., "Route de Cobo, Castel" → Castel)
- 10 Guernsey parishes: St Peter Port, St Sampson's, Vale, Castel, St Saviour's, St Pierre du Bois, Torteval, Forest, St Martin's, St Andrew's

### 4. **Geo-Location Filtering**
- Browser Geolocation API for "Near me"
- Haversine distance calculation
- Default 1 mile (1.6km) radius, configurable

### 5. **Detail View with Mini-Map**
- Tap card → modal with full details + mini-map preview
- Mini-map shows closure geometry with correct styling (dashed blue for upcoming)
- "Open in Full Map" button navigates to main map

---

## Files to Create

| File | Purpose |
|------|---------|
| `src/routes/upcoming/+page.svelte` | Main page component |
| `src/routes/upcoming/+page.server.ts` | Server-side data loading (2-week query) |
| `src/lib/utils/geo.ts` | Haversine distance, geometry center, parish extraction |
| `src/lib/utils/closureGrouping.ts` | Group closures by jobId |
| `src/lib/components/UpcomingFilters.svelte` | Parish dropdown, "Near me" toggle, radius slider |
| `src/lib/components/UpcomingClosureCard.svelte` | Closure card with expandable related items |
| `src/lib/components/UpcomingDetailModal.svelte` | Full details modal with mini-map |

## Files to Modify

| File | Changes |
|------|---------|
| `src/lib/types.ts` | Add `ClosureGroup` interface, `GUERNSEY_PARISHES` constant |
| `src/lib/components/Header.svelte` | Add "Upcoming" nav link |
| `static/service-worker.js` | Add `/upcoming` to `APP_ROUTES`, bump `CACHE_VERSION` |
| `src/routes/about/+page.svelte` | Document new feature |
| `src/routes/changelog/+page.svelte` | Add changelog entry |

---

## Implementation Plan

### Phase 1: Core Utilities

**1.1 Create `/src/lib/utils/geo.ts`**
```typescript
export const GUERNSEY_PARISHES = [
  'St Peter Port', 'St Sampson', 'Vale', 'Castel',
  'St Saviour', 'St Pierre du Bois', 'Torteval',
  'Forest', 'St Martin', 'St Andrew'
] as const;

export function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number
export function getGeometryCenter(geometry: GeoJSONGeometry): [number, number] | null
export function extractParish(location: string): string | null
export function isWithinRadius(lat: number, lon: number, centerLat: number, centerLon: number, radiusKm: number): boolean
```

**1.2 Create `/src/lib/utils/closureGrouping.ts`**
```typescript
export interface ClosureGroup {
  id: string;
  jobId: string | null;
  primaryClosure: OfficialClosure;
  relatedClosures: OfficialClosure[];
  startDate: Date;
  parish: string | null;
  centerPoint: [number, number] | null;
}

export function groupClosuresByJob(closures: OfficialClosure[]): ClosureGroup[]
export function sortGroupsByDate(groups: ClosureGroup[]): ClosureGroup[]
```

### Phase 2: Server & Page

**2.1 Create `/src/routes/upcoming/+page.server.ts`**
- Query closures where `startDate > now AND startDate <= now + 14 days`
- Include all closure types (Road Closure, Diversion, One Way, etc.)
- Return mapbox token for mini-map

**2.2 Create `/src/routes/upcoming/+page.svelte`**
- Mobile-first list layout
- Svelte 5 runes for state management
- Derived state for filtered/grouped closures
- SEO metadata

### Phase 3: Components

**3.1 UpcomingFilters.svelte**
- Sticky header with collapsible filters
- Parish multi-select chips
- "Near me" toggle with radius slider
- Results count badge

**3.2 UpcomingClosureCard.svelte**
- Location, dates, times, TIA badge
- Type indicator (Road Closure, Diversion, etc.)
- Related closures count with expand/collapse
- Minimum 44px touch targets

**3.3 UpcomingDetailModal.svelte**
- Slide-up modal (mobile-first)
- Full closure details (reuse ClosurePopup patterns)
- Mini Mapbox map showing geometry
- "Open in Full Map" button
- Related closures list
- Share button

### Phase 4: Map Integration

**Mini-map in detail modal:**
- Lightweight Mapbox GL instance
- Show closure geometry with correct styling
- Non-interactive (tap opens full map)
- 200px height, rounded corners

**"Open in Full Map" navigation:**
```
/?lat={centerLat}&lng={centerLng}&zoom=15&dateFrom={startDate}&dateTo={endDate}
```

### Phase 5: Offline Support

- Add `/upcoming` to service worker's `APP_ROUTES`
- Bump `CACHE_VERSION`
- Cache upcoming closures in IndexedDB
- Show "cached data" indicator when offline

### Phase 6: Polish

- Add to Header navigation
- Update About page
- Add changelog entry
- Test on mobile devices

---

## Mobile UI Wireframe

```
┌─────────────────────────────┐
│ ← Upcoming Closures    [≡]  │  Header
├─────────────────────────────┤
│ [Parish ▼] [📍 Near me]     │  Filters (sticky)
│ Showing 12 closures         │
├─────────────────────────────┤
│                             │
│ ▸ TODAY                     │  Date group header
│ ┌─────────────────────────┐ │
│ │ 🚧 Route de Cobo        │ │  Closure card
│ │ Castel                  │ │
│ │ 8:00 AM - 5:00 PM       │ │
│ │ [HIGH] [+2 diversions]  │ │
│ └─────────────────────────┘ │
│                             │
│ ▸ TOMORROW                  │
│ ┌─────────────────────────┐ │
│ │ 🚧 Les Banques          │ │
│ │ ...                     │ │
│ └─────────────────────────┘ │
│                             │
│ ▸ THIS WEEK                 │
│ ...                         │
│                             │
└─────────────────────────────┘
```

**Detail Modal (on card tap):**
```
┌─────────────────────────────┐
│ Route de Cobo           [×] │
├─────────────────────────────┤
│ ┌─────────────────────────┐ │
│ │      [Mini Map]         │ │  200px mini-map
│ │   (closure geometry)    │ │
│ └─────────────────────────┘ │
│ [    Open in Full Map     ] │
├─────────────────────────────┤
│ Type:     Road Closure      │
│ Dates:    20 Jan - 24 Jan   │
│ Times:    8:00 AM - 5:00 PM │
│ Impact:   High              │
│ Promoter: Guernsey Water    │
│ Bus Routes: 91, 92, 93      │
├─────────────────────────────┤
│ Related Works (2):          │
│ • Diversion via Route X     │
│ • One Way on Route Y        │
├─────────────────────────────┤
│ [      Share     ]          │
└─────────────────────────────┘
```

---

## Verification

1. **Mobile testing:**
   - Test on real device (iPhone, Android)
   - Verify 44px touch targets
   - Check safe-area-inset handling
   - Test with slow network

2. **Filtering:**
   - Parish filter shows correct closures
   - "Near me" prompts for location permission
   - Radius slider works correctly

3. **Grouping:**
   - Related closures grouped by jobId
   - Expand/collapse works smoothly
   - Date grouping is correct

4. **Map integration:**
   - Mini-map shows correct geometry
   - "Open in Full Map" navigates correctly
   - Closure appears with dashed blue styling

5. **Offline:**
   - Page loads from cache when offline
   - Shows "cached data" indicator
   - Service worker caches /upcoming route

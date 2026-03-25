# roads.gg - Project Map

A quick-reference guide for the roads.gg codebase architecture.

## Project Summary

**roads.gg** is a mobile-first PWA for tracking road closures in Guernsey. Combines government official closure data with community submissions and voting.

- **Framework**: SvelteKit + Svelte 5 Runes
- **Database**: PostgreSQL with Drizzle ORM
- **Map**: Mapbox GL
- **Offline**: IndexedDB + Service Worker

---

## Data Models

### Closure Types

| Type                | Source         | Key Fields                                                              |
| ------------------- | -------------- | ----------------------------------------------------------------------- |
| **OfficialClosure** | Government API | geometry, jobId, type, location, promoter, busRoutesAffected, TIA level |
| **UserClosure**     | Community      | locationName, lat/lng, type, severity, trustScore, photos               |
| **OfficialSign**    | Government API | signType (101-205), lat/lng, rotation                                   |

### Enums

```typescript
ClosureType: "accident" |
  "tree_down" |
  "flooding" |
  "event" |
  "roadworks" |
  "other";
Severity: "low" | "medium" | "high";
TIALevel: "Low" | "Medium" | "High";
VoteType: "confirm" | "dispute" | "resolved";
ClosureStatus: "active" | "resolved" | "hidden";
```

### Key Relationships

- User → UserClosures (1:N)
- UserClosure → Photos (1:N)
- UserClosure → Votes (1:N)
- OfficialClosure → OfficialSigns (1:N, via jobId)

---

## Directory Structure

```
src/
├── lib/
│   ├── api.ts                    # All API calls + offline support
│   ├── types.ts                  # TypeScript types & constants
│   ├── offline/                  # Offline-first infrastructure
│   │   ├── index.ts              # Main exports, tile precaching
│   │   ├── db.ts                 # IndexedDB wrapper (idb library)
│   │   ├── syncQueue.ts          # Submission queue for offline operations
│   │   ├── closureCache.ts       # Closure data caching
│   │   ├── photoCache.ts         # Photo blob caching
│   │   ├── tileCache.ts          # Map tile caching
│   │   └── networkStatus.ts      # isOnline store
│   ├── components/               # Svelte components
│   │   ├── MapView.svelte        # Main map (Mapbox)
│   │   ├── FilterPanel.svelte    # Map filters (mobile sheet)
│   │   ├── ClosurePopup.svelte   # Click popup for closures
│   │   ├── VoteButtons.svelte    # User closure voting
│   │   ├── OfficialVoteButtons.svelte # Official closure voting
│   │   ├── SubmitForm.svelte     # Detailed report form
│   │   └── ...
│   ├── server/                   # Backend utilities
│   │   ├── arcgis.ts             # Guernsey API integration
│   │   ├── auth.ts               # Authentication
│   │   └── cron.ts               # Scheduled jobs
│   └── utils/                    # Utilities
├── routes/                       # SvelteKit routes
│   ├── +page.svelte              # Home/Map page (main view)
│   ├── +layout.svelte            # Root layout (offline init)
│   ├── submit/                   # Report submission pages
│   ├── closure/[type]/[id]/      # Closure detail pages
│   └── ...
├── app.css                       # Global styles + CSS variables
└── app.html                      # HTML template

static/
└── service-worker.js             # PWA service worker
```

---

## Key Components Hierarchy

```
+layout.svelte (root)
  └── +page.svelte (home)
        ├── MapView (main map)
        │     ├── Markers (official/user closures)
        │     └── Signs (official traffic signs)
        ├── FilterPanel (filters + search)
        │     ├── SearchInput (location search)
        │     └── DateRangeFilter
        ├── MapLegend
        ├── ClosurePopup (on marker click)
        │     ├── VoteButtons / OfficialVoteButtons
        │     └── CommentsSection
        └── FABs (quick/detailed report)

+layout.svelte
  ├── OfflineIndicator (toast)
  └── OfflineToast (queue notifications)
```

---

## API Patterns

All API functions in `/src/lib/api.ts`:

### Standard Pattern

```typescript
// Fetch wrapper with error handling
async function fetchJson<T>(url: string, options?: RequestInit): Promise<T>;

// Offline-aware write operations
export async function submitClosure(data): Promise<
  | {
      closure: UserClosure;
    }
  | OfflineSubmissionResult
>;

// Type guard for offline results
export function isOfflineResult(result): result is OfflineSubmissionResult;
```

### Offline Write Pattern

```typescript
export async function someWriteOperation(data) {
  // Check online status
  if (!checkOnline()) {
    // Queue for later
    const pendingId = await enqueueSubmission("actionType", data);
    return {
      isOffline: true,
      pendingId,
      message: "Saved offline. Will sync when online.",
    };
  }

  // Make actual API call
  return fetchJson("/api/endpoint", {
    method: "POST",
    body: JSON.stringify(data),
  });
}
```

### API Endpoints

| Endpoint                           | Description                   |
| ---------------------------------- | ----------------------------- |
| `/api/closures/official`           | GET official closures + signs |
| `/api/closures/user`               | GET/POST user closures        |
| `/api/closures/user/[id]/vote`     | POST vote on user closure     |
| `/api/closures/official/[id]/vote` | POST vote on official closure |
| `/api/photos/upload`               | POST photo upload             |
| `/api/events`                      | SSE for live updates          |

---

## Offline Architecture

### Data Flow

```
Online Mode:
  API → Component State → IndexedDB (cache)

Offline Mode:
  IndexedDB (cache) → Component State

Write Operations:
  Component → checkOnline()
    ├─ Online → API → Response
    └─ Offline → syncQueue → IndexedDB → Response (queued)
```

### IndexedDB Stores

| Store               | Purpose                  |
| ------------------- | ------------------------ |
| `closures-official` | Cached official closures |
| `closures-user`     | Cached user closures     |
| `syncQueue`         | Pending submissions      |
| `photos`            | Cached photo blobs       |
| `tiles`             | Cached map tiles         |
| `metadata`          | Last sync timestamp      |

### Service Worker Caching

- **Pre-cached routes**: `/`, `/about`, `/submit`, etc. (defined in `APP_ROUTES`)
- **Runtime caching**: API responses, map tiles
- **Update mechanism**: Bump `CACHE_VERSION` to force update

### Critical Pitfalls

1. **Svelte 5 Proxies**: IndexedDB cannot clone proxies. Use `JSON.parse(JSON.stringify(data))` before storing.
2. **Effect Loops**: Use `untrack()` when reading state in `$effect()` that triggers updates.
3. **Service Worker**: Users need 2 refreshes to see updates after bumping `CACHE_VERSION`.

---

## Component Patterns

### Svelte 5 Runes Usage

```typescript
// Reactive state
let count = $state(0);

// Derived values
let doubled = $derived(count * 2);

// Side effects
$effect(() => {
  console.log("Count changed:", count);
});

// Untrack to avoid dependency
$effect(() => {
  untrack(() => {
    // Read without subscribing
    const value = someState;
  });
});
```

### Mobile-First Styling

```css
/* Base = mobile */
.component {
  padding: 1rem;
}

/* Tablet/desktop enhancements */
@media (min-width: 768px) {
  .component {
    padding: 2rem;
  }
}
```

### Touch Targets

Minimum 44x44px for all interactive elements:

```css
.button {
  min-width: 44px;
  min-height: 44px;
}
```

---

## State Management

### Global Stores (Svelte 5 Runes)

Located in `/src/lib/offline/networkStatus.ts`:

```typescript
export const isOnline = writable<boolean>(true);
export const lastSyncTime = writable<Date | null>(null);
```

### Page State Pattern

```typescript
// In +page.svelte
let officialClosures = $state<OfficialClosure[]>([]);
let userClosures = $state<UserClosure[]>([]);
let filters = $state<MapFilters>({...});

// Derived state
let hasVisibleClosures = $derived.by(() => {
  return filters.showOfficial && officialClosures.length > 0 ||
         filters.showUser && userClosures.length > 0;
});
```

---

## Important Constants

From `/src/lib/types.ts`:

```typescript
// Map defaults
GUERNSEY_CENTER: [-2.5853, 49.4548];
GUERNSEY_ZOOM: 12;
GUERNSEY_BOUNDS: [
  [-2.75, 49.38],
  [-2.45, 49.52],
];

// Closure type colors
CLOSURE_TYPE_COLORS = {
  accident: "#ef4444",
  tree_down: "#84cc16",
  flooding: "#3b82f6",
  event: "#a855f7",
  roadworks: "#f97316",
  other: "#6b7280",
};

// Severity colors
SEVERITY_COLORS = {
  low: "#22c55e",
  medium: "#f59e0b",
  high: "#ef4444",
};
```

---

## Common Tasks Reference

### Adding a New Closure Type

1. Add to `ClosureType` union in `types.ts`
2. Add label to `CLOSURE_TYPE_LABELS`
3. Add color to `CLOSURE_TYPE_COLORS`
4. Add CSS variable in `app.css`
5. Update about page description
6. Update about page CSS for badge style

### Adding Offline Support to a Feature

1. Add check in `api.ts` using `checkOnline()`
2. If offline, call `enqueueSubmission()`
3. Handle `OfflineSubmissionResult` in component
4. Update service worker if new route added

### Adding a New Route

1. Create route in `src/routes/`
2. Add to `APP_ROUTES` in `service-worker.js`
3. Bump `CACHE_VERSION`

---

## Testing Checklist

Before committing changes:

- [ ] Test on mobile device/emulator (80-90% of users)
- [ ] Test offline functionality (DevTools → Network → Offline)
- [ ] Verify touch targets ≥44px
- [ ] Check IndexedDB works (no proxy errors)
- [ ] Run lint: `npm run lint`
- [ ] Run typecheck: `npm run check`
- [ ] Run tests: `npm run test`

---

## External Integrations

### Guernsey Government API (ArcGIS)

- **Base URL**: Guernsey basemapping servers
- **Layers**: Road closures, traffic signs, road network
- **Sync**: Runs via cron job, fetches into PostgreSQL
- **Code**: `/src/lib/server/arcgis.ts`

### Mapbox

- **Token**: Server-side, passed to client
- **Tiles**: Auto-cached for Guernsey (zoom 11-14)
- **Geocoding**: Location search

### Resend

- **Purpose**: Email verification, notifications
- **Setup**: Environment variable `RESEND_API_KEY`

---

## Security Notes

- Authentication via session cookies
- Password hashing with bcrypt
- Email verification required
- Content filtering on comments
- Rate limiting on API endpoints
- **Never** hardcode secrets - use env vars

---

## Documentation Files

| File                 | Purpose                           |
| -------------------- | --------------------------------- |
| `CLAUDE.md`          | Coding standards & guidelines     |
| `PROJECT_MAP.md`     | This file - architecture overview |
| `OFFLINE_TESTING.md` | Testing offline features          |
| `docs/arcgis-api/`   | Government API integration docs   |
| `docs/*_FIXES_*.md`  | Bug fix summaries                 |

---

_Last updated: Based on codebase analysis_

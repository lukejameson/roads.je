# Route Navigation Feature for roads.gg

## Overview

Implement full turn-by-turn navigation that integrates seamlessly with road closures. Users can input routes via map clicks or search boxes, and the system will automatically detect and avoid/warn about closures along the route.

## Requirements

- **Route Input**: Both map clicks AND search boxes
- **Closure Handling**: Automatically avoid closures
- **Navigation Level**: Full navigation with GPS tracking and voice announcements

## New Dependencies

```bash
npm install @turf/turf  # Geospatial calculations for closure detection
```

Note: Mapbox Directions API and Geocoding API are already available via Mapbox GL JS.

## File Structure

```
src/lib/
├── navigation/
│   ├── index.ts                    # Main exports
│   ├── types.ts                    # Navigation types
│   ├── stores.ts                   # Navigation state stores
│   ├── directions.ts               # Mapbox Directions API wrapper
│   ├── closureDetection.ts         # Detect closures along route
│   ├── gpsTracking.ts              # GPS position tracking
│   └── voiceAnnouncements.ts       # Text-to-speech for turn instructions
├── components/
│   ├── RoutePanel.svelte           # Main route planning UI
│   ├── LocationSearch.svelte       # Geocoding search input
│   ├── RouteClosureWarnings.svelte # Display closure warnings
│   ├── NavigationOverlay.svelte    # Active navigation HUD
│   └── TurnInstruction.svelte      # Current turn instruction display
```

## Types

**File:** `src/lib/navigation/types.ts`
```typescript
export interface NavigationPoint {
  lat: number;
  lng: number;
  name?: string;        // From geocoding or reverse geocoding
  isUserLocation?: boolean;
}

export interface Route {
  geometry: GeoJSON.LineString;
  distance: number;     // meters
  duration: number;     // seconds
  steps: RouteStep[];
  closureWarnings: ClosureWarning[];
}

export interface RouteStep {
  instruction: string;  // "Turn right onto High Street"
  distance: number;
  duration: number;
  maneuver: {
    type: string;       // "turn", "arrive", "depart", etc.
    modifier?: string;  // "left", "right", "straight"
    location: [number, number];
  };
}

export interface ClosureWarning {
  closure: OfficialClosure | UserClosure;
  closureType: 'official' | 'user';
  distanceFromStart: number;  // meters along route
  severity: 'blocked' | 'caution';
  affectedSteps: number[];    // indices of steps affected
}

export type NavigationState =
  | 'idle'              // No route
  | 'planning'          // User setting start/end
  | 'ready'             // Route calculated, ready to start
  | 'navigating'        // Active turn-by-turn navigation
  | 'rerouting'         // Recalculating due to deviation or closure
  | 'arrived';          // Destination reached
```

## Implementation Phases

### Phase 1: Route Planning UI (MVP)

**1.1 Navigation Types & Stores**
- Create `src/lib/navigation/types.ts` with all type definitions
- Create `src/lib/navigation/stores.ts`:
  ```typescript
  export const navigationState = writable<NavigationState>('idle');
  export const startPoint = writable<NavigationPoint | null>(null);
  export const endPoint = writable<NavigationPoint | null>(null);
  export const currentRoute = writable<Route | null>(null);
  export const currentStepIndex = writable<number>(0);
  export const userPosition = writable<GeolocationPosition | null>(null);
  ```

**1.2 Directions API Wrapper**
- Create `src/lib/navigation/directions.ts`
- Fetch route from Mapbox Directions API
- Parse response into Route type
- Support "exclude" coordinates for closures

**1.3 LocationSearch Component**
- Create `src/lib/components/LocationSearch.svelte`
- Text input with debounced geocoding (Mapbox Geocoding API)
- Dropdown with search results
- "Use current location" button
- "Pick on map" button
- Bounded to Guernsey area

**1.4 RoutePanel Component**
- Create `src/lib/components/RoutePanel.svelte`
- Two LocationSearch inputs (Start, End)
- Swap start/end button
- "Get Directions" button
- Route summary (distance, duration)
- Step-by-step directions list
- "Start Navigation" button

**1.5 MapView Integration**
- Modify `src/lib/components/MapView.svelte`
- Add route line layer (blue, 6px width)
- Add start/end markers
- Handle map click for point selection in planning mode
- Show route on map

### Phase 2: Closure Detection & Avoidance

**2.1 Closure Detection Module**
- Create `src/lib/navigation/closureDetection.ts`
- Use Turf.js to:
  - Buffer route line by ~50m
  - Check intersection with closure points
  - Calculate distance along route to each closure
  - Determine severity (blocked vs caution)

**2.2 Route with Warnings**
- Display closure warnings in RoutePanel
- Highlight affected route segments (amber dashed line)
- Offer "Avoid closures" reroute option

**2.3 Automatic Rerouting**
- Pass closure coordinates to Directions API exclude parameter
- Show comparison: original vs closure-avoiding route
- Let user choose which route

### Phase 3: GPS Tracking & Active Navigation

**3.1 GPS Tracking Module**
- Create `src/lib/navigation/gpsTracking.ts`
- `navigator.geolocation.watchPosition()` wrapper
- Update userPosition store
- Calculate distance to next turn
- Detect route deviation (>30m from route)

**3.2 NavigationOverlay Component**
- Create `src/lib/components/NavigationOverlay.svelte`
- Large turn instruction display
- Distance to next turn
- Time remaining to destination
- "End Navigation" button
- Closure warning banner

**3.3 Map Following Mode**
- Center map on user position during navigation
- Optional: Rotate map to heading direction
- Smooth position updates

### Phase 4: Voice Announcements

**4.1 Voice Module**
- Create `src/lib/navigation/voiceAnnouncements.ts`
- Use Web Speech API (`SpeechSynthesisUtterance`)
- Set language to 'en-GB' (Guernsey locale)
- Queue management to prevent overlap

**4.2 Announcement Triggers**
- Upcoming turns at 500m, 200m, 50m
- Closure warnings when approaching
- Rerouting announcements
- Arrival announcement

### Phase 5: Offline Support

**5.1 Cache Directions**
- Store calculated routes in IndexedDB
- Allow starting cached routes offline
- Show "rerouting unavailable offline" warning

**5.2 Offline Closure Detection**
- Use cached closures for detection
- Show "data may be stale" warning

### Phase 6: Polish & UX

- Large touch targets for mobile (44x44px minimum)
- Keep screen awake during navigation (Wake Lock API)
- Recent destinations list
- Swipe to dismiss panels

---

## Critical Files to Create

1. `src/lib/navigation/types.ts` - Type definitions
2. `src/lib/navigation/stores.ts` - Svelte stores
3. `src/lib/navigation/directions.ts` - Mapbox Directions wrapper
4. `src/lib/navigation/closureDetection.ts` - Turf.js intersection logic
5. `src/lib/navigation/gpsTracking.ts` - Geolocation wrapper
6. `src/lib/navigation/voiceAnnouncements.ts` - Speech synthesis
7. `src/lib/components/LocationSearch.svelte` - Geocoding search input
8. `src/lib/components/RoutePanel.svelte` - Route planning UI
9. `src/lib/components/NavigationOverlay.svelte` - Active nav HUD

## Critical Files to Modify

1. `src/lib/components/MapView.svelte` - Add route layer, nav mode
2. `src/routes/+page.svelte` - Add navigation entry point/FAB
3. `package.json` - Add @turf/turf dependency

---

## UI Design

### Route Planning Panel (slides up from bottom on mobile)
```
┌─────────────────────────────────┐
│  ← Back          Get Directions │
├─────────────────────────────────┤
│ ○ Start: [Search or tap map...] │
│   ↕ (swap button)               │
│ ● End:   [Search or tap map...] │
├─────────────────────────────────┤
│ ⚠️ 2 closures on this route     │
│   • Roadworks on High St        │
│   • Accident on Les Banques     │
│ [Avoid Closures]                │
├─────────────────────────────────┤
│ 📍 3.2 km • ~8 min              │
│                                 │
│ 1. Head north on Quay St        │
│ 2. Turn right onto High St  ⚠️  │
│ 3. Continue for 500m            │
├─────────────────────────────────┤
│ [Start Navigation]              │
└─────────────────────────────────┘
```

### Active Navigation Overlay
```
┌─────────────────────────────────┐
│    ┌──────────────────────┐     │
│    │  ↱ Turn right        │     │
│    │  onto High Street    │     │
│    │       200 m          │     │
│    └──────────────────────┘     │
│                                 │
│         [MAP - centered on      │
│          user position]         │
│                                 │
├─────────────────────────────────┤
│ ⚠️ Roadworks ahead - 1.2 km     │
├─────────────────────────────────┤
│  3.2 km     ~8 min        [X]   │
│  remaining  to arrive     End   │
└─────────────────────────────────┘
```

---

## API Endpoints

### Mapbox Directions API
```
GET https://api.mapbox.com/directions/v5/mapbox/driving/{start};{end}
  ?geometries=geojson
  &steps=true
  &voice_instructions=true
  &banner_instructions=true
  &exclude=point({closure_lng},{closure_lat})
  &access_token={MAPBOX_TOKEN}
```

### Mapbox Geocoding API
```
GET https://api.mapbox.com/geocoding/v5/mapbox.places/{query}.json
  ?bbox=-2.70,49.40,-2.48,49.50  # Guernsey bbox
  &proximity={user_lng},{user_lat}
  &limit=5
  &access_token={MAPBOX_TOKEN}
```

---

## Verification

After implementation:

1. **Route Planning**
   - Open app, tap "Directions" FAB
   - Search for "St Peter Port" as start
   - Tap map to set end point
   - Verify route displays on map with blue line
   - Verify step-by-step directions appear

2. **Closure Detection**
   - Create/find a route that passes through a closure
   - Verify warning appears in route panel
   - Tap "Avoid Closures" and verify reroute

3. **Active Navigation**
   - Tap "Start Navigation"
   - Verify map centers on current position
   - Verify turn instructions display
   - Move (or simulate) along route
   - Verify distance updates

4. **Voice**
   - Verify voice announces "In 200 meters, turn right"
   - Verify closure warnings are spoken

5. **Mobile**
   - Test on actual mobile device
   - Verify touch targets are 44x44px+
   - Verify panels slide smoothly
   - Verify works in landscape orientation

6. **Offline**
   - Calculate a route while online
   - Go offline
   - Verify can start navigation with cached route
   - Verify "rerouting unavailable" message appears

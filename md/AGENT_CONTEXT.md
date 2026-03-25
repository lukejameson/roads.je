# roads.gg - Complete Application Context for AI Agents

## Project Overview

**roads.gg** is a Progressive Web App (PWA) for tracking road closures in Guernsey, Channel Islands. It combines official government data from ArcGIS with community-submitted reports to provide real-time road closure information.

### Core Value Proposition
- **Dual Data Sources**: Official ArcGIS closures + community-submitted reports
- **Offline-First**: Full functionality without internet connection
- **Community Trust System**: Voting mechanism to verify closure accuracy
- **Mobile-Optimized**: 80-90% of users access via mobile devices
- **Real-Time Updates**: Server-Sent Events (SSE) for live data synchronization




---

## Critical Development Principles

### 1. Mobile-First (NON-NEGOTIABLE)

**This is a mobile-first application.** 80-90% of users access roads.gg on mobile devices.

**ALL changes and features MUST be designed and implemented with mobile as the primary target.** Desktop is secondary.

**Mobile Requirements:**
- Minimum 44x44px touch targets for ALL interactive elements
- Test on actual mobile devices or accurate emulators
- Use `100dvh` instead of `100vh` for full-height layouts
- Account for `safe-area-inset-*` on notched devices (iPhone X+)
- Support touch gestures (swipe-to-dismiss, etc.)
- Keep bundles small, lazy load when possible

**Responsive Approach:**
```css
/* Base styles are for mobile */
.component {
  /* Mobile styles (default) */
}

/* Desktop enhancements */
@media (min-width: 768px) {
  .component {
    /* Tablet/desktop enhancements */
  }
}
```

**Common Mobile Patterns in Codebase:**
- Filter panel: Collapses to bottom sheet on mobile
- Popups: Slide up from bottom instead of centered modal
- FAB buttons: Positioned with safe area insets
- Touch gestures: Swipe to dismiss where appropriate

### 2. Offline-First Architecture (CRITICAL)

**All new features MUST be offline-compatible.**

**Offline Module Location:**
- `/src/lib/offline/` - Core offline infrastructure
- `/src/lib/offline/index.ts` - Main exports and initialization
- `/src/lib/offline/db.ts` - IndexedDB wrapper
- `/src/lib/offline/syncQueue.ts` - Submission queue
- `/src/lib/offline/networkStatus.ts` - Online/offline detection
- `/static/service-worker.js` - Service worker with caching

**Pattern for New Features:**

1. **API Calls that Modify Data** (POST, PUT, DELETE, PATCH):
   ```typescript
   import { checkOnline, enqueueSubmission } from '$lib/offline';

   async function submitData(data) {
     if (!checkOnline()) {
       return await enqueueSubmission('api-endpoint', 'POST', data);
     }
     // Normal API call
   }
   ```

2. **Data Display Features:**
   - Cache data to IndexedDB when online
   - Load from cache when offline
   - Show "cached data" indicator for stale data

3. **Service Worker Updates:**
   - Add new routes to `APP_ROUTES` array
   - Bump `CACHE_VERSION` after changes
   - Users need to refresh twice to see updates

4. **User Feedback:**
   - Use `isOnline` store to show/hide features
   - Show toast notifications for queued operations
   - Disable features that can't work offline with clear messaging

**Current Offline Support Status:**
- View closures: ✅ (cached in IndexedDB)
- View map: ✅ (tiles auto-cached for zoom 11-14)
- Submit closure: ✅ (queued for sync)
- Vote on closures: ✅ (queued for sync)
- Comments: ✅ (post/delete/report queued, view disabled offline)
- Photo upload/deletion: ✅ (queued for sync)
- Contact form: ✅ (queued for sync)
- Admin operations: ⚠️ (warning only, no queueing)

**Common Pitfalls:**
- IndexedDB cannot clone Svelte 5 reactive proxies → Use `JSON.parse(JSON.stringify(data))`
- Effect loops with async operations → Use `untrack()` to prevent infinite loops
- Service worker caching → Bump `CACHE_VERSION` after modifications

---

## Tech Stack

### Frontend
- **Svelte 5** - UI framework with runes (`$state`, `$derived`, `$effect`)
- **SvelteKit** - Meta-framework for routing and server-side rendering
- **Mapbox GL JS** - Interactive map rendering
- **idb** - IndexedDB wrapper for offline storage
- **proj4** - Coordinate transformation (Guernsey Grid ↔ WGS84)

### Backend
- **Node.js 20+** - Runtime environment
- **PostgreSQL** - Primary database
- **Drizzle ORM** - Type-safe database queries
- **bcrypt** - Password hashing (12 rounds)
- **node-cron** - Scheduled background jobs
- **Resend** - Transactional email service
- **sharp** - Server-side image optimization

### Infrastructure
- **Vite** - Build tool and dev server
- **Vitest** - Unit testing
- **Playwright** - E2E testing
- **Docker** - Containerization with compose configs
- **Nginx** - Reverse proxy

---

## Architecture Patterns

### 1. Svelte 5 Runes
```typescript
// Reactive state
let count = $state(0);

// Computed values
let doubled = $derived(count * 2);

// Side effects
$effect(() => {
  console.log(count);
});

// Read without creating dependency
$effect(() => {
  untrack(() => console.log(count));
});
```

### 2. Offline-First API Pattern
```typescript
// From /src/lib/api.ts
export async function submitClosure(data) {
  if (!checkOnline()) {
    return await enqueueSubmission('/api/closures/user', 'POST', data);
  }

  const result = await fetchJson('/api/closures/user', {
    method: 'POST',
    body: JSON.stringify(data)
  });

  return result;
}

// In components, check for offline result
if (isOfflineResult(result)) {
  showToast('Queued for sync when online');
}
```

### 3. Real-Time Updates via SSE
- `/api/events` endpoint broadcasts refresh signals
- All clients auto-refresh on data changes
- Reconnection logic with exponential backoff
- Visibility API integration (reconnect when tab becomes active)

### 4. Coordinate Transformation
- ArcGIS data in Guernsey Grid (ESRI:102070)
- Automatic proj4 transformation to WGS84
- Transparent to API consumers

### 5. Trust Score System
- Community votes (confirm/dispute/resolved) affect credibility
- Vote deduplication: one vote per IP address OR user ID
- Admin can manually adjust scores
- Separate tracking for official vs user closures

---

## Data Models

### Core Types

**Closure Types:**
```typescript
type ClosureType = 'accident' | 'tree_down' | 'flooding' | 'event' | 'roadworks' | 'other';
type Severity = 'low' | 'medium' | 'high';
type ClosureStatus = 'active' | 'resolved' | 'hidden';
type VoteType = 'confirm' | 'dispute' | 'resolved';
```

### Main Models

**1. OfficialClosure** - ArcGIS-sourced government road closures
```typescript
{
  id: number;
  location: string;
  type: ClosureType;
  severity: Severity;
  startDate: Date;
  endDate?: Date;
  description: string;
  promoter?: string;
  workType?: string;
  tiaLevel?: string;
  busRoutesAffected?: string[];
  geometry: GeoJSON; // WGS84 coordinates
  votes: { confirm: number; dispute: number; resolved: number };
}
```

**2. UserClosure** - Community-submitted reports
```typescript
{
  id: number;
  userId?: number;
  location: string;
  type: ClosureType;
  severity: Severity;
  description: string;
  latitude: number;
  longitude: number;
  trustScore: number;
  status: ClosureStatus;
  photos: Photo[];
  votes: { confirm: number; dispute: number; resolved: number };
  createdAt: Date;
  expiresAt: Date;
}
```

**3. OfficialSign** - ArcGIS directional arrows and signs
```typescript
{
  id: number;
  type: number; // 101-118 (arrows), 201-205 (signs)
  rotation: number;
  latitude: number;
  longitude: number;
}
```

**4. Vote** - Community voting records
```typescript
{
  id: number;
  closureId: number;
  userId?: number;
  ipAddress: string;
  voteType: VoteType;
  createdAt: Date;
}
```

**5. Comment** - Discussion threads
```typescript
{
  id: number;
  closureId: number;
  closureType: 'official' | 'user';
  userId?: number;
  content: string;
  createdAt: Date;
  reports: CommentReport[];
}
```

**6. Photo** - Image attachments
```typescript
{
  id: number;
  closureId: number;
  filename: string;
  uploadedBy?: number;
  uploadedAt: Date;
}
```

### Reference Data Layers

- **busStops** - Transit stop locations (Layer 8)
- **busRoutes** - Transit route lines (Layer 15)
- **roadRestrictions** - Weight/height limits (Layer 16)
- **schoolZones** - School area polygons (Layer 12)
- **roadEmbargos** - Post-resurfacing restrictions (Layer 3)

---

## Application Structure

### Routes

**Public Pages:**
- `/` - Interactive map with closure filters
- `/about` - User documentation
- `/how-to` - User guide
- `/contact` - Contact form
- `/terms` - Terms and conditions
- `/changelog` - Version history

**Authentication:**
- `/login` - User authentication
- `/register` - Account creation with email verification
- `/forgot-password` - Password recovery
- `/reset-password` - Password reset with token
- `/verify` - Email verification
- `/account` - User profile and settings

**Closure Management:**
- `/submit` - Full closure report form
- `/submit/quick` - Quick report form
- `/submit/signup` - Quick report + account creation
- `/closure/[id]` - Closure details
- `/closure/[type]/[id]` - Closure by type

**Admin Panel:**
- `/admin` - Multi-tab administration:
  - Dashboard - Statistics overview
  - Closures - Bulk management and status updates
  - Users - Role assignment, banning
  - Photos - Media moderation
  - Moderation - Comment report review
  - Settings - Layer visibility controls

**Pre-Cached Routes** (in service worker `APP_ROUTES`):
All static routes are pre-cached on service worker install for offline access.

### API Endpoints

**Authentication:**
- `POST /api/auth/register` - Create account
- `POST /api/auth/login` - Authenticate
- `POST /api/auth/logout` - End session
- `GET /api/auth/me` - Current user
- `POST /api/auth/verify` - Verify email
- `POST /api/auth/forgot-password` - Request password reset
- `POST /api/auth/reset-password` - Complete reset

**Closures:**
- `GET /api/closures/official` - Fetch official closures
- `GET /api/closures/user` - Fetch user closures
- `POST /api/closures/user` - Submit closure (offline-aware)
- `GET /api/closures/user/[id]` - Get details
- `PATCH /api/closures/user/[id]` - Update closure
- `DELETE /api/closures/user/[id]` - Delete closure
- `POST /api/closures/user/[id]/vote` - Vote on user closure
- `POST /api/closures/official/[id]/vote` - Vote on official closure

**Photos:**
- `POST /api/photos/upload` - Upload image
- `DELETE /api/photos/[photoId]` - Delete photo
- `POST /api/closures/user/[id]/photos` - Attach photos

**Comments:**
- `GET /api/closures/[type]/[id]/comments` - Fetch comments
- `POST /api/closures/[type]/[id]/comments` - Post comment
- `DELETE /api/comments/[commentId]` - Delete comment
- `POST /api/comments/[commentId]/report` - Report comment

**Admin:**
- `GET /api/admin/closures` - List closures (paginated)
- `PATCH /api/admin/closures/[id]` - Update status/trust
- `POST /api/admin/closures/bulk` - Bulk operations
- `DELETE /api/admin/photos/[photoId]` - Delete photo
- `PATCH /api/admin/users/[userId]` - Modify user
- `POST /api/admin/reports/[reportId]` - Handle report
- `GET /api/admin/settings` - Get settings
- `POST /api/admin/settings` - Update settings
- `POST /api/admin/refresh-layers` - Force layer refresh

**Other:**
- `POST /api/contact` - Contact form (offline-aware)
- `GET /api/events` - Server-Sent Events stream
- `GET /api/layers` - Reference layer data
- `GET /api/health` - Health check

---

## Key Components

### Map Components
- **MapView.svelte** - Mapbox GL renderer with multiple layers
  - Official closures layer (line geometry)
  - User closures layer (point markers)
  - Official signs layer (arrows and signs)
  - Reference layers (bus stops/routes, restrictions, school zones, embargos)
  - Interactive selection mode for admin

- **FilterPanel.svelte** - Bottom sheet filter UI
  - Type/severity/TIA filters
  - Date range picker
  - Trust score slider
  - Mobile-optimized layout

- **ClosurePopup.svelte** - Detailed closure display
  - Type/severity badges
  - Vote buttons
  - Comment section
  - Photo viewer
  - Admin actions

### Voting Components
- **VoteButtons.svelte** - User closure voting
- **OfficialVoteButtons.svelte** - Official closure voting
- Vote counts display
- Offline support with queue

### Comment Components
- **CommentsSection.svelte** - Discussion thread
  - Comment list with sorting
  - Submission form
  - Report functionality

### Photo Components
- **PhotoUploader.svelte** - Image upload UI
  - Multiple file selection
  - Preview before submit
  - Offline support via IndexedDB

- **PhotoViewer.svelte** - Image gallery
  - Carousel navigation
  - Fullscreen view

### Admin Components
- **SelectionModeToggle.svelte** - Toggle multi-select mode
- **SelectionPanel.svelte** - Bulk operation panel
- **PostPreviewModal.svelte** - Social media post generator

### UI Components
- **WelcomeModal.svelte** - First-time user onboarding
- **MapLegend.svelte** - Symbol reference
- **OfflineIndicator.svelte** - Online/offline badge
- **OfflineToast.svelte** - Queued operation notifications
- **TrustScoreBadge.svelte** - Credibility indicator
- **Header.svelte** - Navigation and branding

### Form Components
- **QuickReportForm.svelte** - Streamlined submission
- **SubmitForm.svelte** - Full-featured closure report

---

## Database Schema

**23 PostgreSQL Tables:**

**Core Data:**
- `users` - User accounts with auth details
- `sessions` - Active sessions with expiry
- `officialClosures` - ArcGIS road closures
- `officialSigns` - ArcGIS arrows/signs
- `userClosures` - Community submissions
- `votes` - User closure votes
- `officialClosureVotes` - Official closure votes
- `photos` - Photo attachments
- `comments` - Discussion threads
- `commentReports` - Reported comments

**Reference Layers:**
- `busStops` - Transit stops (Layer 8)
- `busRoutes` - Transit routes (Layer 15)
- `roadRestrictions` - Weight/height limits (Layer 16)
- `schoolZones` - School zones (Layer 12)
- `roadEmbargos` - Post-resurfacing restrictions (Layer 3)

**System:**
- `apiCache` - Query result caching
- `savedClosures` - User "Affects Me" feature
- `savedAreas` - Notification zones
- `siteSettings` - Admin configuration

**IndexedDB Stores (Client-Side):**
- `pendingSubmissions` - Offline operation queue
- `cachedClosures` - Offline closure data
- `cachedPhotos` - Base64 photo cache
- `lastSyncTime` - Timestamp tracking

---

## Background Jobs (Cron)

**Every 15 minutes:**
- Refresh official closures from ArcGIS
- Refresh official signs from ArcGIS
- Broadcast SSE update to all clients

**Daily 3am:**
- Cleanup resolved closure photos

**Daily 4am:**
- Delete expired sessions

**Daily 5am:**
- Auto-expire old user-submitted closures

---

## Authentication System

**Architecture:**
- Session-based with 32-byte cryptographic tokens
- Password hashing: bcrypt with 12 rounds
- Session storage in PostgreSQL with auto-expiry
- Timing-safe comparison for verification codes

**Email Verification Flow:**
1. Register creates unverified account
2. 6-digit code generated (15-min expiry)
3. Email sent via Resend
4. User enters code on verify page
5. Email marked verified

**Password Recovery:**
1. User requests reset
2. Token generated (1-hour expiry)
3. Email sent with reset link
4. User sets new password

---

## Unique Features

1. **Social Media Post Generator** - Admin tool for formatted announcements
2. **Trust Score System** - Community-driven credibility
3. **Offline Sync Queue** - Complex operation handling
4. **Layer Visibility Admin** - Toggle reference data
5. **Comment Moderation** - Report and review system
6. **Bus Route Impact Tracking** - Identifies affected transit
7. **Background Tile Caching** - Automatic Mapbox tile pre-cache
8. **SSE Real-Time Updates** - Live feed without polling
9. **Multi-Source Data** - Official + community closures
10. **Coordinate Transformation** - Transparent Guernsey Grid ↔ WGS84

---

## Development Guidelines

### Code Style

**Svelte 5 Runes:**
```svelte
<script>
  // Reactive state
  let count = $state(0);

  // Computed value
  let doubled = $derived(count * 2);

  // Side effects
  $effect(() => {
    console.log('Count changed:', count);
  });
</script>
```

**API Pattern:**
```typescript
import { fetchJson } from '$lib/api';

// Type-safe requests
const data = await fetchJson<ClosureResponse>('/api/closures/user');

// Offline-aware
import { checkOnline, enqueueSubmission } from '$lib/offline';
if (!checkOnline()) {
  return await enqueueSubmission(url, method, body);
}
```

**Styling:**
- Global CSS variables in `/src/app.css`
- Component-scoped styles in `<style>` blocks
- Mobile-first: base styles for mobile, `@media (min-width: 768px)` for desktop

### Testing

**Unit Tests (Vitest):**
```bash
npm run test
```

**E2E Tests (Playwright):**
```bash
npm run test:e2e
```

**Coverage:**
- Offline sync logic
- Content filters
- Geocoding utilities
- Data hashing

### Common Patterns

**Loading Data:**
```typescript
// +page.server.ts
export async function load({ locals }) {
  const closures = await getClosures();
  return { closures };
}
```

**Form Submissions:**
```typescript
// +page.server.ts
export const actions = {
  submit: async ({ request, locals }) => {
    const data = await request.formData();
    // Process...
    return { success: true };
  }
};
```

**Protected Routes:**
```typescript
// +page.server.ts
export async function load({ locals }) {
  if (!locals.user) {
    throw redirect(302, '/login');
  }
  // ...
}
```

### Documentation Sync

**When making changes, update:**

1. **New closure type:**
   - `ClosureType` union in `/src/lib/types.ts`
   - `CLOSURE_TYPE_LABELS` and `CLOSURE_TYPE_COLORS`
   - CSS variable in `/src/app.css`
   - About page "Closure Types" section
   - About page CSS `.type-badge.new_type`

2. **New severity level:**
   - `Severity` union in `/src/lib/types.ts`
   - `SEVERITY_LABELS` and `SEVERITY_COLORS`
   - About page "Severity Levels" section

3. **New official road line type:**
   - MapView.svelte layer rendering
   - MapLegend.svelte "Official Road Line Types"
   - About page "Map Legend" section

4. **New feature:**
   - About page "How It Works" section
   - Update changelog

### Before Committing

1. **Test on mobile first** - Use device emulation or real device
2. Test offline functionality
3. Check for IndexedDB/service worker console errors
4. Verify 44x44px minimum touch targets
5. Check offline indicator badge works
6. Update documentation if changing types/features
7. Run `npm run check` for TypeScript validation

---

## Environment Variables

**Required:**
```env
DATABASE_URL=postgresql://user:pass@host:5432/db
MAPBOX_TOKEN=pk.xxxxx
ARCGIS_API_URL=https://arcgis.gov.gg/server/rest/services/...
RESEND_API_KEY=re_xxxxx
```

**Optional:**
```env
CACHE_TTL=1800  # API cache TTL in seconds (default: 30 min)
SESSION_DURATION=604800  # Session duration in seconds (default: 7 days)
EMAIL_FROM=noreply@roads.gg
VERIFICATION_URL=https://roads.gg/verify
```

---

## Development Commands

```bash
# Start dev server
npm run dev

# Build for production
npm run build

# Run tests
npm run test
npm run test:e2e

# TypeScript/Svelte validation
npm run check

# Database migrations
npm run db:generate
npm run db:push

# Code formatting
npm run format
npm run lint
```

---

## File Structure

```
roads.gg/
├── src/
│   ├── lib/
│   │   ├── api.ts              # API functions (offline-aware)
│   │   ├── types.ts            # TypeScript types and constants
│   │   ├── offline/            # Offline infrastructure
│   │   │   ├── index.ts        # Main exports
│   │   │   ├── db.ts           # IndexedDB wrapper
│   │   │   ├── syncQueue.ts    # Submission queue
│   │   │   ├── networkStatus.ts # Online/offline detection
│   │   │   └── tileCache.ts    # Map tile caching
│   │   ├── components/         # Reusable UI components
│   │   └── utils/              # Utility functions
│   ├── routes/
│   │   ├── +layout.svelte      # Root layout (offline init)
│   │   ├── +page.svelte        # Home/map page
│   │   ├── api/                # API routes
│   │   ├── submit/             # Submission pages
│   │   ├── admin/              # Admin panel
│   │   └── ...
│   └── app.css                 # Global styles
├── static/
│   ├── service-worker.js       # Service worker (cache strategies)
│   └── ...
├── db/
│   └── schema.ts               # Drizzle database schema
├── tests/                      # E2E tests
├── CLAUDE.md                   # Project guidelines (THIS IS CRITICAL)
├── AGENT_CONTEXT.md            # This file
└── package.json
```

---

## Critical Reminders

1. **Mobile-first is non-negotiable** - 80-90% of users are on mobile
2. **All features must work offline** - Use offline queue for data modifications
3. **Always use `checkOnline()` before API calls** that modify data
4. **Bump `CACHE_VERSION` after service worker changes**
5. **Use `JSON.parse(JSON.stringify(data))` before IndexedDB storage** (Svelte 5 proxies)
6. **Use `untrack()` to prevent `$effect` loops** with async operations
7. **Minimum 44x44px touch targets** for interactive elements
8. **Test on actual mobile devices** before considering a feature complete
9. **Update documentation** when adding closure types or features
10. **Read `/CLAUDE.md` for detailed project guidelines** - it overrides defaults

---

## ArcGIS Integration

**Data Source:** Guernsey Government ArcGIS Server

**Layers:**
- Layer 2: Official road closures (line geometry)
- Layer 4: Closure descriptions and metadata
- Layer 3: Road embargos
- Layer 8: Bus stops
- Layer 12: School zones
- Layer 15: Bus routes
- Layer 16: Road restrictions

**Coordinate System:**
- ArcGIS data in Guernsey Grid (ESRI:102070)
- Automatically transformed to WGS84 via proj4
- Stored in database as WGS84
- Displayed on Mapbox in WGS84

**Refresh Schedule:**
- Every 15 minutes for closures and signs
- Daily for reference layers
- Manual admin trigger available

---

## Security Considerations

1. **Password Security:**
   - bcrypt with 12 rounds
   - No password strength enforced (user choice)
   - Session tokens: 32 bytes cryptographic random

2. **Content Filtering:**
   - Harmful content detection in submissions
   - Comment moderation system
   - Photo moderation queue

3. **Rate Limiting:**
   - API endpoints have rate limits
   - Voting deduplication (IP + user ID)

4. **Email Security:**
   - Verification codes: 6 digits, 15-min expiry
   - Password reset tokens: 1-hour expiry
   - Timing-safe comparison for codes

5. **SQL Injection Prevention:**
   - Drizzle ORM parameterized queries
   - No raw SQL with user input

---

## Performance Optimizations

1. **API Caching:**
   - 30-minute cache for closure queries
   - Invalidated on data changes

2. **Map Tile Caching:**
   - Background pre-cache when idle
   - Guernsey area zoom 11-14
   - Service worker tile caching

3. **Image Optimization:**
   - Server-side sharp processing
   - Compressed for mobile bandwidth

4. **Code Splitting:**
   - SvelteKit automatic code splitting
   - Lazy loading of admin panel

5. **IndexedDB:**
   - Offline data cache
   - Photo cache with expiry

---

This document provides complete context for an AI agent to work effectively on the roads.gg codebase. The agent should prioritize mobile-first development, offline-first architecture, and always consult `/CLAUDE.md` for detailed guidelines.

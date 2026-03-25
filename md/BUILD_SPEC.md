# roads.gg - Build Spec

## What It Does

Modern community-driven road closure map for Guernsey. Displays official government roadworks (fetched from States ArcGIS API) plus user-submitted closures (accidents, trees, flooding, events). Voting system ensures data quality. Faster and more comprehensive than the official roadworks.gov.gg site.

## Stack

Fixed: SvelteKit5|TS|PostgreSQL|Drizzle|Docker|GH-Actions|Nginx
Added:

- Mapbox GL JS (map rendering, free tier 50k loads/month)
- Sharp (WebP image compression)
- node-cron (cache refresh scheduler)
  @

## Features

1. Interactive map: Display official + user-submitted road closures with color-coded severity
2. Official data sync: Fetch from ArcGIS API, cache 30min, auto-refresh
3. User submissions: Anonymous or logged-in users can report closures with location, type, description, photos
4. Voting system: Confirm/Dispute/Mark Resolved buttons on user submissions
5. Trust scoring: Anonymous starts at 1, logged-in at 5, votes adjust score, hide if <0
6. Photo uploads: Max 3 WebP images per submission, stored on VPS, auto-delete 7 days after resolved
7. User accounts: Optional email/password auth, tracks reputation (not displayed)
8. Mobile responsive: Works on phones/tablets
9. Filter controls: Toggle official/user closures, filter by type/severity/date range
10. Closure details: Click marker/line for popup with full info

## Data Model

Table: official_closures

- id(uuid, pk), fid(int, unique), s_date(timestamp), e_date(timestamp), status(varchar), type(varchar), location(varchar), promoter(varchar), work_type(varchar), authority(varchar), tia(varchar), timing(varchar), description(text), geometry(jsonb), fetched_at(timestamp), updated_at(timestamp)
- Relations: None (read-only cache from API)
- Indexes: s_date, e_date, status, fetched_at

Table: user_closures

- id(uuid, pk), user_id(uuid, nullable, fk:users), location_name(varchar), latitude(decimal), longitude(decimal), geometry(jsonb, nullable), type(enum: accident|tree_down|flooding|event|roadworks|other), severity(enum: low|medium|high), description(text), start_time(timestamp), end_time(timestamp, nullable), trust_score(int, default:1), status(enum: active|resolved|hidden), created_at(timestamp), updated_at(timestamp), resolved_at(timestamp, nullable)
- Relations: belongs to user (optional), has many votes, has many photos
- Indexes: status, trust_score, created_at, latitude+longitude

Table: users

- id(uuid, pk), email(varchar, unique), password_hash(varchar), reputation_score(int, default:0), created_at(timestamp), last_login(timestamp)
- Relations: has many user_closures, has many votes
- Indexes: email

Table: votes

- id(uuid, pk), user_closure_id(uuid, fk:user_closures), user_id(uuid, nullable, fk:users), vote_type(enum: confirm|dispute|resolved), ip_address(varchar), created_at(timestamp)
- Relations: belongs to user_closure, belongs to user (optional)
- Indexes: user_closure_id, ip_address+user_closure_id (unique), user_id+user_closure_id (unique)

Table: photos

- id(uuid, pk), user_closure_id(uuid, fk:user_closures), filename(varchar), filepath(varchar), filesize(int), uploaded_at(timestamp)
- Relations: belongs to user_closure
- Indexes: user_closure_id

Table: api_cache

- id(uuid, pk), cache_key(varchar, unique), data(jsonb), expires_at(timestamp), created_at(timestamp)
- Relations: None
- Indexes: cache_key, expires_at

## API Endpoints

POST /api/auth/register - Create account, req, {email, password}
POST /api/auth/login - Login, req, {email, password}, returns session cookie
POST /api/auth/logout - Logout, req, destroys session
GET /api/auth/me - Get current user, opt, returns user info or null

GET /api/closures/official - Get official closures, none, query params: status, dateFrom, dateTo
GET /api/closures/user - Get user-submitted closures, none, query params: status, minScore
GET /api/closures/user/:id - Get single user closure, none
POST /api/closures/user - Submit closure, opt, {location_name, lat, lng, type, severity, description, start_time, end_time}
POST /api/closures/user/:id/vote - Vote on closure, opt, {vote_type: confirm|dispute|resolved}
DELETE /api/closures/user/:id - Delete own closure, req, owner or admin only

POST /api/photos/upload - Upload photo, req, multipart/form-data, returns {id, url}
POST /api/closures/user/:id/photos - Attach photos to closure, req, {photo_ids[]}

GET /api/admin/closures - List all closures for moderation, req, admin only
PATCH /api/admin/closures/:id - Update closure status, req, admin only

## Pages & Routes

/ - Home page with map, public, full-screen map with filters sidebar
/submit - Submit closure form, public, shows map picker + form
/closure/:id - View closure details, public, shows on map with info panel
/login - Login page, public
/register - Register page, public
/account - User account settings, auth req, shows stats and submissions
/admin - Admin dashboard, auth req (admin), moderation interface

## Key Components

MapView: Main interactive map, props: {closures, center, zoom, onMarkerClick}
ClosureMarker: Map marker for closure, props: {closure, type: official|user, onClick}
ClosureLine: Polyline for road closure, props: {geometry, color, onClick}
ClosurePopup: Info popup on marker click, props: {closure, onVote, onResolve}
FilterPanel: Sidebar filters, props: {filters, onChange}
SubmitForm: Closure submission form, props: {onSubmit}
MapPicker: Click map to select location, props: {onLocationSelect}
PhotoUploader: Multi-photo upload with preview, props: {maxFiles: 3, onUpload}
VoteButtons: Confirm/Dispute/Resolve buttons, props: {closureId, currentVote, onVote}
TrustScoreBadge: Visual trust score indicator, props: {score}

## Auth Strategy

Type: session-based with httpOnly cookies
Roles: user (default), admin (manually set in DB)
Flow: Register/login creates session, stored in postgres sessions table, 30-day expiry, logout destroys session
Passwords: bcrypt hashed, rounds: 12

## External Integrations

ArcGIS REST API: Fetch official roadworks data

- Endpoint: https://roadworks.gov.gg/arcgis/rest/services/GSW/MapServer/2/query
- Auth: None (public API)
- Operations: Query layer 2 (RoadWorks) with date filters, convert coords to WGS84 with outSR=4326
- Caching: Store in api_cache table, 30min TTL, refresh via cron job every 30min

Mapbox GL JS: Map rendering and interaction

- API key: Required (free tier)
- Operations: Display base map, add GeoJSON layers for closures, handle user interactions
- Custom styling: Color-code by severity/type

## Environment Variables

DATABASE_URL: PostgreSQL connection string (postgres://user:pass@host:5432/roadsgg)
SESSION_SECRET: Random string for session signing (min 32 chars)
MAPBOX_PUBLIC_KEY: Mapbox public API key
MAPBOX_SECRET_KEY: Mapbox secret key (server-side only)
ADMIN_EMAIL: Initial admin user email
ADMIN_PASSWORD: Initial admin password (hashed on first run)
PHOTO_STORAGE_PATH: /app/storage/photos
PHOTO_MAX_SIZE_MB: 5
ARCGIS_API_URL: https://roadworks.gov.gg/arcgis/rest/services/GSW/MapServer
CACHE_TTL_MINUTES: 30

## Docker Setup

Dev:

- postgres:16-alpine (port 5432)
- redis:7-alpine (port 6379, optional for future sessions)
- app dev server (port 5173)

Prod:

- Multi-stage build: node:20-alpine build, node:20-alpine runtime
- postgres:16-alpine (internal network)
- nginx:alpine (port 80/443, reverse proxy)
- docker-compose with volumes for photos and postgres data

## VPS Deployment

Server: Linux (Ubuntu 22.04 or Debian 12), Docker + Docker Compose installed
Process:

1. Clone repo to VPS
2. Copy .env.production and set all variables
3. Run docker-compose up -d
4. Nginx handles SSL termination and proxies to SvelteKit
5. Photos stored in Docker volume mounted to /app/storage

CI/CD:

- GitHub Actions on push to main
- Build Docker image, push to registry or deploy directly via SSH
- Run migrations, restart containers
- Health check endpoint: GET /api/health

SSL: Let's Encrypt via certbot in nginx container, auto-renewal
Proxy: Nginx config: proxy_pass to SvelteKit on port 3000, serve /storage/photos as static files

## Special Notes

Coordinate Conversion: ArcGIS returns EPSG:102070 by default. Always add outSR=4326 to queries for WGS84 lat/lng.

Photo Cleanup: Cron job runs daily at 3am, deletes photos where parent closure is resolved AND resolved_at > 7 days ago.

Trust Score Logic:

- Anonymous submission: score = 1
- Logged-in submission: score = 5
- Each "confirm" vote: +1
- Each "dispute" vote: -1
- Each "resolved" vote: if >= 3 resolved votes, mark closure as resolved
- If score < 0: set status = 'hidden', don't display on map

Vote Restrictions: One vote per closure per user (if logged in) or per IP (if anonymous). Can change vote type.

API Rate Limiting: Implement basic rate limiting on submission endpoints (10 req/min per IP for anonymous, 30 req/min for logged-in users).

Official Data Attribution: Display "Official data: States of Guernsey" on map footer.

Pagination: ArcGIS maxRecordCount is 2000. If exceededTransferLimit=true, make multiple requests with resultOffset parameter (0, 2000, 4000...) until all records fetched.

Geometry Handling: Official closures have polyline geometry (paths array). User submissions are point-based (lat/lng). Display lines for official, markers for user submissions.

Initial Admin Setup: On first run, create admin user from ADMIN_EMAIL/ADMIN_PASSWORD env vars if no users exist.

Mobile UX: Map takes full screen, filters collapse to bottom sheet on mobile, submission form is multi-step wizard on small screens.

Future Enhancements (not MVP): User reputation display, email notifications, route planning, historical data view, public API for third-party apps.

---

_Spec complete. Claude Code has everything needed to build roads.gg._

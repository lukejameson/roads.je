# Cache Versioning Guide

## Overview

As of Jan 20, 2026, we use **independent versioning** for different cache types. This means you can invalidate HTML pages without deleting map tiles, API caches, or photos.

## Cache Types and Versions

Located in `/static/service-worker.js`:

```javascript
const CACHE_VERSIONS = {
  static: 'v10',  // JS, CSS, icons
  api: 'v10',     // API responses
  photos: 'v8',   // User photos
  tiles: 'v8',    // Map tiles
  pages: 'v10'    // HTML pages
};
```

## When to Bump Each Cache

### `pages` - HTML Pages

**Bump when**:
- Fixing bugs in page logic (e.g., the verify loop bug)
- Major UI/UX changes
- Form submission fixes
- Navigation changes

**Don't bump for**:
- CSS-only changes (bump `static` instead)
- Backend-only changes

**Current**: v10 (Jan 20, 2026 - verify loop fix)

---

### `static` - JavaScript, CSS, Icons

**Bump when**:
- Deploying new JavaScript code
- CSS changes that affect layout/functionality
- Icon updates
- Asset file changes

**Don't bump for**:
- HTML content changes (bump `pages` instead)

**Current**: v10

---

### `api` - API Response Cache

**Bump when**:
- API endpoint contract changes
- Request/response format changes
- Breaking changes in API behavior

**Don't bump for**:
- Backend logic changes that don't affect response shape
- Database changes (if API stays the same)

**Current**: v10

---

### `tiles` - Map Tiles

**Bump when**:
- Changing Mapbox style (e.g., streets-v12 → streets-v13)
- Switching tile providers
- Changing tile URL format
- Adjusting map zoom levels

**Don't bump for**:
- Page fixes
- Code updates
- API changes
- Anything that doesn't affect map rendering

**Current**: v8 (unchanged since tile caching added)

**WARNING**: Bumping this forces all users to re-download ~13-20 tiles (~325KB). Only do this when absolutely necessary!

---

### `photos` - User Photo Cache

**Bump when**:
- Photo URL format changes
- CDN migration
- Image optimization changes that require re-download

**Don't bump for**:
- New photos being added
- Photo deletions
- Most changes

**Current**: v8

---

## How to Bump Versions

### Example: Fixing a Page Bug

1. Fix the bug in `/src/routes/your-page/+page.svelte`
2. Edit `/static/service-worker.js`:
   ```javascript
   const CACHE_VERSIONS = {
     static: 'v10',
     api: 'v10',
     photos: 'v8',
     tiles: 'v8',    // ← NOT bumped
     pages: 'v11'    // ← ONLY bump pages
   };
   ```
3. Deploy

**Result**: Users get the fixed page, but keep their map tiles! 🎉

---

### Example: Updating Map Style

1. Change map style in code (e.g., to streets-v13)
2. Edit `/static/service-worker.js`:
   ```javascript
   const CACHE_VERSIONS = {
     static: 'v11',  // Bump for JS code changes
     api: 'v10',
     photos: 'v8',
     tiles: 'v9',    // ← Bump tiles for new style
     pages: 'v11'
   };
   ```
3. Update `/src/lib/offline/tileCache.ts`:
   ```javascript
   function getTileCacheName(): string {
     return 'roads-tiles-v9'; // ← Match service worker
   }
   ```
4. Deploy

**Result**: Users re-download tiles with new style.

---

### Example: API Contract Change

1. Change API response format
2. Edit `/static/service-worker.js`:
   ```javascript
   const CACHE_VERSIONS = {
     static: 'v11',
     api: 'v11',     // ← Bump API cache
     photos: 'v8',
     tiles: 'v8',
     pages: 'v11'
   };
   ```
3. Deploy

**Result**: Old API responses are invalidated, tiles stay cached.

---

## Quick Reference Table

| Change Type | Bump These | Leave These |
|-------------|-----------|-------------|
| Page bug fix | `pages`, `static` | `tiles`, `photos`, maybe `api` |
| CSS update | `static` | `pages`, `tiles`, `photos`, `api` |
| API change | `api`, `static` | `tiles`, `photos`, maybe `pages` |
| Map style | `tiles`, `static` | `pages`, `photos`, `api` |
| Photo format | `photos` | `tiles`, `pages`, `api`, `static` |
| Major release | All | None |

---

## Special Cases

### "Nuclear Option" - Bump Everything

If you're unsure or making major breaking changes:

```javascript
const CACHE_VERSIONS = {
  static: 'v11',
  api: 'v11',
  photos: 'v11',
  tiles: 'v11',  // Users re-download all tiles
  pages: 'v11'
};
```

**Use sparingly** - wastes bandwidth and API quota.

---

### Critical Security Fix

If you need to force immediate invalidation:

1. Bump affected cache versions
2. Consider also bumping unaffected ones for consistency
3. Use the "critical update" prompt (see SERVICE_WORKER_GUIDE.md)

---

### Tile Cache Sync

The tile cache name is defined in TWO places:

1. `/static/service-worker.js` - `CACHE_VERSIONS.tiles`
2. `/src/lib/offline/tileCache.ts` - `getTileCacheName()`

**These MUST match!** If they don't:
- Service worker uses one cache
- Offline module uses a different cache
- Tiles won't work offline

---

## Migration from Old System

**Before (Jan 20, 2026)**:
```javascript
const CACHE_VERSION = 'v9';  // Single version for everything
```

**After (Jan 20, 2026)**:
```javascript
const CACHE_VERSIONS = {     // Independent versions
  static: 'v10',
  api: 'v10',
  photos: 'v8',
  tiles: 'v8',
  pages: 'v10'
};
```

**What changed**:
- Old cached tiles (`roads-tiles-v9`) stay cached
- Pages/static updated to v10
- Future page fixes won't delete tiles

---

## Monitoring

### Check Cache Sizes

Run in browser console:

```javascript
caches.keys().then(async (keys) => {
  for (const key of keys) {
    const cache = await caches.open(key);
    const requests = await cache.keys();
    console.log(key, '→', requests.length, 'items');
  }
});
```

Expected output:
```
roads-static-v10 → ~20 items
roads-api-v10 → varies
roads-photos-v8 → varies
roads-tiles-v8 → 0-20 items (if user opted in)
roads-pages-v10 → ~15 items
```

### Verify Tile Cache Matches

```javascript
// Should be 'roads-tiles-v8'
caches.keys().then(keys => {
  console.log('Tile caches:', keys.filter(k => k.includes('tiles')));
});
```

---

## Checklist: Before Deploying

- [ ] Identified which caches are affected by my changes
- [ ] Bumped only the necessary cache versions
- [ ] Added comment explaining why each version was bumped
- [ ] If bumped `tiles`, updated `tileCache.ts` to match
- [ ] Tested locally that service worker installs correctly
- [ ] Considered impact on users (bandwidth, API quota)

---

## Example Scenarios

### Scenario 1: Fixed verify page bug

```javascript
// ✅ CORRECT
const CACHE_VERSIONS = {
  static: 'v10',  // Code changed
  api: 'v10',
  photos: 'v8',
  tiles: 'v8',    // NOT bumped - no map changes
  pages: 'v10'    // Bug was in page
};
```

### Scenario 2: Changed to OpenFreeMap tiles

```javascript
// ✅ CORRECT
const CACHE_VERSIONS = {
  static: 'v11',  // Code changed to use new provider
  api: 'v10',
  photos: 'v8',
  tiles: 'v9',    // NEW tile provider - different URLs
  pages: 'v10'
};

// Also update tileCache.ts:
function getTileCacheName() {
  return 'roads-tiles-v9';  // ← Match!
}
```

### Scenario 3: CSS-only styling update

```javascript
// ✅ CORRECT
const CACHE_VERSIONS = {
  static: 'v11',  // CSS is in static cache
  api: 'v10',
  photos: 'v8',
  tiles: 'v8',    // NOT bumped
  pages: 'v10'    // NOT bumped - no HTML changes
};
```

### Scenario 4: Someone bumps everything unnecessarily

```javascript
// ❌ WASTEFUL (unless truly needed)
const CACHE_VERSIONS = {
  static: 'v11',
  api: 'v11',
  photos: 'v11',
  tiles: 'v11',  // ← Unnecessary - forces tile re-download
  pages: 'v11'
};
```

**Why bad**: Users lose all their offline maps for no reason.

---

## FAQ

**Q: Do I always bump `static` and `pages` together?**
A: Usually yes, because page changes often involve JS/CSS. But CSS-only changes can skip `pages`.

**Q: What if I'm not sure which to bump?**
A: Err on the side of bumping more. Worst case is users download a few KB extra. Best case is you avoid serving stale content.

**Q: Can I bump just one version?**
A: Yes! That's the whole point. Fix a page bug? Bump only `pages` and `static`.

**Q: How often should I bump `tiles`?**
A: Almost never. Only when changing map providers or styles. We've only bumped it once (v8).

**Q: What if `tileCache.ts` and `service-worker.js` don't match?**
A: Offline maps break. Users download to one cache, app looks in another. Keep them in sync!

---

**Created**: January 20, 2026
**Last Updated**: January 20, 2026
**Next Review**: After next cache version bump

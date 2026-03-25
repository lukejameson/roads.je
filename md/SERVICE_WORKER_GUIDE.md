# Service Worker Cache Management Guide

## Overview

This app uses a service worker to cache pages, API responses, photos, and map tiles for offline functionality. Understanding when and how to invalidate the cache is **critical** to ensure users get bug fixes and updates.

## The Jan 2026 Incident

**What happened**: A user got stuck in an infinite loop making 25K requests to `/api/auth/verify` over 30 minutes.

**Root cause**:
1. Jan 16: Fixed a bug in `verify/+page.svelte` that caused infinite API loop
2. Deployed fix but **didn't bump `CACHE_VERSION`**
3. Jan 19-20: User with old cached page continued hitting the API in a loop
4. Service worker kept serving the old buggy page from cache

**Lesson**: Always bump `CACHE_VERSION` when fixing critical bugs in cached pages.

---

## When to Bump CACHE_VERSION

### 🔴 ALWAYS Bump (Critical)

Bump `CACHE_VERSION` in these situations:

1. **Bug fixes in ANY cached page**
   - Especially infinite loops, API request bugs, or logic errors
   - Example: The verify page infinite loop bug

2. **Changes to UI/UX that affect functionality**
   - Form submission logic
   - Navigation changes
   - State management fixes

3. **Security fixes**
   - XSS patches
   - CSRF fixes
   - Authentication/authorization changes

4. **API endpoint changes**
   - Changed request/response format
   - New required parameters
   - Removed fields

5. **Critical data display bugs**
   - Incorrect information shown to users
   - Data corruption issues
   - Calculation errors

### 🟡 SHOULD Bump (Important)

Consider bumping for:

1. **Major feature additions**
   - New pages or major UI overhauls
   - Significant functionality changes

2. **Performance improvements**
   - Code splitting changes
   - Bundle size reductions

3. **Dependency updates**
   - Major framework updates (SvelteKit, etc.)
   - Breaking changes in libraries

### 🟢 OPTIONAL Bump (Nice-to-have)

You can skip bumping for:

1. **Minor UI tweaks**
   - Color changes
   - Spacing adjustments
   - Typo fixes in static text

2. **Backend-only changes**
   - Database schema changes (if API contracts unchanged)
   - Server-side logic that doesn't affect cache

3. **CSS-only changes**
   - Styling updates
   - Responsive design tweaks

**Note**: CSS is cached, so even "optional" visual changes may require a bump if you want users to see them immediately.

---

## How to Bump Cache Versions

**IMPORTANT**: As of Jan 20, 2026, we use **independent cache versioning**. This means you can bump page cache without invalidating map tiles.

See `CACHE_VERSION_GUIDE.md` for detailed instructions on which caches to bump.

### Step 1: Identify Which Caches to Bump

- **Page bug fix**: Bump `pages` and `static`
- **CSS change**: Bump `static` only
- **API change**: Bump `api` and `static`
- **Map style change**: Bump `tiles` and `static`

### Step 2: Update the Versions

Edit `/static/service-worker.js`:

```javascript
const CACHE_VERSIONS = {
  static: 'v11',  // ← Bump for code changes
  api: 'v10',
  photos: 'v8',
  tiles: 'v8',    // ← DON'T bump unless map changes
  pages: 'v11'    // ← Bump for page fixes
};
```

### Step 3: Add Comments

Always document WHY you bumped each version:

```javascript
const CACHE_VERSIONS = {
  static: 'v11',  // Updated form validation logic
  api: 'v10',
  photos: 'v8',
  tiles: 'v8',
  pages: 'v11'    // Fixed verify page infinite loop (Jan 20, 2026)
};
```

### Step 3: Test Locally

1. Open your app in incognito/private browsing
2. Open DevTools → Application → Service Workers
3. Check "Update on reload"
4. Reload the page
5. Verify new service worker is installed

### Step 4: Deploy

Deploy as normal. Users will:
1. Load the page with old service worker
2. Browser detects new service worker in background
3. See "Update Available" prompt
4. Click "Update Now" to reload with new version

---

## User Update Flow

With the new update notification system (added Jan 20, 2026):

1. **User visits site** → Old service worker serves cached content
2. **Background check** → Browser checks for new service worker every 60s
3. **Update detected** → "Update Available" banner appears at bottom
4. **User clicks "Update Now"** → Page reloads with new version
5. **User clicks "Later"** → Old version continues, prompt dismissed

### Important Notes

- Users can dismiss the update and continue using the old version
- Update check happens every 60 seconds automatically
- Closing and reopening the browser triggers update check
- Hard refresh (Cmd+Shift+R / Ctrl+Shift+F5) bypasses service worker

---

## Cache Strategy Reference

Different content types use different caching strategies:

| Content Type | Strategy | Cache Name | When to Invalidate |
|-------------|----------|------------|-------------------|
| HTML Pages | network-first | `roads-pages-vX` | Bug fixes, UI changes |
| Static Assets (JS/CSS) | cache-first | `roads-static-vX` | Always with version bump |
| API Responses | stale-while-revalidate | `roads-api-vX` | API contract changes |
| Photos | cache-first | `roads-photos-vX` | Rarely needed |
| Map Tiles | cache-first | `roads-tiles-vX` | Map style changes |

**Key Point**: Bumping `CACHE_VERSION` invalidates ALL caches, not just one type.

---

## Debugging Cache Issues

### Check Current Service Worker

```javascript
// In browser console:
navigator.serviceWorker.getRegistration().then(reg => {
  console.log('Active:', reg.active?.scriptURL);
  console.log('Waiting:', reg.waiting?.scriptURL);
  console.log('Installing:', reg.installing?.scriptURL);
});
```

### Force Update

```javascript
// In browser console:
navigator.serviceWorker.getRegistration().then(reg => {
  reg.update();
});
```

### Clear All Caches

```javascript
// In browser console:
caches.keys().then(names => {
  names.forEach(name => caches.delete(name));
});
```

### Unregister Service Worker

```javascript
// In browser console (nuclear option):
navigator.serviceWorker.getRegistration().then(reg => {
  reg.unregister();
  location.reload();
});
```

---

## Testing Cache Updates

### Manual Test

1. **Deploy version v10**
2. Visit site, verify v10 is active
3. **Make a change** (add console.log to a page)
4. **Bump to v11**
5. **Deploy v11**
6. **Visit site again** → Should see "Update Available" prompt
7. Click "Update Now" → Should reload with console.log visible

### Automated Test (TODO)

Consider adding E2E test:
```javascript
test('service worker updates notify user', async ({ page }) => {
  // Visit with v10
  await page.goto('/');

  // Deploy v11 (mock)
  await mockServiceWorkerUpdate();

  // Wait 60s for update check
  await page.waitForTimeout(61000);

  // Verify update prompt appears
  await expect(page.locator('.update-prompt')).toBeVisible();
});
```

---

## Mobile App Considerations

### PWA Users

Users who "Add to Home Screen" may experience:
- Longer delay before seeing updates (only update when they open the app)
- May not see update prompt if they close app quickly
- Consider push notifications for critical updates

### iOS Specific

- iOS service workers have limitations
- May need to fully close and reopen Safari
- "Add to Home Screen" apps are separate browser instances

### Android Specific

- Better service worker support than iOS
- PWA updates more reliably
- Chrome handles updates well

---

## Emergency: Force All Users to Update

If you deploy a critical security fix or breaking bug:

### Option 1: Version Check Endpoint (Recommended)

Add a version check to your app:

```typescript
// src/routes/+layout.svelte
const APP_VERSION = 'v11';

onMount(async () => {
  const response = await fetch('/api/version');
  const { version } = await response.json();

  if (version !== APP_VERSION) {
    // Force reload without cache
    location.reload();
  }
});
```

### Option 2: Aggressive Update Prompt

```typescript
// Don't allow dismissing critical updates
let criticalUpdate = true;

{#if showUpdatePrompt && criticalUpdate}
  <div class="update-prompt">
    <strong>Critical Security Update</strong>
    <p>This update is required to continue using roads.gg</p>
    <button onclick={applyUpdate}>Update Now</button>
    <!-- No "Later" button -->
  </div>
{/if}
```

### Option 3: Cloudflare Cache Purge

In Cloudflare dashboard:
1. Go to Caching → Configuration
2. Click "Purge Everything"
3. This clears Cloudflare's edge cache (not browser cache)

---

## Best Practices

### ✅ DO

- Bump version when fixing bugs in cached pages
- Add descriptive comments about why you bumped
- Test service worker updates locally before deploying
- Monitor for "cache poisoning" issues after deployment
- Keep a changelog of version bumps

### ❌ DON'T

- Forget to bump after fixing critical bugs
- Bump version for every tiny change (causes unnecessary downloads)
- Remove old version number from comments
- Deploy without testing service worker locally
- Assume users will hard-refresh

---

## Version History

| Version | Date | Reason |
|---------|------|--------|
| v1 | - | Initial PWA setup |
| v2 | - | Offline mode launch |
| v3 | - | Photo caching |
| v4 | - | API cache improvements |
| v5 | - | SSE streaming support |
| v6 | - | Map tile pre-caching |
| v7 | - | Reference layers support |
| v8 | - | Tile cache optimization |
| v9 | - | Unknown |
| v10 | Jan 20, 2026 | Fixed verify page infinite loop |

---

## Monitoring & Alerts

### Set Up Alerts For:

1. **High API request volume** from single IP (potential cache loop)
2. **Service worker errors** in browser error tracking
3. **Failed update notifications** if users report old bugs

### Metrics to Track:

- Service worker install success rate
- Cache hit/miss ratio
- Average time users run old versions
- Update prompt acceptance rate

---

## Checklist: Deploying Critical Bug Fix

- [ ] Fix the bug in code
- [ ] Bump `CACHE_VERSION` in `/static/service-worker.js`
- [ ] Add comment explaining why version bumped
- [ ] Test service worker update locally
- [ ] Deploy to production
- [ ] Monitor for users reporting old bug (indicates they haven't updated)
- [ ] Consider sending email/notification about critical update
- [ ] Document in VERSION_HISTORY table above

---

## FAQ

**Q: Why don't users just get the latest version automatically?**
A: Service workers are designed to work offline. They aggressively cache content. This is a feature, not a bug, but it means we need to manage cache invalidation carefully.

**Q: Can I force update all users immediately?**
A: Not reliably. You can show an urgent update prompt, but ultimately users control when they reload. For critical security issues, consider the "Emergency" strategies above.

**Q: How long do users stay on old versions?**
A: Depends on usage. Active daily users update within 24 hours. Infrequent users may stay on old versions for weeks.

**Q: What if I forget to bump the version?**
A: Users will continue to see the old version until you bump it and they reload. This is exactly what happened in the Jan 2026 incident.

**Q: Should I bump for typo fixes?**
A: If the typo is in a cached page and is confusing/incorrect, yes. If it's minor and cosmetic, you can wait until the next necessary version bump.

---

**Last Updated**: January 20, 2026
**Next Review**: After next critical bug fix or Q1 2026

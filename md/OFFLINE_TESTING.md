# Offline Functionality Testing Guide

## Test Setup

### Browser DevTools Method
1. Open Chrome/Firefox DevTools (F12)
2. Go to Network tab
3. Find "Throttling" dropdown (usually says "No throttling")
4. Select "Offline" mode

### Airplane Mode Method
- Enable airplane mode on your device (mobile testing)

## Test Scenarios

### 1. Visual Indicators Test

**Test: Header Badge Appears When Offline**
- [ ] Start online - badge should NOT be visible in header
- [ ] Go offline (DevTools or airplane mode)
- [ ] Badge appears in header with red dot + "Offline" text (desktop)
- [ ] Badge appears as just red dot on mobile
- [ ] Hover over badge shows tooltip with status

**Expected:**
- Desktop: Small pill with red dot + "Offline" in nav bar
- Mobile: Red dot next to hamburger menu

---

### 2. Offline Submission Test

**Test: Submit Report While Offline**
- [ ] Go to `/submit` or `/submit/quick`
- [ ] Go offline (DevTools Network > Offline)
- [ ] Fill out the form and submit
- [ ] Should see "Report Saved" success page
- [ ] Message says "Report saved offline. It will be submitted when you reconnect."
- [ ] Badge in header now shows orange dot + "1 pending"
- [ ] Toast notification appears saying "You are offline"

**Expected:**
- Form submission succeeds
- Data saved to IndexedDB
- Pending count increases
- Badge changes to orange (pending state)

---

### 3. Auto-Sync When Reconnecting

**Test: Pending Items Sync Automatically**
- [ ] Submit 1-2 reports while offline (see Test 2)
- [ ] Badge shows orange dot + "2 pending" (or however many submitted)
- [ ] Go back online (DevTools Network > No throttling)
- [ ] Toast notification: "Back online"
- [ ] Badge changes to blue pulsing dot + "Syncing..."
- [ ] Wait a few seconds
- [ ] Toast notification: "All items synced"
- [ ] Badge disappears from header
- [ ] Check `/` map - submitted reports should appear

**Expected:**
- Automatic sync on reconnect
- Visual feedback through badge states
- Items successfully submitted to server
- Badge disappears when no pending items

---

### 4. Cached Data Display

**Test: View Cached Closures While Offline**
- [ ] Start online and visit `/` (home page)
- [ ] Map shows current closures
- [ ] Go offline
- [ ] Refresh the page
- [ ] Should see "Viewing cached data" banner at top
- [ ] Map still shows previously loaded closures
- [ ] Badge shows "Offline" in header

**Expected:**
- Data persists from IndexedDB
- Banner indicates using cached data
- Map remains functional

---

### 5. Toast Notifications

**Test: Connection Change Notifications**
- [ ] Start online
- [ ] Go offline - toast appears: "You are offline"
- [ ] Auto-dismisses after 3 seconds
- [ ] Go back online - toast appears: "Back online"
- [ ] If had pending items - toast appears: "All items synced"

**Expected:**
- Toast notifications for all state changes
- Appropriate colors (red for offline, green for online, blue for synced)

---

### 6. Service Worker Caching

**Test: Assets Load While Offline**
- [ ] Visit site while online
- [ ] Go offline
- [ ] Navigate to different pages (`/about`, `/submit`, etc.)
- [ ] Pages should load (HTML, CSS, JS cached)
- [ ] Images and static assets should display
- [ ] Map tiles may show for previously viewed areas

**Expected:**
- Core app functionality works offline
- Static assets load from cache
- Service worker serves cached resources

---

### 7. Mobile Specific Tests

**Test: Mobile UI**
- [ ] Resize browser to mobile width (<768px) OR test on mobile device
- [ ] Go offline
- [ ] Badge appears as colored dot next to hamburger menu (not in middle)
- [ ] Tap/click dot to see tooltip with status
- [ ] Submit a report while offline
- [ ] Badge updates to show pending count (tooltip only, no text on mobile)

**Expected:**
- Compact mobile UI
- Badge doesn't overlap other controls
- Tooltip provides full information

---

### 8. Edge Cases

**Test: Multiple Offline Submissions**
- [ ] Go offline
- [ ] Submit 5+ reports
- [ ] Badge shows "5 pending"
- [ ] Go online
- [ ] All 5 should sync successfully
- [ ] Badge clears after all sync

**Test: Failed Sync (Rate Limiting)**
- [ ] Submit many reports while offline (10+)
- [ ] Go online
- [ ] Some may fail due to rate limiting
- [ ] Badge should still show accurate pending count
- [ ] Failed items remain in queue for retry

**Test: Page Refresh While Offline**
- [ ] Go offline
- [ ] Submit report (queued)
- [ ] Refresh the page
- [ ] Badge should still show pending count
- [ ] Pending items persist in IndexedDB

**Expected:**
- Queue persists across page refreshes
- Failed items retry properly
- Accurate pending counts

---

## Console Testing

Open browser console and check for:

### Successful Operations
```javascript
// Should see these logs:
"Service Worker registered: http://localhost:5173/"
// When caching data:
// No errors about "Proxy object could not be cloned"
```

### Checking IndexedDB
1. Open DevTools > Application tab > IndexedDB
2. Expand "roads-gg-offline"
3. Should see stores: `closures`, `pendingSubmissions`, `photos`, `metadata`
4. Check `pendingSubmissions` - should show queued items when offline

### Checking Stores (Console)
```javascript
// Check if stores are reactive
window.$stores = await import('$lib/offline');
console.log('Online:', $stores.isOnline);
console.log('Pending:', $stores.pendingCount);
```

---

## Cleanup After Testing

- [ ] Clear IndexedDB: DevTools > Application > IndexedDB > Right-click "roads-gg-offline" > Delete
- [ ] Clear Service Worker cache: Application > Service Workers > Unregister
- [ ] Hard refresh: Ctrl+Shift+R / Cmd+Shift+R

---

## Known Issues / Limitations

1. **Background Sync**: Only works in Chrome/Edge. Safari falls back to manual sync on reconnect.
2. **Photo Uploads**: Large photos queued while offline may take time to upload when reconnecting.
3. **Voting**: Disabled while offline (shows message to user).
4. **Comments**: Disabled while offline (shows message to user).

---

## Success Criteria

✅ All scenarios pass
✅ No console errors
✅ Badge states accurate
✅ Data persists correctly
✅ Auto-sync works reliably
✅ UI responsive and clear

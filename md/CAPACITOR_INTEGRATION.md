# CapacitorJS Integration Guide

## Overview

This document outlines the approach for adding CapacitorJS to roads.gg for iOS and Android native apps.

## Architecture Decision: Keep Backend and Frontend Together

**TL;DR: You do NOT need to split the backend from the frontend.**

### Current Architecture

- **34 SvelteKit API routes** in `/src/routes/api/` handling:
  - Auth (login, register, logout, password reset, verification)
  - Closures (official and user-submitted)
  - Photos (upload, attach, delete)
  - Comments (create, delete, report)
  - Voting (user and official closures)
  - Admin operations
  - Contact form
- **Frontend API layer** in `/src/lib/api.ts` that calls these routes
- **Offline-first architecture** with IndexedDB caching and queue system

### Recommended Approach

Keep the monolithic SvelteKit app and have the Capacitor app call the deployed API endpoints via full URLs.

**This is the standard pattern for SvelteKit + Capacitor:**

1. Deploy SvelteKit app to production web server (e.g., roads.gg)
2. Capacitor apps (iOS/Android) call the deployed API endpoints
3. Detect runtime environment and adjust API URLs accordingly
4. Share all code: UI components, business logic, offline support

## Implementation Plan

### 1. Platform Detection Utility

Create `/src/lib/utils/platform.ts`:

```typescript
import { Capacitor } from '@capacitor/core';

/**
 * Check if running in a native iOS/Android app
 */
export const isNative = (): boolean => {
  return Capacitor.isNativePlatform();
};

/**
 * Get the appropriate API base URL for the current platform
 * - Web: relative URLs (e.g., "/api/auth/login")
 * - Native: full URLs (e.g., "https://roads.gg/api/auth/login")
 */
export const getApiBaseUrl = (): string => {
  if (isNative()) {
    // Production URL - update this if using staging/dev environments
    return import.meta.env.VITE_API_BASE_URL || 'https://roads.gg';
  }
  return ''; // Relative URLs for web
};

/**
 * Get the platform name
 */
export const getPlatform = (): 'web' | 'ios' | 'android' => {
  if (!isNative()) return 'web';
  return Capacitor.getPlatform() as 'ios' | 'android';
};
```

### 2. Update API Layer

Modify `/src/lib/api.ts` to use platform detection:

```typescript
import { getApiBaseUrl, isNative } from '$lib/utils/platform';

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const fullUrl = `${baseUrl}${url}`;

  const response = await fetch(fullUrl, {
    ...options,
    credentials: isNative() ? 'include' : 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers
    }
  });

  const data = await response.json();

  if (!response.ok) {
    throw new ApiError(data.error || data.message || 'Request failed', response.status);
  }

  return data;
}
```

### 3. Authentication Strategy

#### Current Implementation
- Uses HTTP-only cookies for session management
- Cookies set by SvelteKit server routes

#### Challenges with Native Apps
- HTTP-only cookies work but are less reliable in WebView contexts
- Cross-origin requests require CORS configuration
- Cookie persistence can be inconsistent

#### Recommended Solutions

**Option A: Token-Based Auth (Recommended)**

1. Add JWT token generation to auth endpoints
2. Store tokens in Capacitor SecureStorage or Preferences
3. Include token in Authorization header for API requests
4. Maintain cookie-based auth for web

```typescript
// Example token storage
import { Preferences } from '@capacitor/preferences';

export async function saveAuthToken(token: string) {
  await Preferences.set({ key: 'auth_token', value: token });
}

export async function getAuthToken(): Promise<string | null> {
  const { value } = await Preferences.get({ key: 'auth_token' });
  return value;
}

// Update fetchJson to include token
const token = isNative() ? await getAuthToken() : null;
if (token) {
  options.headers['Authorization'] = `Bearer ${token}`;
}
```

**Option B: Capacitor HTTP Plugin**

Use `@capacitor/http` plugin which handles cookies better in native contexts:

```typescript
import { CapacitorHttp } from '@capacitor/core';
import { isNative } from '$lib/utils/platform';

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  if (isNative()) {
    // Use Capacitor HTTP for native
    const response = await CapacitorHttp.request({
      url: `${getApiBaseUrl()}${url}`,
      method: options?.method || 'GET',
      headers: { 'Content-Type': 'application/json', ...options?.headers },
      data: options?.body ? JSON.parse(options.body as string) : undefined
    });

    if (response.status >= 400) {
      throw new ApiError(response.data.error || 'Request failed', response.status);
    }

    return response.data;
  } else {
    // Use standard fetch for web
    // ... existing fetch implementation
  }
}
```

### 4. Environment Variables

Add to `.env`:

```bash
# API base URL for native apps
VITE_API_BASE_URL=https://roads.gg

# For development/staging
# VITE_API_BASE_URL=https://staging.roads.gg
```

Update `vite.config.ts` to pass env vars:

```typescript
export default defineConfig({
  // ... existing config
  define: {
    'import.meta.env.VITE_API_BASE_URL': JSON.stringify(process.env.VITE_API_BASE_URL)
  }
});
```

## Capacitor-Specific Adaptations

### 1. Map Tiles Caching

**Current:** Uses Cache API via service worker

**Native:** Service workers don't run in native apps

**Solution:** Use Capacitor Filesystem API for tile caching

```typescript
import { Filesystem, Directory } from '@capacitor/filesystem';
import { isNative } from '$lib/utils/platform';

export async function cacheTile(url: string, blob: Blob): Promise<void> {
  if (isNative()) {
    // Use Filesystem API
    const base64 = await blobToBase64(blob);
    const fileName = url.replace(/[^a-z0-9]/gi, '_');
    await Filesystem.writeFile({
      path: `tiles/${fileName}`,
      data: base64,
      directory: Directory.Cache
    });
  } else {
    // Use Cache API
    const cache = await caches.open('map-tiles');
    await cache.put(url, new Response(blob));
  }
}

export async function getCachedTile(url: string): Promise<Blob | null> {
  if (isNative()) {
    try {
      const fileName = url.replace(/[^a-z0-9]/gi, '_');
      const { data } = await Filesystem.readFile({
        path: `tiles/${fileName}`,
        directory: Directory.Cache
      });
      return base64ToBlob(data);
    } catch {
      return null;
    }
  } else {
    const cache = await caches.open('map-tiles');
    const response = await cache.match(url);
    return response ? await response.blob() : null;
  }
}
```

### 2. Photo Uploads

**Current:** Uses standard `<input type="file">` and FormData

**Native:** Should use Camera API for better UX

```typescript
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { isNative } from '$lib/utils/platform';

export async function selectPhoto(): Promise<File> {
  if (isNative()) {
    const photo = await Camera.getPhoto({
      quality: 90,
      allowEditing: false,
      resultType: CameraResultType.DataUrl,
      source: CameraSource.Prompt // Shows camera or gallery
    });

    // Convert to File object
    const response = await fetch(photo.dataUrl!);
    const blob = await response.blob();
    return new File([blob], 'photo.jpg', { type: 'image/jpeg' });
  } else {
    // Use standard file input
    return await promptFileInput();
  }
}
```

### 3. Offline Storage

**Good news:** IndexedDB works in Capacitor with no changes needed.

Your existing offline module (`/src/lib/offline/`) should work as-is:
- `db.ts` - IndexedDB operations
- `syncQueue.ts` - Submission queue
- `networkStatus.ts` - Online/offline detection

**Note:** Network status detection works better in native:

```typescript
import { Network } from '@capacitor/network';
import { isNative } from '$lib/utils/platform';

export async function checkNetworkStatus(): Promise<boolean> {
  if (isNative()) {
    const status = await Network.getStatus();
    return status.connected;
  } else {
    return navigator.onLine;
  }
}

// Listen to network changes
export function listenToNetworkChanges(callback: (isOnline: boolean) => void) {
  if (isNative()) {
    Network.addListener('networkStatusChange', status => {
      callback(status.connected);
    });
  } else {
    window.addEventListener('online', () => callback(true));
    window.addEventListener('offline', () => callback(false));
  }
}
```

### 4. Safe Area Insets

**Already handled!** Your mobile-first CSS uses safe area insets:

```css
bottom: calc(7rem + env(safe-area-inset-bottom));
```

This works automatically in Capacitor.

### 5. Push Notifications (Future)

When you add notifications:

```typescript
import { PushNotifications } from '@capacitor/push-notifications';

// Request permission and register
await PushNotifications.requestPermissions();
await PushNotifications.register();

// Handle notification received
PushNotifications.addListener('pushNotificationReceived', (notification) => {
  console.log('Notification received:', notification);
});
```

## Server-Side Changes

### CORS Configuration

Add CORS headers to allow native apps to call your API.

Update your SvelteKit hooks (`src/hooks.server.ts`):

```typescript
export const handle = async ({ event, resolve }) => {
  // Allow Capacitor apps to call API
  if (event.request.headers.get('origin')?.includes('capacitor://')) {
    const response = await resolve(event);
    response.headers.set('Access-Control-Allow-Origin', event.request.headers.get('origin') || '*');
    response.headers.set('Access-Control-Allow-Credentials', 'true');
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    return response;
  }

  return resolve(event);
};
```

## Capacitor Setup

### 1. Install Capacitor

```bash
npm install @capacitor/core @capacitor/cli
npx cap init
```

### 2. Add Platforms

```bash
npm install @capacitor/ios @capacitor/android
npx cap add ios
npx cap add android
```

### 3. Install Required Plugins

```bash
npm install @capacitor/camera
npm install @capacitor/filesystem
npm install @capacitor/network
npm install @capacitor/preferences
npm install @capacitor/push-notifications
npm install @capacitor/splash-screen
npm install @capacitor/status-bar
```

### 4. Configure capacitor.config.ts

```typescript
import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'gg.roads.app',
  appName: 'roads.gg',
  webDir: 'build',
  server: {
    androidScheme: 'https',
    iosScheme: 'https',
    // For development, point to your local server
    // url: 'http://192.168.1.100:5173',
    // cleartext: true
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: '#1a1a1a',
      showSpinner: false
    },
    StatusBar: {
      style: 'dark'
    }
  }
};

export default config;
```

### 5. Build and Sync

```bash
# Build SvelteKit app
npm run build

# Copy web assets to native projects
npx cap sync

# Open in Xcode (iOS)
npx cap open ios

# Open in Android Studio (Android)
npx cap open android
```

## Development Workflow

### Web Development
```bash
npm run dev
# Visit http://localhost:5173
```

### Native Development

**Option 1: Use production API**
```bash
# Build and sync
npm run build && npx cap sync

# Open native IDE
npx cap open ios
npx cap open android
```

**Option 2: Use local dev server**

1. Update `capacitor.config.ts`:
```typescript
server: {
  url: 'http://192.168.1.100:5173', // Your local IP
  cleartext: true
}
```

2. Run dev server and open native IDE:
```bash
npm run dev
npx cap open ios
```

**Note:** You'll need to handle the backend API calls pointing to production while the frontend assets load from local dev server.

## Testing Checklist

- [ ] Authentication works in native apps
- [ ] All API endpoints accessible from native
- [ ] Offline mode works (IndexedDB, queue system)
- [ ] Map tiles load and cache properly
- [ ] Photo uploads work via camera/gallery
- [ ] Network status detection accurate
- [ ] Safe area insets respected
- [ ] Deep linking works (if implemented)
- [ ] Push notifications work (when implemented)
- [ ] App doesn't crash on low memory
- [ ] Works on both iOS and Android

## Benefits of This Approach

1. **Single Codebase**: One SvelteKit app serves web, iOS, and Android
2. **Shared Logic**: Offline support, business logic, and UI all reused
3. **Easier Deployment**: Deploy once, works everywhere
4. **Consistent UX**: Same experience across platforms
5. **Faster Development**: No need to sync two separate codebases
6. **Your Offline Architecture**: Already perfect for native apps

## When to Split Backend/Frontend

You'd only need to split if:

1. You need native-specific backend logic
2. You want a separate admin dashboard with its own backend
3. Your SvelteKit app becomes too large to maintain
4. You need different API versions for different clients
5. You want to use a different backend framework

For roads.gg, keeping them together is simpler and more maintainable.

## Next Steps

1. Set up Capacitor and add iOS/Android platforms
2. Create platform detection utility
3. Update API layer to use full URLs in native
4. Decide on authentication strategy (tokens vs. cookies)
5. Test offline functionality in native apps
6. Adapt map tile caching for Filesystem API
7. Integrate Camera API for photo uploads
8. Configure CORS for native apps
9. Build and test on real devices
10. Submit to App Store and Google Play

## Additional Resources

- [Capacitor Documentation](https://capacitorjs.com/docs)
- [SvelteKit + Capacitor Guide](https://capacitorjs.com/docs/getting-started/with-ionic)
- [Capacitor Plugins](https://capacitorjs.com/docs/plugins)
- [iOS App Store Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- [Google Play Guidelines](https://play.google.com/about/developer-content-policy/)

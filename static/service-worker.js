// Independent cache versions for different resource types
// This allows invalidating pages/API without deleting map tiles
const CACHE_VERSIONS = {
  static: "v13", // JS, CSS, icons - bump when code changes
  api: "v15", // API responses - bump when API contracts change
  photos: "v10", // User photos - kept at v9 to preserve cache
  tiles: "v9", // Map tiles - kept at v8 to preserve existing cached tiles (prod has v8!)
  pages: "v13", // HTML pages - bump for bug fixes (Jan 20, 2026: removed aggressive update check)
};

// Cache names for different resource types
const CACHE_NAMES = {
  static: `roads-static-${CACHE_VERSIONS.static}`,
  api: `roads-api-${CACHE_VERSIONS.api}`,
  photos: `roads-photos-${CACHE_VERSIONS.photos}`,
  tiles: `roads-tiles-${CACHE_VERSIONS.tiles}`,
  pages: `roads-pages-${CACHE_VERSIONS.pages}`,
};

// Static assets to pre-cache (icons, manifest)
const STATIC_ASSETS = [
  "/favicon.png",
  "/icons/icon-32.png",
  "/icons/icon-64.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
  "/manifest.webmanifest",
];

// App routes to pre-cache for offline access
// Note: Dynamic routes like /closure/[id] are cached on visit
const APP_ROUTES = [
  "/",
  "/about",
  "/account",
  "/changelog",
  "/contact",
  "/forgot-password",
  "/how-to",
  "/login",
  "/register",
  "/reset-password",
  "/submit",
  "/submit/quick",
  "/submit/signup",
  "/terms",
  "/verify",
];

// OpenFreeMap tile URL patterns
const OPENFREEMAP_TILE_PATTERN = /tiles\.openfreemap\.org/;
const OPENFREEMAP_SPRITE_PATTERN = /tiles\.openfreemap\.org.*sprite/;
const OPENFREEMAP_GLYPH_PATTERN = /tiles\.openfreemap\.org.*glyphs/;

// Install event - cache static assets and app routes
self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all([
      // Cache static assets (icons, manifest)
      caches.open(CACHE_NAMES.static).then((cache) => {
        return cache.addAll(STATIC_ASSETS);
      }),
      // Cache app routes for offline navigation
      caches.open(CACHE_NAMES.pages).then((cache) => {
        // Use individual fetches so one failure doesn't block others
        return Promise.allSettled(
          APP_ROUTES.map((route) =>
            fetch(route)
              .then((response) => {
                if (response.ok) {
                  return cache.put(route, response);
                }
              })
              .catch(() => {
                // Ignore failures - route will be cached on first visit
                console.log("Failed to pre-cache route:", route);
              }),
          ),
        );
      }),
    ]),
  );
  // Don't call skipWaiting() here - wait for user to click "Update Now"
  // skipWaiting() is called via message handler when user approves update
});

// Activate event - clean up old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => {
            // Delete caches that don't match current version
            return !Object.values(CACHE_NAMES).includes(name);
          })
          .map((name) => caches.delete(name)),
      );
    }),
  );
  self.clients.claim();
});

// Determine cache strategy based on request
function getCacheStrategy(request) {
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== "GET") {
    return { strategy: "network-only" };
  }

  // Skip SSE/EventSource connections
  if (url.pathname === "/api/events") {
    return { strategy: "network-only" };
  }

  // API requests - stale-while-revalidate
  if (url.pathname.startsWith("/api/")) {
    return { strategy: "stale-while-revalidate", cacheName: CACHE_NAMES.api };
  }

  // Photo requests - cache-first with network fallback
  if (url.pathname.startsWith("/photos/") || url.pathname.includes("/photo")) {
    return { strategy: "cache-first", cacheName: CACHE_NAMES.photos };
  }

  // OpenFreeMap tiles - cache-first (tiles rarely change)
  if (
    OPENFREEMAP_TILE_PATTERN.test(url.href) ||
    OPENFREEMAP_SPRITE_PATTERN.test(url.href) ||
    OPENFREEMAP_GLYPH_PATTERN.test(url.href)
  ) {
    console.log("[SW] Tile request:", url.href);
    return { strategy: "cache-first", cacheName: CACHE_NAMES.tiles };
  }

  // Static assets (JS, CSS, images) - cache-first
  if (url.pathname.match(/\.(js|css|png|jpg|jpeg|gif|svg|ico|woff|woff2)$/)) {
    return { strategy: "cache-first", cacheName: CACHE_NAMES.static };
  }

  // HTML pages - network-first
  if (request.mode === "navigate" || url.pathname.endsWith(".html")) {
    return { strategy: "network-first", cacheName: CACHE_NAMES.pages };
  }

  // Default to network-first
  return { strategy: "network-first", cacheName: CACHE_NAMES.pages };
}

// Cache-first strategy: Try cache first, fall back to network
async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) {
    console.log("[SW] Cache hit:", request.url);
    return cached;
  }

  try {
    console.log("[SW] Fetching:", request.url);
    const response = await fetch(request);
    if (response.ok) {
      console.log("[SW] Caching:", request.url);
      const cache = await caches.open(cacheName);
      await cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    console.log("[SW] Fetch failed:", request.url, error);
    // Return cached version if network fails (even if stale)
    const staleCache = await caches.match(request);
    if (staleCache) {
      return staleCache;
    }
    throw error;
  }
}

// Network-first strategy: Try network first, fall back to cache
async function networkFirst(request, cacheName) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await caches.match(request);
    if (cached) {
      return cached;
    }

    // If navigating and no cache, return cached home page
    if (request.mode === "navigate") {
      const homePage = await caches.match("/");
      if (homePage) {
        return homePage;
      }
    }

    throw error;
  }
}

// Stale-while-revalidate: Return cache immediately, update in background
async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);

  // Fetch in background regardless of cache hit
  const fetchPromise = fetch(request)
    .then((response) => {
      if (response.ok) {
        // Clone before caching to avoid consuming the body
        cache.put(request, response.clone()).catch(() => {
          // Ignore cache put errors (e.g., quota exceeded)
        });
      }
      return response;
    })
    .catch((error) => {
      console.log("Fetch failed for:", request.url, error);
      return null;
    });

  // Return cached response immediately if available
  if (cached) {
    // Still update cache in background
    fetchPromise.catch(() => {});
    return cached;
  }

  // Wait for network if no cache
  const response = await fetchPromise;
  if (response) {
    return response;
  }

  // Network failed and no cache - return an offline JSON response for API requests
  const url = new URL(request.url);
  if (url.pathname.startsWith("/api/")) {
    return new Response(
      JSON.stringify({ error: "You are offline", offline: true }),
      {
        status: 503,
        statusText: "Service Unavailable",
        headers: { "Content-Type": "application/json" },
      },
    );
  }

  // For non-API requests, throw to trigger fallback
  throw new Error("No cached response and network failed");
}

// Fetch event handler
self.addEventListener("fetch", (event) => {
  const { strategy, cacheName } = getCacheStrategy(event.request);

  if (strategy === "network-only") {
    return; // Let browser handle it
  }

  // Skip cross-origin requests (except for map tiles)
  const url = new URL(event.request.url);
  const isSameOrigin = url.origin === self.location.origin;
  const isMapTile =
    url.hostname.includes("mapbox.com") ||
    url.hostname.includes("openfreemap.org");

  if (!isSameOrigin && !isMapTile) {
    return;
  }

  event.respondWith(
    (async () => {
      try {
        let response;
        switch (strategy) {
          case "cache-first":
            response = await cacheFirst(event.request, cacheName);
            break;
          case "network-first":
            response = await networkFirst(event.request, cacheName);
            break;
          case "stale-while-revalidate":
            response = await staleWhileRevalidate(event.request, cacheName);
            break;
          default:
            response = await fetch(event.request);
        }

        // Safety check - ensure we never return null/undefined
        if (!response) {
          throw new Error("Strategy returned null response");
        }

        return response;
      } catch (error) {
        console.log("Service worker fetch error:", error);

        // Final fallback - try any cache
        const anyCache = await caches.match(event.request);
        if (anyCache) {
          return anyCache;
        }

        // For navigation, return home page
        if (event.request.mode === "navigate") {
          const homePage = await caches.match("/");
          if (homePage) {
            return homePage;
          }
        }

        // Return offline response - JSON for API, text for others
        const url = new URL(event.request.url);
        if (url.pathname.startsWith("/api/")) {
          return new Response(
            JSON.stringify({ error: "You are offline", offline: true }),
            {
              status: 503,
              statusText: "Service Unavailable",
              headers: { "Content-Type": "application/json" },
            },
          );
        }

        return new Response("Offline", {
          status: 503,
          statusText: "Service Unavailable",
          headers: { "Content-Type": "text/plain" },
        });
      }
    })(),
  );
});

// Background sync for pending submissions
self.addEventListener("sync", (event) => {
  if (event.tag === "sync-submissions") {
    event.waitUntil(processPendingSubmissions());
  }
});

// Process pending submissions from IndexedDB
async function processPendingSubmissions() {
  // Open IndexedDB
  const db = await openDatabase();
  if (!db) return;

  const tx = db.transaction("pendingSubmissions", "readonly");
  const store = tx.objectStore("pendingSubmissions");
  const submissions = await getAllFromStore(store);

  for (const submission of submissions) {
    try {
      await processSubmission(submission);
      // Remove from queue on success
      const deleteTx = db.transaction("pendingSubmissions", "readwrite");
      const deleteStore = deleteTx.objectStore("pendingSubmissions");
      deleteStore.delete(submission.id);
    } catch (error) {
      console.error("Failed to process submission:", error);
    }
  }

  db.close();

  // Notify clients that sync is complete
  const clients = await self.clients.matchAll();
  for (const client of clients) {
    client.postMessage({ type: "sync-complete" });
  }
}

// Open IndexedDB
function openDatabase() {
  return new Promise((resolve) => {
    const request = indexedDB.open("roads-gg-offline", 1);
    request.onerror = () => resolve(null);
    request.onsuccess = () => resolve(request.result);
  });
}

// Get all records from object store
function getAllFromStore(store) {
  return new Promise((resolve) => {
    const request = store.getAll();
    request.onerror = () => resolve([]);
    request.onsuccess = () => resolve(request.result || []);
  });
}

// Process a single submission
async function processSubmission(submission) {
  switch (submission.type) {
    case "closure":
      return submitClosure(submission.payload);
    case "vote":
      return submitVote(submission.payload);
    case "photo":
      return uploadPhoto(submission.payload);
    case "comment":
      return submitComment(submission.payload);
    case "comment_delete":
      return deleteComment(submission.payload);
    case "comment_report":
      return reportComment(submission.payload);
    case "photo_delete":
      return deletePhoto(submission.payload);
    case "contact":
      return submitContact(submission.payload);
    default:
      throw new Error(`Unknown submission type: ${submission.type}`);
  }
}

// Submit closure to server
async function submitClosure(payload) {
  const response = await fetch("/api/closures/user", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error("Submission failed");
  }
}

// Submit vote to server
async function submitVote(payload) {
  const response = await fetch(`/api/closures/user/${payload.closureId}/vote`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ vote_type: payload.voteType }),
  });

  if (!response.ok) {
    throw new Error("Vote failed");
  }
}

// Upload photo to server
async function uploadPhoto(payload) {
  const { fileData, fileName, fileType } = payload;

  // Convert base64 back to blob
  const byteCharacters = atob(fileData);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNumbers);
  const blob = new Blob([byteArray], { type: fileType });

  const formData = new FormData();
  formData.append("file", blob, fileName);

  const response = await fetch("/api/photos/upload", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    throw new Error("Upload failed");
  }
}

// Submit comment to server
async function submitComment(payload) {
  const { closureType, closureId, content } = payload;

  const response = await fetch(
    `/api/closures/${closureType}/${closureId}/comments`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    },
  );

  if (!response.ok) {
    throw new Error("Comment submission failed");
  }
}

// Delete comment from server
async function deleteComment(payload) {
  const { commentId } = payload;

  const response = await fetch(`/api/comments/${commentId}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    throw new Error("Comment deletion failed");
  }
}

// Report comment to server
async function reportComment(payload) {
  const { commentId } = payload;

  const response = await fetch(`/api/comments/${commentId}/report`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  });

  if (!response.ok) {
    throw new Error("Comment report failed");
  }
}

// Delete photo from server
async function deletePhoto(payload) {
  const { photoId } = payload;

  const response = await fetch(`/api/photos/${photoId}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    throw new Error("Photo deletion failed");
  }
}

// Submit contact form to server
async function submitContact(payload) {
  const response = await fetch("/api/contact", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error("Contact submission failed");
  }
}

// Listen for messages from clients
self.addEventListener("message", (event) => {
  // Validate message structure
  if (!event.data || typeof event.data !== "object") {
    console.warn("Service worker received invalid message:", event.data);
    return;
  }

  const { type } = event.data;

  // Validate message type
  if (typeof type !== "string") {
    console.warn(
      "Service worker received message without valid type:",
      event.data,
    );
    return;
  }

  // Handle known message types
  try {
    switch (type) {
      case "SKIP_WAITING":
        console.log("Service worker skipping waiting phase");
        self.skipWaiting();
        break;
      default:
        console.warn("Service worker received unknown message type:", type);
    }
  } catch (error) {
    console.error("Service worker error handling message:", error);
  }
});

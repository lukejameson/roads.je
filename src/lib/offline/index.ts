// Main exports for offline module
export { getDB, closeDB, getLastSyncTime, setLastSyncTime } from "./db";
export type {
  OfflineClosureRecord,
  PendingSubmission,
  CachedPhoto,
} from "./db";

export {
  isOnline,
  lastSyncTime,
  pendingCount,
  syncInProgress,
  failedSubmissions,
  initNetworkStatus,
  setOnReconnectCallback,
  updateLastSyncTime,
  formatLastSync,
  checkOnline,
  getPendingCount,
  addFailedSubmission,
  clearFailedSubmission,
  clearAllFailedSubmissions,
  navigateOfflineSafe,
} from "./networkStatus";
export type { FailedSubmission } from "./networkStatus";

export {
  cacheClosures,
  getCachedClosures,
  getAllCachedClosures,
  updateCachedClosure,
  removeCachedClosure,
  clearClosureCache,
  getClosureCacheStats,
} from "./closureCache";

export {
  enqueueSubmission,
  getPendingSubmissions,
  getPendingSubmission,
  removeSubmission,
  processQueue,
  initPendingCount,
  clearPendingSubmissions,
} from "./syncQueue";
export type { SyncResult } from "./syncQueue";

export {
  cachePhoto,
  getCachedPhoto,
  isPhotoCached,
  getPhotoUrl,
  fetchAndCachePhoto,
  removeCachedPhoto,
  cleanupExpiredPhotos,
  getPhotoCacheStats,
  clearPhotoCache,
  preloadClosurePhotos,
} from "./photoCache";

export {
  calculateTileCount,
  precacheJerseyTiles,
  getCachedTileCount,
  clearCachedTiles,
  estimateCacheSize,
} from "./tileCache";

export { checkAndSyncRoadData, forceResync } from "./roadDataSync";
export type { SyncResult as RoadDataSyncResult } from "./roadDataSync";

import {
  initNetworkStatus,
  setOnReconnectCallback,
  updateLastSyncTime,
  checkOnline,
} from "./networkStatus";
import {
  initPendingCount,
  processQueue,
  getPendingSubmissions,
} from "./syncQueue";
import { cleanupExpiredPhotos } from "./photoCache";
import {
  precacheJerseyTiles,
  getCachedTileCount,
  calculateTileCount,
} from "./tileCache";
import { checkAndSyncRoadData } from "./roadDataSync";
import { invalidateAll } from "$app/navigation";
import { dev } from "$app/environment";

// Initialize the offline module
export async function initOffline(): Promise<() => void> {
  // Initialize pending count
  await initPendingCount();

  // Set up reconnect handler
  setOnReconnectCallback(async () => {
    // Process pending submissions
    await processQueue();

    // Check for road data updates
    console.log("🔄 Reconnect sync: Checking for road data updates...");
    await checkAndSyncRoadData((percent, message) => {
      if (percent === 0 || percent === 100) {
        console.log(`🔄 Reconnect sync: ${message}`);
      }
    })
      .then((result) => {
        if (result.success) {
          console.log(
            `✅ Reconnect sync complete: ${result.roadsCount} roads, ${result.postcodesCount} postcodes`,
          );
        }
      })
      .catch(console.error);

    // Refresh data from server
    await invalidateAll();

    // Update sync time
    await updateLastSyncTime();
  });

  // Initialize network status listeners
  const cleanup = initNetworkStatus();

  // Clean up expired photos periodically
  const photoCleanupInterval = setInterval(
    () => {
      cleanupExpiredPhotos().catch(console.error);
    },
    60 * 60 * 1000,
  ); // Every hour

  // Initial cleanup
  cleanupExpiredPhotos().catch(console.error);

  // Automatic retry for pending submissions when online
  // This catches cases where the reconnect callback didn't fully process
  const retryInterval = setInterval(async () => {
    if (checkOnline()) {
      const pending = await getPendingSubmissions();
      if (pending.length > 0) {
        if (dev)
          console.log(
            `[Offline] Auto-retrying ${pending.length} pending submission(s)...`,
          );
        await processQueue();
      }
    }
  }, 30 * 1000); // Every 30 seconds

  // Check for road data updates on app load (if online)
  if (checkOnline()) {
    console.log("🔄 Auto-sync: Checking for road data updates...");
    checkAndSyncRoadData((percent, message) => {
      if (percent === 0 || percent === 100) {
        console.log(`🔄 Auto-sync: ${message}`);
      }
    })
      .then((result) => {
        if (result.success) {
          console.log(
            `✅ Auto-sync complete: ${result.roadsCount} roads, ${result.postcodesCount} postcodes`,
          );
        } else {
          console.error("❌ Auto-sync failed:", result.message, result.errors);
        }
      })
      .catch((error) => {
        console.error("❌ Auto-sync error:", error);
      });
  }

  // Return cleanup function
  return () => {
    cleanup();
    clearInterval(photoCleanupInterval);
    clearInterval(retryInterval);
  };
}

// Start background tile pre-caching for Jersey
// This runs in the background when the user is idle and online
let tilePrecachingStarted = false;

export async function startTilePrecaching(): Promise<void> {
  // Only run once per session
  if (tilePrecachingStarted) return;
  tilePrecachingStarted = true;

  // Check if we're online
  if (!checkOnline()) return;

  // Check if tiles are already cached (more than 80% cached = skip)
  const totalTiles = calculateTileCount(11, 14);
  const cachedTiles = await getCachedTileCount();

  if (cachedTiles >= totalTiles * 0.8) {
    if (dev)
      console.log("Map tiles already cached:", cachedTiles, "/", totalTiles);
    return;
  }

  // Use requestIdleCallback if available, otherwise setTimeout
  const scheduleWhenIdle = (callback: () => void) => {
    if ("requestIdleCallback" in window) {
      (window as Window).requestIdleCallback(callback, { timeout: 10000 });
    } else {
      setTimeout(callback, 5000);
    }
  };

  // Start pre-caching when browser is idle
  scheduleWhenIdle(async () => {
    if (dev)
      console.log("Starting background tile pre-caching for Jersey...");

    try {
      const result = await precacheJerseyTiles(
        11, // min zoom
        14, // max zoom
        (progress, total) => {
          // Log progress every 20 tiles
          if (dev && progress % 20 === 0) {
            console.log(`Tile caching progress: ${progress}/${total}`);
          }
        },
      );

      if (dev) console.log("Tile pre-caching complete:", result);
    } catch (error) {
      console.error("Tile pre-caching failed:", error);
    }
  });
}

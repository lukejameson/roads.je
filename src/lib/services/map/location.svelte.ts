import maplibregl from "maplibre-gl";

/**
 * Detect if device is iOS
 */
function isIOS(): boolean {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent);
}

/**
 * Detect if device is Android
 */
function isAndroid(): boolean {
  return /Android/i.test(navigator.userAgent);
}

/**
 * Create a simple location service for showing user position on map
 * Separate from compass/orientation tracking
 */
export function createLocationService(
  map: maplibregl.Map,
  onLocationError: (error: string) => void,
) {
  // Reactive state
  let enabled = $state(false);
  let trackingLocation = $state(false);
  let permissionDenied = $state(false);
  let error = $state<string | null>(null);

  // Track marker internally
  let userLocationMarker: maplibregl.Marker | null = null;

  // Track watchPosition ID for continuous tracking
  let watchId: number | null = null;

  // Position smoothing to reduce GPS jitter
  let smoothedPosition: { lng: number; lat: number } | null = null;
  const SMOOTHING_FACTOR = 0.3; // Lower = smoother but more lag, higher = more responsive

  /**
   * Create or get the user location marker
   */
  function createMarker(lng: number, lat: number): maplibregl.Marker {
    console.log("[Location Marker] Creating/updating marker at:", lng, lat);

    if (!userLocationMarker) {
      // Create minimal marker for testing
      const el = document.createElement("div");
      el.style.width = "20px";
      el.style.height = "20px";
      el.style.borderRadius = "50%";
      el.style.backgroundColor = "#2563eb";
      el.style.border = "3px solid white";
      el.style.boxShadow =
        "0 0 0 3px rgba(37, 99, 235, 0.3), 0 2px 8px rgba(0,0,0,0.4)";

      userLocationMarker = new maplibregl.Marker({
        element: el,
        anchor: "center",
      })
        .setLngLat([lng, lat])
        .addTo(map);

      console.log("[Location Marker] Marker created");
    } else {
      userLocationMarker.setLngLat([lng, lat]);
      console.log("[Location Marker] Marker position updated");
    }

    return userLocationMarker;
  }

  /**
   * Smooth GPS coordinates using exponential smoothing to reduce jitter
   */
  function smoothPosition(
    lng: number,
    lat: number,
  ): { lng: number; lat: number } {
    console.log("[Location Marker] Raw GPS position:", lng, lat);

    if (!smoothedPosition) {
      // First position - no smoothing needed
      smoothedPosition = { lng, lat };
      console.log("[Location Marker] First position (no smoothing):", lng, lat);
      return { lng, lat };
    }

    // Exponential smoothing (lerp)
    // new = old + factor * (new - old)
    smoothedPosition = {
      lng:
        smoothedPosition.lng + SMOOTHING_FACTOR * (lng - smoothedPosition.lng),
      lat:
        smoothedPosition.lat + SMOOTHING_FACTOR * (lat - smoothedPosition.lat),
    };

    console.log("[Location Marker] Smoothed position:", smoothedPosition);
    return smoothedPosition;
  }

  /**
   * Handle geolocation errors
   */
  function handleError(err: GeolocationPositionError) {
    trackingLocation = false;
    let errorMsg = "Location error";

    switch (err.code) {
      case err.PERMISSION_DENIED:
        errorMsg = "Location access denied";
        permissionDenied = true;
        break;
      case err.POSITION_UNAVAILABLE:
        errorMsg = "Location unavailable";
        break;
      case err.TIMEOUT:
        errorMsg = "Location request timeout";
        break;
    }

    error = errorMsg;
    onLocationError(errorMsg);
    setTimeout(() => (error = null), 5000);
  }

  /**
   * Toggle continuous location tracking on/off
   */
  async function toggle() {
    if (!map) return;

    if (!enabled) {
      // Enable - start continuous tracking
      if (!navigator.geolocation) {
        const errorMsg = "Geolocation not supported";
        error = errorMsg;
        onLocationError(errorMsg);
        return;
      }

      trackingLocation = true;

      watchId = navigator.geolocation.watchPosition(
        (position) => {
          const { longitude, latitude } = position.coords;

          // Apply position smoothing to reduce GPS jitter
          const smoothed = smoothPosition(longitude, latitude);

          // Create marker on first position
          if (!userLocationMarker) {
            createMarker(smoothed.lng, smoothed.lat);

            // Fly to user location on first enable
            map.flyTo({
              center: [smoothed.lng, smoothed.lat],
              zoom: Math.max(map.getZoom(), 15),
              duration: 1500,
            });

            enabled = true;
            trackingLocation = false;
          } else {
            // Update marker position for subsequent updates (smoothed)
            userLocationMarker.setLngLat([smoothed.lng, smoothed.lat]);
          }
        },
        handleError,
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        },
      );
    } else {
      // Disable - stop tracking and remove marker
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
        watchId = null;
      }

      if (userLocationMarker) {
        userLocationMarker.remove();
        userLocationMarker = null;
      }

      // Reset smoothing
      smoothedPosition = null;

      enabled = false;
      trackingLocation = false;
    }
  }

  /**
   * Recenter map on current location
   */
  async function recenter() {
    if (!enabled || !userLocationMarker) return;

    const lngLat = userLocationMarker.getLngLat();
    map.flyTo({
      center: [lngLat.lng, lngLat.lat],
      zoom: Math.max(map.getZoom(), 15),
      duration: 1500,
    });
  }

  /**
   * Get the current marker
   */
  function getMarker(): maplibregl.Marker | null {
    return userLocationMarker;
  }

  /**
   * Cleanup
   */
  function cleanup() {
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
      watchId = null;
    }

    if (userLocationMarker) {
      userLocationMarker.remove();
      userLocationMarker = null;
    }

    // Reset smoothing
    smoothedPosition = null;

    enabled = false;
    trackingLocation = false;
  }

  return {
    get enabled() {
      return enabled;
    },
    get trackingLocation() {
      return trackingLocation;
    },
    get permissionDenied() {
      return permissionDenied;
    },
    get error() {
      return error;
    },
    get isIOS() {
      return isIOS();
    },
    get isAndroid() {
      return isAndroid();
    },
    toggle,
    recenter,
    getMarker,
    cleanup,
  };
}

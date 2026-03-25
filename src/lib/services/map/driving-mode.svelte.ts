import maplibregl from 'maplibre-gl';
import type { createLocationService } from './location.svelte';
import { dev } from '$app/environment';

/**
 * Extract compass heading from DeviceOrientationEvent
 */
function getCompassHeading(event: DeviceOrientationEvent): number | null {
	// iOS: webkitCompassHeading (true heading, 0-360 degrees)
	if ('webkitCompassHeading' in event && event.webkitCompassHeading !== null) {
		return event.webkitCompassHeading as number;
	}

	// Android: alpha (rotation around Z-axis) with absolute flag
	if (event.alpha !== null && event.absolute) {
		return 360 - event.alpha;
	}

	return null;
}

/**
 * Check if device is likely mobile
 */
function isLikelyMobile(): boolean {
	const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
		navigator.userAgent
	);
	return isMobileUA;
}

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
 * Create a driving mode service for compass rotation and camera lock
 * Requires location service to be active and providing position updates
 */
export function createDrivingModeService(
	map: maplibregl.Map,
	locationService: ReturnType<typeof createLocationService>,
	onLocationError: (error: string) => void
) {
	// Reactive state
	let enabled = $state(false);
	let bearing = $state(0);
	let error = $state<string | null>(null);
	let permissionDenied = $state(false);
	let showPermissionPopup = $state(false);

	// Camera lock interval
	let cameraLockInterval: ReturnType<typeof setInterval> | null = null;

	// Wake Lock
	let wakeLock: WakeLockSentinel | null = null;
	let wakeLockReleaseHandler: (() => void) | null = null;

	// Auto-disable timer
	let inactivityTimer: ReturnType<typeof setTimeout> | null = null;
	const INACTIVITY_TIMEOUT = 15 * 60 * 1000; // 15 minutes

	// Orientation throttling
	let lastOrientationUpdate = 0;
	const ORIENTATION_THROTTLE = 16; // ~60fps

	// Heading smoothing
	let headingHistory: number[] = [];
	const SMOOTHING_WINDOW = 5;

	// Previous bearing for smooth interpolation
	let previousBearing = 0;

	const PERMISSION_POPUP_KEY = 'roads_compass_permission_shown';

	// Cache permission result
	let cachedPermission: 'granted' | 'denied' | 'not-required' | null = null;

	/**
	 * Start or reset the inactivity timer
	 */
	function resetInactivityTimer() {
		if (inactivityTimer) clearTimeout(inactivityTimer);
		if (!enabled) return;

		inactivityTimer = setTimeout(() => {
			// Clear timer reference immediately to prevent race conditions
			const timerId = inactivityTimer;
			inactivityTimer = null;

			// Double-check enabled state and timer wasn't cleared by user action
			if (enabled && timerId !== null) {
				disable();
				error = 'Driving mode auto-disabled after 15 minutes';
				onLocationError('Driving mode auto-disabled after 15 minutes');
				setTimeout(() => (error = null), 5000);
			}
		}, INACTIVITY_TIMEOUT);
	}

	/**
	 * Clear the inactivity timer
	 */
	function clearInactivityTimer() {
		if (inactivityTimer) {
			clearTimeout(inactivityTimer);
			inactivityTimer = null;
		}
	}

	/**
	 * Normalize angle difference to [-180, 180]
	 */
	function normalizeAngleDiff(angle: number): number {
		while (angle > 180) angle -= 360;
		while (angle < -180) angle += 360;
		return angle;
	}

	/**
	 * Smooth heading values using moving average with circular interpolation
	 */
	function smoothHeading(newHeading: number): number {
		headingHistory.push(newHeading);
		if (headingHistory.length > SMOOTHING_WINDOW) {
			headingHistory.shift();
		}

		let sinSum = 0;
		let cosSum = 0;

		for (const h of headingHistory) {
			const rad = (h * Math.PI) / 180;
			sinSum += Math.sin(rad);
			cosSum += Math.cos(rad);
		}

		const avgRad = Math.atan2(sinSum / headingHistory.length, cosSum / headingHistory.length);
		let avgHeading = (avgRad * 180) / Math.PI;

		if (avgHeading < 0) avgHeading += 360;

		// Smooth transition from previous bearing using circular interpolation
		const diff = normalizeAngleDiff(avgHeading - previousBearing);
		const smoothedBearing = previousBearing + diff * 0.4; // Interpolation factor for smoothness

		// Normalize to [0, 360)
		let result = smoothedBearing % 360;
		if (result < 0) result += 360;

		previousBearing = result;
		return result;
	}

	/**
	 * Request device orientation permission (iOS 13+)
	 */
	async function requestOrientationPermission(): Promise<
		'granted' | 'denied' | 'not-required'
	> {
		if (cachedPermission !== null) return cachedPermission;

		if (
			typeof DeviceOrientationEvent !== 'undefined' &&
			typeof (DeviceOrientationEvent as any).requestPermission === 'function'
		) {
			try {
				const permission = await (DeviceOrientationEvent as any).requestPermission();
				cachedPermission = permission === 'granted' ? 'granted' : 'denied';
				return cachedPermission;
			} catch (error) {
				console.error('Orientation permission error:', error);
				cachedPermission = 'denied';
				return 'denied';
			}
		}

		cachedPermission = 'not-required';
		return 'not-required';
	}

	/**
	 * Handle device orientation changes
	 */
	function handleOrientation(event: DeviceOrientationEvent) {
		if (!enabled || !map) return;

		const now = Date.now();
		if (now - lastOrientationUpdate < ORIENTATION_THROTTLE) return;
		lastOrientationUpdate = now;

		const heading = getCompassHeading(event);
		if (heading === null) return;

		const smoothedHeading = smoothHeading(heading);
		bearing = smoothedHeading;

		// Rotate map
		map.rotateTo(smoothedHeading, {
			duration: 50,
			easing: (t) => t
		});

		resetInactivityTimer();
	}

	/**
	 * Handle page visibility changes
	 */
	function handleVisibilityChange() {
		if (document.hidden && enabled) {
			window.removeEventListener('deviceorientation', handleOrientation);
			stopCameraLock();
		} else if (!document.hidden && enabled) {
			window.addEventListener('deviceorientation', handleOrientation);
			requestWakeLock();
			startCameraLock();
		}
	}

	/**
	 * Check if compass is supported
	 */
	function isSupported(): boolean {
		if (!isLikelyMobile()) return false;
		return typeof DeviceOrientationEvent !== 'undefined';
	}

	/**
	 * Start camera lock (follow user position)
	 */
	function startCameraLock() {
		// Defensive: stop any existing interval before starting new one
		if (cameraLockInterval !== null) {
			stopCameraLock();
		}

		cameraLockInterval = setInterval(() => {
			// Stop interval if driving mode was disabled
			if (!enabled) {
				stopCameraLock();
				return;
			}

			const marker = locationService.getMarker();
			if (marker) {
				const { lng, lat } = marker.getLngLat();
				map.easeTo({
					center: [lng, lat],
					duration: 200,
					easing: (t) => t
				});
			}
		}, 100); // 10 Hz update rate
	}

	/**
	 * Stop camera lock
	 */
	function stopCameraLock() {
		if (cameraLockInterval !== null) {
			clearInterval(cameraLockInterval);
			cameraLockInterval = null;
		}
	}

	/**
	 * Request wake lock
	 */
	async function requestWakeLock() {
		try {
			if ('wakeLock' in navigator) {
				wakeLock = await (navigator as any).wakeLock.request('screen');
				if (dev) console.log('Wake Lock activated');

				if (wakeLock) {
					wakeLockReleaseHandler = () => {
						if (dev) console.log('Wake Lock released');
						if (enabled) requestWakeLock();
					};

					wakeLock.addEventListener('release', wakeLockReleaseHandler);
				}
			}
		} catch (err) {
			if (dev) console.warn('Wake Lock not supported:', err);
		}
	}

	/**
	 * Release wake lock
	 */
	async function releaseWakeLock() {
		if (wakeLock !== null) {
			try {
				if (wakeLockReleaseHandler) {
					wakeLock.removeEventListener('release', wakeLockReleaseHandler);
					wakeLockReleaseHandler = null;
				}
				await wakeLock.release();
				wakeLock = null;
				if (dev) console.log('Wake Lock released');
			} catch (err) {
				if (dev) console.warn('Failed to release wake lock:', err);
			}
		}
	}

	/**
	 * Show direction cone on marker
	 */
	function showDirectionCone() {
		const marker = locationService.getMarker();
		if (!marker) return;

		const el = marker.getElement();
		let cone = el.querySelector('.direction-cone') as HTMLElement;

		if (!cone) {
			cone = document.createElement('div');
			cone.className = 'direction-cone';
			cone.style.position = 'absolute';
			cone.style.top = '50%';
			cone.style.left = '50%';
			cone.style.width = '50px';
			cone.style.height = '50px';
			cone.style.transform = 'translate(-50%, -85%)';
			cone.style.transformOrigin = '50% 90%';
			cone.style.transition = 'transform 0.1s ease-out';
			cone.style.zIndex = '1';
			cone.style.pointerEvents = 'none';

			const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
			svg.setAttribute('width', '50');
			svg.setAttribute('height', '50');
			svg.setAttribute('viewBox', '0 0 50 50');
			svg.style.position = 'absolute';
			svg.style.top = '0';
			svg.style.left = '0';
			svg.style.width = '100%';
			svg.style.height = '100%';

			const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
			const gradient = document.createElementNS('http://www.w3.org/2000/svg', 'radialGradient');
			gradient.setAttribute('id', 'coneFade');
			gradient.setAttribute('cx', '50%');
			gradient.setAttribute('cy', '100%');
			gradient.setAttribute('r', '100%');

			const stop1 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
			stop1.setAttribute('offset', '0%');
			stop1.setAttribute('stop-color', 'rgba(37, 99, 235, 0.5)');

			const stop2 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
			stop2.setAttribute('offset', '60%');
			stop2.setAttribute('stop-color', 'rgba(37, 99, 235, 0.2)');

			const stop3 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
			stop3.setAttribute('offset', '100%');
			stop3.setAttribute('stop-color', 'rgba(37, 99, 235, 0)');

			gradient.appendChild(stop1);
			gradient.appendChild(stop2);
			gradient.appendChild(stop3);
			defs.appendChild(gradient);
			svg.appendChild(defs);

			const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
			path.setAttribute('d', 'M25,45 C37.5,36 46,16 41,1 Q25,-9 9,1 C4,16 12.5,36 25,45 Z');
			path.setAttribute('fill', 'url(#coneFade)');

			svg.appendChild(path);
			cone.appendChild(svg);
			el.appendChild(cone);
		}

		cone.style.display = 'block';
	}

	/**
	 * Hide direction cone
	 */
	function hideDirectionCone() {
		const marker = locationService.getMarker();
		if (!marker) return;

		const el = marker.getElement();
		const cone = el.querySelector('.direction-cone') as HTMLElement;
		if (cone) {
			cone.style.display = 'none';
		}
	}

	/**
	 * Check if first time using compass
	 */
	function isFirstTime(): boolean {
		if (typeof localStorage === 'undefined') return false;
		try {
			return localStorage.getItem(PERMISSION_POPUP_KEY) !== 'true';
		} catch {
			return false;
		}
	}

	/**
	 * Mark permission popup as shown
	 */
	function markPermissionShown() {
		if (typeof localStorage === 'undefined') return;
		try {
			localStorage.setItem(PERMISSION_POPUP_KEY, 'true');
		} catch {}
	}

	/**
	 * Disable driving mode
	 */
	function disable() {
		enabled = false;
		bearing = 0;
		headingHistory = [];
		previousBearing = 0; // Reset for next enable
		window.removeEventListener('deviceorientation', handleOrientation);
		document.removeEventListener('visibilitychange', handleVisibilityChange);

		if (map) {
			map.off('move', resetInactivityTimer);
			map.off('zoom', resetInactivityTimer);
		}

		clearInactivityTimer();
		stopCameraLock();
		releaseWakeLock();

		// Reset map to north-up
		if (map) {
			map.rotateTo(0, { duration: 500 });
		}

		hideDirectionCone();
	}

	/**
	 * Toggle driving mode on/off
	 */
	async function toggle() {
		if (!map) return;

		if (!enabled) {
			// Auto-enable location tracking if not already enabled
			if (!locationService.enabled) {
				await locationService.toggle();
			}

			// Verify marker exists after enabling location
			const marker = locationService.getMarker();
			if (!marker) {
				error = 'Location tracking not available';
				onLocationError('Location tracking not available');
				setTimeout(() => (error = null), 3000);
				return;
			}

			// Check if first time
			if (isFirstTime()) {
				showPermissionPopup = true;
				return;
			}

			await enableDrivingMode();
		} else {
			disable();
		}
	}

	/**
	 * Enable driving mode
	 */
	async function enableDrivingMode() {
		if (!map) return;

		const marker = locationService.getMarker();
		if (!marker) {
			error = 'Location marker not available';
			onLocationError('Location marker not available');
			setTimeout(() => (error = null), 3000);
			return;
		}

		// Request orientation permission
		if (isSupported()) {
			const permission = await requestOrientationPermission();
			if (permission === 'denied') {
				permissionDenied = true;
				error = 'Driving mode permission denied';
				onLocationError('Driving mode permission denied');
				setTimeout(() => (error = null), 5000);
				return;
			}

			// Zoom in for navigation view (zoom 17 is good for driving)
			const currentZoom = map.getZoom();
			if (currentZoom < 17) {
				const lngLat = marker.getLngLat();
				map.easeTo({
					center: [lngLat.lng, lngLat.lat],
					zoom: 17,
					duration: 800
				});
			}

			// Enable driving mode
			enabled = true;
			window.addEventListener('deviceorientation', handleOrientation);
			document.addEventListener('visibilitychange', handleVisibilityChange);

			map.on('move', resetInactivityTimer);
			map.on('zoom', resetInactivityTimer);

			resetInactivityTimer();
			showDirectionCone();
			startCameraLock();
			requestWakeLock();
		}
	}

	/**
	 * User confirmed permission popup
	 */
	async function confirmPermissionPopup() {
		showPermissionPopup = false;
		markPermissionShown();
		await enableDrivingMode();
	}

	/**
	 * User cancelled permission popup
	 */
	function cancelPermissionPopup() {
		showPermissionPopup = false;
	}

	/**
	 * Cleanup
	 */
	function cleanup() {
		if (enabled) disable();
		stopCameraLock();
		window.removeEventListener('deviceorientation', handleOrientation);
		document.removeEventListener('visibilitychange', handleVisibilityChange);
	}

	return {
		get enabled() {
			return enabled;
		},
		get bearing() {
			return bearing;
		},
		get error() {
			return error;
		},
		get permissionDenied() {
			return permissionDenied;
		},
		get showPermissionPopup() {
			return showPermissionPopup;
		},
		get isIOS() {
			return isIOS();
		},
		get isAndroid() {
			return isAndroid();
		},
		isSupported,
		toggle,
		disable,
		confirmPermissionPopup,
		cancelPermissionPopup,
		cleanup
	};
}

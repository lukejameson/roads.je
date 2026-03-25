<script lang="ts">
	import { onMount, onDestroy, untrack } from 'svelte';
	import maplibregl from 'maplibre-gl';
	import type { OfficialClosure, OfficialSign, UserClosure, MapFilters } from '$lib/types';
	import { GUERNSEY_BOUNDS } from '$lib/types';
	import { trackEvent } from '$lib/utils/analytics';
	import {
		mapStorage,
		mapIcons,
		MapCameraService,
		OfficialClosuresLayerManager,
		OfficialSignsLayerManager,
		UserClosuresLayerManager,
		ReferenceLayersManager,
		SelectionMarkerManager,
		initializeMap,
		type ReferenceLayers,
		MAP_STYLE,
		OFFICIAL_LAYER,
		OFFICIAL_HIT_AREA_LAYER,
		USER_LAYER,
		USER_CLUSTER_LAYER,
		BUS_STOPS_LAYER,
		BUS_ROUTES_LAYER,
		RESTRICTIONS_LAYER,
		SCHOOL_ZONES_LAYER,
		EMBARGOS_LAYER
	} from '$lib/services/map';
	import { createLocationService } from '$lib/services/map/location.svelte';
	import { createDrivingModeService } from '$lib/services/map/driving-mode.svelte';
	import { DebugRoadsManager } from '$lib/services/map/debug-roads';

	interface Props {
		officialClosures?: OfficialClosure[];
		officialSigns?: OfficialSign[];
		userClosures?: UserClosure[];
		filters?: MapFilters;
		onMarkerClick?: (closures: (OfficialClosure | UserClosure)[], type: 'official' | 'user') => void;
		onMapClick?: (lngLat: { lng: number; lat: number }) => void;
		onSearchClear?: () => void;
		interactive?: boolean;
		selectedLocation?: { lng: number; lat: number } | null;
		initialCenter?: [number, number];
		initialZoom?: number;
		referenceLayers?: ReferenceLayers | null;
		selectionMode?: boolean;
		selectedIds?: Set<string>;
		searchCenter?: [number, number] | null;
		searchZoom?: number;
		debugMode?: boolean;
	}

	let {
		officialClosures = [],
		officialSigns = [],
		userClosures = [],
		filters,
		onMarkerClick,
		onMapClick,
		onSearchClear,
		interactive = true,
		selectedLocation = null,
		initialCenter: propCenter,
		initialZoom: propZoom,
		referenceLayers = null,
		selectionMode = false,
		selectedIds = new Set<string>(),
		searchCenter = null,
		searchZoom = 15,
		debugMode = false
	}: Props = $props();

	// State
	let mapContainer: HTMLDivElement;
	let map: maplibregl.Map | null = null;
	let updateTimeout: ReturnType<typeof setTimeout> | null = null;
	let mapLoaded = $state(false);
	let locationError = $state<string | null>(null);
	let currentZoom = $state<number>(propZoom || 13);
	let maxZoom = $state<number>(22);
	// Effective min zoom is calculated from maxBounds to match scroll/touch behavior
	let effectiveMinZoom = $state<number>(10);
	// Track map bearing for compass icon
	let mapBearing = $state<number>(0);

	// Services (initialized after map loads)
	let location = $state<ReturnType<typeof createLocationService> | null>(null);
	let drivingMode = $state<ReturnType<typeof createDrivingModeService> | null>(null);
	let camera: MapCameraService | null = null;

	// Layer managers (initialized after map loads)
	let officialClosuresManager: OfficialClosuresLayerManager | null = null;
	let officialSignsManager: OfficialSignsLayerManager | null = null;
	let userClosuresManager: UserClosuresLayerManager | null = null;
	let referenceLayersManager: ReferenceLayersManager | null = null;
	let selectionMarkerManager: SelectionMarkerManager | null = null;
	let debugRoadsManager: DebugRoadsManager | null = null;
	let searchMarker: maplibregl.Marker | null = null;

	/**
	 * Calculate effective minimum zoom based on maxBounds and viewport size.
	 * This ensures zoom buttons respect the same constraints as scroll/touch zoom.
	 * Scroll zoom enforces bounds constraints, but programmatic zoom (setZoom/zoomTo)
	 * does not - this function calculates the zoom needed to keep within bounds.
	 */
	function updateEffectiveMinZoom() {
		if (!map) return;

		// Use cameraForBounds to calculate the zoom needed to fit maxBounds in viewport
		const camera = map.cameraForBounds(GUERNSEY_BOUNDS, { padding: 0 });
		const configuredMin = map.getMinZoom();

		if (camera && camera.zoom !== undefined) {
			// Add small buffer (0.5) to match scroll zoom behavior more precisely.
			// The scroll handler uses slightly more restrictive constraints internally.
			const boundsZoom = camera.zoom + 0.5;
			// Use the higher of: configured minZoom or zoom needed to fit bounds
			effectiveMinZoom = Math.max(boundsZoom, configuredMin);
		} else {
			// Fallback to configured minimum
			effectiveMinZoom = configuredMin;
		}
	}

	/**
	 * Initialize the map and layer managers
	 */
	function initializeMapAndLayers() {
		if (!mapContainer) return;

		// Initialize map
		map = initializeMap({
			container: mapContainer,
			style: MAP_STYLE,
			interactive,
			initialCenter: propCenter,
			initialZoom: propZoom,
			mapStorage
		});

		// Setup map load event (optimized initialization flow)
		map.on('load', async () => {
			if (!map) return;

			try {
				// Load map icons (required for signs and markers)
				await mapIcons.loadAllIcons(map);

				// Initialize services in parallel
				const initPromises = [
					// Camera service (synchronous)
					Promise.resolve().then(() => {
						camera = new MapCameraService(map!);
						camera.setDefaultZoom(searchZoom);
					}),

					// Location service (synchronous)
					Promise.resolve().then(() => {
						location = createLocationService(
							map!,
							(error) => {
								locationError = error;
								setTimeout(() => (locationError = null), 3000);
							}
						);
					}),

					// Driving mode service (synchronous, depends on location service)
					Promise.resolve().then(() => {
						if (location) {
							drivingMode = createDrivingModeService(
								map!,
								location,
								(error) => {
									locationError = error;
									setTimeout(() => (locationError = null), 3000);
								}
							);
						}
					})
				];

				// Initialize layer managers - PRIORITY ORDER for fast initial render
				// 1. Official closures FIRST (primary data, needed immediately)
				officialClosuresManager = new OfficialClosuresLayerManager(
					map,
					(closures, type) => onMarkerClick?.(closures, type)
				);

				// 2. Selection marker (needed for user interactions)
				selectionMarkerManager = new SelectionMarkerManager(map);

				// 3. Defer non-critical layers using requestIdleCallback for better initial load performance
				const initDeferredLayers = () => {
					if (!map) return;

					// Reference layers FIRST (lowest priority, render underneath)
					referenceLayersManager = new ReferenceLayersManager(map);

					// User closures (secondary data, render above reference layers)
					userClosuresManager = new UserClosuresLayerManager(
						map,
						(closures, type) => onMarkerClick?.(closures, type)
					);

					// Official signs (decorative, can load later)
					officialSignsManager = new OfficialSignsLayerManager(map);

					// Debug roads (only if debug mode is enabled)
					debugRoadsManager = new DebugRoadsManager(map);

					// Trigger update for deferred layers if data is already available
					// Order matters: reference layers first, then user closures on top
					if (referenceLayers) {
						referenceLayersManager?.update(referenceLayers);
					}
					if (userClosures.length > 0) {
						userClosuresManager?.update(userClosures, filters, selectedIds);
					}
					if (officialSigns.length > 0) {
						officialSignsManager?.update(officialSigns, officialClosures, filters, new Set());
					}
				};

				// Use requestIdleCallback if available, otherwise setTimeout
				if ('requestIdleCallback' in window) {
					requestIdleCallback(initDeferredLayers, { timeout: 2000 });
				} else {
					setTimeout(initDeferredLayers, 100);
				}

				// Wait for all services to initialize
				await Promise.all(initPromises);

				// Get max zoom from map and current zoom
				maxZoom = map.getMaxZoom();
				currentZoom = map.getZoom();

				// Calculate effective min zoom based on maxBounds
				// This matches the behavior of scroll/touch zoom which respects bounds
				updateEffectiveMinZoom();

				// Listen to zoom changes to update button states
				map.on('zoom', () => {
					if (!map) return;
					currentZoom = map.getZoom();
				});

				// Listen to bearing changes for compass icon
				map.on('rotate', () => {
					if (!map) return;
					mapBearing = map.getBearing();
				});

				// Recalculate effective min zoom on resize (viewport size affects it)
				map.on('resize', () => {
					updateEffectiveMinZoom();
				});

				// Mark as loaded and render initial state
				mapLoaded = true;
				updateAllLayers();
				selectionMarkerManager.update(selectedLocation);
			} catch (error) {
				console.error('Failed to initialize map services:', error);
				locationError = 'Failed to load map. Please refresh the page.';

				// Track error for monitoring
				trackEvent('map-init-error', {
					error: error instanceof Error ? error.message : String(error)
				});

				// Attempt cleanup
				if (map) {
					try {
						map.remove();
					} catch (cleanupError) {
						console.error('Error during map cleanup:', cleanupError);
					}
					map = null;
				}
			}
		});

		// Setup map click handler
		if (onMapClick) {
			map.on('click', (e) => {
				if (!map) return;

				// Only block feature clicks if onMarkerClick is provided (main map view).
				// On submit page (no onMarkerClick), allow clicking anywhere to place a pin.
				if (onMarkerClick) {
					const allLayers = [
						OFFICIAL_LAYER,
						OFFICIAL_HIT_AREA_LAYER,
						USER_LAYER,
						USER_CLUSTER_LAYER,
						BUS_STOPS_LAYER,
						BUS_ROUTES_LAYER,
						RESTRICTIONS_LAYER,
						SCHOOL_ZONES_LAYER,
						EMBARGOS_LAYER
					].filter((id) => map!.getLayer(id));

					const features = map.queryRenderedFeatures(e.point, { layers: allLayers });

					if (features.length > 0) {
						return; // Don't place pin, let the marker click handler deal with it
					}
				}

				onMapClick({ lng: e.lngLat.lng, lat: e.lngLat.lat });
			});
		}
	}

	/**
	 * Update all map layers
	 */
	function updateAllLayers() {
		if (!map || !mapLoaded) return;

		// Update official closures (and get visible job IDs)
		if (officialClosuresManager) {
			officialClosuresManager.update(officialClosures, filters, selectedIds);
		}

		// Update official signs (using visible job IDs from closures manager)
		if (officialSignsManager && officialClosuresManager) {
			const visibleJobIds = officialClosuresManager.getVisibleJobIds();
			officialSignsManager.update(officialSigns, officialClosures, filters, visibleJobIds);
		}

		// Update user closures
		if (userClosuresManager) {
			userClosuresManager.update(userClosures, filters, selectedIds);
		}

		// Update reference layers
		if (referenceLayersManager) {
			referenceLayersManager.update(referenceLayers);
		}
	}

	/**
	 * Handle window resize
	 */
	function handleResize() {
		if (map) {
			map.resize();
		}
	}

	// Effect: Update layers when data or filters change (debounced)
	// Optimized to reduce unnecessary re-renders
	$effect(() => {
		// Only proceed if map is loaded
		if (!mapLoaded || !map) return;

		// Track dependencies - use untrack to avoid triggering on every filter property change
		const officialData = officialClosures;
		const signsData = officialSigns;
		const userData = userClosures;
		const refData = referenceLayers;
		const selIds = selectedIds;
		const currentFilters = filters;

		// Debounce updates
		if (updateTimeout) {
			clearTimeout(updateTimeout);
		}

		updateTimeout = setTimeout(() => {
			// Batch layer updates to minimize map renders
			requestAnimationFrame(() => {
				updateAllLayers();
			});
		}, 32); // ~30fps - good balance between responsiveness and performance
	});

	// Effect: Update selection marker
	$effect(() => {
		// Read selectedLocation first to ensure it's tracked as a dependency,
		// even when selectionMarkerManager is not yet initialized
		const loc = selectedLocation;
		if (selectionMarkerManager && loc) {
			selectionMarkerManager.update({ lng: loc.lng, lat: loc.lat });
		} else if (selectionMarkerManager) {
			selectionMarkerManager.update(null);
		}
	});

	// Effect: Update camera default zoom when searchZoom prop changes
	$effect(() => {
		if (camera) {
			camera.setDefaultZoom(searchZoom);
		}
	});

	// Effect: Navigate to search location and add marker
	$effect(() => {
		if (searchCenter && camera && map) {
			// Fly to the location
			camera.flyTo(searchCenter, searchZoom, 1500);

			// Remove previous search marker if exists
			if (searchMarker) {
				searchMarker.remove();
			}

			// Add new marker at search location
			const el = document.createElement('div');
			el.className = 'search-marker';
			el.innerHTML = `
				<svg class="search-marker-pin" width="32" height="40" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg">
					<!-- Main pin shape -->
					<path d="M16 0C9.37 0 4 5.37 4 12c0 8 12 22 12 22s12-14 12-22c0-6.63-5.37-12-12-12z"
						fill="#10b981"
						stroke="white"
						stroke-width="2.5"
						stroke-linejoin="round"/>
					<!-- Center dot -->
					<circle cx="16" cy="12" r="4" fill="white"/>
				</svg>
			`;

			searchMarker = new maplibregl.Marker({
				element: el,
				anchor: 'bottom'
			})
				.setLngLat(searchCenter)
				.addTo(map);
		} else if (!searchCenter && searchMarker) {
			// Remove marker if searchCenter is cleared
			searchMarker.remove();
			searchMarker = null;
		}
	});

	// Effect: Toggle debug roads layer based on debugMode prop
	$effect(() => {
		// Track only the debugMode prop as dependency
		const shouldEnable = debugMode;

		// Verbose logging when debug mode is enabled (helps diagnose issues)
		if (shouldEnable) {
			console.log('[Debug Mode] Effect triggered', {
				debugMode: shouldEnable,
				mapLoaded,
				hasManager: !!debugRoadsManager,
				hasMap: !!map
			});
		}

		// Use untrack to read other values without creating reactive dependencies
		const timeoutId = untrack(() => {
			// Small delay to ensure map is truly ready
			return setTimeout(() => {
				if (debugRoadsManager && mapLoaded && map) {
					if (shouldEnable) {
						if (shouldEnable) console.log('[Debug Mode] Calling enable()...');
						debugRoadsManager.enable();
					} else if (debugRoadsManager.isEnabled()) {
						debugRoadsManager.disable();
					}
				} else {
					if (shouldEnable) {
						console.log('[Debug Mode] Not ready:', {
							hasManager: !!debugRoadsManager,
							mapLoaded,
							hasMap: !!map
						});
					}
				}
			}, 100);
		});

		// Cleanup timeout when effect re-runs or component unmounts
		return () => clearTimeout(timeoutId);
	});

	// Effect: Auto-disable driving mode when location tracking is disabled
	$effect(() => {
		// Watch location.enabled state
		const locationEnabled = location?.enabled;

		// If location is disabled and driving mode is enabled, disable driving mode
		if (locationEnabled === false && drivingMode?.enabled) {
			drivingMode.disable();
		}
	});

	// Lifecycle: Mount
	onMount(() => {
		initializeMapAndLayers();
		if (typeof window !== 'undefined') {
			window.addEventListener('resize', handleResize);
		}
	});

	// Lifecycle: Destroy
	onDestroy(() => {
		try {
			// Cleanup location and driving mode
			location?.cleanup();
			drivingMode?.cleanup();

			// Cleanup camera service
			camera = null;

			// Cleanup layer managers
			referenceLayersManager?.cleanup();
			officialClosuresManager = null;
			officialSignsManager = null;
			userClosuresManager = null;
			referenceLayersManager = null;
			selectionMarkerManager = null;
			debugRoadsManager = null;

			// Cleanup search marker
			if (searchMarker) {
				searchMarker.remove();
				searchMarker = null;
			}

			// Cleanup event listeners
			if (typeof window !== 'undefined') {
				window.removeEventListener('resize', handleResize);
			}

			// Cleanup timers and map
			if (updateTimeout) clearTimeout(updateTimeout);
			if (map) map.remove();
		} catch (error) {
			// Don't let cleanup errors block navigation
			console.error('Error during map cleanup:', error);
		}
	});
</script>

<div class="map-wrapper">
	<div bind:this={mapContainer} class="map-container"></div>

	{#if locationError}
		<div class="location-error">
			{locationError}
		</div>
	{/if}

	<!-- Map Controls Group (Responsive - zoom hidden on mobile) -->
	<div class="map-controls">
		<!-- Zoom In (Desktop only) -->
		<button
			class="control-btn zoom-in-btn zoom-btn"
			onclick={() => {
				if (!map) return;
				const targetZoom = Math.min(currentZoom + 1, maxZoom);
				map.zoomTo(targetZoom, { duration: 200 });
			}}
			disabled={!map || !mapLoaded || currentZoom >= maxZoom}
			title={currentZoom >= maxZoom ? 'Maximum zoom reached' : 'Zoom in'}
			aria-label="Zoom in"
		>
			<svg width="20" height="20" viewBox="0 0 20 20" fill="none">
				<line x1="10" y1="5" x2="10" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
				<line x1="5" y1="10" x2="15" y2="10" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
			</svg>
		</button>

		<!-- Zoom Out (Desktop only) -->
		<button
			class="control-btn zoom-out-btn zoom-btn"
			onclick={() => {
				if (!map) return;
				const targetZoom = Math.max(currentZoom - 1, effectiveMinZoom);
				map.zoomTo(targetZoom, { duration: 200 });
			}}
			disabled={!map || !mapLoaded || currentZoom <= effectiveMinZoom}
			title={currentZoom <= effectiveMinZoom ? 'Minimum zoom reached' : 'Zoom out'}
			aria-label="Zoom out"
		>
			<svg width="20" height="20" viewBox="0 0 20 20" fill="none">
				<line x1="5" y1="10" x2="15" y2="10" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
			</svg>
		</button>

		<!-- Location Tracking -->
		<button
			class="control-btn location-btn"
			class:location-active={location?.enabled}
			class:permission-denied={location?.permissionDenied}
			onclick={() => location?.toggle()}
			disabled={!location || !mapLoaded || location?.trackingLocation || location?.permissionDenied}
			title={!location || !mapLoaded
				? 'Loading map...'
				: location?.permissionDenied
				? 'Location permission denied - enable in browser settings'
				: location?.enabled
					? 'Stop tracking location'
					: 'Track my location'}
			aria-label={location?.permissionDenied
				? 'Location permission denied'
				: location?.enabled
					? 'Location tracking active, tap to stop'
					: 'Track my location'}
		>
			{#if location?.trackingLocation}
				<!-- Spinner while getting location -->
				<svg width="20" height="20" viewBox="0 0 20 20" fill="none" class="spinning">
					<circle cx="10" cy="10" r="8" stroke="currentColor" stroke-width="2" stroke-dasharray="4 4" />
				</svg>
			{:else}
				<!-- Radar icon (concentric circles) -->
				<svg width="20" height="20" viewBox="0 0 20 20" fill="none" class:icon-active={location?.enabled}>
					<circle cx="10" cy="10" r="8" stroke="currentColor" stroke-width="2" class="ring-outer" />
					<circle cx="10" cy="10" r="4" stroke="currentColor" stroke-width="2" class="ring-middle" />
					<circle cx="10" cy="10" r="2" fill="currentColor" class="ring-center" />
				</svg>
			{/if}
		</button>

		<!-- Driving Mode (when location is active) -->
		{#if drivingMode?.isSupported() && location?.enabled}
			<button
				class="control-btn driving-btn"
				class:driving-active={drivingMode?.enabled}
				class:permission-denied={drivingMode?.permissionDenied}
				onclick={() => drivingMode?.toggle()}
				disabled={!drivingMode || !mapLoaded || drivingMode?.permissionDenied}
				title={drivingMode?.permissionDenied
					? 'Driving mode permission denied - enable motion sensors in browser settings'
					: drivingMode?.enabled
						? 'Exit driving mode'
						: 'Enable driving mode (follows heading)'}
				aria-label={drivingMode?.permissionDenied
					? 'Driving mode permission denied'
					: drivingMode?.enabled
						? 'Driving mode active, tap to stop'
						: 'Enable driving mode'}
			>
				<!-- Compass icon -->
				<svg width="20" height="20" viewBox="0 0 20 20" fill="none">
					<circle cx="10" cy="10" r="8" stroke="currentColor" stroke-width="2" />
					<path d="M10 4 L10 16 M4 10 L16 10" stroke="currentColor" stroke-width="1.5" />
					<circle cx="10" cy="10" r="2" fill="currentColor" />
				</svg>
			</button>
		{/if}
	</div>

	<!-- Location/Driving mode error toast -->
	{#if location?.error || drivingMode?.error}
		<div class="location-error-toast">{location?.error || drivingMode?.error}</div>
	{/if}

	<!-- Permission popup (first time only) -->
	{#if drivingMode?.showPermissionPopup}
		<div class="permission-popup-overlay" onclick={() => drivingMode?.cancelPermissionPopup()} onkeydown={(e) => e.key === 'Escape' && drivingMode?.cancelPermissionPopup()} role="button" tabindex="-1">
			<div class="permission-popup" onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.stopPropagation()} role="dialog" tabindex="-1">
				<h3>Enable Driving Mode?</h3>

				<div class="permission-info">
					<div class="permission-item">
						<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
							<path d="M12 2L2 7l10 5 10-5-10-5z" fill="#2563eb" opacity="0.3" />
							<path
								d="M2 17l10 5 10-5M2 12l10 5 10-5"
								stroke="#2563eb"
								stroke-width="2"
								fill="none"
							/>
						</svg>
						<div>
							<strong>Location Permission</strong>
							<p>Required to show your position on the map</p>
						</div>
					</div>

					{#if drivingMode?.isIOS}
						<div class="permission-item">
							<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
								<circle cx="12" cy="12" r="10" stroke="#2563eb" stroke-width="2" />
								<path d="M12 6v6l4 4" stroke="#2563eb" stroke-width="2" stroke-linecap="round" />
							</svg>
							<div>
								<strong>Orientation Permission</strong>
								<p>iOS requires permission to access device orientation for compass rotation</p>
							</div>
						</div>
					{:else if drivingMode?.isAndroid}
						<div class="permission-item">
							<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
								<circle cx="12" cy="12" r="10" stroke="#2563eb" stroke-width="2" />
								<path d="M12 6v6l4 4" stroke="#2563eb" stroke-width="2" stroke-linecap="round" />
							</svg>
							<div>
								<strong>Device Orientation</strong>
								<p>Automatically rotates the map to match your device direction</p>
							</div>
						</div>
					{/if}

					<div class="permission-item warning">
						<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
							<path d="M12 2v10" stroke="#f59e0b" stroke-width="2" stroke-linecap="round" />
							<path
								d="M16 8h6M2 8h6M16 16h6M2 16h6"
								stroke="#f59e0b"
								stroke-width="2"
								stroke-linecap="round"
							/>
							<circle cx="12" cy="20" r="2" fill="#f59e0b" />
						</svg>
						<div>
							<strong>Battery Usage</strong>
							<p>Driving mode uses GPS continuously and keeps screen awake. May drain battery faster.</p>
						</div>
					</div>
				</div>

				<div class="permission-actions">
					<button class="permission-cancel" onclick={() => drivingMode?.cancelPermissionPopup()}>
						Cancel
					</button>
					<button class="permission-continue" onclick={() => drivingMode?.confirmPermissionPopup()}>
						Continue
					</button>
				</div>
			</div>
		</div>
	{/if}
</div>

<style>
	.map-wrapper {
		position: relative;
		width: 100%;
		height: 100%;
	}

	.map-container {
		width: 100%;
		height: 100%;
		min-height: 400px;
	}

	/* Unified Map Controls Group (Responsive) */
	.map-controls {
		position: absolute;
		top: 1rem;
		right: 1rem;
		display: flex;
		flex-direction: column;
		gap: 0;
		background: white;
		border-radius: var(--radius-md);
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
		overflow: hidden;
		z-index: 10;
	}

	/* Hide zoom buttons on mobile (pinch-to-zoom is better) */
	.zoom-btn {
		display: flex;
	}

	/* Common button styles for all control buttons */
	.control-btn {
		width: 44px;
		height: 44px;
		display: flex;
		align-items: center;
		justify-content: center;
		background: white;
		border: none;
		border-bottom: 1px solid rgba(0, 0, 0, 0.08);
		color: var(--color-text-secondary);
		cursor: pointer;
		transition: all 0.2s ease;
		padding: 0;
	}

	/* Remove border from last button */
	.control-btn:last-child {
		border-bottom: none;
	}

	/* Control button hover states - only on devices that support hover */
	@media (hover: hover) {
		.control-btn:hover:not(:disabled):not(.permission-denied):not(.location-active):not(.driving-active) {
			background: var(--color-bg-secondary);
			color: var(--color-primary);
		}
	}

	.control-btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	/* Location active state */
	.control-btn.location-active {
		background: var(--color-primary);
		color: white;
	}

	/* Fluid ripple animation on all rings when location tracking is active */
	.icon-active .ring-center,
	.icon-active .ring-middle,
	.icon-active .ring-outer {
		transform-origin: center;
		transform-box: fill-box;
	}

	.icon-active .ring-center {
		animation: ringPulse 2s ease-in-out infinite;
	}

	.icon-active .ring-middle {
		animation: ringPulse 2s ease-in-out infinite;
		animation-delay: 0.15s;
	}

	.icon-active .ring-outer {
		animation: ringPulse 2s ease-in-out infinite;
		animation-delay: 0.3s;
	}

	@keyframes ringPulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 1;
		}
		50% {
			transform: scale(1.06);
			opacity: 0.75;
		}
	}

	/* Driving mode active state */
	.control-btn.driving-active {
		background: var(--color-primary);
		color: white;
	}

	@media (hover: hover) {
		.control-btn.driving-active:hover {
			background: var(--color-primary-hover);
			color: white;
		}

		/* Location active hover state */
		.control-btn.location-active:hover {
			background: var(--color-primary-hover);
			color: white;
		}
	}

	/* Permission denied state */
	.control-btn.permission-denied {
		background: #f3f4f6;
		color: #9ca3af;
		opacity: 0.7;
		cursor: not-allowed;
	}

	@media (hover: hover) {
		.control-btn.permission-denied:hover {
			background: #f3f4f6;
			color: #9ca3af;
		}
	}

	/* Hide default map controls (we have our own now) */
	:global(.maplibregl-ctrl-top-right) {
		display: none;
	}

	/* Location/Driving mode error toast */
	.location-error-toast {
		position: absolute;
		top: 1rem;
		left: 50%;
		transform: translateX(-50%);
		padding: 0.5rem 1rem;
		background: rgba(239, 68, 68, 0.95);
		color: white;
		border-radius: var(--radius-md);
		font-size: 0.875rem;
		font-weight: 500;
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
		z-index: 1000;
		animation: slideDown 0.3s ease;
	}

	/* Permission popup */
	.permission-popup-overlay {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background: rgba(0, 0, 0, 0.5);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 2000;
		padding: 1rem;
		animation: fadeIn 0.2s ease;
	}

	.permission-popup {
		background: white;
		border-radius: var(--radius-lg);
		padding: 1.5rem;
		max-width: 450px;
		width: 100%;
		box-shadow:
			0 20px 25px -5px rgba(0, 0, 0, 0.1),
			0 10px 10px -5px rgba(0, 0, 0, 0.04);
		animation: slideUp 0.3s ease;
	}

	.permission-popup h3 {
		margin: 0 0 1rem 0;
		font-size: 1.25rem;
		font-weight: 600;
		color: var(--color-text-primary);
	}

	.permission-info {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		margin-bottom: 1.5rem;
	}

	.permission-item {
		display: flex;
		gap: 0.75rem;
		align-items: flex-start;
	}

	.permission-item svg {
		flex-shrink: 0;
		margin-top: 0.125rem;
	}

	.permission-item strong {
		display: block;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--color-text-primary);
		margin-bottom: 0.25rem;
	}

	.permission-item p {
		margin: 0;
		font-size: 0.8125rem;
		color: var(--color-text-secondary);
		line-height: 1.4;
	}

	.permission-item.warning strong {
		color: #f59e0b;
	}

	.permission-actions {
		display: flex;
		gap: 0.75rem;
		justify-content: flex-end;
	}

	.permission-cancel,
	.permission-continue {
		padding: 0.5rem 1.25rem;
		border-radius: var(--radius-md);
		font-size: 0.875rem;
		font-weight: 500;
		cursor: pointer;
		transition: all 0.2s ease;
		border: none;
		min-width: 80px;
	}

	.permission-cancel {
		background: var(--color-bg-secondary);
		color: var(--color-text-secondary);
	}

	.permission-cancel:hover {
		background: var(--color-bg-tertiary);
	}

	.permission-continue {
		background: var(--color-primary);
		color: white;
	}

	.permission-continue:hover {
		background: #1d4ed8;
	}

	@keyframes fadeIn {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}

	@keyframes slideUp {
		from {
			opacity: 0;
			transform: translateY(20px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	.location-error {
		position: absolute;
		top: 1rem;
		left: 50%;
		transform: translateX(-50%);
		padding: 0.5rem 1rem;
		background: rgba(239, 68, 68, 0.95);
		color: white;
		border-radius: var(--radius-md);
		font-size: 0.875rem;
		font-weight: 500;
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
		z-index: 100;
		animation: slideDown 0.3s ease;
	}

	@keyframes slideDown {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(-10px);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) translateY(0);
		}
	}

	.spinning {
		animation: spin 1s linear infinite;
	}

	@keyframes spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	:global(.maplibregl-popup-content) {
		padding: 0;
		border-radius: 8px;
		overflow: hidden;
	}

	@media (max-width: 768px) {
		/* Keep unified control group on mobile */
		.map-controls {
			top: calc(1rem + env(safe-area-inset-top));
			right: 0.5rem;
		}

		/* Hide zoom buttons on mobile (use pinch-to-zoom) */
		.zoom-btn {
			display: none;
		}

		.location-error {
			/* Below buttons on mobile */
			top: calc(9rem + env(safe-area-inset-top));
			left: 0.5rem;
			right: 0.5rem;
			transform: none;
			max-width: calc(100% - 5rem);
		}


		.location-error-toast {
			/* Below buttons on mobile */
			top: calc(9rem + env(safe-area-inset-top));
			left: 0.5rem;
			right: 0.5rem;
			transform: none;
			max-width: calc(100% - 5rem);
		}
	}

/* Search location marker */
:global(.search-marker) {
	cursor: pointer;
	transform-origin: bottom center;
	animation: markerDrop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
}

:global(.search-marker-pin) {
	display: block;
	filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.25));
}

@keyframes markerDrop {
	0% {
		transform: translateY(-50px) scale(0.5);
		opacity: 0;
	}
	100% {
		transform: translateY(0) scale(1);
		opacity: 1;
	}
}
</style>

import maplibregl from 'maplibre-gl';
import { mapStorage } from './storage';

/**
 * Camera/navigation service for map movements
 * Handles flyTo, panTo, zoom, and search result navigation
 */
export class MapCameraService {
	private map: maplibregl.Map;
	private defaultZoom: number = 15;

	constructor(map: maplibregl.Map) {
		this.map = map;
	}

	/**
	 * Fly to a specific location with animation
	 */
	flyTo(center: [number, number], zoom?: number, duration: number = 1500): void {
		if (!this.map) return;

		this.map.flyTo({
			center,
			zoom: zoom ?? this.defaultZoom,
			duration
		});
	}

	/**
	 * Pan to a location smoothly without changing zoom
	 */
	panTo(center: [number, number], duration: number = 1000): void {
		if (!this.map) return;

		this.map.panTo(center, {
			duration
		});
	}

	/**
	 * Jump to a location immediately (no animation)
	 */
	jumpTo(center: [number, number], zoom?: number): void {
		if (!this.map) return;

		this.map.jumpTo({
			center,
			zoom: zoom ?? this.map.getZoom()
		});
	}

	/**
	 * Zoom to a specific level
	 */
	zoomTo(zoom: number, duration: number = 500): void {
		if (!this.map) return;

		this.map.zoomTo(zoom, {
			duration
		});
	}

	/**
	 * Fit the map to show all provided coordinates
	 */
	fitBounds(coordinates: [number, number][], padding: number = 50): void {
		if (!this.map || coordinates.length === 0) return;

		// Calculate bounds from coordinates
		const bounds = new maplibregl.LngLatBounds();
		coordinates.forEach((coord) => bounds.extend(coord));

		this.map.fitBounds(bounds, {
			padding,
			duration: 1000
		});
	}

	/**
	 * Center on a search result with appropriate zoom
	 * Uses different zoom levels based on place type
	 */
	centerOnSearchResult(
		center: [number, number],
		placeType?: string,
		customZoom?: number
	): void {
		if (!this.map) return;

		// Determine zoom level based on place type
		let zoom = customZoom ?? this.defaultZoom;

		if (!customZoom && placeType) {
			switch (placeType) {
				case 'address':
					zoom = 17; // Very close for addresses
					break;
				case 'poi':
					zoom = 16; // Close for points of interest
					break;
				case 'place':
				case 'locality':
					zoom = 14; // Medium for localities
					break;
				case 'postcode':
					zoom = 15; // Medium-close for postcodes
					break;
				case 'district':
				case 'region':
					zoom = 12; // Far for districts/regions
					break;
				default:
					zoom = 15; // Default
			}
		}

		this.flyTo(center, zoom);
	}

	/**
	 * Reset map to default position
	 */
	resetToDefault(defaultCenter: [number, number], defaultZoom: number): void {
		if (!this.map) return;

		this.flyTo(defaultCenter, defaultZoom, 1000);

		// Clear saved position so it doesn't restore on reload
		mapStorage.clearPosition();
	}

	/**
	 * Get current map center
	 */
	getCenter(): { lng: number; lat: number } | null {
		if (!this.map) return null;
		return this.map.getCenter();
	}

	/**
	 * Get current zoom level
	 */
	getZoom(): number | null {
		if (!this.map) return null;
		return this.map.getZoom();
	}

	/**
	 * Get current bounds
	 */
	getBounds(): maplibregl.LngLatBounds | null {
		if (!this.map) return null;
		return this.map.getBounds();
	}

	/**
	 * Check if a point is currently visible on the map
	 */
	isPointVisible(point: [number, number]): boolean {
		if (!this.map) return false;
		const bounds = this.map.getBounds();
		if (!bounds) return false;
		return bounds.contains(point);
	}

	/**
	 * Ease to a location (slower, smoother animation)
	 */
	easeTo(center: [number, number], zoom?: number, duration: number = 2000): void {
		if (!this.map) return;

		this.map.easeTo({
			center,
			zoom: zoom ?? this.map.getZoom(),
			duration,
			easing: (t) => t * (2 - t) // Ease out quad
		});
	}

	/**
	 * Set the default zoom level for operations
	 */
	setDefaultZoom(zoom: number): void {
		this.defaultZoom = zoom;
	}

	/**
	 * Get the current bearing (rotation) of the map
	 */
	getBearing(): number | null {
		if (!this.map) return null;
		return this.map.getBearing();
	}

	/**
	 * Rotate the map to a specific bearing
	 */
	rotateTo(bearing: number, duration: number = 500): void {
		if (!this.map) return;

		this.map.rotateTo(bearing, {
			duration
		});
	}

	/**
	 * Reset map rotation to north
	 */
	resetNorth(duration: number = 500): void {
		this.rotateTo(0, duration);
	}
}

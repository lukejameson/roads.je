import maplibregl from 'maplibre-gl';

/**
 * Manages the selection marker on the map
 */
export class SelectionMarkerManager {
	private map: maplibregl.Map;
	private marker: maplibregl.Marker | null = null;

	constructor(map: maplibregl.Map) {
		this.map = map;
	}

	/**
	 * Update the selection marker position
	 */
	update(location: { lng: number; lat: number } | null): void {
		// Remove existing marker
		if (this.marker) {
			this.marker.remove();
			this.marker = null;
		}

		// Add new marker if location is provided
		if (location) {
			const el = document.createElement('div');
			el.className = 'selection-marker';
			el.style.width = '32px';
			el.style.height = '32px';
			el.style.borderRadius = '50%';
			el.style.backgroundColor = '#2563eb';
			el.style.border = '4px solid white';
			el.style.boxShadow = '0 2px 8px rgba(0,0,0,0.4)';

			this.marker = new maplibregl.Marker(el)
				.setLngLat([location.lng, location.lat])
				.addTo(this.map);
		}
	}

	/**
	 * Cleanup and remove marker
	 */
	cleanup(): void {
		if (this.marker) {
			this.marker.remove();
			this.marker = null;
		}
	}
}

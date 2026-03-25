/**
 * Debug Roads Layer Manager
 * Renders road polygon geometries for admin debugging
 */

import type maplibregl from 'maplibre-gl';
import { getRoadsInBounds } from '$lib/offline/completeRoadCache';

const DEBUG_ROADS_SOURCE = 'debug-roads';
const DEBUG_ROADS_FILL_LAYER = 'debug-roads-fill';
const DEBUG_ROADS_OUTLINE_LAYER = 'debug-roads-outline';

export class DebugRoadsManager {
	private map: maplibregl.Map;
	private enabled: boolean = false;
	private updateTimeout: ReturnType<typeof setTimeout> | null = null;
	private eventListenersAdded: boolean = false;
	private readonly DEBUG = true; // Set to false to disable all debug logging

	// Store event handlers so they can be properly removed
	private mouseMoveHandler = (e: maplibregl.MapLayerMouseEvent) => {
		if (e.features && e.features.length > 0) {
			this.map.getCanvas().style.cursor = 'pointer';
		}
	};

	private mouseLeaveHandler = () => {
		this.map.getCanvas().style.cursor = '';
	};

	private clickHandler = (e: maplibregl.MapLayerMouseEvent) => {
		if (e.features && e.features.length > 0) {
			const feature = e.features[0];
			const properties = feature.properties;

			new (this.map as any).Popup()
				.setLngLat(e.lngLat)
				.setHTML(
					`<div style="padding: 8px;">
						<strong>${properties?.road || 'Unknown Road'}</strong><br/>
						<small>Parish: ${properties?.parish || 'Unknown'}</small><br/>
						<small>USRN: ${properties?.usrn || 'N/A'}</small>
					</div>`
				)
				.addTo(this.map);
		}
	};

	constructor(map: maplibregl.Map) {
		this.map = map;
	}

	private log(...args: any[]) {
		if (this.DEBUG) {
			console.log('[Debug Roads]', ...args);
		}
	}

	private warn(...args: any[]) {
		if (this.DEBUG) {
			console.warn('[Debug Roads]', ...args);
		}
	}

	private error(...args: any[]) {
		if (this.DEBUG) {
			console.error('[Debug Roads]', ...args);
		}
	}

	/**
	 * Enable debug mode and show road polygons
	 */
	async enable() {
		if (this.enabled) return;
		this.enabled = true;

		this.log('Enabling road polygon visualization');

		// Ensure map style is fully loaded
		if (!this.map.isStyleLoaded()) {
			this.log('Waiting for map style to load...');
			await new Promise<void>(resolve => {
				this.map.once('styledata', () => {
					this.log('Map style loaded');
					resolve();
				});
			});
		}

		// Small delay to ensure map is fully ready
		await new Promise(resolve => setTimeout(resolve, 100));

		// Add source and layers
		this.addLayersIfNeeded();

		// Small delay to ensure layers are added
		await new Promise(resolve => setTimeout(resolve, 50));

		// Load initial roads
		await this.updateRoads();

		// Update roads when map moves (debounced)
		this.map.on('moveend', this.handleMapMove);

		this.log('Enabled successfully');
	}

	/**
	 * Disable debug mode and hide road polygons
	 */
	disable() {
		if (!this.enabled) return;
		this.enabled = false;

		this.log('Disabling road polygon visualization');

		// Remove event listener
		this.map.off('moveend', this.handleMapMove);

		// Remove layers and source
		this.removeLayers();

		this.log('Disabled successfully');
	}

	/**
	 * Add source and layers if they don't exist
	 */
	private addLayersIfNeeded() {
		// Add source
		if (!this.map.getSource(DEBUG_ROADS_SOURCE)) {
			this.map.addSource(DEBUG_ROADS_SOURCE, {
				type: 'geojson',
				data: {
					type: 'FeatureCollection',
					features: []
				}
			});
			this.log('Added source');
		}

		// Add fill layer - make it more visible with higher opacity
		if (!this.map.getLayer(DEBUG_ROADS_FILL_LAYER)) {
			// Add the layer (no beforeId means it goes on top)
			this.map.addLayer({
				id: DEBUG_ROADS_FILL_LAYER,
				type: 'fill',
				source: DEBUG_ROADS_SOURCE,
				paint: {
					'fill-color': '#00ff00',
					'fill-opacity': 0.25  // Increased from 0.15 for better visibility
				}
			});
			this.log('Added fill layer');
		}

		// Add outline layer - make lines thicker and more visible
		if (!this.map.getLayer(DEBUG_ROADS_OUTLINE_LAYER)) {
			this.map.addLayer({
				id: DEBUG_ROADS_OUTLINE_LAYER,
				type: 'line',
				source: DEBUG_ROADS_SOURCE,
				paint: {
					'line-color': '#00ff00',
					'line-width': 2,  // Increased from 1.5
					'line-opacity': 0.8  // Increased from 0.6
				}
			});
			this.log('Added outline layer');
		}

		// Add event listeners only once
		if (!this.eventListenersAdded) {
			// Add hover effect
			this.map.on('mousemove', DEBUG_ROADS_FILL_LAYER, this.mouseMoveHandler);
			this.map.on('mouseleave', DEBUG_ROADS_FILL_LAYER, this.mouseLeaveHandler);
			// Add click handler to show road info
			this.map.on('click', DEBUG_ROADS_FILL_LAYER, this.clickHandler);

			this.eventListenersAdded = true;
		}
	}

	/**
	 * Remove layers and source
	 */
	private removeLayers() {
		// Remove event listeners first
		if (this.eventListenersAdded) {
			this.map.off('mousemove', DEBUG_ROADS_FILL_LAYER, this.mouseMoveHandler);
			this.map.off('mouseleave', DEBUG_ROADS_FILL_LAYER, this.mouseLeaveHandler);
			this.map.off('click', DEBUG_ROADS_FILL_LAYER, this.clickHandler);
			this.eventListenersAdded = false;
		}

		if (this.map.getLayer(DEBUG_ROADS_OUTLINE_LAYER)) {
			this.map.removeLayer(DEBUG_ROADS_OUTLINE_LAYER);
		}

		if (this.map.getLayer(DEBUG_ROADS_FILL_LAYER)) {
			this.map.removeLayer(DEBUG_ROADS_FILL_LAYER);
		}

		if (this.map.getSource(DEBUG_ROADS_SOURCE)) {
			this.map.removeSource(DEBUG_ROADS_SOURCE);
		}
	}

	/**
	 * Handle map move event (debounced)
	 */
	private handleMapMove = () => {
		if (this.updateTimeout) {
			clearTimeout(this.updateTimeout);
		}

		this.updateTimeout = setTimeout(() => {
			this.updateRoads();
		}, 500);
	};

	/**
	 * Update roads - shows ALL roads on the island (not just viewport)
	 */
	private async updateRoads() {
		if (!this.enabled) return;

		try {
			const bounds = this.map.getBounds();
			if (!bounds) return;

			const sw = bounds.getSouthWest();
			const ne = bounds.getNorthEast();

			// Get current data version first
			const versionResponse = await fetch('/api/roads-data/version');
			if (!versionResponse.ok) {
				this.error('Failed to fetch data version');
				return;
			}
			const versionData = await versionResponse.json();

			if (!versionData.roads || !versionData.roads.dataVersion) {
				this.error('No roads data available. Please import roads data first.');
				return;
			}

			const dataVersion = versionData.roads.dataVersion;

			this.log('Using data version', dataVersion);

			// Fetch ALL roads from API (fetch all pages)
			const allRoads: any[] = [];
			let page = 0;
			const limit = 1000;

			while (true) {
				const response = await fetch(`/api/roads-data/roads?page=${page}&limit=${limit}&dataVersion=${dataVersion}`);

				if (!response.ok) {
					this.error('Failed to fetch roads page', page, response.statusText);
					const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
					this.error('Error details', errorData);
					break;
				}

				const data = await response.json();
				if (!data.roads || data.roads.length === 0) {
					break;
				}

				allRoads.push(...data.roads);

				// If we got less than the limit, we've reached the end
				if (data.roads.length < limit) {
					break;
				}

				page++;

				// Safety limit
				if (page > 10) {
					this.error('Safety limit reached (10 pages)');
					break;
				}
			}

			this.log(`Loaded ${allRoads.length} roads`);

			if (allRoads.length === 0) {
				this.warn('No roads found in database. Please run data extraction from /admin/data-extraction first.');
				return;
			}

			// Convert to GeoJSON features (all roads)
			const features = allRoads
				.filter((road: any) => road.geometry && road.geometry.type === 'Polygon')
				.map((road: any) => ({
					type: 'Feature' as const,
					geometry: road.geometry,
					properties: {
						usrn: road.usrn,
						road: road.road,
						parish: road.parish
					}
				}));

			this.log(`Created ${features.length} valid GeoJSON features (filtered from ${allRoads.length} roads)`);

			if (features.length === 0) {
				this.error('No valid polygon geometries found. Check that road data has valid geometry.');
				return;
			}

			// Update source
			const source = this.map.getSource(DEBUG_ROADS_SOURCE) as maplibregl.GeoJSONSource;
			if (source) {
				source.setData({
					type: 'FeatureCollection',
					features
				});
				this.log('Updated map source with features');
			} else {
				this.error('Source not found');
			}
		} catch (error) {
			this.error('Failed to update debug roads:', error);
		}
	}

	/**
	 * Check if debug mode is enabled
	 */
	isEnabled(): boolean {
		return this.enabled;
	}
}

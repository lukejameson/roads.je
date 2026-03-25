/**
 * Geometry utility functions for calculating bearings and distances
 */

import type { GeoJSONGeometry } from '$lib/types';

/**
 * Calculate the bearing (angle) between two points in degrees
 * Returns angle clockwise from north (0-360)
 */
export function calculateBearing(
	lon1: number,
	lat1: number,
	lon2: number,
	lat2: number
): number {
	const φ1 = (lat1 * Math.PI) / 180;
	const φ2 = (lat2 * Math.PI) / 180;
	const Δλ = ((lon2 - lon1) * Math.PI) / 180;

	const y = Math.sin(Δλ) * Math.cos(φ2);
	const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);

	const θ = Math.atan2(y, x);
	const bearing = ((θ * 180) / Math.PI + 360) % 360;

	return bearing;
}

/**
 * Calculate distance between two points in meters (Haversine formula)
 */
export function calculateDistance(
	lon1: number,
	lat1: number,
	lon2: number,
	lat2: number
): number {
	const R = 6371e3; // Earth's radius in meters
	const φ1 = (lat1 * Math.PI) / 180;
	const φ2 = (lat2 * Math.PI) / 180;
	const Δφ = ((lat2 - lat1) * Math.PI) / 180;
	const Δλ = ((lon2 - lon1) * Math.PI) / 180;

	const a =
		Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
		Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
	const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

	return R * c;
}

/**
 * Find the closest point on a line segment to a given point
 * Returns the coordinates and the parameter t (0-1) along the segment
 */
function closestPointOnSegment(
	px: number,
	py: number,
	x1: number,
	y1: number,
	x2: number,
	y2: number
): { lon: number; lat: number; t: number } {
	const dx = x2 - x1;
	const dy = y2 - y1;

	if (dx === 0 && dy === 0) {
		// Segment is a point
		return { lon: x1, lat: y1, t: 0 };
	}

	// Calculate parameter t along the line segment (0 = start, 1 = end)
	let t = ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy);
	t = Math.max(0, Math.min(1, t)); // Clamp to [0, 1]

	// Calculate closest point
	const lon = x1 + t * dx;
	const lat = y1 + t * dy;

	return { lon, lat, t };
}

/**
 * Result of calculating closure bearing and snapped position
 */
export interface ClosureAlignmentResult {
	bearing: number;
	snappedLon: number;
	snappedLat: number;
}

/**
 * Calculate the bearing of a closure line at the point closest to a given sign position
 * and return the snapped position on the line
 */
export function calculateClosureAlignment(
	geometry: GeoJSONGeometry | null | undefined,
	signLon: number,
	signLat: number
): ClosureAlignmentResult | null {
	if (!geometry) return null;

	// Extract coordinates from various geometry types
	let coordinates: number[][] = [];

	// Handle the custom GeoJSONGeometry type which has flexible coordinates
	const coords = geometry.coordinates;
	const type = geometry.type;

	if (type === 'LineString') {
		// coordinates is number[][]
		coordinates = coords as unknown as number[][];
	} else if (type === 'MultiLineString') {
		// For MultiLineString, use the first line
		const multiCoords = coords as unknown as number[][][];
		if (multiCoords.length > 0) {
			coordinates = multiCoords[0];
		}
	} else if (type === 'Polygon') {
		// For Polygon, use the outer ring
		const polygonCoords = coords as unknown as number[][][];
		if (polygonCoords.length > 0) {
			coordinates = polygonCoords[0];
		}
	} else if (type === 'MultiPolygon') {
		// For MultiPolygon, use the first polygon's outer ring
		const multiPolygonCoords = coords as unknown as number[][][][];
		if (multiPolygonCoords.length > 0 && multiPolygonCoords[0].length > 0) {
			coordinates = multiPolygonCoords[0][0];
		}
	}

	if (coordinates.length < 2) return null;

	// Find the closest segment to the sign
	let minDistance = Infinity;
	let closestSegmentIndex = 0;
	let closestPoint: { lon: number; lat: number; t: number } | null = null;

	for (let i = 0; i < coordinates.length - 1; i++) {
		const [x1, y1] = coordinates[i];
		const [x2, y2] = coordinates[i + 1];

		const point = closestPointOnSegment(signLon, signLat, x1, y1, x2, y2);
		const distance = calculateDistance(signLon, signLat, point.lon, point.lat);

		if (distance < minDistance) {
			minDistance = distance;
			closestSegmentIndex = i;
			closestPoint = point;
		}
	}

	if (!closestPoint) return null;

	// Get the segment endpoints
	const [x1, y1] = coordinates[closestSegmentIndex];
	const [x2, y2] = coordinates[closestSegmentIndex + 1];

	// Calculate the bearing along this segment
	// Use the direction from start to end of the segment
	const bearing = calculateBearing(x1, y1, x2, y2);

	return {
		bearing,
		snappedLon: closestPoint.lon,
		snappedLat: closestPoint.lat
	};
}

/**
 * Normalize an angle to 0-360 range
 */
export function normalizeAngle(angle: number): number {
	return ((angle % 360) + 360) % 360;
}

/**
 * Calculate the smallest angular difference between two bearings
 * Returns a value between -180 and 180
 */
export function angleDifference(bearing1: number, bearing2: number): number {
	let diff = bearing2 - bearing1;
	// Normalize to -180 to 180
	while (diff > 180) diff -= 360;
	while (diff < -180) diff += 360;
	return diff;
}

/**
 * Calculate the center point of a polygon
 * @param coordinates - Polygon coordinates in format [[[lng, lat], ...]]
 * @returns Center point as { lat, lng }
 */
export function calculatePolygonCenter(coordinates: number[][][]): { lat: number; lng: number } {
	// Get the first ring (outer boundary)
	const ring = coordinates[0];
	if (!ring || ring.length === 0) {
		throw new Error('Invalid polygon coordinates');
	}

	// Find min/max bounds
	let minLng = Infinity;
	let maxLng = -Infinity;
	let minLat = Infinity;
	let maxLat = -Infinity;

	for (const [lng, lat] of ring) {
		minLng = Math.min(minLng, lng);
		maxLng = Math.max(maxLng, lng);
		minLat = Math.min(minLat, lat);
		maxLat = Math.max(maxLat, lat);
	}

	// Return center point
	return {
		lat: (minLat + maxLat) / 2,
		lng: (minLng + maxLng) / 2
	};
}

/**
 * Calculate the bounding box of a polygon
 * @param coordinates - Polygon coordinates in format [[[lng, lat], ...]]
 * @returns Bounding box as { minLng, maxLng, minLat, maxLat }
 */
export function calculateBoundingBox(coordinates: number[][][]): {
	minLng: number;
	maxLng: number;
	minLat: number;
	maxLat: number;
} {
	// Get the first ring (outer boundary)
	const ring = coordinates[0];
	if (!ring || ring.length === 0) {
		throw new Error('Invalid polygon coordinates');
	}

	// Find min/max bounds
	let minLng = Infinity;
	let maxLng = -Infinity;
	let minLat = Infinity;
	let maxLat = -Infinity;

	for (const [lng, lat] of ring) {
		minLng = Math.min(minLng, lng);
		maxLng = Math.max(maxLng, lng);
		minLat = Math.min(minLat, lat);
		maxLat = Math.max(maxLat, lat);
	}

	return { minLng, maxLng, minLat, maxLat };
}

/**
 * Check if a point is inside a polygon using ray casting algorithm
 * @param point - Point as [lng, lat]
 * @param coordinates - Polygon coordinates in format [[[lng, lat], ...]]
 * @returns true if point is inside polygon
 */
export function pointInPolygon(point: [number, number], coordinates: number[][][]): boolean {
	// Get the first ring (outer boundary)
	const ring = coordinates[0];
	if (!ring || ring.length === 0) {
		return false;
	}

	const [x, y] = point;
	let inside = false;

	// Ray casting algorithm
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const [xi, yi] = ring[i];
		const [xj, yj] = ring[j];

		const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;

		if (intersect) {
			inside = !inside;
		}
	}

	return inside;
}

/**
 * Alias for calculateDistance to match the expected function name
 * Calculate distance between two points in meters (Haversine formula)
 */
export function distance(lng1: number, lat1: number, lng2: number, lat2: number): number {
	return calculateDistance(lng1, lat1, lng2, lat2);
}

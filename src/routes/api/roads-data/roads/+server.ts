/**
 * GET /api/roads-data/roads
 * Returns paginated roads data
 * Query params: page (default 0), limit (default 500, max 1000), dataVersion (required)
 */

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { roads, roadPostcodeMetadata } from '$lib/server/db/schema';
import { eq, asc } from 'drizzle-orm';

export const GET: RequestHandler = async ({ url }) => {
	try {
		// Parse query parameters
		const page = parseInt(url.searchParams.get('page') || '0');
		const limit = Math.min(parseInt(url.searchParams.get('limit') || '500'), 1000);
		const requestedVersion = url.searchParams.get('dataVersion');

		if (page < 0) {
			return error(400, 'Page must be >= 0');
		}

		if (limit < 1 || limit > 1000) {
			return error(400, 'Limit must be between 1 and 1000');
		}

		// Get current data version
		const metadata = await db
			.select({ dataVersion: roadPostcodeMetadata.dataVersion })
			.from(roadPostcodeMetadata)
			.where(eq(roadPostcodeMetadata.key, 'roads'))
			.limit(1);

		if (metadata.length === 0) {
			return error(404, 'No roads data available');
		}

		const currentVersion = metadata[0].dataVersion;

		// Validate requested version matches current version (prevent mid-sync version changes)
		if (requestedVersion && requestedVersion !== currentVersion) {
			return json(
				{
					error: 'Data version mismatch',
					message:
						'Requested data version does not match current version. Please re-sync from beginning.',
					currentVersion
				},
				{ status: 409 }
			);
		}

		// Calculate offset
		const offset = page * limit;

		// Fetch roads with pagination
		const roadsData = await db
			.select()
			.from(roads)
			.where(eq(roads.dataVersion, currentVersion))
			.orderBy(asc(roads.usrn))
			.limit(limit + 1) // Fetch one extra to check if there are more
			.offset(offset);

		// Check if there are more pages
		const hasMore = roadsData.length > limit;
		const returnedRoads = hasMore ? roadsData.slice(0, limit) : roadsData;

		// Calculate total pages (approximate)
		const totalRecordsResult = await db
			.select({ totalRecords: roadPostcodeMetadata.totalRecords })
			.from(roadPostcodeMetadata)
			.where(eq(roadPostcodeMetadata.key, 'roads'))
			.limit(1);

		const totalRecords = totalRecordsResult[0]?.totalRecords || 0;
		const totalPages = Math.ceil(totalRecords / limit);

		// Format roads data for client
		const formattedRoads = returnedRoads.map((road) => ({
			usrn: road.usrn,
			road: road.road,
			parish: road.parish,
			geometry: road.geometry,
			centerLat: parseFloat(road.centerLat),
			centerLng: parseFloat(road.centerLng),
			bbox: {
				minLng: parseFloat(road.bboxMinLng),
				minLat: parseFloat(road.bboxMinLat),
				maxLng: parseFloat(road.bboxMaxLng),
				maxLat: parseFloat(road.bboxMaxLat)
			},
			lastUpdated: road.updatedAt.getTime(),
			version: 1
		}));

		return json(
			{
				roads: formattedRoads,
				hasMore,
				currentPage: page,
				totalPages,
				dataVersion: currentVersion
			},
			{
				headers: {
					'Cache-Control': 'public, max-age=86400' // Cache for 24 hours
				}
			}
		);
	} catch (err) {
		console.error('Error fetching roads:', err);
		const message = err instanceof Error ? err.message : 'Unknown error';
		return error(500, `Failed to fetch roads: ${message}`);
	}
};

/**
 * GET /api/roads-data/postcodes
 * Returns paginated postcodes data
 * Query params: page (default 0), limit (default 500, max 1000), dataVersion (required)
 */

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { postcodes, roadPostcodeMetadata } from '$lib/server/db/schema';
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
			.where(eq(roadPostcodeMetadata.key, 'postcodes'))
			.limit(1);

		if (metadata.length === 0) {
			return error(404, 'No postcodes data available');
		}

		const currentVersion = metadata[0].dataVersion;

		// Validate requested version matches current version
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

		// Fetch postcodes with pagination
		const postcodesData = await db
			.select()
			.from(postcodes)
			.where(eq(postcodes.dataVersion, currentVersion))
			.orderBy(asc(postcodes.postcode))
			.limit(limit + 1) // Fetch one extra to check if there are more
			.offset(offset);

		// Check if there are more pages
		const hasMore = postcodesData.length > limit;
		const returnedPostcodes = hasMore ? postcodesData.slice(0, limit) : postcodesData;

		// Calculate total pages
		const totalRecordsResult = await db
			.select({ totalRecords: roadPostcodeMetadata.totalRecords })
			.from(roadPostcodeMetadata)
			.where(eq(roadPostcodeMetadata.key, 'postcodes'))
			.limit(1);

		const totalRecords = totalRecordsResult[0]?.totalRecords || 0;
		const totalPages = Math.ceil(totalRecords / limit);

		// Format postcodes data for client
		const formattedPostcodes = returnedPostcodes.map((postcode) => ({
			postcode: postcode.postcode,
			lat: parseFloat(postcode.lat),
			lng: parseFloat(postcode.lng),
			count: postcode.count,
			lastUpdated: postcode.updatedAt.getTime(),
			version: 1
		}));

		return json(
			{
				postcodes: formattedPostcodes,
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
		console.error('Error fetching postcodes:', err);
		const message = err instanceof Error ? err.message : 'Unknown error';
		return error(500, `Failed to fetch postcodes: ${message}`);
	}
};

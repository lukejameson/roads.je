/**
 * GET /api/roads-data/search/postcodes
 * Search postcodes by prefix
 * Query params: q (query string, min 2 chars), limit (default 20, max 50)
 */

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { postcodes, roadPostcodeMetadata } from '$lib/server/db/schema';
import { eq, sql } from 'drizzle-orm';

export const GET: RequestHandler = async ({ url }) => {
	try {
		const query = url.searchParams.get('q');
		const limit = Math.min(parseInt(url.searchParams.get('limit') || '20'), 50);

		// Validate query
		if (!query || query.trim().length < 2) {
			return error(400, 'Query must be at least 2 characters');
		}

		// Normalize query: remove spaces and uppercase
		const searchQuery = query.trim().toUpperCase().replace(/\s+/g, '');

		// Get current data version
		const metadata = await db
			.select({ dataVersion: roadPostcodeMetadata.dataVersion })
			.from(roadPostcodeMetadata)
			.where(eq(roadPostcodeMetadata.key, 'postcodes'))
			.limit(1);

		if (metadata.length === 0) {
			return json({ postcodes: [] });
		}

		const currentVersion = metadata[0].dataVersion;

		// Search postcodes by prefix (normalize stored postcodes by removing spaces)
		const postcodesData = await db
			.select()
			.from(postcodes)
			.where(
				sql`${postcodes.dataVersion} = ${currentVersion} AND REPLACE(${postcodes.postcode}, ' ', '') LIKE ${searchQuery + '%'}`
			)
			.orderBy(postcodes.postcode)
			.limit(limit);

		// Format results
		const formattedPostcodes = postcodesData.map((postcode) => ({
			postcode: postcode.postcode,
			lat: parseFloat(postcode.lat),
			lng: parseFloat(postcode.lng),
			count: postcode.count,
			lastUpdated: postcode.updatedAt.getTime(),
			version: 1
		}));

		return json(
			{ postcodes: formattedPostcodes },
			{
				headers: {
					'Cache-Control': 'public, max-age=300' // Cache for 5 minutes
				}
			}
		);
	} catch (err) {
		console.error('Error searching postcodes:', err);
		const message = err instanceof Error ? err.message : 'Unknown error';
		return error(500, `Search failed: ${message}`);
	}
};

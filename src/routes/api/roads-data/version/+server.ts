/**
 * GET /api/roads-data/version
 * Returns current data versions and metadata for roads and postcodes
 */

import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { roadPostcodeMetadata } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';

export const GET: RequestHandler = async () => {
	try {
		// Fetch metadata for roads and postcodes separately
		const [roadsMetadataResult, postcodesMetadataResult] = await Promise.all([
			db
				.select()
				.from(roadPostcodeMetadata)
				.where(eq(roadPostcodeMetadata.key, 'roads'))
				.limit(1),
			db
				.select()
				.from(roadPostcodeMetadata)
				.where(eq(roadPostcodeMetadata.key, 'postcodes'))
				.limit(1)
		]);

		const roadsMetadata = roadsMetadataResult[0];
		const postcodesMetadata = postcodesMetadataResult[0];

		return json(
			{
				roads: roadsMetadata
					? {
							dataVersion: roadsMetadata.dataVersion,
							totalRecords: roadsMetadata.totalRecords,
							lastUpdated: roadsMetadata.lastUpdatedAt.toISOString()
					  }
					: null,
				postcodes: postcodesMetadata
					? {
							dataVersion: postcodesMetadata.dataVersion,
							totalRecords: postcodesMetadata.totalRecords,
							lastUpdated: postcodesMetadata.lastUpdatedAt.toISOString()
					  }
					: null
			},
			{
				headers: {
					'Cache-Control': 'public, max-age=3600' // Cache for 1 hour
				}
			}
		);
	} catch (err) {
		console.error('Error fetching data versions:', err);
		return json(
			{
				roads: null,
				postcodes: null,
				error: 'Failed to fetch data versions'
			},
			{ status: 500 }
		);
	}
};

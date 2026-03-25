/**
 * Server load function for admin data extraction page
 * Fetches current metadata about roads and postcodes data
 */

import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { roadPostcodeMetadata } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';

export const load: PageServerLoad = async ({ locals }) => {
	// Check if user is authenticated and is admin
	if (!locals.user) {
		throw redirect(303, '/login?redirect=/admin/data-extraction');
	}

	if (locals.user.role !== 'admin') {
		throw redirect(303, '/');
	}

	// Fetch metadata for roads and postcodes
	const roadsMetadata = await db
		.select()
		.from(roadPostcodeMetadata)
		.where(eq(roadPostcodeMetadata.key, 'roads'))
		.limit(1);

	const postcodesMetadata = await db
		.select()
		.from(roadPostcodeMetadata)
		.where(eq(roadPostcodeMetadata.key, 'postcodes'))
		.limit(1);

	return {
		roads: roadsMetadata.length > 0 ? roadsMetadata[0] : null,
		postcodes: postcodesMetadata.length > 0 ? postcodesMetadata[0] : null
	};
};

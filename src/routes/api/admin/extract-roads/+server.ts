/**
 * Admin endpoint for extracting roads and postcodes from ArcGIS to PostgreSQL
 * POST /api/admin/extract-roads
 * Auth: Admin only
 */

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	extractRoadsToDatabase,
	extractPostcodesToDatabase,
	extractAllToDatabase
} from '$lib/server/roadDataExtraction';

export const POST: RequestHandler = async ({ request, locals }) => {
	// Check authentication
	if (!locals.user) {
		return error(401, 'Authentication required');
	}

	// Check admin role
	if (locals.user.role !== 'admin') {
		return error(403, 'Admin access required');
	}

	try {
		const body = await request.json();
		const { type } = body;

		// Validate extraction type
		if (!type || !['roads', 'postcodes', 'all'].includes(type)) {
			return error(400, 'Invalid extraction type. Must be "roads", "postcodes", or "all"');
		}

		let result: {
			success: boolean;
			roadsExtracted?: number;
			postcodesExtracted?: number;
			dataVersion?: string;
			errors: string[];
		};

		// Perform extraction based on type
		switch (type) {
			case 'roads':
				result = await extractRoadsToDatabase();
				return json({
					success: result.success,
					message: result.success
						? `Successfully extracted ${result.roadsExtracted} roads`
						: 'Road extraction failed',
					roadsExtracted: result.roadsExtracted,
					dataVersion: new Date().toISOString().split('T')[0],
					errors: result.errors
				});

			case 'postcodes':
				result = await extractPostcodesToDatabase();
				return json({
					success: result.success,
					message: result.success
						? `Successfully extracted ${result.postcodesExtracted} postcodes`
						: 'Postcode extraction failed',
					postcodesExtracted: result.postcodesExtracted,
					dataVersion: new Date().toISOString().split('T')[0],
					errors: result.errors
				});

			case 'all':
			default:
				result = await extractAllToDatabase();
				return json({
					success: result.success,
					message: result.success
						? `Successfully extracted ${result.roadsExtracted} roads and ${result.postcodesExtracted} postcodes`
						: 'Extraction failed',
					roadsExtracted: result.roadsExtracted,
					postcodesExtracted: result.postcodesExtracted,
					dataVersion: result.dataVersion,
					errors: result.errors
				});
		}
	} catch (err) {
		console.error('Extraction error:', err);
		const message = err instanceof Error ? err.message : 'Unknown error occurred';
		return error(500, `Extraction failed: ${message}`);
	}
};

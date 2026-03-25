/**
 * POST /api/user/debug-mode
 * Toggle debug mode for current user (admin only)
 * Debug mode shows road polygon geometries on the map
 */

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { users } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';

export const POST: RequestHandler = async ({ request, locals }) => {
	// Check authentication
	if (!locals.user) {
		return error(401, 'Authentication required');
	}

	// Only admins can use debug mode
	if (locals.user.role !== 'admin') {
		return error(403, 'Debug mode is only available for administrators');
	}

	try {
		const body = await request.json();
		const { enabled } = body;

		if (typeof enabled !== 'boolean') {
			return error(400, 'Invalid request body. Expected { enabled: boolean }');
		}

		// Update user's debug mode setting
		await db.update(users).set({ debugMode: enabled }).where(eq(users.id, locals.user.id));

		return json({
			success: true,
			debugMode: enabled
		});
	} catch (err) {
		console.error('Error updating debug mode:', err);
		const message = err instanceof Error ? err.message : 'Unknown error';
		return error(500, `Failed to update debug mode: ${message}`);
	}
};

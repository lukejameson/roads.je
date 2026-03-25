import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db, users } from '$lib/server/db';
import { eq } from 'drizzle-orm';

export const PATCH: RequestHandler = async ({ params, request, locals }) => {
	// Check admin authentication
	if (!locals.user || locals.user.role !== 'admin') {
		throw error(403, 'Admin access required');
	}

	const { userId } = params;
	const body = await request.json();
	const { role, ban } = body;

	const updateData: Record<string, unknown> = {};

	// Handle role change
	if (role !== undefined) {
		// Validate role
		if (role !== 'user' && role !== 'admin') {
			throw error(400, 'Invalid role');
		}

		// Prevent admin from demoting themselves
		if (userId === locals.user.id && role === 'user') {
			throw error(400, 'Cannot demote yourself');
		}

		updateData.role = role;
	}

	// Handle ban/unban
	if (ban !== undefined) {
		// Prevent admin from banning themselves
		if (userId === locals.user.id) {
			throw error(400, 'Cannot ban yourself');
		}

		updateData.bannedAt = ban ? new Date() : null;
	}

	if (Object.keys(updateData).length === 0) {
		throw error(400, 'No updates provided');
	}

	// Update user
	const [updatedUser] = await db.update(users)
		.set(updateData)
		.where(eq(users.id, userId))
		.returning();

	if (!updatedUser) {
		throw error(404, 'User not found');
	}

	return json({ user: updatedUser });
};

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db, userClosures, type ClosureStatus } from '$lib/server/db';
import { inArray } from 'drizzle-orm';

const VALID_STATUSES: ClosureStatus[] = ['active', 'resolved', 'hidden'];

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.user || locals.user.role !== 'admin') {
		throw error(403, 'Admin access required');
	}

	const body = await request.json();
	const { ids, action, status } = body;

	if (!Array.isArray(ids) || ids.length === 0) {
		throw error(400, 'ids must be a non-empty array');
	}

	if (!action || !['update_status', 'delete'].includes(action)) {
		throw error(400, 'Invalid action');
	}

	if (action === 'update_status') {
		if (!status || !VALID_STATUSES.includes(status)) {
			throw error(400, 'Invalid status');
		}

		const updateData: Record<string, unknown> = {
			status,
			updatedAt: new Date()
		};

		if (status === 'resolved') {
			updateData.resolvedAt = new Date();
		}

		await db.update(userClosures)
			.set(updateData)
			.where(inArray(userClosures.id, ids));

		return json({ success: true, updated: ids.length });
	}

	if (action === 'delete') {
		await db.delete(userClosures)
			.where(inArray(userClosures.id, ids));

		return json({ success: true, deleted: ids.length });
	}

	throw error(400, 'Unknown action');
};

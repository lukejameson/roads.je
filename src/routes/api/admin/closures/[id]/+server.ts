import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db, userClosures, type ClosureStatus } from '$lib/server/db';
import { eq } from 'drizzle-orm';

const VALID_STATUSES: ClosureStatus[] = ['active', 'resolved', 'hidden'];

export const PATCH: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user || locals.user.role !== 'admin') {
		throw error(403, 'Admin access required');
	}

	const { id } = params;
	const body = await request.json();
	const { status, trust_score } = body;

	const [closure] = await db.select()
		.from(userClosures)
		.where(eq(userClosures.id, id));

	if (!closure) {
		throw error(404, 'Closure not found');
	}

	const updateData: Record<string, unknown> = {
		updatedAt: new Date()
	};

	if (status !== undefined) {
		if (!VALID_STATUSES.includes(status)) {
			throw error(400, 'Invalid status');
		}
		updateData.status = status;

		if (status === 'resolved' && closure.status !== 'resolved') {
			updateData.resolvedAt = new Date();
		}
	}

	if (trust_score !== undefined) {
		if (typeof trust_score !== 'number') {
			throw error(400, 'trust_score must be a number');
		}
		updateData.trustScore = trust_score;
	}

	await db.update(userClosures)
		.set(updateData)
		.where(eq(userClosures.id, id));

	const [updated] = await db.select()
		.from(userClosures)
		.where(eq(userClosures.id, id));

	return json({ closure: updated });
};

export const DELETE: RequestHandler = async ({ params, locals }) => {
	if (!locals.user || locals.user.role !== 'admin') {
		throw error(403, 'Admin access required');
	}

	const { id } = params;

	const [closure] = await db.select()
		.from(userClosures)
		.where(eq(userClosures.id, id));

	if (!closure) {
		throw error(404, 'Closure not found');
	}

	// Delete the closure (photos and votes will be cascade deleted)
	await db.delete(userClosures)
		.where(eq(userClosures.id, id));

	return json({ success: true });
};

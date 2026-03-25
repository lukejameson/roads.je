import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db, userClosures, photos, votes } from '$lib/server/db';
import { eq } from 'drizzle-orm';
import { broadcastDataRefresh } from '$lib/server/broadcast';

export const GET: RequestHandler = async ({ params }) => {
	const { id } = params;

	const [closure] = await db.select()
		.from(userClosures)
		.where(eq(userClosures.id, id));

	if (!closure) {
		throw error(404, 'Closure not found');
	}

	const closurePhotos = await db.select()
		.from(photos)
		.where(eq(photos.userClosureId, id));

	const closureVotes = await db.select()
		.from(votes)
		.where(eq(votes.userClosureId, id));

	const voteCounts = {
		confirm: closureVotes.filter(v => v.voteType === 'confirm').length,
		dispute: closureVotes.filter(v => v.voteType === 'dispute').length,
		resolved: closureVotes.filter(v => v.voteType === 'resolved').length
	};

	return json({
		closure: {
			...closure,
			photos: closurePhotos.map(p => ({
				id: p.id,
				url: `/storage/photos/${p.filename}`
			})),
			voteCounts
		}
	});
};

export const DELETE: RequestHandler = async ({ params, locals }) => {
	if (!locals.user) {
		throw error(401, 'Authentication required');
	}

	const { id } = params;

	const [closure] = await db.select()
		.from(userClosures)
		.where(eq(userClosures.id, id));

	if (!closure) {
		throw error(404, 'Closure not found');
	}

	// Only owner or admin can delete
	if (closure.userId !== locals.user.id && locals.user.role !== 'admin') {
		throw error(403, 'Not authorized to delete this closure');
	}

	// Delete associated photos from filesystem
	const closurePhotos = await db.select()
		.from(photos)
		.where(eq(photos.userClosureId, id));

	const { unlink } = await import('fs/promises');
	for (const photo of closurePhotos) {
		try {
			await unlink(photo.filepath);
		} catch (e) {
			console.error(`Failed to delete photo file: ${photo.filepath}`);
		}
	}

	// Delete closure (cascades to photos and votes)
	await db.delete(userClosures).where(eq(userClosures.id, id));

	// Invalidate cache and notify clients
	broadcastDataRefresh();

	return json({ success: true });
};

export const PATCH: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user) {
		throw error(401, 'Authentication required');
	}

	const { id } = params;

	const [closure] = await db.select()
		.from(userClosures)
		.where(eq(userClosures.id, id));

	if (!closure) {
		throw error(404, 'Closure not found');
	}

	// Only owner or admin can edit
	if (closure.userId !== locals.user.id && locals.user.role !== 'admin') {
		throw error(403, 'Not authorized to edit this closure');
	}

	const body = await request.json();
	const {
		location_name,
		type,
		severity,
		description,
		start_time,
		end_time
	} = body;

	// Build update object (only include provided fields)
	const updates: any = {
		updatedAt: new Date()
	};

	if (location_name !== undefined) updates.locationName = location_name;
	if (type !== undefined) updates.type = type;
	if (severity !== undefined) updates.severity = severity;
	if (description !== undefined) updates.description = description;
	if (start_time !== undefined) updates.startTime = new Date(start_time);
	if (end_time !== undefined) {
		updates.endTime = end_time ? new Date(end_time) : null;
	}

	const [updated] = await db
		.update(userClosures)
		.set(updates)
		.where(eq(userClosures.id, id))
		.returning();

	// Fetch photos for the updated closure
	const closurePhotos = await db.select()
		.from(photos)
		.where(eq(photos.userClosureId, id));

	// Fetch votes for the updated closure
	const closureVotes = await db.select()
		.from(votes)
		.where(eq(votes.userClosureId, id));

	const voteCounts = {
		confirm: closureVotes.filter(v => v.voteType === 'confirm').length,
		dispute: closureVotes.filter(v => v.voteType === 'dispute').length,
		resolved: closureVotes.filter(v => v.voteType === 'resolved').length
	};

	// Invalidate cache and notify clients
	broadcastDataRefresh();

	return json({
		closure: {
			...updated,
			photos: closurePhotos.map(p => ({
				id: p.id,
				url: `/storage/photos/${p.filename}`,
				uploadedAt: p.uploadedAt
			})),
			voteCounts
		}
	});
};

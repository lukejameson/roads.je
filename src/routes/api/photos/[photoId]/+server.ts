import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db, photos, userClosures } from '$lib/server/db';
import { eq } from 'drizzle-orm';
import { unlink } from 'fs/promises';
import { join } from 'path';
import { config } from '$lib/server/env';

export const DELETE: RequestHandler = async ({ params, locals }) => {
	if (!locals.user) {
		throw error(401, 'Authentication required');
	}

	const { photoId } = params;

	// Get photo info with closure owner
	const [photo] = await db.select({
		id: photos.id,
		filename: photos.filename,
		userClosureId: photos.userClosureId,
		userId: userClosures.userId
	})
		.from(photos)
		.leftJoin(userClosures, eq(photos.userClosureId, userClosures.id))
		.where(eq(photos.id, photoId));

	if (!photo) {
		throw error(404, 'Photo not found');
	}

	// Check if user is authorized (owner or admin)
	const isOwner = photo.userId === locals.user.id;
	const isAdmin = locals.user.role === 'admin';

	if (!isOwner && !isAdmin) {
		throw error(403, 'You can only delete your own photos');
	}

	// Delete from database
	await db.delete(photos)
		.where(eq(photos.id, photoId));

	// Delete file from filesystem
	try {
		const filepath = join(config.photos.storagePath, photo.filename);
		await unlink(filepath);
	} catch (err) {
		console.error('Failed to delete photo file:', err);
		// Continue anyway - database record is deleted
	}

	return json({ success: true });
};

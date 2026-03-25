import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db, photos } from '$lib/server/db';
import { eq } from 'drizzle-orm';
import { unlink } from 'fs/promises';
import { join } from 'path';
import { config } from '$lib/server/env';

export const DELETE: RequestHandler = async ({ params, locals }) => {
	if (!locals.user || locals.user.role !== 'admin') {
		throw error(403, 'Admin access required');
	}

	const { photoId } = params;

	// Get photo info
	const [photo] = await db.select()
		.from(photos)
		.where(eq(photos.id, photoId));

	if (!photo) {
		throw error(404, 'Photo not found');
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

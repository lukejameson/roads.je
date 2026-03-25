import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db, photos, userClosures } from '$lib/server/db';
import { eq } from 'drizzle-orm';
import { countPhotosForClosure } from '$lib/server/photos';

const MAX_PHOTOS = 3;

export const POST: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user) {
		throw error(401, 'Authentication required');
	}

	const { id } = params;
	const body = await request.json();
	const { photo_ids } = body;

	if (!photo_ids || !Array.isArray(photo_ids)) {
		throw error(400, 'photo_ids array required');
	}

	// Check if closure exists and user owns it
	const [closure] = await db.select()
		.from(userClosures)
		.where(eq(userClosures.id, id));

	if (!closure) {
		throw error(404, 'Closure not found');
	}

	if (closure.userId !== locals.user.id && locals.user.role !== 'admin') {
		throw error(403, 'Not authorized');
	}

	// Check current photo count
	const currentCount = await countPhotosForClosure(id);
	const availableSlots = MAX_PHOTOS - currentCount;

	if (availableSlots <= 0) {
		throw error(400, `Maximum ${MAX_PHOTOS} photos allowed`);
	}

	const idsToAttach = photo_ids.slice(0, availableSlots);

	// Attach photos
	for (const photoId of idsToAttach) {
		// Verify photo exists and isn't already attached
		const [photo] = await db.select()
			.from(photos)
			.where(eq(photos.id, photoId));

		if (photo && !photo.userClosureId) {
			await db.update(photos)
				.set({ userClosureId: id })
				.where(eq(photos.id, photoId));
		}
	}

	// Get updated photos
	const attachedPhotos = await db.select()
		.from(photos)
		.where(eq(photos.userClosureId, id));

	return json({
		photos: attachedPhotos.map(p => ({
			id: p.id,
			url: `/storage/photos/${p.filename}`
		}))
	});
};

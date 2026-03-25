import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { processAndSavePhoto, createPhotoRecord } from '$lib/server/photos';
import { config } from '$lib/server/env';
import { checkRateLimit, RATE_LIMITS, getRateLimitHeaders } from '$lib/server/ratelimit';

const MAX_SIZE_BYTES = config.photos.maxSizeMb * 1024 * 1024;

export const POST: RequestHandler = async ({ request, locals, getClientAddress }) => {
	if (!locals.user) {
		throw error(401, 'Authentication required');
	}

	const ip = getClientAddress();
	const rateLimit = checkRateLimit(`upload:${locals.user.id}`, RATE_LIMITS.authenticated);

	if (!rateLimit.allowed) {
		return json(
			{ error: 'Too many requests' },
			{ status: 429, headers: getRateLimitHeaders(rateLimit) }
		);
	}

	const formData = await request.formData();
	const file = formData.get('file') as File | null;

	if (!file) {
		throw error(400, 'No file provided');
	}

	// Validate file type
	const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
	if (!allowedTypes.includes(file.type)) {
		throw error(400, 'Invalid file type. Allowed: JPEG, PNG, WebP, GIF');
	}

	// Validate file size
	if (file.size > MAX_SIZE_BYTES) {
		throw error(400, `File too large. Maximum size: ${config.photos.maxSizeMb}MB`);
	}

	const buffer = Buffer.from(await file.arrayBuffer());
	const { filename, filepath, filesize } = await processAndSavePhoto(buffer, file.name);

	const photo = await createPhotoRecord(null, filename, filepath, filesize);

	return json({
		id: photo.id,
		url: `/storage/photos/${filename}`
	}, { status: 201, headers: getRateLimitHeaders(rateLimit) });
};

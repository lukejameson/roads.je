import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db, userClosures, photos, votes, type ClosureType, type Severity } from '$lib/server/db';
import { and, eq, gte, lte, ne, or, isNull } from 'drizzle-orm';
import { checkRateLimit, RATE_LIMITS, getRateLimitHeaders } from '$lib/server/ratelimit';
import { broadcastDataRefresh } from '$lib/server/broadcast';

const VALID_TYPES: ClosureType[] = ['accident', 'tree_down', 'flooding', 'event', 'roadworks', 'other'];
const VALID_SEVERITIES: Severity[] = ['low', 'medium', 'high'];

export const GET: RequestHandler = async ({ url }) => {
	const status = url.searchParams.get('status') || 'active';
	const minScore = parseInt(url.searchParams.get('minScore') || '0', 10);
	const dateFrom = url.searchParams.get('dateFrom');
	const dateTo = url.searchParams.get('dateTo');

	const conditions = [
		ne(userClosures.status, 'hidden'),
		gte(userClosures.trustScore, minScore)
	];

	if (status && status !== 'all') {
		conditions.push(eq(userClosures.status, status as 'active' | 'resolved' | 'hidden'));
	}

	// Date filtering: show closures active within the date range
	if (dateFrom) {
		// Closure should not have ended before dateFrom (endTime is null or >= dateFrom)
		const dateCondition = or(isNull(userClosures.endTime), gte(userClosures.endTime, new Date(dateFrom)));
		if (dateCondition) conditions.push(dateCondition);
	}

	if (dateTo) {
		// Closure should have started by dateTo
		conditions.push(lte(userClosures.startTime, new Date(dateTo)));
	}

	const closures = await db.select()
		.from(userClosures)
		.where(and(...conditions))
		.orderBy(userClosures.createdAt);

	// Get photos and vote counts for each closure
	const closuresWithDetails = await Promise.all(
		closures.map(async (closure) => {
			const closurePhotos = await db.select()
				.from(photos)
				.where(eq(photos.userClosureId, closure.id));

			const closureVotes = await db.select()
				.from(votes)
				.where(eq(votes.userClosureId, closure.id));

			const voteCounts = {
				confirm: closureVotes.filter(v => v.voteType === 'confirm').length,
				dispute: closureVotes.filter(v => v.voteType === 'dispute').length,
				resolved: closureVotes.filter(v => v.voteType === 'resolved').length
			};

			return {
				...closure,
				photos: closurePhotos.map(p => ({
					id: p.id,
					url: `/storage/photos/${p.filename}`
				})),
				voteCounts
			};
		})
	);

	return json({
		closures: closuresWithDetails,
		count: closuresWithDetails.length
	});
};

export const POST: RequestHandler = async ({ request, locals, getClientAddress }) => {
	// Require authentication for submissions
	if (!locals.user) {
		throw error(401, 'Authentication required');
	}

	const ip = getClientAddress();
	const config = RATE_LIMITS.authenticated;
	const rateLimit = checkRateLimit(`submit:${locals.user.id}`, config);

	if (!rateLimit.allowed) {
		return json(
			{ error: 'Too many requests' },
			{ status: 429, headers: getRateLimitHeaders(rateLimit) }
		);
	}

	const body = await request.json();
	const { location_name, lat, lng, type, severity, description, start_time, end_time, photo_ids, share_username } = body;

	// Validation
	if (!location_name || !lat || !lng || !type || !severity || !start_time) {
		throw error(400, 'Missing required fields');
	}

	if (!VALID_TYPES.includes(type)) {
		throw error(400, 'Invalid closure type');
	}

	if (!VALID_SEVERITIES.includes(severity)) {
		throw error(400, 'Invalid severity level');
	}

	const latitude = parseFloat(lat);
	const longitude = parseFloat(lng);

	if (isNaN(latitude) || isNaN(longitude)) {
		throw error(400, 'Invalid coordinates');
	}

	// Trust score: authenticated users get 5
	const trustScore = 5;

	// Set submittedBy if user wants to share their username
	const submittedBy = share_username && locals.user.username ? locals.user.username : null;

	const [closure] = await db.insert(userClosures).values({
		userId: locals.user.id,
		submittedBy,
		locationName: location_name,
		latitude: latitude.toString(),
		longitude: longitude.toString(),
		type,
		severity,
		description: description || null,
		startTime: new Date(start_time),
		endTime: end_time ? new Date(end_time) : null,
		trustScore,
		status: 'active'
	}).returning();

	// Attach photos if provided
	if (photo_ids && Array.isArray(photo_ids) && photo_ids.length > 0) {
		const validPhotoIds = photo_ids.slice(0, 3); // Max 3 photos
		for (const photoId of validPhotoIds) {
			await db.update(photos)
				.set({ userClosureId: closure.id })
				.where(eq(photos.id, photoId));
		}
	}

	// Invalidate cache and notify clients
	broadcastDataRefresh();

	return json({ closure }, { status: 201, headers: getRateLimitHeaders(rateLimit) });
};

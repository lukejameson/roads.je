import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db, comments, users, officialClosures, userClosures } from '$lib/server/db';
import { eq, and, desc } from 'drizzle-orm';
import { checkRateLimit, RATE_LIMITS, getRateLimitHeaders } from '$lib/server/ratelimit';
import { filterContent, sanitizeContent } from '$lib/server/contentFilter';

// UUID validation regex
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * GET /api/closures/[type]/[id]/comments
 * Fetch all visible comments for a closure
 */
export const GET: RequestHandler = async ({ params, locals }) => {
	const { type, id } = params;

	if (type !== 'official' && type !== 'user') {
		throw error(400, 'Invalid closure type');
	}

	// Validate UUID format to prevent database errors
	if (!id || !UUID_REGEX.test(id)) {
		throw error(400, 'Invalid closure ID');
	}

	// Note: We don't verify closure exists for GET requests - just return empty comments
	// This handles cases where cached closure data references deleted closures gracefully

	// Build query based on closure type
	const whereCondition = type === 'official'
		? and(eq(comments.officialClosureId, id), eq(comments.status, 'visible'))
		: and(eq(comments.userClosureId, id), eq(comments.status, 'visible'));

	try {
		const result = await db
			.select({
				id: comments.id,
				content: comments.content,
				createdAt: comments.createdAt,
				userId: comments.userId,
				username: users.username
			})
			.from(comments)
			.leftJoin(users, eq(comments.userId, users.id))
			.where(whereCondition)
			.orderBy(desc(comments.createdAt));

		const commentData = result.map(c => ({
			id: c.id,
			content: c.content,
			author: {
				id: c.userId,
				username: c.username
			},
			createdAt: c.createdAt.toISOString(),
			isOwner: locals.user?.id === c.userId,
			canDelete: locals.user?.id === c.userId || locals.user?.role === 'admin'
		}));

		return json({
			comments: commentData,
			total: commentData.length
		});
	} catch (e) {
		console.error('Database error fetching comments:', e);
		throw error(500, 'Failed to load comments');
	}
};

/**
 * POST /api/closures/[type]/[id]/comments
 * Create a new comment (requires authentication)
 */
export const POST: RequestHandler = async ({ params, request, locals }) => {
	// Require authentication
	if (!locals.user) {
		throw error(401, 'Authentication required');
	}

	// Rate limiting
	const rateLimit = checkRateLimit(`comment:${locals.user.id}`, RATE_LIMITS.authenticated);
	if (!rateLimit.allowed) {
		return json(
			{ error: 'Too many requests' },
			{ status: 429, headers: getRateLimitHeaders(rateLimit) }
		);
	}

	const { type, id } = params;

	if (type !== 'official' && type !== 'user') {
		throw error(400, 'Invalid closure type');
	}

	const body = await request.json();
	const { content } = body;

	// Validate content
	if (!content || typeof content !== 'string') {
		throw error(400, 'Comment content is required');
	}

	const trimmedContent = content.trim();
	if (trimmedContent.length === 0) {
		throw error(400, 'Comment cannot be empty');
	}

	if (trimmedContent.length > 2000) {
		throw error(400, 'Comment too long (max 2000 characters)');
	}

	// Content filtering - check for profanity, spam, etc.
	const filterResult = filterContent(trimmedContent);
	if (!filterResult.isValid) {
		throw error(400, filterResult.reason || 'Comment contains inappropriate content');
	}

	// Sanitize content for storage
	const sanitizedContent = sanitizeContent(trimmedContent);

	// Verify closure exists
	if (type === 'official') {
		const [closure] = await db.select({ id: officialClosures.id })
			.from(officialClosures)
			.where(eq(officialClosures.id, id));
		if (!closure) throw error(404, 'Closure not found');
	} else {
		const [closure] = await db.select({ id: userClosures.id })
			.from(userClosures)
			.where(eq(userClosures.id, id));
		if (!closure) throw error(404, 'Closure not found');
	}

	// Insert comment
	const [newComment] = await db.insert(comments).values({
		officialClosureId: type === 'official' ? id : null,
		userClosureId: type === 'user' ? id : null,
		userId: locals.user.id,
		content: sanitizedContent
	}).returning();

	return json({
		success: true,
		comment: {
			id: newComment.id,
			content: newComment.content,
			author: {
				id: locals.user.id,
				username: locals.user.username
			},
			createdAt: newComment.createdAt.toISOString(),
			isOwner: true,
			canDelete: true
		}
	}, { status: 201, headers: getRateLimitHeaders(rateLimit) });
};

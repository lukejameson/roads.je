import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db, comments, commentReports, type ReportReason } from '$lib/server/db';
import { eq, and } from 'drizzle-orm';
import { checkRateLimit, getRateLimitHeaders } from '$lib/server/ratelimit';
import { sanitizeContent } from '$lib/server/contentFilter';

const VALID_REASONS: ReportReason[] = ['spam', 'harassment', 'misinformation', 'inappropriate', 'other'];

/**
 * POST /api/comments/[commentId]/report
 * Report a comment for moderation
 */
export const POST: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user) {
		throw error(401, 'Authentication required');
	}

	// Rate limit reports (10 per minute)
	const rateLimit = checkRateLimit(`report:${locals.user.id}`, { windowMs: 60000, maxRequests: 10 });
	if (!rateLimit.allowed) {
		return json(
			{ error: 'Too many requests' },
			{ status: 429, headers: getRateLimitHeaders(rateLimit) }
		);
	}

	const { commentId } = params;

	// Verify comment exists and is visible
	const [comment] = await db.select()
		.from(comments)
		.where(eq(comments.id, commentId));

	if (!comment || comment.status !== 'visible') {
		throw error(404, 'Comment not found');
	}

	// Cannot report own comment
	if (comment.userId === locals.user.id) {
		throw error(400, 'Cannot report your own comment');
	}

	const body = await request.json();
	const { reason, details } = body;

	if (!reason || !VALID_REASONS.includes(reason)) {
		throw error(400, 'Invalid report reason');
	}

	// Check for existing report from this user
	const [existingReport] = await db.select()
		.from(commentReports)
		.where(and(
			eq(commentReports.commentId, commentId),
			eq(commentReports.reporterId, locals.user.id)
		));

	if (existingReport) {
		throw error(400, 'You have already reported this comment');
	}

	// Create report with sanitized details
	const sanitizedDetails = details?.trim() ? sanitizeContent(details.trim()).slice(0, 500) : null;

	await db.insert(commentReports).values({
		commentId,
		reporterId: locals.user.id,
		reason,
		details: sanitizedDetails
	});

	return json({ success: true }, { headers: getRateLimitHeaders(rateLimit) });
};

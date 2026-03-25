import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db, commentReports, comments, users } from '$lib/server/db';
import { eq, sql } from 'drizzle-orm';

/**
 * PATCH /api/admin/reports/[reportId]
 * Handle a report - dismiss, hide comment, or ban user
 */
export const PATCH: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user) {
		throw error(401, 'Authentication required');
	}

	if (locals.user.role !== 'admin') {
		throw error(403, 'Admin access required');
	}

	const { reportId } = params;

	// Verify report exists
	const [report] = await db.select()
		.from(commentReports)
		.where(eq(commentReports.id, reportId));

	if (!report) {
		throw error(404, 'Report not found');
	}

	const body = await request.json();
	const { action } = body;

	if (!action || !['dismiss', 'hide_comment', 'hide_and_warn', 'ban_user'].includes(action)) {
		throw error(400, 'Invalid action');
	}

	// Get the comment info for actions that need it
	const [comment] = await db.select()
		.from(comments)
		.where(eq(comments.id, report.commentId));

	if (!comment) {
		throw error(404, 'Comment not found');
	}

	const now = new Date();

	// Handle the action
	switch (action) {
		case 'dismiss':
			// Just mark the report as dismissed
			await db.update(commentReports)
				.set({
					status: 'dismissed',
					reviewedBy: locals.user.id,
					reviewedAt: now
				})
				.where(eq(commentReports.id, reportId));
			break;

		case 'hide_comment':
			// Hide the comment and mark report as reviewed
			await db.update(comments)
				.set({ status: 'hidden', updatedAt: now })
				.where(eq(comments.id, report.commentId));

			await db.update(commentReports)
				.set({
					status: 'reviewed',
					reviewedBy: locals.user.id,
					reviewedAt: now
				})
				.where(eq(commentReports.id, reportId));
			break;

		case 'hide_and_warn':
			// Hide comment and decrease user reputation
			await db.update(comments)
				.set({ status: 'hidden', updatedAt: now })
				.where(eq(comments.id, report.commentId));

			// Decrease reputation by 10 points
			await db
				.update(users)
				.set({
					reputationScore: sql`GREATEST(0, ${users.reputationScore} - 10)`
				})
				.where(eq(users.id, comment.userId));

			await db.update(commentReports)
				.set({
					status: 'reviewed',
					reviewedBy: locals.user.id,
					reviewedAt: now
				})
				.where(eq(commentReports.id, reportId));
			break;

		case 'ban_user':
			// Hide comment and ban the user
			await db.update(comments)
				.set({ status: 'hidden', updatedAt: now })
				.where(eq(comments.id, report.commentId));

			await db.update(users)
				.set({ bannedAt: now })
				.where(eq(users.id, comment.userId));

			await db.update(commentReports)
				.set({
					status: 'reviewed',
					reviewedBy: locals.user.id,
					reviewedAt: now
				})
				.where(eq(commentReports.id, reportId));
			break;
	}

	return json({
		success: true,
		action,
		reportId
	});
};

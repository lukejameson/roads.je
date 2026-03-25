import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db, comments } from '$lib/server/db';
import { eq } from 'drizzle-orm';

/**
 * DELETE /api/comments/[commentId]
 * Delete a comment (soft delete - sets status to 'deleted')
 * Only the comment owner or admin can delete
 */
export const DELETE: RequestHandler = async ({ params, locals }) => {
	if (!locals.user) {
		throw error(401, 'Authentication required');
	}

	const { commentId } = params;

	const [comment] = await db.select()
		.from(comments)
		.where(eq(comments.id, commentId));

	if (!comment) {
		throw error(404, 'Comment not found');
	}

	// Authorization: owner or admin
	if (comment.userId !== locals.user.id && locals.user.role !== 'admin') {
		throw error(403, 'Not authorized to delete this comment');
	}

	// Soft delete - set status to 'deleted'
	await db.update(comments)
		.set({ status: 'deleted', updatedAt: new Date() })
		.where(eq(comments.id, commentId));

	return json({ success: true });
};

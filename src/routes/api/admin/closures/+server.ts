import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db, userClosures, photos, votes, users } from '$lib/server/db';
import { eq, sql } from 'drizzle-orm';

export const GET: RequestHandler = async ({ locals, url }) => {
	if (!locals.user || locals.user.role !== 'admin') {
		throw error(403, 'Admin access required');
	}

	const status = url.searchParams.get('status');
	const page = parseInt(url.searchParams.get('page') || '1', 10);
	const limit = parseInt(url.searchParams.get('limit') || '50', 10);
	const offset = (page - 1) * limit;

	const closures = status
		? await db.select()
			.from(userClosures)
			.where(eq(userClosures.status, status as 'active' | 'resolved' | 'hidden'))
			.orderBy(userClosures.createdAt)
			.limit(limit)
			.offset(offset)
		: await db.select()
			.from(userClosures)
			.orderBy(userClosures.createdAt)
			.limit(limit)
			.offset(offset);

	// Enrich with user info, photos, and vote counts
	const enrichedClosures = await Promise.all(
		closures.map(async (closure) => {
			let user = null;
			if (closure.userId) {
				const [u] = await db.select({
					id: users.id,
					email: users.email
				}).from(users).where(eq(users.id, closure.userId));
				user = u || null;
			}

			const closurePhotos = await db.select()
				.from(photos)
				.where(eq(photos.userClosureId, closure.id));

			const closureVotes = await db.select()
				.from(votes)
				.where(eq(votes.userClosureId, closure.id));

			return {
				...closure,
				user,
				photos: closurePhotos.map(p => ({
					id: p.id,
					url: `/storage/photos/${p.filename}`
				})),
				voteCounts: {
					confirm: closureVotes.filter(v => v.voteType === 'confirm').length,
					dispute: closureVotes.filter(v => v.voteType === 'dispute').length,
					resolved: closureVotes.filter(v => v.voteType === 'resolved').length
				}
			};
		})
	);

	return json({
		closures: enrichedClosures,
		page,
		limit
	});
};

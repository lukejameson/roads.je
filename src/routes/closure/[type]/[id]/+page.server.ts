import { error, redirect } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { officialClosures, userClosures, photos, votes } from '$lib/server/db/schema';
import { eq, sql } from 'drizzle-orm';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const { type, id } = params;

	if (type !== 'official' && type !== 'user') {
		throw error(404, 'Invalid closure type');
	}

	// Validate UUID format
	const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
	if (!uuidRegex.test(id)) {
		throw error(404, 'Invalid closure ID');
	}

	if (type === 'official') {
		const closure = await db
			.select()
			.from(officialClosures)
			.where(eq(officialClosures.id, id))
			.limit(1);

		if (closure.length === 0) {
			throw error(404, 'Closure not found');
		}

		return {
			closureType: 'official' as const,
			closure: closure[0]
		};
	} else {
		// User closure - also fetch photos and vote counts
		const closure = await db
			.select()
			.from(userClosures)
			.where(eq(userClosures.id, id))
			.limit(1);

		if (closure.length === 0) {
			throw error(404, 'Closure not found');
		}

		// Fetch photos
		const closurePhotos = await db
			.select({
				id: photos.id,
				filepath: photos.filepath
			})
			.from(photos)
			.where(eq(photos.userClosureId, id));

		// Fetch vote counts
		const voteCounts = await db
			.select({
				voteType: votes.voteType,
				count: sql<number>`count(*)::int`
			})
			.from(votes)
			.where(eq(votes.userClosureId, id))
			.groupBy(votes.voteType);

		const counts = {
			confirm: 0,
			dispute: 0,
			resolved: 0
		};

		voteCounts.forEach(v => {
			if (v.voteType in counts) {
				counts[v.voteType as keyof typeof counts] = v.count;
			}
		});

		return {
			closureType: 'user' as const,
			closure: {
				...closure[0],
				photos: closurePhotos.map(p => ({
					id: p.id,
					url: `/uploads/${p.filepath}`
				})),
				voteCounts: counts
			}
		};
	}
};

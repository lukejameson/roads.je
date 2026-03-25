import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db, officialClosures, userClosures } from '$lib/server/db';
import { and, eq, gte, lte, or, isNull, count, max } from 'drizzle-orm';
import { computeServerHash } from '$lib/utils/dataHash';

/**
 * Lightweight endpoint for polling - returns a hash to detect changes
 * Much faster than fetching all closure data
 */
export const GET: RequestHandler = async ({ url }) => {
	// Get date range from params (same logic as main closures endpoint)
	const today = new Date();
	today.setHours(0, 0, 0, 0);

	const oneWeekLater = new Date(today);
	oneWeekLater.setDate(oneWeekLater.getDate() + 7);

	const dateFrom = url.searchParams.get('dateFrom') || today.toISOString().split('T')[0];
	const dateTo = url.searchParams.get('dateTo') || oneWeekLater.toISOString().split('T')[0];

	const fromDate = new Date(dateFrom);
	const toDate = new Date(dateTo);

	// Count official closures in date range
	const officialConditions = [
		or(isNull(officialClosures.endDate), gte(officialClosures.endDate, fromDate)),
		or(isNull(officialClosures.startDate), lte(officialClosures.startDate, toDate))
	];

	const [officialResult] = await db
		.select({
			count: count(),
			lastUpdate: max(officialClosures.fetchedAt)
		})
		.from(officialClosures)
		.where(and(...officialConditions));

	// Count active user closures in date range
	const userConditions = [
		eq(userClosures.status, 'active'),
		or(isNull(userClosures.endTime), gte(userClosures.endTime, fromDate)),
		lte(userClosures.startTime, toDate)
	];

	const [userResult] = await db
		.select({
			count: count(),
			lastUpdate: max(userClosures.updatedAt)
		})
		.from(userClosures)
		.where(and(...userConditions));

	// Compute hash from counts and timestamps
	const hash = computeServerHash(
		officialResult?.count ?? 0,
		userResult?.count ?? 0,
		officialResult?.lastUpdate ?? null,
		userResult?.lastUpdate ?? null
	);

	return json({
		hash,
		officialCount: officialResult?.count ?? 0,
		userCount: userResult?.count ?? 0
	}, {
		headers: {
			// Short cache to prevent hammering, but still responsive
			'Cache-Control': 'public, max-age=30'
		}
	});
};

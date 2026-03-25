import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db, apiCache } from '$lib/server/db';
import { eq } from 'drizzle-orm';

export const GET: RequestHandler = async () => {
	let dbStatus = 'ok';
	let cacheStatus = 'unknown';

	try {
		// Test database connection
		const [cache] = await db.select()
			.from(apiCache)
			.where(eq(apiCache.cacheKey, 'official_closures'));

		if (cache) {
			cacheStatus = cache.expiresAt > new Date() ? 'fresh' : 'stale';
		} else {
			cacheStatus = 'empty';
		}
	} catch (error) {
		dbStatus = 'error';
		cacheStatus = 'error';
	}

	return json({
		status: dbStatus === 'ok' ? 'healthy' : 'unhealthy',
		timestamp: new Date().toISOString(),
		database: dbStatus,
		cache: cacheStatus
	});
};

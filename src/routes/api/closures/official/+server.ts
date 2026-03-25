import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db, officialClosures, officialSigns, adhocNotices } from '$lib/server/db';
import { and, eq, gte, lte, or, isNull } from 'drizzle-orm';
import { refreshOfficialClosures, refreshOfficialSigns, refreshAdhocNotices } from '$lib/server/arcgis';
import { shouldFilterFinishedOfficialClosure, shouldFilterFinishedOfficialSign } from '$lib/types';

export const GET: RequestHandler = async ({ url }) => {
	const status = url.searchParams.get('status');

	// Default to today if no dateFrom provided
	const today = new Date();
	today.setHours(0, 0, 0, 0);

	// Default to 1 week from today if no dateTo provided
	const oneWeekLater = new Date(today);
	oneWeekLater.setDate(oneWeekLater.getDate() + 7);

	const dateFrom = url.searchParams.get('dateFrom') || today.toISOString().split('T')[0];
	const dateTo = url.searchParams.get('dateTo') || oneWeekLater.toISOString().split('T')[0];

	// Validate date range (max 30 days to prevent hitting ArcGIS 2000 data point limit)
	const fromDate = new Date(dateFrom);
	const toDate = new Date(dateTo);
	const daysDiff = Math.ceil((toDate.getTime() - fromDate.getTime()) / (1000 * 60 * 60 * 24));

	if (daysDiff > 30) {
		return json({
			error: 'Date range cannot exceed 30 days (ArcGIS API limit)',
			maxDays: 30
		}, { status: 400 });
	}

	// Always fetch fresh data from ArcGIS for the requested date range
	try {
		await Promise.all([
			refreshOfficialClosures(dateFrom, dateTo),
			refreshOfficialSigns(dateFrom, dateTo),
			refreshAdhocNotices(dateFrom, dateTo)
		]);
	} catch (error) {
		console.error('Failed to refresh official data:', error);
	}

	const conditions = [];

	if (status) {
		conditions.push(eq(officialClosures.status, status));
	}

	// Date filtering: show closures active within the date range
	// Closure should not have ended before dateFrom (endDate >= dateFrom or endDate is null)
	conditions.push(or(isNull(officialClosures.endDate), gte(officialClosures.endDate, fromDate)));
	// Closure should have started by dateTo (startDate <= dateTo or startDate is null)
	conditions.push(or(isNull(officialClosures.startDate), lte(officialClosures.startDate, toDate)));

	let closures = conditions.length > 0
		? await db.select().from(officialClosures).where(and(...conditions))
		: await db.select().from(officialClosures);

	// Filter out closures with status="Finished" (truly complete, shouldn't be shown)
	closures = closures.filter(closure => {
		return !shouldFilterFinishedOfficialClosure(closure);
	});

	// Also fetch signs with date filtering
	const signConditions = [];
	signConditions.push(or(isNull(officialSigns.endDate), gte(officialSigns.endDate, fromDate)));
	signConditions.push(or(isNull(officialSigns.startDate), lte(officialSigns.startDate, toDate)));

	let signs = await db.select().from(officialSigns).where(and(...signConditions));

	// Filter out signs with status="Finished" (work complete, signs should be removed)
	signs = signs.filter(sign => {
		return !shouldFilterFinishedOfficialSign(sign);
	});

	// Fetch adhoc notices with date filtering
	const adhocConditions = [];
	adhocConditions.push(or(isNull(adhocNotices.endDate), gte(adhocNotices.endDate, fromDate)));
	adhocConditions.push(or(isNull(adhocNotices.startDate), lte(adhocNotices.startDate, toDate)));

	const adhoc = await db.select().from(adhocNotices).where(and(...adhocConditions));

	return json({
		closures,
		signs,
		adhoc,
		count: closures.length,
		signsCount: signs.length,
		adhocCount: adhoc.length
	});
};

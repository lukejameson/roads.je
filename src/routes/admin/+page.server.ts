import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { db, userClosures, users, photos, votes, officialClosures, siteSettings, comments, commentReports } from '$lib/server/db';
import { eq, desc, sql, gte, inArray, and } from 'drizzle-orm';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) {
		throw redirect(302, '/login');
	}

	if (locals.user.role !== 'admin') {
		throw redirect(302, '/');
	}

	// Get all users
	const allUsers = await db.select({
		id: users.id,
		email: users.email,
		username: users.username,
		role: users.role,
		reputationScore: users.reputationScore,
		emailVerified: users.emailVerified,
		bannedAt: users.bannedAt,
		createdAt: users.createdAt,
		lastLogin: users.lastLogin
	}).from(users).orderBy(desc(users.createdAt));

	// Get stats
	const [userCount] = await db.select({ count: sql<number>`count(*)::int` }).from(users);
	const [closureCount] = await db.select({ count: sql<number>`count(*)::int` }).from(userClosures);
	const [officialCount] = await db.select({ count: sql<number>`count(*)::int` }).from(officialClosures);
	const [photoCount] = await db.select({ count: sql<number>`count(*)::int` }).from(photos);
	const [voteCount] = await db.select({ count: sql<number>`count(*)::int` }).from(votes);

	// Active closures (past 7 days)
	const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
	const [recentClosures] = await db.select({ count: sql<number>`count(*)::int` })
		.from(userClosures)
		.where(gte(userClosures.createdAt, sevenDaysAgo));

	// Closures by status
	const closuresByStatus = await db.select({
		status: userClosures.status,
		count: sql<number>`count(*)::int`
	}).from(userClosures).groupBy(userClosures.status);

	// Top contributors
	const topContributors = await db.select({
		userId: userClosures.userId,
		email: users.email,
		username: users.username,
		count: sql<number>`count(*)::int`
	})
		.from(userClosures)
		.innerJoin(users, eq(userClosures.userId, users.id))
		.groupBy(userClosures.userId, users.email, users.username)
		.orderBy(desc(sql`count(*)`))
		.limit(10);

	const allClosures = await db.select()
		.from(userClosures)
		.orderBy(desc(userClosures.createdAt))
		.limit(100);

	// Get all photos with closure and user info
	const allPhotos = await db.select({
		id: photos.id,
		filename: photos.filename,
		filesize: photos.filesize,
		uploadedAt: photos.uploadedAt,
		closureId: photos.userClosureId,
		closureLocation: sql<string | null>`${userClosures.locationName}`,
		userId: sql<string | null>`${userClosures.userId}`
	})
		.from(photos)
		.leftJoin(userClosures, eq(photos.userClosureId, userClosures.id))
		.orderBy(desc(photos.uploadedAt))
		.limit(200);

	// Get user activity breakdown (closures per user) - only for users with closures
	const userActivity = await db.select({
		userId: sql<string>`${userClosures.userId}`,
		email: users.email,
		username: users.username,
		totalClosures: sql<number>`count(*)::int`,
		activeClosures: sql<number>`count(case when ${userClosures.status} = 'active' then 1 end)::int`,
		resolvedClosures: sql<number>`count(case when ${userClosures.status} = 'resolved' then 1 end)::int`,
		hiddenClosures: sql<number>`count(case when ${userClosures.status} = 'hidden' then 1 end)::int`,
		lastSubmission: sql<Date>`max(${userClosures.createdAt})`
	})
		.from(userClosures)
		.innerJoin(users, eq(userClosures.userId, users.id))
		.where(sql`${userClosures.userId} IS NOT NULL`)
		.groupBy(userClosures.userId, users.email, users.username)
		.orderBy(desc(sql`count(*)`))
		.limit(50);

	// Detect potential duplicates - temporarily disabled for performance
	const potentialDuplicates = { rows: [] };

	// Get all users for the closures in one query
	const userIds = allClosures.map(c => c.userId).filter(Boolean) as string[];
	const closureUsers = userIds.length > 0
		? await db.select({
			id: users.id,
			email: users.email
		}).from(users).where(inArray(users.id, userIds))
		: [];

	const userMap = new Map(closureUsers.map(u => [u.id, u]));

	// Get all photos for the closures in one query
	const closureIds = allClosures.map(c => c.id);
	const allClosurePhotos = closureIds.length > 0
		? await db.select()
			.from(photos)
			.where(inArray(photos.userClosureId, closureIds))
		: [];

	const photoMap = new Map<string, typeof allClosurePhotos>();
	allClosurePhotos.forEach(p => {
		if (p.userClosureId) {
			const existing = photoMap.get(p.userClosureId) || [];
			existing.push(p);
			photoMap.set(p.userClosureId, existing);
		}
	});

	// Get all votes for the closures in one query
	const allClosureVotes = closureIds.length > 0
		? await db.select()
			.from(votes)
			.where(inArray(votes.userClosureId, closureIds))
		: [];

	const voteMap = new Map<string, typeof allClosureVotes>();
	allClosureVotes.forEach(v => {
		const existing = voteMap.get(v.userClosureId) || [];
		existing.push(v);
		voteMap.set(v.userClosureId, existing);
	});

	// Enrich closures with user, photos, and votes
	const enrichedClosures = allClosures.map(closure => {
		const user = closure.userId ? userMap.get(closure.userId) || null : null;
		const closurePhotos = photoMap.get(closure.id) || [];
		const closureVotes = voteMap.get(closure.id) || [];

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
	});

	// Get pending comment reports with comment and user info
	const pendingReports = await db
		.select({
			reportId: commentReports.id,
			reason: commentReports.reason,
			details: commentReports.details,
			reportedAt: commentReports.createdAt,
			reportStatus: commentReports.status,
			commentId: comments.id,
			commentContent: comments.content,
			commentStatus: comments.status,
			commentCreatedAt: comments.createdAt,
			commentAuthorId: comments.userId,
			commentAuthorUsername: sql<string | null>`author.username`,
			commentAuthorEmail: sql<string>`author.email`,
			reporterId: commentReports.reporterId,
			reporterUsername: sql<string | null>`reporter.username`,
			reporterEmail: sql<string>`reporter.email`,
		})
		.from(commentReports)
		.innerJoin(comments, eq(commentReports.commentId, comments.id))
		.innerJoin(
			sql`${users} as author`,
			sql`author.id = ${comments.userId}`
		)
		.innerJoin(
			sql`${users} as reporter`,
			sql`reporter.id = ${commentReports.reporterId}`
		)
		.where(eq(commentReports.status, 'pending'))
		.orderBy(desc(commentReports.createdAt))
		.limit(100);

	// Get report stats
	const [pendingReportCount] = await db
		.select({ count: sql<number>`count(*)::int` })
		.from(commentReports)
		.where(eq(commentReports.status, 'pending'));

	const [totalReportCount] = await db
		.select({ count: sql<number>`count(*)::int` })
		.from(commentReports);

	const [totalCommentCount] = await db
		.select({ count: sql<number>`count(*)::int` })
		.from(comments)
		.where(eq(comments.status, 'visible'));

	// Get layer visibility settings
	const [layerSetting] = await db
		.select()
		.from(siteSettings)
		.where(eq(siteSettings.key, 'layer_visibility'));

	const layerVisibility = (layerSetting?.value as {
		busStops: boolean;
		busRoutes: boolean;
		roadRestrictions: boolean;
		schoolZones: boolean;
		roadEmbargos: boolean;
	}) || {
		busStops: false,
		busRoutes: false,
		roadRestrictions: false,
		schoolZones: false,
		roadEmbargos: false
	};

	return {
		users: allUsers,
		closures: enrichedClosures,
		photos: allPhotos,
		userActivity,
		potentialDuplicates: potentialDuplicates.rows as Array<{
			id1: string;
			location1: string;
			created1: Date;
			id2: string;
			location2: string;
			created2: Date;
			distance_meters: number;
		}>,
		layerVisibility,
		pendingReports,
		stats: {
			totalUsers: userCount.count,
			totalClosures: closureCount.count,
			totalOfficialClosures: officialCount.count,
			totalPhotos: photoCount.count,
			totalVotes: voteCount.count,
			totalComments: totalCommentCount.count,
			pendingReports: pendingReportCount.count,
			totalReports: totalReportCount.count,
			recentClosures: recentClosures.count,
			closuresByStatus: closuresByStatus.reduce((acc, item) => {
				acc[item.status] = item.count;
				return acc;
			}, {} as Record<string, number>),
			topContributors
		}
	};
};

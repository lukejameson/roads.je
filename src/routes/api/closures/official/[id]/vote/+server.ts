import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db, officialClosures, officialClosureVotes, users } from '$lib/server/db';
import { eq, and, or } from 'drizzle-orm';
import { checkRateLimit, RATE_LIMITS, getRateLimitHeaders } from '$lib/server/ratelimit';
import type { VoteType, OfficialDisputeReason } from '$lib/types';

const VALID_VOTE_TYPES: VoteType[] = ['confirm', 'dispute', 'resolved'];
const VALID_DISPUTE_REASONS: OfficialDisputeReason[] = ['road_open', 'wrong_dates', 'wrong_location', 'other'];
const DISPUTE_NOTIFICATION_THRESHOLD = 3;

export const POST: RequestHandler = async ({ params, request, locals, getClientAddress }) => {
	const ip = getClientAddress();
	const config = locals.user ? RATE_LIMITS.authenticated : RATE_LIMITS.anonymous;
	const rateLimit = checkRateLimit(`official-vote:${locals.user?.id || ip}`, config);

	if (!rateLimit.allowed) {
		return json(
			{ error: 'Too many requests' },
			{ status: 429, headers: getRateLimitHeaders(rateLimit) }
		);
	}

	const { id } = params;
	const body = await request.json();
	const { vote_type, dispute_reason } = body;

	if (!vote_type || !VALID_VOTE_TYPES.includes(vote_type)) {
		throw error(400, 'Invalid vote type');
	}

	// Validate dispute reason if vote type is dispute
	if (vote_type === 'dispute' && dispute_reason && !VALID_DISPUTE_REASONS.includes(dispute_reason)) {
		throw error(400, 'Invalid dispute reason');
	}

	// Check if closure exists
	const [closure] = await db.select()
		.from(officialClosures)
		.where(eq(officialClosures.id, id));

	if (!closure) {
		throw error(404, 'Closure not found');
	}

	// Check for existing vote (by user or IP)
	const existingVoteConditions = locals.user
		? or(
				and(eq(officialClosureVotes.officialClosureId, id), eq(officialClosureVotes.userId, locals.user.id)),
				and(eq(officialClosureVotes.officialClosureId, id), eq(officialClosureVotes.ipAddress, ip))
			)
		: and(eq(officialClosureVotes.officialClosureId, id), eq(officialClosureVotes.ipAddress, ip));

	const [existingVote] = await db.select()
		.from(officialClosureVotes)
		.where(existingVoteConditions);

	if (existingVote) {
		// Update existing vote
		await db.update(officialClosureVotes)
			.set({
				voteType: vote_type,
				disputeReason: vote_type === 'dispute' ? dispute_reason : null
			})
			.where(eq(officialClosureVotes.id, existingVote.id));
	} else {
		// Create new vote
		await db.insert(officialClosureVotes).values({
			officialClosureId: id,
			userId: locals.user?.id || null,
			voteType: vote_type,
			disputeReason: vote_type === 'dispute' ? dispute_reason : null,
			ipAddress: ip
		});
	}

	// Get all votes for this closure to calculate counts
	const allVotes = await db.select()
		.from(officialClosureVotes)
		.where(eq(officialClosureVotes.officialClosureId, id));

	const confirmCount = allVotes.filter(v => v.voteType === 'confirm').length;
	const disputeCount = allVotes.filter(v => v.voteType === 'dispute').length;
	const resolvedCount = allVotes.filter(v => v.voteType === 'resolved').length;

	// Check if we should notify admins about disputed closure
	let adminNotified = false;
	if (disputeCount >= DISPUTE_NOTIFICATION_THRESHOLD && !existingVote) {
		// Only notify once when threshold is reached (when this vote caused us to hit threshold)
		if (disputeCount === DISPUTE_NOTIFICATION_THRESHOLD) {
			await notifyAdminsOfDispute(closure, disputeCount, allVotes);
			adminNotified = true;
		}
	}

	return json({
		success: true,
		voteCounts: {
			confirm: confirmCount,
			dispute: disputeCount,
			resolved: resolvedCount
		},
		userVote: vote_type,
		adminNotified
	}, { headers: getRateLimitHeaders(rateLimit) });
};

// Helper function to notify admins of disputed closure
async function notifyAdminsOfDispute(
	closure: typeof officialClosures.$inferSelect,
	disputeCount: number,
	votes: (typeof officialClosureVotes.$inferSelect)[]
) {
	// Get all admin users
	const admins = await db.select()
		.from(users)
		.where(eq(users.role, 'admin'));

	if (admins.length === 0) {
		console.log('[Official Dispute] No admins to notify');
		return;
	}

	// Get dispute reasons breakdown
	const disputeVotes = votes.filter(v => v.voteType === 'dispute');
	const reasonCounts: Record<string, number> = {};
	for (const v of disputeVotes) {
		const reason = v.disputeReason || 'unspecified';
		reasonCounts[reason] = (reasonCounts[reason] || 0) + 1;
	}

	// Log the notification (in a real app, this could send emails or create notifications)
	console.log('[Official Dispute Alert]', {
		closureId: closure.id,
		location: closure.location,
		disputeCount,
		reasonBreakdown: reasonCounts,
		adminCount: admins.length
	});

	// TODO: In future, could add:
	// - Email notifications to admins
	// - In-app notification system
	// - Slack/Discord webhook integration
}

import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db, userClosures, votes, type VoteType } from '$lib/server/db';
import { eq, and, or } from 'drizzle-orm';
import { checkRateLimit, RATE_LIMITS, getRateLimitHeaders } from '$lib/server/ratelimit';

const VALID_VOTE_TYPES: VoteType[] = ['confirm', 'dispute', 'resolved'];
const RESOLVED_THRESHOLD = 3;

export const POST: RequestHandler = async ({ params, request, locals, getClientAddress }) => {
	const ip = getClientAddress();
	const config = locals.user ? RATE_LIMITS.authenticated : RATE_LIMITS.anonymous;
	const rateLimit = checkRateLimit(`vote:${locals.user?.id || ip}`, config);

	if (!rateLimit.allowed) {
		return json(
			{ error: 'Too many requests' },
			{ status: 429, headers: getRateLimitHeaders(rateLimit) }
		);
	}

	const { id } = params;
	const body = await request.json();
	const { vote_type } = body;

	if (!vote_type || !VALID_VOTE_TYPES.includes(vote_type)) {
		throw error(400, 'Invalid vote type');
	}

	// Check if closure exists
	const [closure] = await db.select()
		.from(userClosures)
		.where(eq(userClosures.id, id));

	if (!closure) {
		throw error(404, 'Closure not found');
	}

	if (closure.status === 'resolved') {
		throw error(400, 'Cannot vote on resolved closure');
	}

	// Check for existing vote (by user or IP)
	const existingVoteConditions = locals.user
		? or(
				and(eq(votes.userClosureId, id), eq(votes.userId, locals.user.id)),
				and(eq(votes.userClosureId, id), eq(votes.ipAddress, ip))
			)
		: and(eq(votes.userClosureId, id), eq(votes.ipAddress, ip));

	const [existingVote] = await db.select()
		.from(votes)
		.where(existingVoteConditions);

	if (existingVote) {
		// Update existing vote
		await db.update(votes)
			.set({ voteType: vote_type })
			.where(eq(votes.id, existingVote.id));
	} else {
		// Create new vote
		await db.insert(votes).values({
			userClosureId: id,
			userId: locals.user?.id || null,
			voteType: vote_type,
			ipAddress: ip
		});
	}

	// Recalculate trust score and status
	const allVotes = await db.select()
		.from(votes)
		.where(eq(votes.userClosureId, id));

	const confirmCount = allVotes.filter(v => v.voteType === 'confirm').length;
	const disputeCount = allVotes.filter(v => v.voteType === 'dispute').length;
	const resolvedCount = allVotes.filter(v => v.voteType === 'resolved').length;

	// Base score: 1 for anonymous, 5 for logged-in
	const baseScore = closure.userId ? 5 : 1;
	const newTrustScore = baseScore + confirmCount - disputeCount;

	let newStatus: 'active' | 'resolved' | 'hidden' = closure.status;
	if (newTrustScore < 0) {
		newStatus = 'hidden';
	} else if (resolvedCount >= RESOLVED_THRESHOLD) {
		newStatus = 'resolved';
	} else if (newStatus === 'hidden' && newTrustScore >= 0) {
		newStatus = 'active';
	}

	const updateData: Record<string, unknown> = {
		trustScore: newTrustScore,
		status: newStatus,
		updatedAt: new Date()
	};

	const currentStatus = closure.status as 'active' | 'resolved' | 'hidden';
	if (newStatus === 'resolved' && currentStatus !== 'resolved') {
		updateData.resolvedAt = new Date();
	}

	await db.update(userClosures)
		.set(updateData)
		.where(eq(userClosures.id, id));

	return json({
		success: true,
		voteCounts: {
			confirm: confirmCount,
			dispute: disputeCount,
			resolved: resolvedCount
		},
		trustScore: newTrustScore,
		status: newStatus,
		userVote: vote_type
	}, { headers: getRateLimitHeaders(rateLimit) });
};

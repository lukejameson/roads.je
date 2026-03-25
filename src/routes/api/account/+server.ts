import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db, users } from '$lib/server/db';
import { eq } from 'drizzle-orm';
import { checkRateLimit, RATE_LIMITS, getRateLimitHeaders } from '$lib/server/ratelimit';

// Username validation
function validateUsername(username: string): { valid: boolean; error?: string } {
	if (!username || typeof username !== 'string') {
		return { valid: false, error: 'Username is required' };
	}

	const trimmed = username.trim();

	if (trimmed.length < 3) {
		return { valid: false, error: 'Username must be at least 3 characters' };
	}

	if (trimmed.length > 20) {
		return { valid: false, error: 'Username must be 20 characters or less' };
	}

	// Only allow letters, numbers, underscores, and hyphens
	if (!/^[a-zA-Z0-9_-]+$/.test(trimmed)) {
		return { valid: false, error: 'Username can only contain letters, numbers, underscores, and hyphens' };
	}

	// Must start with a letter
	if (!/^[a-zA-Z]/.test(trimmed)) {
		return { valid: false, error: 'Username must start with a letter' };
	}

	// Check for reserved usernames
	const reserved = ['admin', 'administrator', 'mod', 'moderator', 'system', 'support', 'help', 'roads', 'roadsgg'];
	if (reserved.includes(trimmed.toLowerCase())) {
		return { valid: false, error: 'This username is reserved' };
	}

	return { valid: true };
}

// Update account (username)
export const PATCH: RequestHandler = async ({ request, locals, getClientAddress }) => {
	const ip = getClientAddress();

	const rateLimit = checkRateLimit(`account:${ip}`, RATE_LIMITS.authenticated);
	if (!rateLimit.allowed) {
		return json(
			{ error: 'Too many requests. Please try again later.' },
			{ status: 429, headers: getRateLimitHeaders(rateLimit) }
		);
	}

	if (!locals.user) {
		throw error(401, 'Please log in first');
	}

	let body;
	try {
		body = await request.json();
	} catch {
		throw error(400, 'Invalid request body');
	}

	const { username } = body;

	// Validate username
	const validation = validateUsername(username);
	if (!validation.valid) {
		return json({ error: validation.error }, { status: 400 });
	}

	const normalizedUsername = username.trim();

	// Check if username is already taken
	const [existing] = await db.select({ id: users.id })
		.from(users)
		.where(eq(users.username, normalizedUsername));

	if (existing && existing.id !== locals.user.id) {
		return json({ error: 'This username is already taken' }, { status: 400 });
	}

	// Update username
	await db.update(users)
		.set({ username: normalizedUsername })
		.where(eq(users.id, locals.user.id));

	return json({
		success: true,
		username: normalizedUsername
	});
};

// Get current account info
export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) {
		throw error(401, 'Please log in first');
	}

	return json({
		user: {
			id: locals.user.id,
			email: locals.user.email,
			username: locals.user.username,
			role: locals.user.role,
			emailVerified: locals.user.emailVerified !== null,
			reputationScore: locals.user.reputationScore,
			createdAt: locals.user.createdAt
		}
	});
};

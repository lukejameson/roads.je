import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getUserByEmail, verifyPassword, createSession, createSessionCookie, updateLastLogin } from '$lib/server/auth';
import {
	checkRateLimit,
	RATE_LIMITS,
	getRateLimitHeaders,
	isLockedOut,
	trackFailedLogin,
	clearFailedLogins
} from '$lib/server/ratelimit';

export const POST: RequestHandler = async ({ request, getClientAddress }) => {
	const ip = getClientAddress();

	// Check IP-based rate limit first
	const ipRateLimit = checkRateLimit(`login:ip:${ip}`, RATE_LIMITS.authLogin);
	if (!ipRateLimit.allowed) {
		return json(
			{ error: 'Too many login attempts. Please try again later.' },
			{ status: 429, headers: getRateLimitHeaders(ipRateLimit) }
		);
	}

	// Check if IP is locked out
	const ipLockout = isLockedOut(`lockout:ip:${ip}`);
	if (ipLockout.locked) {
		const minutes = Math.ceil(ipLockout.remainingMs / 60000);
		return json(
			{ error: `Too many failed attempts. Please try again in ${minutes} minute${minutes === 1 ? '' : 's'}.` },
			{ status: 429 }
		);
	}

	let body;
	try {
		body = await request.json();
	} catch {
		throw error(400, 'Invalid request body');
	}

	const { email, password } = body;

	if (!email || !password) {
		throw error(400, 'Email and password are required');
	}

	if (typeof email !== 'string' || typeof password !== 'string') {
		throw error(400, 'Invalid input');
	}

	const normalizedEmail = email.toLowerCase().trim();

	// Check if this specific email is locked out
	const emailLockout = isLockedOut(`lockout:email:${normalizedEmail}`);
	if (emailLockout.locked) {
		const minutes = Math.ceil(emailLockout.remainingMs / 60000);
		// Use generic message to avoid confirming email exists
		return json(
			{ error: `Too many failed attempts. Please try again in ${minutes} minute${minutes === 1 ? '' : 's'}.` },
			{ status: 429 }
		);
	}

	// Also rate limit by email (to prevent distributed attacks)
	const emailRateLimit = checkRateLimit(`login:email:${normalizedEmail}`, RATE_LIMITS.authLogin);
	if (!emailRateLimit.allowed) {
		return json(
			{ error: 'Too many login attempts for this account. Please try again later.' },
			{ status: 429, headers: getRateLimitHeaders(emailRateLimit) }
		);
	}

	const user = await getUserByEmail(normalizedEmail);

	// Timing-safe comparison: always verify a password even if user doesn't exist
	// This prevents timing attacks that could enumerate valid emails
	const dummyHash = '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4.VTtYA/9qTi1PEi'; // hash of 'dummy'
	const hashToVerify = user?.passwordHash || dummyHash;
	const validPassword = await verifyPassword(password, hashToVerify);

	if (!user || !validPassword) {
		// Track failed attempt for both IP and email
		trackFailedLogin(`lockout:ip:${ip}`);
		if (user) {
			// Only track email failures for existing accounts
			trackFailedLogin(`lockout:email:${normalizedEmail}`);
		}

		// Generic error message - don't reveal if email exists
		throw error(401, 'Invalid email or password');
	}

	// Clear failed login tracking on successful login
	clearFailedLogins(`lockout:ip:${ip}`);
	clearFailedLogins(`lockout:email:${normalizedEmail}`);

	const sessionId = await createSession(user.id);
	await updateLastLogin(user.id);

	return json(
		{
			user: {
				id: user.id,
				email: user.email,
				role: user.role
			}
		},
		{
			headers: {
				'Set-Cookie': createSessionCookie(sessionId),
				...getRateLimitHeaders(ipRateLimit)
			}
		}
	);
};

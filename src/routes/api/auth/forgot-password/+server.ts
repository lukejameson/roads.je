import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getUserByEmail, generateResetToken, setResetToken } from '$lib/server/auth';
import { checkRateLimit, RATE_LIMITS, getRateLimitHeaders } from '$lib/server/ratelimit';
import { sendPasswordResetEmail } from '$lib/server/email';

export const POST: RequestHandler = async ({ request, url, getClientAddress }) => {
	const ip = getClientAddress();

	// Strict rate limit for password reset requests
	const rateLimit = checkRateLimit(`forgot-password:${ip}`, RATE_LIMITS.passwordReset);
	if (!rateLimit.allowed) {
		return json(
			{ error: 'Too many password reset requests. Please try again later.' },
			{ status: 429, headers: getRateLimitHeaders(rateLimit) }
		);
	}

	let body;
	try {
		body = await request.json();
	} catch {
		throw error(400, 'Invalid request body');
	}

	const { email } = body;

	if (!email || typeof email !== 'string') {
		throw error(400, 'Email is required');
	}

	const normalizedEmail = email.toLowerCase().trim();

	// Always return success to prevent email enumeration
	// But only send email if user exists
	const user = await getUserByEmail(normalizedEmail);

	if (user) {
		const token = generateResetToken();
		await setResetToken(user.id, token);

		// Build reset URL
		const resetUrl = `${url.origin}/reset-password?token=${token}`;

		const emailResult = await sendPasswordResetEmail(normalizedEmail, resetUrl);
		if (!emailResult.success) {
			console.error('Failed to send password reset email:', emailResult.error);
		}
	}

	// Always return success to prevent enumeration
	return json({
		success: true,
		message: 'If an account exists with that email, a password reset link has been sent.'
	});
};

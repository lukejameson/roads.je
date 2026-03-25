import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { verifyResetToken, resetPassword } from '$lib/server/auth';
import { checkRateLimit, RATE_LIMITS, getRateLimitHeaders } from '$lib/server/ratelimit';

// Password strength validation (same as register)
function validatePassword(password: string): { valid: boolean; errors: string[] } {
	const errors: string[] = [];

	if (password.length < 8) {
		errors.push('Password must be at least 8 characters');
	}

	if (password.length > 128) {
		errors.push('Password must be less than 128 characters');
	}

	if (!/[a-z]/.test(password)) {
		errors.push('Password must contain at least one lowercase letter');
	}

	if (!/[A-Z]/.test(password)) {
		errors.push('Password must contain at least one uppercase letter');
	}

	if (!/[0-9]/.test(password)) {
		errors.push('Password must contain at least one number');
	}

	return { valid: errors.length === 0, errors };
}

export const POST: RequestHandler = async ({ request, getClientAddress }) => {
	const ip = getClientAddress();

	// Rate limit password reset attempts
	const rateLimit = checkRateLimit(`reset-password:${ip}`, RATE_LIMITS.authLogin);
	if (!rateLimit.allowed) {
		return json(
			{ error: 'Too many attempts. Please try again later.' },
			{ status: 429, headers: getRateLimitHeaders(rateLimit) }
		);
	}

	let body;
	try {
		body = await request.json();
	} catch {
		throw error(400, 'Invalid request body');
	}

	const { token, password } = body;

	if (!token || typeof token !== 'string') {
		throw error(400, 'Reset token is required');
	}

	if (!password || typeof password !== 'string') {
		throw error(400, 'Password is required');
	}

	// Validate password strength
	const passwordValidation = validatePassword(password);
	if (!passwordValidation.valid) {
		throw error(400, passwordValidation.errors.join('. '));
	}

	// Verify token
	const verification = await verifyResetToken(token);
	if (!verification.success || !verification.userId) {
		return json({ error: verification.error }, { status: 400 });
	}

	// Reset password
	await resetPassword(verification.userId, password);

	return json({
		success: true,
		message: 'Password has been reset successfully. You can now log in.'
	});
};

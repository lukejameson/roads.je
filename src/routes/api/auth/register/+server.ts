import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createUser, getUserByEmail, createSession, createSessionCookie, setVerificationCode, markEmailVerified } from '$lib/server/auth';
import { checkRateLimit, RATE_LIMITS, getRateLimitHeaders } from '$lib/server/ratelimit';
import { generateVerificationCode, sendVerificationEmail } from '$lib/server/email';
import { config } from '$lib/server/env';

// Password strength validation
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

	// Check for common weak passwords
	const commonPasswords = [
		'password', 'password1', 'password123', '12345678', 'qwerty123',
		'letmein', 'welcome', 'admin123', 'iloveyou', 'sunshine'
	];
	if (commonPasswords.includes(password.toLowerCase())) {
		errors.push('Password is too common. Please choose a stronger password');
	}

	return { valid: errors.length === 0, errors };
}

// Email validation with stricter rules
function validateEmail(email: string): { valid: boolean; error?: string } {
	if (!email || typeof email !== 'string') {
		return { valid: false, error: 'Email is required' };
	}

	const trimmed = email.trim().toLowerCase();

	if (trimmed.length > 254) {
		return { valid: false, error: 'Email is too long' };
	}

	// More thorough email regex
	const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

	if (!emailRegex.test(trimmed)) {
		return { valid: false, error: 'Invalid email format' };
	}

	// Block disposable email domains (common ones)
	const disposableDomains = [
		'mailinator.com', 'guerrillamail.com', 'tempmail.com', '10minutemail.com',
		'throwaway.email', 'fakeinbox.com', 'trashmail.com', 'maildrop.cc'
	];
	const domain = trimmed.split('@')[1];
	if (disposableDomains.includes(domain)) {
		return { valid: false, error: 'Disposable email addresses are not allowed' };
	}

	return { valid: true };
}

export const POST: RequestHandler = async ({ request, getClientAddress }) => {
	const ip = getClientAddress();

	// Strict rate limit for registration
	const rateLimit = checkRateLimit(`register:${ip}`, RATE_LIMITS.authRegister);
	if (!rateLimit.allowed) {
		return json(
			{ error: 'Too many registration attempts. Please try again later.' },
			{ status: 429, headers: getRateLimitHeaders(rateLimit) }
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

	// Validate email
	const emailValidation = validateEmail(email);
	if (!emailValidation.valid) {
		throw error(400, emailValidation.error || 'Invalid email');
	}

	// Validate password strength
	const passwordValidation = validatePassword(password);
	if (!passwordValidation.valid) {
		throw error(400, passwordValidation.errors.join('. '));
	}

	const normalizedEmail = email.toLowerCase().trim();

	// Check for existing user
	const existingUser = await getUserByEmail(normalizedEmail);
	if (existingUser) {
		// Don't reveal that email exists - use generic message
		// But still return 400 to prevent enumeration via response time
		// Add a small random delay to mask timing differences
		await new Promise(resolve => setTimeout(resolve, Math.random() * 100 + 50));
		throw error(400, 'Unable to create account. Please try a different email or contact support.');
	}

	try {
		const user = await createUser(normalizedEmail, password);
		const sessionId = await createSession(user.id);

		let emailVerified = false;

		if (config.email.verificationEnabled) {
			// Generate and send verification code
			const verificationCode = generateVerificationCode();
			await setVerificationCode(user.id, verificationCode);

			const emailResult = await sendVerificationEmail(normalizedEmail, verificationCode);
			if (!emailResult.success) {
				console.error('Failed to send verification email:', emailResult.error);
				// Don't fail registration, user can request a new code
			}
		} else {
			// Auto-verify when email verification is disabled
			await markEmailVerified(user.id);
			emailVerified = true;
		}

		return json(
			{
				user: {
					id: user.id,
					email: user.email,
					role: user.role,
					emailVerified
				},
				requiresVerification: config.email.verificationEnabled && !emailVerified
			},
			{
				status: 201,
				headers: {
					'Set-Cookie': createSessionCookie(sessionId),
					...getRateLimitHeaders(rateLimit)
				}
			}
		);
	} catch (e) {
		console.error('Registration error:', e);
		throw error(500, 'Unable to create account. Please try again.');
	}
};

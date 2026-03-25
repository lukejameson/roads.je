interface RateLimitEntry {
	count: number;
	resetAt: number;
}

interface FailedLoginEntry {
	attempts: number;
	lastAttempt: number;
	lockedUntil: number | null;
}

const rateLimitStore = new Map<string, RateLimitEntry>();
const failedLoginStore = new Map<string, FailedLoginEntry>();

// Clean up expired entries periodically
setInterval(() => {
	const now = Date.now();

	for (const [key, entry] of rateLimitStore.entries()) {
		if (entry.resetAt < now) {
			rateLimitStore.delete(key);
		}
	}

	// Clean up old failed login entries (older than 24 hours)
	for (const [key, entry] of failedLoginStore.entries()) {
		if (entry.lastAttempt < now - 24 * 60 * 60 * 1000) {
			failedLoginStore.delete(key);
		}
	}
}, 60000); // Every minute

export interface RateLimitConfig {
	windowMs: number;
	maxRequests: number;
}

// Rate limit configurations
export const RATE_LIMITS = {
	// General anonymous requests
	anonymous: { windowMs: 60000, maxRequests: 30 },
	// Authenticated users get more
	authenticated: { windowMs: 60000, maxRequests: 60 },
	// Strict limits for auth endpoints
	authLogin: { windowMs: 15 * 60 * 1000, maxRequests: 5 }, // 5 attempts per 15 minutes
	authRegister: { windowMs: 60 * 60 * 1000, maxRequests: 3 }, // 3 registrations per hour per IP
	// Password reset (if implemented)
	passwordReset: { windowMs: 60 * 60 * 1000, maxRequests: 3 }
};

// Failed login configuration
const FAILED_LOGIN_CONFIG = {
	maxAttempts: 5,           // Lock after 5 failed attempts
	lockDurationMs: 15 * 60 * 1000,  // 15 minute lockout
	resetAfterMs: 60 * 60 * 1000     // Reset counter after 1 hour of no attempts
};

export function checkRateLimit(
	identifier: string,
	config: RateLimitConfig
): { allowed: boolean; remaining: number; resetAt: number } {
	const now = Date.now();
	const key = identifier;

	let entry = rateLimitStore.get(key);

	if (!entry || entry.resetAt < now) {
		entry = { count: 0, resetAt: now + config.windowMs };
		rateLimitStore.set(key, entry);
	}

	entry.count++;

	const allowed = entry.count <= config.maxRequests;
	const remaining = Math.max(0, config.maxRequests - entry.count);

	return { allowed, remaining, resetAt: entry.resetAt };
}

export function getRateLimitHeaders(result: { remaining: number; resetAt: number }): Record<string, string> {
	return {
		'X-RateLimit-Remaining': result.remaining.toString(),
		'X-RateLimit-Reset': Math.ceil(result.resetAt / 1000).toString()
	};
}

/**
 * Track failed login attempts for an identifier (IP or email)
 * Returns true if the account should be locked
 */
export function trackFailedLogin(identifier: string): { locked: boolean; lockedUntil: number | null; attempts: number } {
	const now = Date.now();
	let entry = failedLoginStore.get(identifier);

	if (!entry) {
		entry = { attempts: 0, lastAttempt: now, lockedUntil: null };
	}

	// If lock has expired, reset
	if (entry.lockedUntil && entry.lockedUntil < now) {
		entry = { attempts: 0, lastAttempt: now, lockedUntil: null };
	}

	// If last attempt was long ago, reset counter
	if (entry.lastAttempt < now - FAILED_LOGIN_CONFIG.resetAfterMs) {
		entry = { attempts: 0, lastAttempt: now, lockedUntil: null };
	}

	entry.attempts++;
	entry.lastAttempt = now;

	// Check if should lock
	if (entry.attempts >= FAILED_LOGIN_CONFIG.maxAttempts) {
		entry.lockedUntil = now + FAILED_LOGIN_CONFIG.lockDurationMs;
	}

	failedLoginStore.set(identifier, entry);

	return {
		locked: entry.lockedUntil !== null && entry.lockedUntil > now,
		lockedUntil: entry.lockedUntil,
		attempts: entry.attempts
	};
}

/**
 * Check if an identifier is currently locked out
 */
export function isLockedOut(identifier: string): { locked: boolean; lockedUntil: number | null; remainingMs: number } {
	const now = Date.now();
	const entry = failedLoginStore.get(identifier);

	if (!entry || !entry.lockedUntil) {
		return { locked: false, lockedUntil: null, remainingMs: 0 };
	}

	if (entry.lockedUntil < now) {
		// Lock expired
		return { locked: false, lockedUntil: null, remainingMs: 0 };
	}

	return {
		locked: true,
		lockedUntil: entry.lockedUntil,
		remainingMs: entry.lockedUntil - now
	};
}

/**
 * Clear failed login attempts after successful login
 */
export function clearFailedLogins(identifier: string): void {
	failedLoginStore.delete(identifier);
}

/**
 * Get remaining attempts before lockout
 */
export function getRemainingAttempts(identifier: string): number {
	const entry = failedLoginStore.get(identifier);
	if (!entry) return FAILED_LOGIN_CONFIG.maxAttempts;

	const now = Date.now();
	// If last attempt was long ago, counter is effectively reset
	if (entry.lastAttempt < now - FAILED_LOGIN_CONFIG.resetAfterMs) {
		return FAILED_LOGIN_CONFIG.maxAttempts;
	}

	return Math.max(0, FAILED_LOGIN_CONFIG.maxAttempts - entry.attempts);
}

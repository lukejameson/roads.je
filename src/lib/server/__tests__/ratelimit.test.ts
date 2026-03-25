import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
	checkRateLimit,
	getRateLimitHeaders,
	RATE_LIMITS,
	trackFailedLogin,
	isLockedOut,
	clearFailedLogins,
	getRemainingAttempts
} from '../ratelimit';

describe('ratelimit', () => {
	beforeEach(() => {
		// Clear any rate limit state between tests by using unique identifiers
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	describe('RATE_LIMITS configuration', () => {
		it('should have anonymous rate limit config', () => {
			expect(RATE_LIMITS.anonymous).toBeDefined();
			expect(RATE_LIMITS.anonymous.windowMs).toBe(60000);
			expect(RATE_LIMITS.anonymous.maxRequests).toBe(30);
		});

		it('should have authenticated rate limit config', () => {
			expect(RATE_LIMITS.authenticated).toBeDefined();
			expect(RATE_LIMITS.authenticated.windowMs).toBe(60000);
			expect(RATE_LIMITS.authenticated.maxRequests).toBe(60);
		});

		it('should have stricter auth login limits', () => {
			expect(RATE_LIMITS.authLogin).toBeDefined();
			expect(RATE_LIMITS.authLogin.maxRequests).toBe(5);
			expect(RATE_LIMITS.authLogin.windowMs).toBe(15 * 60 * 1000); // 15 minutes
		});

		it('should have auth register limits', () => {
			expect(RATE_LIMITS.authRegister).toBeDefined();
			expect(RATE_LIMITS.authRegister.maxRequests).toBe(3);
			expect(RATE_LIMITS.authRegister.windowMs).toBe(60 * 60 * 1000); // 1 hour
		});

		it('should have password reset limits', () => {
			expect(RATE_LIMITS.passwordReset).toBeDefined();
			expect(RATE_LIMITS.passwordReset.maxRequests).toBe(3);
		});
	});

	describe('checkRateLimit', () => {
		it('should allow first request', () => {
			const identifier = `test-${Date.now()}-${Math.random()}`;
			const result = checkRateLimit(identifier, { windowMs: 60000, maxRequests: 5 });

			expect(result.allowed).toBe(true);
			expect(result.remaining).toBe(4);
		});

		it('should decrement remaining count', () => {
			const identifier = `test-${Date.now()}-${Math.random()}`;
			const config = { windowMs: 60000, maxRequests: 5 };

			const result1 = checkRateLimit(identifier, config);
			expect(result1.remaining).toBe(4);

			const result2 = checkRateLimit(identifier, config);
			expect(result2.remaining).toBe(3);

			const result3 = checkRateLimit(identifier, config);
			expect(result3.remaining).toBe(2);
		});

		it('should deny requests after limit exceeded', () => {
			const identifier = `test-${Date.now()}-${Math.random()}`;
			const config = { windowMs: 60000, maxRequests: 3 };

			checkRateLimit(identifier, config); // 1
			checkRateLimit(identifier, config); // 2
			checkRateLimit(identifier, config); // 3
			const result = checkRateLimit(identifier, config); // 4 - should be denied

			expect(result.allowed).toBe(false);
			expect(result.remaining).toBe(0);
		});

		it('should reset after window expires', () => {
			const identifier = `test-${Date.now()}-${Math.random()}`;
			const config = { windowMs: 60000, maxRequests: 3 };

			checkRateLimit(identifier, config);
			checkRateLimit(identifier, config);
			checkRateLimit(identifier, config);

			// Move time forward past the window
			vi.advanceTimersByTime(61000);

			const result = checkRateLimit(identifier, config);
			expect(result.allowed).toBe(true);
			expect(result.remaining).toBe(2);
		});

		it('should return resetAt timestamp', () => {
			const identifier = `test-${Date.now()}-${Math.random()}`;
			const now = Date.now();
			const result = checkRateLimit(identifier, { windowMs: 60000, maxRequests: 5 });

			expect(result.resetAt).toBeGreaterThanOrEqual(now);
			expect(result.resetAt).toBeLessThanOrEqual(now + 60000 + 100);
		});

		it('should track different identifiers separately', () => {
			const config = { windowMs: 60000, maxRequests: 2 };

			const id1 = `user1-${Date.now()}-${Math.random()}`;
			const id2 = `user2-${Date.now()}-${Math.random()}`;

			checkRateLimit(id1, config);
			checkRateLimit(id1, config);
			const result1 = checkRateLimit(id1, config);

			const result2 = checkRateLimit(id2, config);

			expect(result1.allowed).toBe(false);
			expect(result2.allowed).toBe(true);
		});
	});

	describe('getRateLimitHeaders', () => {
		it('should return headers with remaining count', () => {
			const headers = getRateLimitHeaders({ remaining: 5, resetAt: 1700000000000 });

			expect(headers['X-RateLimit-Remaining']).toBe('5');
		});

		it('should return headers with reset timestamp in seconds', () => {
			const headers = getRateLimitHeaders({ remaining: 5, resetAt: 1700000000000 });

			expect(headers['X-RateLimit-Reset']).toBe('1700000000');
		});

		it('should handle zero remaining', () => {
			const headers = getRateLimitHeaders({ remaining: 0, resetAt: 1700000000000 });

			expect(headers['X-RateLimit-Remaining']).toBe('0');
		});
	});

	describe('trackFailedLogin', () => {
		it('should track first failed attempt', () => {
			const identifier = `login-${Date.now()}-${Math.random()}`;
			const result = trackFailedLogin(identifier);

			expect(result.locked).toBe(false);
			expect(result.attempts).toBe(1);
		});

		it('should increment attempts on repeated failures', () => {
			const identifier = `login-${Date.now()}-${Math.random()}`;

			trackFailedLogin(identifier);
			trackFailedLogin(identifier);
			const result = trackFailedLogin(identifier);

			expect(result.attempts).toBe(3);
			expect(result.locked).toBe(false);
		});

		it('should lock after 5 failed attempts', () => {
			const identifier = `login-${Date.now()}-${Math.random()}`;

			trackFailedLogin(identifier);
			trackFailedLogin(identifier);
			trackFailedLogin(identifier);
			trackFailedLogin(identifier);
			const result = trackFailedLogin(identifier);

			expect(result.locked).toBe(true);
			expect(result.lockedUntil).not.toBeNull();
		});

		it('should set lockout duration to 15 minutes', () => {
			const identifier = `login-${Date.now()}-${Math.random()}`;
			const now = Date.now();

			for (let i = 0; i < 5; i++) {
				trackFailedLogin(identifier);
			}

			const result = trackFailedLogin(identifier);
			const expectedLockout = now + 15 * 60 * 1000;

			expect(result.lockedUntil).toBeGreaterThanOrEqual(expectedLockout - 100);
			expect(result.lockedUntil).toBeLessThanOrEqual(expectedLockout + 100);
		});
	});

	describe('isLockedOut', () => {
		it('should return not locked for unknown identifier', () => {
			const identifier = `unknown-${Date.now()}-${Math.random()}`;
			const result = isLockedOut(identifier);

			expect(result.locked).toBe(false);
			expect(result.lockedUntil).toBeNull();
			expect(result.remainingMs).toBe(0);
		});

		it('should return locked status after lockout', () => {
			const identifier = `lockout-${Date.now()}-${Math.random()}`;

			// Trigger lockout
			for (let i = 0; i < 5; i++) {
				trackFailedLogin(identifier);
			}

			const result = isLockedOut(identifier);

			expect(result.locked).toBe(true);
			expect(result.remainingMs).toBeGreaterThan(0);
		});

		it('should return not locked after lockout expires', () => {
			const identifier = `expire-${Date.now()}-${Math.random()}`;

			// Trigger lockout
			for (let i = 0; i < 5; i++) {
				trackFailedLogin(identifier);
			}

			// Advance time past lockout (15 minutes + buffer)
			vi.advanceTimersByTime(16 * 60 * 1000);

			const result = isLockedOut(identifier);

			expect(result.locked).toBe(false);
		});
	});

	describe('clearFailedLogins', () => {
		it('should clear failed login attempts', () => {
			const identifier = `clear-${Date.now()}-${Math.random()}`;

			trackFailedLogin(identifier);
			trackFailedLogin(identifier);
			trackFailedLogin(identifier);

			clearFailedLogins(identifier);

			const remaining = getRemainingAttempts(identifier);
			expect(remaining).toBe(5); // Max attempts
		});

		it('should unlock a locked account', () => {
			const identifier = `unlock-${Date.now()}-${Math.random()}`;

			// Trigger lockout
			for (let i = 0; i < 5; i++) {
				trackFailedLogin(identifier);
			}

			expect(isLockedOut(identifier).locked).toBe(true);

			clearFailedLogins(identifier);

			expect(isLockedOut(identifier).locked).toBe(false);
		});
	});

	describe('getRemainingAttempts', () => {
		it('should return max attempts for unknown identifier', () => {
			const identifier = `new-${Date.now()}-${Math.random()}`;
			const remaining = getRemainingAttempts(identifier);

			expect(remaining).toBe(5);
		});

		it('should return correct remaining attempts', () => {
			const identifier = `attempts-${Date.now()}-${Math.random()}`;

			trackFailedLogin(identifier);
			trackFailedLogin(identifier);

			const remaining = getRemainingAttempts(identifier);
			expect(remaining).toBe(3);
		});

		it('should return 0 when locked out', () => {
			const identifier = `zero-${Date.now()}-${Math.random()}`;

			for (let i = 0; i < 5; i++) {
				trackFailedLogin(identifier);
			}

			const remaining = getRemainingAttempts(identifier);
			expect(remaining).toBe(0);
		});

		it('should reset after 1 hour of inactivity', () => {
			const identifier = `reset-${Date.now()}-${Math.random()}`;

			trackFailedLogin(identifier);
			trackFailedLogin(identifier);
			trackFailedLogin(identifier);

			// Advance time past reset window (1 hour + buffer)
			vi.advanceTimersByTime(61 * 60 * 1000);

			const remaining = getRemainingAttempts(identifier);
			expect(remaining).toBe(5);
		});
	});
});

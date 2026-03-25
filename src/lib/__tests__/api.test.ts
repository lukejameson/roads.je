import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
	ApiError,
	isOfflineResult,
	submitClosure,
	vote,
	submitComment,
	deleteComment,
	reportComment,
	deletePhoto,
	submitContact,
	login,
	register,
	logout,
	getCurrentUser,
	getOfficialClosures,
	getUserClosures
} from '../api';
import * as offline from '../offline';

// Mock the offline module
vi.mock('../offline', () => ({
	checkOnline: vi.fn(),
	enqueueSubmission: vi.fn()
}));

describe('api', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		global.fetch = vi.fn();
	});

	describe('ApiError', () => {
		it('should create error with message and status', () => {
			const error = new ApiError('Not found', 404);
			expect(error.message).toBe('Not found');
			expect(error.status).toBe(404);
			expect(error).toBeInstanceOf(Error);
		});
	});

	describe('isOfflineResult', () => {
		it('should return true for offline result', () => {
			const result = {
				isOffline: true,
				pendingId: 'abc123',
				message: 'Saved offline'
			};
			expect(isOfflineResult(result)).toBe(true);
		});

		it('should return false for online result', () => {
			const result = { closure: { id: '1' } };
			expect(isOfflineResult(result)).toBe(false);
		});

		it('should return false for null', () => {
			expect(isOfflineResult(null)).toBe(false);
		});

		it('should return false for undefined', () => {
			expect(isOfflineResult(undefined)).toBe(false);
		});

		it('should return false for non-object', () => {
			expect(isOfflineResult('string')).toBe(false);
			expect(isOfflineResult(123)).toBe(false);
		});

		it('should return false for isOffline: false', () => {
			expect(isOfflineResult({ isOffline: false })).toBe(false);
		});
	});

	describe('submitClosure', () => {
		const closureData = {
			location_name: 'Test Road',
			lat: 49.4548,
			lng: -2.5336,
			type: 'accident',
			severity: 'medium',
			description: 'Test description',
			start_time: '2024-01-15T10:00:00Z'
		};

		it('should queue submission when offline', async () => {
			vi.mocked(offline.checkOnline).mockReturnValue(false);
			vi.mocked(offline.enqueueSubmission).mockResolvedValue('pending-123');

			const result = await submitClosure(closureData);

			expect(isOfflineResult(result)).toBe(true);
			if (isOfflineResult(result)) {
				expect(result.pendingId).toBe('pending-123');
				expect(result.message).toContain('offline');
			}
			expect(offline.enqueueSubmission).toHaveBeenCalledWith('closure', closureData);
		});

		it('should make API call when online', async () => {
			vi.mocked(offline.checkOnline).mockReturnValue(true);
			global.fetch = vi.fn().mockResolvedValue({
				ok: true,
				json: () => Promise.resolve({ closure: { id: '1' } })
			});

			const result = await submitClosure(closureData);

			expect(isOfflineResult(result)).toBe(false);
			expect(global.fetch).toHaveBeenCalledWith('/api/closures/user', expect.any(Object));
		});

		it('should throw ApiError on failure', async () => {
			vi.mocked(offline.checkOnline).mockReturnValue(true);
			global.fetch = vi.fn().mockResolvedValue({
				ok: false,
				json: () => Promise.resolve({ error: 'Validation failed' })
			});

			await expect(submitClosure(closureData)).rejects.toThrow(ApiError);
		});
	});

	describe('vote', () => {
		it('should queue vote when offline', async () => {
			vi.mocked(offline.checkOnline).mockReturnValue(false);
			vi.mocked(offline.enqueueSubmission).mockResolvedValue('vote-pending-123');

			const result = await vote('closure-1', 'confirm');

			expect(isOfflineResult(result)).toBe(true);
			expect(offline.enqueueSubmission).toHaveBeenCalledWith('vote', {
				closureId: 'closure-1',
				voteType: 'confirm'
			});
		});

		it('should make API call when online', async () => {
			vi.mocked(offline.checkOnline).mockReturnValue(true);
			global.fetch = vi.fn().mockResolvedValue({
				ok: true,
				json: () =>
					Promise.resolve({
						success: true,
						voteCounts: { confirm: 1, dispute: 0, resolved: 0 },
						trustScore: 50,
						status: 'active'
					})
			});

			const result = await vote('closure-1', 'confirm');

			expect(isOfflineResult(result)).toBe(false);
			expect(global.fetch).toHaveBeenCalledWith(
				'/api/closures/user/closure-1/vote',
				expect.any(Object)
			);
		});
	});

	describe('submitComment', () => {
		it('should queue comment when offline', async () => {
			vi.mocked(offline.checkOnline).mockReturnValue(false);
			vi.mocked(offline.enqueueSubmission).mockResolvedValue('comment-pending');

			const result = await submitComment('user', 'closure-1', 'Great info!');

			expect(isOfflineResult(result)).toBe(true);
			expect(offline.enqueueSubmission).toHaveBeenCalledWith('comment', {
				closureType: 'user',
				closureId: 'closure-1',
				content: 'Great info!'
			});
		});

		it('should make API call when online', async () => {
			vi.mocked(offline.checkOnline).mockReturnValue(true);
			global.fetch = vi.fn().mockResolvedValue({
				ok: true,
				json: () =>
					Promise.resolve({
						comment: { id: 'comment-1', content: 'Great info!' }
					})
			});

			const result = await submitComment('user', 'closure-1', 'Great info!');

			expect(isOfflineResult(result)).toBe(false);
			expect(global.fetch).toHaveBeenCalledWith(
				'/api/closures/user/closure-1/comments',
				expect.any(Object)
			);
		});
	});

	describe('deleteComment', () => {
		it('should queue deletion when offline', async () => {
			vi.mocked(offline.checkOnline).mockReturnValue(false);
			vi.mocked(offline.enqueueSubmission).mockResolvedValue('delete-pending');

			const result = await deleteComment('comment-1');

			expect(isOfflineResult(result)).toBe(true);
			expect(offline.enqueueSubmission).toHaveBeenCalledWith('comment_delete', {
				commentId: 'comment-1'
			});
		});

		it('should make API call when online', async () => {
			vi.mocked(offline.checkOnline).mockReturnValue(true);
			global.fetch = vi.fn().mockResolvedValue({
				ok: true,
				json: () => Promise.resolve({ success: true })
			});

			const result = await deleteComment('comment-1');

			expect(isOfflineResult(result)).toBe(false);
			expect(global.fetch).toHaveBeenCalledWith('/api/comments/comment-1', expect.objectContaining({ method: 'DELETE' }));
		});
	});

	describe('reportComment', () => {
		it('should queue report when offline', async () => {
			vi.mocked(offline.checkOnline).mockReturnValue(false);
			vi.mocked(offline.enqueueSubmission).mockResolvedValue('report-pending');

			const result = await reportComment('comment-1');

			expect(isOfflineResult(result)).toBe(true);
			expect(offline.enqueueSubmission).toHaveBeenCalledWith('comment_report', {
				commentId: 'comment-1'
			});
		});
	});

	describe('deletePhoto', () => {
		it('should queue deletion when offline', async () => {
			vi.mocked(offline.checkOnline).mockReturnValue(false);
			vi.mocked(offline.enqueueSubmission).mockResolvedValue('photo-delete-pending');

			const result = await deletePhoto('photo-1');

			expect(isOfflineResult(result)).toBe(true);
			expect(offline.enqueueSubmission).toHaveBeenCalledWith('photo_delete', {
				photoId: 'photo-1'
			});
		});

		it('should make API call when online', async () => {
			vi.mocked(offline.checkOnline).mockReturnValue(true);
			global.fetch = vi.fn().mockResolvedValue({
				ok: true,
				json: () => Promise.resolve({ success: true })
			});

			const result = await deletePhoto('photo-1');

			expect(isOfflineResult(result)).toBe(false);
			expect(global.fetch).toHaveBeenCalledWith('/api/photos/photo-1', expect.objectContaining({ method: 'DELETE' }));
		});
	});

	describe('submitContact', () => {
		const contactData = {
			name: 'Test User',
			email: 'test@example.com',
			type: 'bug',
			message: 'Test message content'
		};

		it('should queue contact when offline', async () => {
			vi.mocked(offline.checkOnline).mockReturnValue(false);
			vi.mocked(offline.enqueueSubmission).mockResolvedValue('contact-pending');

			const result = await submitContact(contactData);

			expect(isOfflineResult(result)).toBe(true);
			expect(offline.enqueueSubmission).toHaveBeenCalledWith('contact', contactData);
		});

		it('should make API call when online', async () => {
			vi.mocked(offline.checkOnline).mockReturnValue(true);
			global.fetch = vi.fn().mockResolvedValue({
				ok: true,
				json: () => Promise.resolve({ success: true })
			});

			const result = await submitContact(contactData);

			expect(isOfflineResult(result)).toBe(false);
			expect(global.fetch).toHaveBeenCalledWith('/api/contact', expect.any(Object));
		});
	});

	describe('auth functions', () => {
		describe('login', () => {
			it('should call login endpoint', async () => {
				global.fetch = vi.fn().mockResolvedValue({
					ok: true,
					json: () =>
						Promise.resolve({
							user: { id: '1', email: 'test@test.com', role: 'user' }
						})
				});

				const result = await login('test@test.com', 'password123');

				expect(result.user).toBeDefined();
				expect(result.user.email).toBe('test@test.com');
				expect(global.fetch).toHaveBeenCalledWith('/api/auth/login', expect.any(Object));
			});

			it('should throw on invalid credentials', async () => {
				global.fetch = vi.fn().mockResolvedValue({
					ok: false,
					json: () => Promise.resolve({ error: 'Invalid credentials' })
				});

				await expect(login('test@test.com', 'wrong')).rejects.toThrow(ApiError);
			});
		});

		describe('register', () => {
			it('should call register endpoint', async () => {
				global.fetch = vi.fn().mockResolvedValue({
					ok: true,
					json: () =>
						Promise.resolve({
							user: { id: '1', email: 'new@test.com', role: 'user' },
							requiresVerification: true
						})
				});

				const result = await register('new@test.com', 'password123');

				expect(result.user).toBeDefined();
				expect(result.requiresVerification).toBe(true);
			});
		});

		describe('logout', () => {
			it('should call logout endpoint', async () => {
				global.fetch = vi.fn().mockResolvedValue({
					ok: true,
					json: () => Promise.resolve({})
				});

				await logout();

				expect(global.fetch).toHaveBeenCalledWith('/api/auth/logout', expect.objectContaining({ method: 'POST' }));
			});
		});

		describe('getCurrentUser', () => {
			it('should return current user', async () => {
				global.fetch = vi.fn().mockResolvedValue({
					ok: true,
					json: () =>
						Promise.resolve({
							user: { id: '1', email: 'test@test.com', role: 'user' }
						})
				});

				const result = await getCurrentUser();

				expect(result.user).toBeDefined();
				expect(result.user?.email).toBe('test@test.com');
			});

			it('should return null user when not logged in', async () => {
				global.fetch = vi.fn().mockResolvedValue({
					ok: true,
					json: () => Promise.resolve({ user: null })
				});

				const result = await getCurrentUser();

				expect(result.user).toBeNull();
			});
		});
	});

	describe('closure fetching', () => {
		describe('getOfficialClosures', () => {
			it('should fetch official closures', async () => {
				global.fetch = vi.fn().mockResolvedValue({
					ok: true,
					json: () => Promise.resolve({ closures: [], count: 0 })
				});

				const result = await getOfficialClosures();

				expect(result.closures).toBeDefined();
				expect(global.fetch).toHaveBeenCalled();
				const url = (global.fetch as any).mock.calls[0][0];
				expect(url).toContain('/api/closures/official');
			});

			it('should include date parameters', async () => {
				global.fetch = vi.fn().mockResolvedValue({
					ok: true,
					json: () => Promise.resolve({ closures: [], count: 0 })
				});

				await getOfficialClosures({
					dateFrom: '2024-01-01',
					dateTo: '2024-01-31'
				});

				const url = (global.fetch as any).mock.calls[0][0];
				expect(url).toContain('dateFrom=2024-01-01');
				expect(url).toContain('dateTo=2024-01-31');
			});
		});

		describe('getUserClosures', () => {
			it('should fetch user closures', async () => {
				global.fetch = vi.fn().mockResolvedValue({
					ok: true,
					json: () => Promise.resolve({ closures: [], count: 0 })
				});

				const result = await getUserClosures();

				expect(result.closures).toBeDefined();
				expect(global.fetch).toHaveBeenCalled();
				const url = (global.fetch as any).mock.calls[0][0];
				expect(url).toContain('/api/closures/user');
			});

			it('should include minScore parameter', async () => {
				global.fetch = vi.fn().mockResolvedValue({
					ok: true,
					json: () => Promise.resolve({ closures: [], count: 0 })
				});

				await getUserClosures({ minScore: 30 });

				const url = (global.fetch as any).mock.calls[0][0];
				expect(url).toContain('minScore=30');
			});
		});
	});
});

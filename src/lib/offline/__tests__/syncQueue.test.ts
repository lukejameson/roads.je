import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import {
	enqueueSubmission,
	getPendingSubmissions,
	processQueue,
	removeSubmission,
	getPendingSubmission,
	updateSubmission,
	clearPendingSubmissions
} from '../syncQueue';
import { closeDB } from '../db';
import * as networkStatus from '../networkStatus';

describe('syncQueue', () => {
	beforeEach(async () => {
		// Reset network status to online
		vi.spyOn(networkStatus, 'checkOnline').mockReturnValue(true);

		// Clear IndexedDB between tests
		await clearPendingSubmissions();
	});

	afterEach(() => {
		closeDB();
	});

	describe('enqueueSubmission', () => {
		it('should store submission in IndexedDB', async () => {
			const id = await enqueueSubmission('closure', { location_name: 'Test Location' });
			expect(id).toBeDefined();
			expect(typeof id).toBe('string');

			const submissions = await getPendingSubmissions();
			expect(submissions).toHaveLength(1);
			expect(submissions[0].type).toBe('closure');
			expect(submissions[0].payload).toEqual({ location_name: 'Test Location' });
		});

		it('should generate unique IDs', async () => {
			const id1 = await enqueueSubmission('closure', { test: 1 });
			const id2 = await enqueueSubmission('closure', { test: 2 });
			expect(id1).not.toBe(id2);
		});

		it('should store different submission types', async () => {
			await enqueueSubmission('closure', { test: 'closure' });
			await enqueueSubmission('vote', { closureId: '123', voteType: 'confirm' });
			await enqueueSubmission('comment', { content: 'test comment' });

			const submissions = await getPendingSubmissions();
			expect(submissions).toHaveLength(3);
			expect(submissions.map((s) => s.type).sort()).toEqual(['closure', 'comment', 'vote']);
		});

		it('should set initial retry count to 0', async () => {
			const id = await enqueueSubmission('closure', {});
			const submission = await getPendingSubmission(id);
			expect(submission?.retryCount).toBe(0);
		});

		it('should set createdAt timestamp', async () => {
			const before = Date.now();
			const id = await enqueueSubmission('closure', {});
			const after = Date.now();

			const submission = await getPendingSubmission(id);
			expect(submission?.createdAt).toBeGreaterThanOrEqual(before);
			expect(submission?.createdAt).toBeLessThanOrEqual(after);
		});
	});

	describe('getPendingSubmissions', () => {
		it('should return empty array when no submissions', async () => {
			const submissions = await getPendingSubmissions();
			expect(submissions).toEqual([]);
		});

		it('should return all pending submissions', async () => {
			await enqueueSubmission('closure', { a: 1 });
			await enqueueSubmission('vote', { b: 2 });

			const submissions = await getPendingSubmissions();
			expect(submissions).toHaveLength(2);
		});

		it('should return submissions ordered by creation time', async () => {
			await enqueueSubmission('closure', { order: 1 });
			await new Promise((r) => setTimeout(r, 10)); // Small delay
			await enqueueSubmission('vote', { order: 2 });

			const submissions = await getPendingSubmissions();
			expect(submissions[0].payload).toEqual({ order: 1 });
			expect(submissions[1].payload).toEqual({ order: 2 });
		});
	});

	describe('getPendingSubmission', () => {
		it('should return undefined for non-existent ID', async () => {
			const submission = await getPendingSubmission('non-existent-id');
			expect(submission).toBeUndefined();
		});

		it('should return specific submission by ID', async () => {
			const id = await enqueueSubmission('closure', { specific: true });
			const submission = await getPendingSubmission(id);

			expect(submission).toBeDefined();
			expect(submission?.id).toBe(id);
			expect(submission?.payload).toEqual({ specific: true });
		});
	});

	describe('removeSubmission', () => {
		it('should remove submission from queue', async () => {
			const id = await enqueueSubmission('closure', {});

			await removeSubmission(id);

			const submission = await getPendingSubmission(id);
			expect(submission).toBeUndefined();
		});

		it('should not affect other submissions', async () => {
			const id1 = await enqueueSubmission('closure', { keep: true });
			const id2 = await enqueueSubmission('vote', { remove: true });

			await removeSubmission(id2);

			const submissions = await getPendingSubmissions();
			expect(submissions).toHaveLength(1);
			expect(submissions[0].id).toBe(id1);
		});
	});

	describe('updateSubmission', () => {
		it('should update submission in queue', async () => {
			const id = await enqueueSubmission('closure', {});
			const submission = await getPendingSubmission(id);

			submission!.retryCount = 2;
			submission!.lastError = 'Test error';
			await updateSubmission(submission!);

			const updated = await getPendingSubmission(id);
			expect(updated?.retryCount).toBe(2);
			expect(updated?.lastError).toBe('Test error');
		});
	});

	describe('processQueue', () => {
		it('should skip processing when offline', async () => {
			vi.spyOn(networkStatus, 'checkOnline').mockReturnValue(false);
			await enqueueSubmission('closure', { test: true });

			const results = await processQueue();

			expect(results).toHaveLength(0);
			// Submission should still be in queue
			const submissions = await getPendingSubmissions();
			expect(submissions).toHaveLength(1);
		});

		it('should process submissions when online', async () => {
			vi.spyOn(networkStatus, 'checkOnline').mockReturnValue(true);
			global.fetch = vi.fn().mockResolvedValue({
				ok: true,
				json: () => Promise.resolve({ success: true })
			});

			await enqueueSubmission('closure', { location_name: 'Test' });
			const results = await processQueue();

			expect(results).toHaveLength(1);
			expect(results[0].success).toBe(true);

			// Submission should be removed from queue
			const submissions = await getPendingSubmissions();
			expect(submissions).toHaveLength(0);
		});

		it('should handle failed submissions', async () => {
			vi.spyOn(networkStatus, 'checkOnline').mockReturnValue(true);
			global.fetch = vi.fn().mockResolvedValue({
				ok: false,
				json: () => Promise.resolve({ error: 'Server error' })
			});

			await enqueueSubmission('closure', {});
			const results = await processQueue();

			expect(results).toHaveLength(1);
			expect(results[0].success).toBe(false);

			// Submission should still be in queue with incremented retry count
			const submissions = await getPendingSubmissions();
			expect(submissions).toHaveLength(1);
			expect(submissions[0].retryCount).toBe(1);
		});

		it('should remove submission after max retries (3)', async () => {
			vi.spyOn(networkStatus, 'checkOnline').mockReturnValue(true);
			global.fetch = vi.fn().mockResolvedValue({
				ok: false,
				json: () => Promise.resolve({ error: 'Persistent error' })
			});
			const mockAddFailed = vi.spyOn(networkStatus, 'addFailedSubmission');

			await enqueueSubmission('closure', {});

			// Process 3 times (max retries)
			await processQueue();
			await processQueue();
			await processQueue();

			// After max retries, submission should be removed
			const remaining = await getPendingSubmissions();
			expect(remaining).toHaveLength(0);

			// Should have notified about failed submission
			expect(mockAddFailed).toHaveBeenCalled();
		});

		it('should process different submission types correctly', async () => {
			vi.spyOn(networkStatus, 'checkOnline').mockReturnValue(true);
			global.fetch = vi.fn().mockResolvedValue({
				ok: true,
				json: () => Promise.resolve({})
			});

			await enqueueSubmission('closure', { location_name: 'Test' });
			await enqueueSubmission('vote', { closureId: '123', voteType: 'confirm' });
			await enqueueSubmission('comment', { closureType: 'user', closureId: '456', content: 'test' });

			const results = await processQueue();

			expect(results).toHaveLength(3);
			expect(results.every((r) => r.success)).toBe(true);
			expect(global.fetch).toHaveBeenCalledTimes(3);
		});

		it('should call correct API endpoint for closures', async () => {
			vi.spyOn(networkStatus, 'checkOnline').mockReturnValue(true);
			global.fetch = vi.fn().mockResolvedValue({
				ok: true,
				json: () => Promise.resolve({})
			});

			await enqueueSubmission('closure', { location_name: 'Test' });
			await processQueue();

			expect(global.fetch).toHaveBeenCalledWith('/api/closures/user', expect.any(Object));
		});

		it('should call correct API endpoint for votes', async () => {
			vi.spyOn(networkStatus, 'checkOnline').mockReturnValue(true);
			global.fetch = vi.fn().mockResolvedValue({
				ok: true,
				json: () => Promise.resolve({})
			});

			await enqueueSubmission('vote', { closureId: 'abc123', voteType: 'confirm' });
			await processQueue();

			expect(global.fetch).toHaveBeenCalledWith(
				'/api/closures/user/abc123/vote',
				expect.any(Object)
			);
		});

		it('should call correct API endpoint for comments', async () => {
			vi.spyOn(networkStatus, 'checkOnline').mockReturnValue(true);
			global.fetch = vi.fn().mockResolvedValue({
				ok: true,
				json: () => Promise.resolve({})
			});

			await enqueueSubmission('comment', {
				closureType: 'user',
				closureId: 'xyz789',
				content: 'Great info!'
			});
			await processQueue();

			expect(global.fetch).toHaveBeenCalledWith(
				'/api/closures/user/xyz789/comments',
				expect.any(Object)
			);
		});

		it('should call correct API endpoint for contact form', async () => {
			vi.spyOn(networkStatus, 'checkOnline').mockReturnValue(true);
			global.fetch = vi.fn().mockResolvedValue({
				ok: true,
				json: () => Promise.resolve({})
			});

			await enqueueSubmission('contact', {
				name: 'Test',
				email: 'test@test.com',
				subject: 'Test',
				message: 'Hello'
			});
			await processQueue();

			expect(global.fetch).toHaveBeenCalledWith('/api/contact', expect.any(Object));
		});

		it('should call correct API endpoint for official closure votes', async () => {
			vi.spyOn(networkStatus, 'checkOnline').mockReturnValue(true);
			global.fetch = vi.fn().mockResolvedValue({
				ok: true,
				json: () => Promise.resolve({})
			});

			await enqueueSubmission('voteOfficial', {
				closureId: 'official123',
				voteType: 'confirm'
			});
			await processQueue();

			expect(global.fetch).toHaveBeenCalledWith(
				'/api/closures/official/official123/vote',
				expect.any(Object)
			);
		});

		it('should include dispute reason for official closure dispute votes', async () => {
			vi.spyOn(networkStatus, 'checkOnline').mockReturnValue(true);
			global.fetch = vi.fn().mockResolvedValue({
				ok: true,
				json: () => Promise.resolve({})
			});

			await enqueueSubmission('voteOfficial', {
				closureId: 'official456',
				voteType: 'dispute',
				disputeReason: 'road_open'
			});
			await processQueue();

			expect(global.fetch).toHaveBeenCalledWith(
				'/api/closures/official/official456/vote',
				expect.objectContaining({
					method: 'POST',
					headers: { 'Content-Type': 'application/json' }
				})
			);

			// Verify the body contains the dispute reason
			const fetchCall = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
			const body = JSON.parse(fetchCall[1].body);
			expect(body.vote_type).toBe('dispute');
			expect(body.dispute_reason).toBe('road_open');
		});
	});

	describe('clearPendingSubmissions', () => {
		it('should remove all pending submissions', async () => {
			await enqueueSubmission('closure', {});
			await enqueueSubmission('vote', {});
			await enqueueSubmission('comment', {});

			await clearPendingSubmissions();

			const submissions = await getPendingSubmissions();
			expect(submissions).toHaveLength(0);
		});
	});
});

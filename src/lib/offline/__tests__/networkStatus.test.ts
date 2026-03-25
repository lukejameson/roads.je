import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { get } from 'svelte/store';
import {
	isOnline,
	lastSyncTime,
	pendingCount,
	syncInProgress,
	failedSubmissions,
	formatLastSync,
	checkOnline,
	getPendingCount,
	addFailedSubmission,
	clearFailedSubmission,
	clearAllFailedSubmissions,
	initNetworkStatus,
	updateLastSyncTime
} from '../networkStatus';
import { closeDB } from '../db';

describe('networkStatus', () => {
	beforeEach(() => {
		// Reset stores to default values
		isOnline.set(true);
		lastSyncTime.set(null);
		pendingCount.set(0);
		syncInProgress.set(false);
		failedSubmissions.set([]);
	});

	afterEach(() => {
		closeDB();
	});

	describe('formatLastSync', () => {
		it('should return "Never" for null date', () => {
			expect(formatLastSync(null)).toBe('Never');
		});

		it('should return "Just now" for less than 1 minute ago', () => {
			const now = new Date();
			expect(formatLastSync(now)).toBe('Just now');
		});

		it('should return "1 min ago" for 1 minute ago', () => {
			const date = new Date(Date.now() - 60 * 1000);
			expect(formatLastSync(date)).toBe('1 min ago');
		});

		it('should return "X mins ago" for multiple minutes', () => {
			const date = new Date(Date.now() - 5 * 60 * 1000);
			expect(formatLastSync(date)).toBe('5 mins ago');
		});

		it('should return "1 hour ago" for 1 hour', () => {
			const date = new Date(Date.now() - 60 * 60 * 1000);
			expect(formatLastSync(date)).toBe('1 hour ago');
		});

		it('should return "X hours ago" for multiple hours', () => {
			const date = new Date(Date.now() - 3 * 60 * 60 * 1000);
			expect(formatLastSync(date)).toBe('3 hours ago');
		});

		it('should return "1 day ago" for 1 day', () => {
			const date = new Date(Date.now() - 24 * 60 * 60 * 1000);
			expect(formatLastSync(date)).toBe('1 day ago');
		});

		it('should return "X days ago" for multiple days', () => {
			const date = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
			expect(formatLastSync(date)).toBe('5 days ago');
		});
	});

	describe('checkOnline', () => {
		it('should return true when online', () => {
			isOnline.set(true);
			expect(checkOnline()).toBe(true);
		});

		it('should return false when offline', () => {
			isOnline.set(false);
			expect(checkOnline()).toBe(false);
		});
	});

	describe('getPendingCount', () => {
		it('should return 0 when no pending submissions', () => {
			pendingCount.set(0);
			expect(getPendingCount()).toBe(0);
		});

		it('should return correct pending count', () => {
			pendingCount.set(5);
			expect(getPendingCount()).toBe(5);
		});
	});

	describe('addFailedSubmission', () => {
		it('should add failed submission to list', () => {
			addFailedSubmission('sub-1', 'closure', 'Network error');

			const failed = get(failedSubmissions);
			expect(failed).toHaveLength(1);
			expect(failed[0].id).toBe('sub-1');
			expect(failed[0].type).toBe('closure');
			expect(failed[0].error).toBe('Network error');
		});

		it('should add multiple failed submissions', () => {
			addFailedSubmission('sub-1', 'closure', 'Error 1');
			addFailedSubmission('sub-2', 'vote', 'Error 2');

			const failed = get(failedSubmissions);
			expect(failed).toHaveLength(2);
		});

		it('should set timestamp on failed submission', () => {
			const before = Date.now();
			addFailedSubmission('sub-1', 'closure', 'Error');
			const after = Date.now();

			const failed = get(failedSubmissions);
			expect(failed[0].timestamp).toBeGreaterThanOrEqual(before);
			expect(failed[0].timestamp).toBeLessThanOrEqual(after);
		});
	});

	describe('clearFailedSubmission', () => {
		it('should remove specific failed submission', () => {
			addFailedSubmission('sub-1', 'closure', 'Error 1');
			addFailedSubmission('sub-2', 'vote', 'Error 2');

			clearFailedSubmission('sub-1');

			const failed = get(failedSubmissions);
			expect(failed).toHaveLength(1);
			expect(failed[0].id).toBe('sub-2');
		});

		it('should handle clearing non-existent submission', () => {
			addFailedSubmission('sub-1', 'closure', 'Error');

			clearFailedSubmission('non-existent');

			const failed = get(failedSubmissions);
			expect(failed).toHaveLength(1);
		});
	});

	describe('clearAllFailedSubmissions', () => {
		it('should clear all failed submissions', () => {
			addFailedSubmission('sub-1', 'closure', 'Error 1');
			addFailedSubmission('sub-2', 'vote', 'Error 2');
			addFailedSubmission('sub-3', 'comment', 'Error 3');

			clearAllFailedSubmissions();

			const failed = get(failedSubmissions);
			expect(failed).toHaveLength(0);
		});
	});

	describe('store subscriptions', () => {
		it('should update isOnline store', () => {
			let value = true;
			const unsubscribe = isOnline.subscribe((v) => (value = v));

			isOnline.set(false);
			expect(value).toBe(false);

			isOnline.set(true);
			expect(value).toBe(true);

			unsubscribe();
		});

		it('should update pendingCount store', () => {
			let value = 0;
			const unsubscribe = pendingCount.subscribe((v) => (value = v));

			pendingCount.set(5);
			expect(value).toBe(5);

			unsubscribe();
		});

		it('should update syncInProgress store', () => {
			let value = false;
			const unsubscribe = syncInProgress.subscribe((v) => (value = v));

			syncInProgress.set(true);
			expect(value).toBe(true);

			unsubscribe();
		});
	});

	describe('updateLastSyncTime', () => {
		it('should update lastSyncTime store', async () => {
			const before = Date.now();
			await updateLastSyncTime();
			const after = Date.now();

			const syncTime = get(lastSyncTime);
			expect(syncTime).not.toBeNull();
			expect(syncTime!.getTime()).toBeGreaterThanOrEqual(before);
			expect(syncTime!.getTime()).toBeLessThanOrEqual(after);
		});
	});

	describe('initNetworkStatus', () => {
		it('should return cleanup function', () => {
			const cleanup = initNetworkStatus();
			expect(typeof cleanup).toBe('function');
			cleanup();
		});
	});
});

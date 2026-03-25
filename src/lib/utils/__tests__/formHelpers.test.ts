import { describe, it, expect, vi } from 'vitest';
import { createFormHandler, createDeleteHandler } from '../formHelpers.svelte';
import type { OfflineSubmissionResult } from '$lib/api';

describe('formHelpers', () => {
	describe('createFormHandler', () => {
		it('should initialize with correct default state', () => {
			const handler = createFormHandler(async () => ({ success: true }));

			expect(handler.submitting).toBe(false);
			expect(handler.error).toBeNull();
			expect(handler.success).toBe(false);
		});

		it('should handle successful submission', async () => {
			const mockApiCall = vi.fn().mockResolvedValue({ data: 'test' });
			const mockOnSuccess = vi.fn();

			const handler = createFormHandler(mockApiCall, mockOnSuccess);

			await handler.submit();

			expect(mockApiCall).toHaveBeenCalledTimes(1);
			expect(mockOnSuccess).toHaveBeenCalledWith({ data: 'test' });
			expect(handler.success).toBe(true);
			expect(handler.error).toBeNull();
			expect(handler.submitting).toBe(false);
		});

		it('should handle submission error', async () => {
			const mockApiCall = vi.fn().mockRejectedValue(new Error('Test error'));
			const handler = createFormHandler(mockApiCall);

			await handler.submit();

			expect(handler.success).toBe(false);
			expect(handler.error).toBe('Test error');
			expect(handler.submitting).toBe(false);
		});

		it('should handle offline result', async () => {
			const offlineResult: OfflineSubmissionResult = {
				isOffline: true,
				pendingId: 'pending-123',
				message: 'You are offline. Your submission has been queued.'
			};
			const mockApiCall = vi.fn().mockResolvedValue(offlineResult);
			const mockOnSuccess = vi.fn();

			const handler = createFormHandler(mockApiCall, mockOnSuccess);

			await handler.submit();

			expect(handler.success).toBe(false);
			expect(handler.error).toBe('You are offline. Your submission has been queued.');
			expect(mockOnSuccess).not.toHaveBeenCalled();
			expect(handler.submitting).toBe(false);
		});

		it('should prevent double submission', async () => {
			let resolvePromise: (value: any) => void;
			const slowApiCall = vi.fn().mockReturnValue(
				new Promise((resolve) => {
					resolvePromise = resolve;
				})
			);

			const handler = createFormHandler(slowApiCall);

			// Start first submission
			const promise1 = handler.submit();
			expect(handler.submitting).toBe(true);

			// Try second submission while first is in progress
			await handler.submit();

			// Should only call API once
			expect(slowApiCall).toHaveBeenCalledTimes(1);

			// Complete the first submission
			resolvePromise!({ data: 'test' });
			await promise1;
		});

		it('should reset state correctly', async () => {
			const mockApiCall = vi.fn().mockRejectedValue(new Error('Test error'));
			const handler = createFormHandler(mockApiCall);

			await handler.submit();

			expect(handler.error).toBeTruthy();

			handler.reset();

			expect(handler.error).toBeNull();
			expect(handler.success).toBe(false);
			expect(handler.submitting).toBe(false);
		});

		it('should handle API call without onSuccess callback', async () => {
			const mockApiCall = vi.fn().mockResolvedValue({ data: 'test' });
			const handler = createFormHandler(mockApiCall);

			await handler.submit();

			expect(handler.success).toBe(true);
			expect(handler.error).toBeNull();
		});

		it('should handle error without message', async () => {
			const mockApiCall = vi.fn().mockRejectedValue({});
			const handler = createFormHandler(mockApiCall);

			await handler.submit();

			expect(handler.error).toBe('Something went wrong. Please try again.');
		});

		it('should set submitting to true during submission', async () => {
			let resolvePromise: (value: any) => void;
			const slowApiCall = vi.fn().mockReturnValue(
				new Promise((resolve) => {
					resolvePromise = resolve;
				})
			);

			const handler = createFormHandler(slowApiCall);

			const promise = handler.submit();
			expect(handler.submitting).toBe(true);

			resolvePromise!({ data: 'test' });
			await promise;

			expect(handler.submitting).toBe(false);
		});

		it('should clear error on new submission', async () => {
			const mockApiCall = vi.fn()
				.mockRejectedValueOnce(new Error('First error'))
				.mockResolvedValueOnce({ data: 'test' });

			const handler = createFormHandler(mockApiCall);

			await handler.submit();
			expect(handler.error).toBeTruthy();

			await handler.submit();
			expect(handler.error).toBeNull();
		});
	});

	describe('createDeleteHandler', () => {
		it('should initialize with correct default state', () => {
			const handler = createDeleteHandler(
				async () => ({ success: true }),
				'Are you sure?'
			);

			expect(handler.deleting).toBeNull();
			expect(handler.error).toBeNull();
		});

		it('should handle successful deletion with confirmation', async () => {
			// Mock window.confirm to return true
			const originalConfirm = global.confirm;
			global.confirm = vi.fn().mockReturnValue(true);

			const mockApiCall = vi.fn().mockResolvedValue({ success: true });
			const mockOnSuccess = vi.fn();

			const handler = createDeleteHandler(
				mockApiCall,
				'Are you sure?',
				mockOnSuccess
			);

			await handler.handleDelete('test-id');

			expect(global.confirm).toHaveBeenCalledWith('Are you sure?');
			expect(mockApiCall).toHaveBeenCalledWith('test-id');
			expect(mockOnSuccess).toHaveBeenCalledWith('test-id');
			expect(handler.error).toBeNull();
			expect(handler.deleting).toBeNull();

			global.confirm = originalConfirm;
		});

		it('should not delete if user cancels confirmation', async () => {
			const originalConfirm = global.confirm;
			global.confirm = vi.fn().mockReturnValue(false);

			const mockApiCall = vi.fn();
			const mockOnSuccess = vi.fn();

			const handler = createDeleteHandler(
				mockApiCall,
				'Are you sure?',
				mockOnSuccess
			);

			await handler.handleDelete('test-id');

			expect(global.confirm).toHaveBeenCalledWith('Are you sure?');
			expect(mockApiCall).not.toHaveBeenCalled();
			expect(mockOnSuccess).not.toHaveBeenCalled();

			global.confirm = originalConfirm;
		});

		it('should handle deletion error', async () => {
			const originalConfirm = global.confirm;
			global.confirm = vi.fn().mockReturnValue(true);

			const mockApiCall = vi.fn().mockRejectedValue(new Error('Delete failed'));
			const handler = createDeleteHandler(mockApiCall, 'Are you sure?');

			await handler.handleDelete('test-id');

			expect(handler.error).toBe('Delete failed');
			expect(handler.deleting).toBeNull();

			global.confirm = originalConfirm;
		});

		it('should handle offline result', async () => {
			const originalConfirm = global.confirm;
			global.confirm = vi.fn().mockReturnValue(true);

			const offlineResult: OfflineSubmissionResult = {
				isOffline: true,
				pendingId: 'pending-123',
				message: 'You are offline. Your deletion has been queued.'
			};
			const mockApiCall = vi.fn().mockResolvedValue(offlineResult);
			const mockOnSuccess = vi.fn();

			const handler = createDeleteHandler(
				mockApiCall,
				'Are you sure?',
				mockOnSuccess
			);

			await handler.handleDelete('test-id');

			expect(handler.error).toBe('You are offline. Your deletion has been queued.');
			expect(mockOnSuccess).not.toHaveBeenCalled();

			global.confirm = originalConfirm;
		});

		it('should set deleting to id during deletion', async () => {
			const originalConfirm = global.confirm;
			global.confirm = vi.fn().mockReturnValue(true);

			let resolvePromise: (value: any) => void;
			const slowApiCall = vi.fn().mockReturnValue(
				new Promise((resolve) => {
					resolvePromise = resolve;
				})
			);

			const handler = createDeleteHandler(slowApiCall, 'Are you sure?');

			const promise = handler.handleDelete('test-id');
			expect(handler.deleting).toBe('test-id');

			resolvePromise!({ success: true });
			await promise;

			expect(handler.deleting).toBeNull();

			global.confirm = originalConfirm;
		});

		it('should handle deletion without onSuccess callback', async () => {
			const originalConfirm = global.confirm;
			global.confirm = vi.fn().mockReturnValue(true);

			const mockApiCall = vi.fn().mockResolvedValue({ success: true });
			const handler = createDeleteHandler(mockApiCall, 'Are you sure?');

			await handler.handleDelete('test-id');

			expect(handler.error).toBeNull();
			expect(handler.deleting).toBeNull();

			global.confirm = originalConfirm;
		});

		it('should handle error without message', async () => {
			const originalConfirm = global.confirm;
			global.confirm = vi.fn().mockReturnValue(true);

			const mockApiCall = vi.fn().mockRejectedValue({});
			const handler = createDeleteHandler(mockApiCall, 'Are you sure?');

			await handler.handleDelete('test-id');

			expect(handler.error).toBe('Failed to delete. Please try again.');

			global.confirm = originalConfirm;
		});

		it('should clear error on new deletion attempt', async () => {
			const originalConfirm = global.confirm;
			global.confirm = vi.fn().mockReturnValue(true);

			const mockApiCall = vi.fn()
				.mockRejectedValueOnce(new Error('First error'))
				.mockResolvedValueOnce({ success: true });

			const handler = createDeleteHandler(mockApiCall, 'Are you sure?');

			await handler.handleDelete('test-id-1');
			expect(handler.error).toBeTruthy();

			await handler.handleDelete('test-id-2');
			expect(handler.error).toBeNull();

			global.confirm = originalConfirm;
		});
	});
});

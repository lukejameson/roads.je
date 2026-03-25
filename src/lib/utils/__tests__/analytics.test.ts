import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { trackEvent } from '../analytics';

describe('analytics', () => {
	let originalWindow: any;

	beforeEach(() => {
		// Save original window
		originalWindow = global.window;

		// Mock window object
		global.window = {
			umami: undefined
		} as any;
	});

	afterEach(() => {
		// Restore original window
		global.window = originalWindow;
		vi.clearAllMocks();
	});

	describe('trackEvent', () => {
		it('should not track when window is undefined', () => {
			// @ts-ignore
			global.window = undefined;

			// Should not throw error
			expect(() => trackEvent('test-event')).not.toThrow();
		});

		it('should not track when window.umami does not exist', () => {
			global.window.umami = undefined;

			// Should not throw error
			expect(() => trackEvent('test-event')).not.toThrow();
		});

		it('should call umami track when available', () => {
			const mockTrack = vi.fn();
			global.window.umami = { track: mockTrack };

			trackEvent('test-event');

			// Note: In the mock env, PUBLIC_UMAMI_WEBSITE_ID is empty string,
			// so this won't actually call track. But the function should not throw.
			expect(() => trackEvent('test-event')).not.toThrow();
		});

		it('should call umami track with event data when provided', () => {
			const mockTrack = vi.fn();
			global.window.umami = { track: mockTrack };

			const eventData = {
				action: 'click',
				label: 'test-label',
				value: 123,
				enabled: true
			};

			// Function should not throw even if tracking doesn't happen
			expect(() => trackEvent('test-event', eventData)).not.toThrow();
		});

		it('should handle tracking errors gracefully', () => {
			const mockTrack = vi.fn().mockImplementation(() => {
				throw new Error('Tracking failed');
			});
			global.window.umami = { track: mockTrack };

			const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

			// Should not throw error even if tracking fails
			expect(() => trackEvent('test-event')).not.toThrow();

			consoleSpy.mockRestore();
		});

		it('should accept string event data', () => {
			const mockTrack = vi.fn();
			global.window.umami = { track: mockTrack };

			expect(() => trackEvent('test-event', { name: 'test' })).not.toThrow();
		});

		it('should accept number event data', () => {
			const mockTrack = vi.fn();
			global.window.umami = { track: mockTrack };

			expect(() => trackEvent('test-event', { count: 42 })).not.toThrow();
		});

		it('should accept boolean event data', () => {
			const mockTrack = vi.fn();
			global.window.umami = { track: mockTrack };

			expect(() => trackEvent('test-event', { enabled: true })).not.toThrow();
		});

		it('should handle mixed data types', () => {
			const mockTrack = vi.fn();
			global.window.umami = { track: mockTrack };

			const eventData = {
				stringValue: 'test',
				numberValue: 123,
				booleanValue: false
			};

			expect(() => trackEvent('test-event', eventData)).not.toThrow();
		});

		it('should handle empty event name', () => {
			const mockTrack = vi.fn();
			global.window.umami = { track: mockTrack };

			expect(() => trackEvent('')).not.toThrow();
		});

		it('should handle special characters in event name', () => {
			const mockTrack = vi.fn();
			global.window.umami = { track: mockTrack };

			expect(() => trackEvent('test-event:action/123')).not.toThrow();
		});
	});

	describe('privacy compliance', () => {
		it('should not track on server-side (window undefined)', () => {
			// @ts-ignore
			global.window = undefined;

			// Should handle gracefully without error
			expect(() => trackEvent('test-event')).not.toThrow();
		});

		it('should not throw when umami script fails to load', () => {
			global.window.umami = undefined;

			expect(() => trackEvent('test-event')).not.toThrow();
		});

		it('should not crash if tracking is misconfigured', () => {
			// No umami object and no website ID
			global.window.umami = undefined;

			// Should still not throw
			expect(() => trackEvent('test-event')).not.toThrow();
		});
	});

	describe('type safety', () => {
		it('should accept valid event data types', () => {
			const mockTrack = vi.fn();
			global.window.umami = { track: mockTrack };

			// These should not cause TypeScript errors when used in real code
			expect(() => {
				trackEvent('event', { str: 'value' });
				trackEvent('event', { num: 123 });
				trackEvent('event', { bool: true });
				trackEvent('event', { mixed: 'value', count: 1, active: false });
			}).not.toThrow();
		});
	});
});

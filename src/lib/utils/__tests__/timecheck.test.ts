import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
	getCurrentTime,
	setDebugTime,
	getDebugTime,
	isActiveNow,
	getTimeStatus,
	DEFAULT_WORKING_DAY_END_HOUR
} from '../timecheck';
import type { UserClosure, OfficialClosure } from '$lib/types';

// Mock localStorage
const localStorageMock = (() => {
	let store: Record<string, string> = {};

	return {
		getItem: (key: string) => store[key] || null,
		setItem: (key: string, value: string) => {
			store[key] = value;
		},
		removeItem: (key: string) => {
			delete store[key];
		},
		clear: () => {
			store = {};
		}
	};
})();

Object.defineProperty(global, 'localStorage', {
	value: localStorageMock,
	writable: true
});

// Helper to create mock closures
function createMockUserClosure(overrides: Partial<UserClosure> = {}): UserClosure {
	return {
		id: 'user-1',
		userId: 'user-123',
		submittedBy: 'testuser',
		locationName: 'Test Location',
		latitude: '49.4548',
		longitude: '-2.5336',
		geometry: null,
		type: 'accident',
		severity: 'medium',
		description: null,
		startTime: '2024-01-22T10:00:00Z',
		endTime: '2024-01-22T16:00:00Z',
		trustScore: 50,
		status: 'active',
		createdAt: '2024-01-22T09:00:00Z',
		updatedAt: '2024-01-22T09:00:00Z',
		resolvedAt: null,
		...overrides
	};
}

function createMockOfficialClosure(overrides: Partial<OfficialClosure> = {}): OfficialClosure {
	return {
		id: 'official-1',
		fid: 12345,
		jobId: 'JOB-001',
		startDate: '2024-01-22T10:00:00Z',
		endDate: '2024-01-22T16:00:00Z',
		status: 'Active',
		type: 'Road Closure',
		location: 'Test Road',
		promoter: null,
		workType: null,
		authority: null,
		tia: null,
		timing: null,
		description: null,
		busRoutesAffected: null,
		info: null,
		geometry: null,
		fetchedAt: '2024-01-22T08:00:00Z',
		updatedAt: '2024-01-22T08:00:00Z',
		...overrides
	};
}

describe('timecheck', () => {
	beforeEach(() => {
		localStorageMock.clear();
		vi.clearAllMocks();
	});

	afterEach(() => {
		setDebugTime(null); // Clean up debug time after each test
	});

	describe('getCurrentTime', () => {
		it('should return current time by default', () => {
			const before = new Date();
			const result = getCurrentTime();
			const after = new Date();

			expect(result.getTime()).toBeGreaterThanOrEqual(before.getTime());
			expect(result.getTime()).toBeLessThanOrEqual(after.getTime());
		});

		it('should return debug time when set', () => {
			const debugTime = new Date('2024-01-22T12:00:00Z');
			setDebugTime(debugTime);

			const result = getCurrentTime();

			expect(result.toISOString()).toBe(debugTime.toISOString());
		});

		it('should clear expired debug time', () => {
			const debugTime = new Date('2024-01-20T12:00:00Z');
			const expiry = new Date('2024-01-21T12:00:00Z'); // Expired yesterday

			localStorageMock.setItem('roads_debug_time', debugTime.toISOString());
			localStorageMock.setItem('roads_debug_time_expiry', expiry.toISOString());

			const result = getCurrentTime();

			// Should return current time, not debug time
			expect(result.toISOString()).not.toBe(debugTime.toISOString());
			// Should clear localStorage
			expect(localStorageMock.getItem('roads_debug_time')).toBeNull();
		});

		it('should handle invalid debug time', () => {
			localStorageMock.setItem('roads_debug_time', 'invalid-date');

			const result = getCurrentTime();

			// Should return current time
			expect(result).toBeInstanceOf(Date);
			expect(isNaN(result.getTime())).toBe(false);
		});
	});

	describe('setDebugTime', () => {
		it('should set debug time in localStorage', () => {
			const debugTime = new Date('2024-01-22T12:00:00Z');
			setDebugTime(debugTime);

			expect(localStorageMock.getItem('roads_debug_time')).toBe(debugTime.toISOString());
			expect(localStorageMock.getItem('roads_debug_time_expiry')).toBeTruthy();
		});

		it('should set expiry time 24 hours in future', () => {
			const debugTime = new Date('2024-01-22T12:00:00Z');
			setDebugTime(debugTime);

			const expiryStr = localStorageMock.getItem('roads_debug_time_expiry');
			const expiry = new Date(expiryStr!);

			// Expiry should be ~24 hours from now
			const hoursDiff = (expiry.getTime() - new Date().getTime()) / (1000 * 60 * 60);
			expect(hoursDiff).toBeGreaterThan(23);
			expect(hoursDiff).toBeLessThan(25);
		});

		it('should clear debug time when passed null', () => {
			const debugTime = new Date('2024-01-22T12:00:00Z');
			setDebugTime(debugTime);

			setDebugTime(null);

			expect(localStorageMock.getItem('roads_debug_time')).toBeNull();
			expect(localStorageMock.getItem('roads_debug_time_expiry')).toBeNull();
		});
	});

	describe('getDebugTime', () => {
		it('should return null when no debug time set', () => {
			const result = getDebugTime();
			expect(result).toBeNull();
		});

		it('should return debug time when set', () => {
			const debugTime = new Date('2024-01-22T12:00:00Z');
			setDebugTime(debugTime);

			const result = getDebugTime();

			expect(result?.toISOString()).toBe(debugTime.toISOString());
		});

		it('should handle invalid debug time', () => {
			localStorageMock.setItem('roads_debug_time', 'invalid-date');

			const result = getDebugTime();

			expect(result).toBeNull();
		});
	});

	describe('isActiveNow', () => {
		it('should return true for active user closure', () => {
			const closure = createMockUserClosure({
				startTime: '2024-01-22T10:00:00Z',
				endTime: '2024-01-22T16:00:00Z'
			});

			setDebugTime(new Date('2024-01-22T12:00:00Z'));

			expect(isActiveNow(closure)).toBe(true);
		});

		it('should return false for future user closure', () => {
			const closure = createMockUserClosure({
				startTime: '2024-01-22T14:00:00Z',
				endTime: '2024-01-22T16:00:00Z'
			});

			setDebugTime(new Date('2024-01-22T12:00:00Z'));

			expect(isActiveNow(closure)).toBe(false);
		});

		it('should return false for past user closure', () => {
			const closure = createMockUserClosure({
				startTime: '2024-01-22T08:00:00Z',
				endTime: '2024-01-22T10:00:00Z'
			});

			setDebugTime(new Date('2024-01-22T12:00:00Z'));

			expect(isActiveNow(closure)).toBe(false);
		});

		it('should return false for resolved user closure', () => {
			const closure = createMockUserClosure({
				status: 'resolved',
				startTime: '2024-01-22T10:00:00Z',
				endTime: '2024-01-22T16:00:00Z'
			});

			setDebugTime(new Date('2024-01-22T12:00:00Z'));

			expect(isActiveNow(closure)).toBe(false);
		});

		it('should return true for user closure without end time', () => {
			const closure = createMockUserClosure({
				startTime: '2024-01-22T10:00:00Z',
				endTime: null
			});

			setDebugTime(new Date('2024-01-22T12:00:00Z'));

			expect(isActiveNow(closure)).toBe(true);
		});

		it('should return true for active official closure', () => {
			const closure = createMockOfficialClosure({
				startDate: '2024-01-22T10:00:00Z',
				endDate: '2024-01-22T16:00:00Z',
				status: 'Active'
			});

			setDebugTime(new Date('2024-01-22T12:00:00Z'));

			expect(isActiveNow(closure)).toBe(true);
		});

		it('should return false for finished official closure', () => {
			const closure = createMockOfficialClosure({
				startDate: '2024-01-22T08:00:00Z',
				endDate: '2024-01-22T10:00:00Z',
				status: 'Finished'
			});

			setDebugTime(new Date('2024-01-22T12:00:00Z'));

			expect(isActiveNow(closure)).toBe(false);
		});

		it('should handle edge case with same start and end times', () => {
			const closure = createMockOfficialClosure({
				startDate: '2024-01-22T08:00:00Z',
				endDate: '2024-01-22T08:00:00Z',
				timing: 'Btwn AM - PM Peak'
			});

			setDebugTime(new Date('2024-01-22T12:00:00Z'));

			// Should be active because of timing field
			expect(isActiveNow(closure)).toBe(true);
		});

		it('should handle edge case with working day end', () => {
			const closure = createMockOfficialClosure({
				startDate: '2024-01-22T08:00:00Z',
				endDate: '2024-01-22T08:00:00Z',
				timing: 'Btwn AM - PM Peak'
			});

			// Set time to 5 PM (before 6 PM working day end)
			setDebugTime(new Date('2024-01-22T17:00:00Z'));

			expect(isActiveNow(closure)).toBe(true);
		});

		it('should handle edge case past working day end', () => {
			const closure = createMockOfficialClosure({
				startDate: '2024-01-22T08:00:00Z',
				endDate: '2024-01-22T08:00:00Z',
				timing: 'Btwn AM - PM Peak'
			});

			// Set time to 7 PM (after 6 PM working day end)
			setDebugTime(new Date('2024-01-22T19:00:00Z'));

			expect(isActiveNow(closure)).toBe(false);
		});

		it('should handle closure without start time', () => {
			const closure = createMockUserClosure({
				startTime: null as any,
				endTime: '2024-01-22T16:00:00Z'
			});

			expect(isActiveNow(closure)).toBe(true);
		});
	});

	describe('getTimeStatus', () => {
		it('should return active status for active closure', () => {
			const closure = createMockUserClosure({
				startTime: '2024-01-22T10:00:00Z',
				endTime: '2024-01-22T16:00:00Z'
			});

			setDebugTime(new Date('2024-01-22T12:00:00Z'));

			const result = getTimeStatus(closure);

			expect(result.status).toBe('active');
			expect(result.label).toBe('Active Now');
			expect(result.description).toContain('Ends');
		});

		it('should return finished status for past closure', () => {
			const closure = createMockUserClosure({
				startTime: '2024-01-22T08:00:00Z',
				endTime: '2024-01-22T10:00:00Z'
			});

			setDebugTime(new Date('2024-01-22T12:00:00Z'));

			const result = getTimeStatus(closure);

			expect(result.status).toBe('finished');
			expect(result.label).toBe('Finished');
			expect(result.description).toContain('Ended');
		});

		it('should return upcoming status for future closure', () => {
			const closure = createMockUserClosure({
				startTime: '2024-01-22T14:00:00Z',
				endTime: '2024-01-22T16:00:00Z'
			});

			setDebugTime(new Date('2024-01-22T12:00:00Z'));

			const result = getTimeStatus(closure);

			expect(result.status).toBe('upcoming');
			expect(result.label).toBe('Not Yet Active');
			expect(result.description).toContain('Starts');
		});

		it('should return finished status for resolved user closure', () => {
			const closure = createMockUserClosure({
				status: 'resolved',
				startTime: '2024-01-22T10:00:00Z',
				endTime: '2024-01-22T16:00:00Z'
			});

			setDebugTime(new Date('2024-01-22T12:00:00Z'));

			const result = getTimeStatus(closure);

			expect(result.status).toBe('finished');
			expect(result.label).toBe('Resolved');
		});

		it('should return finished status for hidden user closure', () => {
			const closure = createMockUserClosure({
				status: 'hidden',
				startTime: '2024-01-22T10:00:00Z',
				endTime: '2024-01-22T16:00:00Z'
			});

			setDebugTime(new Date('2024-01-22T12:00:00Z'));

			const result = getTimeStatus(closure);

			expect(result.status).toBe('finished');
			expect(result.label).toBe('Hidden');
		});

		it('should return finished status for finished official closure', () => {
			const closure = createMockOfficialClosure({
				status: 'Finished',
				startDate: '2024-01-22T10:00:00Z',
				endDate: '2024-01-22T16:00:00Z'
			});

			const result = getTimeStatus(closure);

			expect(result.status).toBe('finished');
			expect(result.label).toBe('Finished');
		});

		it('should handle closure without end time', () => {
			const closure = createMockUserClosure({
				startTime: '2024-01-22T10:00:00Z',
				endTime: null
			});

			setDebugTime(new Date('2024-01-22T12:00:00Z'));

			const result = getTimeStatus(closure);

			expect(result.status).toBe('active');
			expect(result.description).toContain('Started');
		});

		it('should handle closure without start time', () => {
			const closure = createMockUserClosure({
				startTime: null as any,
				endTime: '2024-01-22T16:00:00Z'
			});

			const result = getTimeStatus(closure);

			expect(result.status).toBe('active');
			expect(result.label).toBe('Active Now');
		});

		it('should use relative time for recent events', () => {
			const closure = createMockUserClosure({
				startTime: '2024-01-22T11:00:00Z',
				endTime: '2024-01-22T16:00:00Z'
			});

			setDebugTime(new Date('2024-01-22T12:00:00Z'));

			const result = getTimeStatus(closure);

			expect(result.description).toMatch(/hour|minute/i);
		});

		it('should format date for events more than a week old', () => {
			const closure = createMockUserClosure({
				startTime: '2024-01-10T10:00:00Z',
				endTime: '2024-01-10T16:00:00Z'
			});

			setDebugTime(new Date('2024-01-22T12:00:00Z'));

			const result = getTimeStatus(closure);

			expect(result.description).toMatch(/Jan/);
		});
	});

	describe('edge cases and constants', () => {
		it('should use correct working day end hour', () => {
			expect(DEFAULT_WORKING_DAY_END_HOUR).toBe(18);
		});

		it('should handle midnight times', () => {
			const closure = createMockUserClosure({
				startTime: '2024-01-22T00:00:00Z',
				endTime: '2024-01-22T23:59:59Z'
			});

			setDebugTime(new Date('2024-01-22T12:00:00Z'));

			expect(isActiveNow(closure)).toBe(true);
		});

		it('should handle year boundaries', () => {
			const closure = createMockUserClosure({
				startTime: '2023-12-31T23:00:00Z',
				endTime: '2024-01-01T01:00:00Z'
			});

			setDebugTime(new Date('2024-01-01T00:00:00Z'));

			expect(isActiveNow(closure)).toBe(true);
		});

		it('should handle leap year dates', () => {
			const closure = createMockUserClosure({
				startTime: '2024-02-29T10:00:00Z',
				endTime: '2024-02-29T16:00:00Z'
			});

			setDebugTime(new Date('2024-02-29T12:00:00Z'));

			expect(isActiveNow(closure)).toBe(true);
		});

		it('should handle DST transitions', () => {
			const closure = createMockUserClosure({
				startTime: '2024-03-31T01:00:00Z',
				endTime: '2024-03-31T03:00:00Z'
			});

			setDebugTime(new Date('2024-03-31T02:00:00Z'));

			expect(isActiveNow(closure)).toBe(true);
		});
	});

	describe('relative time descriptions', () => {
		it('should show "just now" for times less than 1 minute', () => {
			// Test with a closure that ended just now
			const closure = createMockUserClosure({
				startTime: '2024-01-22T10:00:00Z',
				endTime: '2024-01-22T11:59:30Z'
			});

			setDebugTime(new Date('2024-01-22T12:00:00Z'));

			const result = getTimeStatus(closure);

			expect(result.description).toContain('just now');
		});

		it('should show minutes for times less than 1 hour', () => {
			// Test with a closure that ends in 30 minutes
			const closure = createMockUserClosure({
				startTime: '2024-01-22T10:00:00Z',
				endTime: '2024-01-22T12:30:00Z'
			});

			setDebugTime(new Date('2024-01-22T12:00:00Z'));

			const result = getTimeStatus(closure);

			expect(result.description).toMatch(/\d+ minutes?/);
		});

		it('should show hours for times less than 1 day', () => {
			const closure = createMockUserClosure({
				startTime: '2024-01-22T08:00:00Z',
				endTime: '2024-01-22T16:00:00Z'
			});

			setDebugTime(new Date('2024-01-22T12:00:00Z'));

			const result = getTimeStatus(closure);

			expect(result.description).toMatch(/\d+ hours?/);
		});

		it('should show days for times less than 1 week', () => {
			const closure = createMockUserClosure({
				startTime: '2024-01-20T10:00:00Z',
				endTime: '2024-01-20T16:00:00Z'
			});

			setDebugTime(new Date('2024-01-22T12:00:00Z'));

			const result = getTimeStatus(closure);

			expect(result.description).toMatch(/\d+ days?/);
		});
	});
});

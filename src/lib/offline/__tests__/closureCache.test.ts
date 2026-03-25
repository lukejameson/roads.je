import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
	cacheClosures,
	getCachedClosures,
	getAllCachedClosures,
	updateCachedClosure,
	removeCachedClosure,
	clearClosureCache,
	getClosureCacheStats
} from '../closureCache';
import { closeDB } from '../db';
import type { OfficialClosure, UserClosure } from '$lib/types';

// Test fixtures
const mockOfficialClosure: OfficialClosure = {
	id: 'official-1',
	fid: 12345,
	jobId: 'JOB-001',
	startDate: '2024-01-15T00:00:00Z',
	endDate: '2024-01-20T00:00:00Z',
	status: 'Active',
	type: 'Road Closure',
	location: 'Test Road, St Peter Port',
	promoter: 'States of Jersey',
	workType: 'Maintenance',
	authority: 'E&I',
	tia: 'Medium',
	timing: '09:00-17:00',
	description: 'Test closure description',
	busRoutesAffected: null,
	info: null,
	geometry: null,
	fetchedAt: '2024-01-14T12:00:00Z',
	updatedAt: '2024-01-14T12:00:00Z'
};

const mockUserClosure: UserClosure = {
	id: 'user-1',
	userId: 'user-123',
	submittedBy: 'testuser',
	locationName: 'Test User Location',
	latitude: '49.4548',
	longitude: '-2.5336',
	geometry: null,
	type: 'accident',
	severity: 'medium',
	description: 'User reported accident',
	startTime: '2024-01-15T10:00:00Z',
	endTime: null,
	trustScore: 50,
	status: 'active',
	createdAt: '2024-01-15T09:00:00Z',
	updatedAt: '2024-01-15T09:00:00Z',
	resolvedAt: null
};

describe('closureCache', () => {
	beforeEach(async () => {
		await clearClosureCache();
	});

	afterEach(() => {
		closeDB();
	});

	describe('cacheClosures', () => {
		it('should cache official closures', async () => {
			await cacheClosures([mockOfficialClosure], 'official');

			const cached = await getCachedClosures('official');
			expect(cached).toHaveLength(1);
			expect(cached[0].id).toBe('official-1');
		});

		it('should cache user closures', async () => {
			await cacheClosures([mockUserClosure], 'user');

			const cached = await getCachedClosures('user');
			expect(cached).toHaveLength(1);
			expect(cached[0].id).toBe('user-1');
		});

		it('should replace existing closures of same type', async () => {
			const closure1: OfficialClosure = { ...mockOfficialClosure, id: 'old-1' };
			const closure2: OfficialClosure = { ...mockOfficialClosure, id: 'new-1' };

			await cacheClosures([closure1], 'official');
			await cacheClosures([closure2], 'official');

			const cached = await getCachedClosures('official');
			expect(cached).toHaveLength(1);
			expect(cached[0].id).toBe('new-1');
		});

		it('should not affect other closure types when caching', async () => {
			await cacheClosures([mockOfficialClosure], 'official');
			await cacheClosures([mockUserClosure], 'user');

			const official = await getCachedClosures('official');
			const user = await getCachedClosures('user');

			expect(official).toHaveLength(1);
			expect(user).toHaveLength(1);
		});

		it('should handle multiple closures', async () => {
			const closures: OfficialClosure[] = [
				{ ...mockOfficialClosure, id: 'official-1' },
				{ ...mockOfficialClosure, id: 'official-2' },
				{ ...mockOfficialClosure, id: 'official-3' }
			];

			await cacheClosures(closures, 'official');

			const cached = await getCachedClosures('official');
			expect(cached).toHaveLength(3);
		});

		it('should handle empty array', async () => {
			await cacheClosures([mockOfficialClosure], 'official');
			await cacheClosures([], 'official');

			const cached = await getCachedClosures('official');
			expect(cached).toHaveLength(0);
		});
	});

	describe('getCachedClosures', () => {
		it('should return empty array when no closures cached', async () => {
			const cached = await getCachedClosures('official');
			expect(cached).toEqual([]);
		});

		it('should return only closures of specified type', async () => {
			await cacheClosures([mockOfficialClosure], 'official');
			await cacheClosures([mockUserClosure], 'user');

			const official = await getCachedClosures('official');
			const user = await getCachedClosures('user');

			expect(official.every((c) => 'fid' in c)).toBe(true);
			expect(user.every((c) => 'trustScore' in c)).toBe(true);
		});
	});

	describe('getAllCachedClosures', () => {
		it('should return both official and user closures', async () => {
			await cacheClosures([mockOfficialClosure], 'official');
			await cacheClosures([mockUserClosure], 'user');

			const all = await getAllCachedClosures();

			expect(all.official).toHaveLength(1);
			expect(all.user).toHaveLength(1);
			expect(all.official[0].id).toBe('official-1');
			expect(all.user[0].id).toBe('user-1');
		});

		it('should return empty arrays when no closures cached', async () => {
			const all = await getAllCachedClosures();

			expect(all.official).toEqual([]);
			expect(all.user).toEqual([]);
		});
	});

	describe('updateCachedClosure', () => {
		it('should update existing official closure', async () => {
			await cacheClosures([mockOfficialClosure], 'official');

			const updated: OfficialClosure = {
				...mockOfficialClosure,
				status: 'Completed'
			};
			await updateCachedClosure(updated, 'official');

			const cached = await getCachedClosures('official');
			expect(cached).toHaveLength(1);
			expect((cached[0] as OfficialClosure).status).toBe('Completed');
		});

		it('should update existing user closure', async () => {
			await cacheClosures([mockUserClosure], 'user');

			const updated: UserClosure = {
				...mockUserClosure,
				trustScore: 75,
				status: 'resolved'
			};
			await updateCachedClosure(updated, 'user');

			const cached = await getCachedClosures('user');
			expect(cached).toHaveLength(1);
			expect((cached[0] as UserClosure).trustScore).toBe(75);
			expect((cached[0] as UserClosure).status).toBe('resolved');
		});

		it('should add new closure if not exists', async () => {
			await updateCachedClosure(mockUserClosure, 'user');

			const cached = await getCachedClosures('user');
			expect(cached).toHaveLength(1);
		});
	});

	describe('removeCachedClosure', () => {
		it('should remove specific official closure', async () => {
			const closures: OfficialClosure[] = [
				{ ...mockOfficialClosure, id: 'keep' },
				{ ...mockOfficialClosure, id: 'remove' }
			];
			await cacheClosures(closures, 'official');

			await removeCachedClosure('remove', 'official');

			const cached = await getCachedClosures('official');
			expect(cached).toHaveLength(1);
			expect(cached[0].id).toBe('keep');
		});

		it('should remove specific user closure', async () => {
			await cacheClosures([mockUserClosure], 'user');

			await removeCachedClosure('user-1', 'user');

			const cached = await getCachedClosures('user');
			expect(cached).toHaveLength(0);
		});

		it('should handle removal of non-existent closure', async () => {
			// Should not throw
			await removeCachedClosure('non-existent', 'official');
		});
	});

	describe('clearClosureCache', () => {
		it('should remove all cached closures', async () => {
			await cacheClosures([mockOfficialClosure], 'official');
			await cacheClosures([mockUserClosure], 'user');

			await clearClosureCache();

			const all = await getAllCachedClosures();
			expect(all.official).toHaveLength(0);
			expect(all.user).toHaveLength(0);
		});
	});

	describe('getClosureCacheStats', () => {
		it('should return correct counts', async () => {
			const officialClosures: OfficialClosure[] = [
				{ ...mockOfficialClosure, id: 'o1' },
				{ ...mockOfficialClosure, id: 'o2' }
			];
			const userClosures: UserClosure[] = [
				{ ...mockUserClosure, id: 'u1' },
				{ ...mockUserClosure, id: 'u2' },
				{ ...mockUserClosure, id: 'u3' }
			];

			await cacheClosures(officialClosures, 'official');
			await cacheClosures(userClosures, 'user');

			const stats = await getClosureCacheStats();

			expect(stats.officialCount).toBe(2);
			expect(stats.userCount).toBe(3);
		});

		it('should return lastSyncedAt timestamp', async () => {
			const before = Date.now();
			await cacheClosures([mockOfficialClosure], 'official');
			const after = Date.now();

			const stats = await getClosureCacheStats();

			expect(stats.lastSyncedAt).not.toBeNull();
			expect(stats.lastSyncedAt).toBeGreaterThanOrEqual(before);
			expect(stats.lastSyncedAt).toBeLessThanOrEqual(after);
		});

		it('should return zeros when cache is empty', async () => {
			const stats = await getClosureCacheStats();

			expect(stats.officialCount).toBe(0);
			expect(stats.userCount).toBe(0);
			expect(stats.lastSyncedAt).toBeNull();
		});
	});
});

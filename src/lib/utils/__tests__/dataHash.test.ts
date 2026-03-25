import { describe, it, expect } from 'vitest';
import { computeClosureHash, computeServerHash } from '../dataHash';
import type { OfficialClosure, UserClosure } from '$lib/types';

const mockOfficialClosure: OfficialClosure = {
	id: 'official-1',
	fid: 12345,
	jobId: 'JOB-001',
	startDate: '2024-01-15T00:00:00Z',
	endDate: '2024-01-20T00:00:00Z',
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
	fetchedAt: '2024-01-14T12:00:00Z',
	updatedAt: '2024-01-14T12:00:00Z'
};

const mockUserClosure: UserClosure = {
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
	startTime: '2024-01-15T10:00:00Z',
	endTime: null,
	trustScore: 50,
	status: 'active',
	createdAt: '2024-01-15T09:00:00Z',
	updatedAt: '2024-01-15T09:00:00Z',
	resolvedAt: null
};

describe('dataHash', () => {
	describe('computeClosureHash', () => {
		it('should return a string hash', () => {
			const hash = computeClosureHash([mockOfficialClosure], [mockUserClosure]);
			expect(typeof hash).toBe('string');
			expect(hash.length).toBeGreaterThan(0);
		});

		it('should return same hash for same input', () => {
			const hash1 = computeClosureHash([mockOfficialClosure], [mockUserClosure]);
			const hash2 = computeClosureHash([mockOfficialClosure], [mockUserClosure]);
			expect(hash1).toBe(hash2);
		});

		it('should return different hash for different official closures', () => {
			const different: OfficialClosure = { ...mockOfficialClosure, id: 'different-id' };

			const hash1 = computeClosureHash([mockOfficialClosure], []);
			const hash2 = computeClosureHash([different], []);

			expect(hash1).not.toBe(hash2);
		});

		it('should return different hash for different user closures', () => {
			const different: UserClosure = { ...mockUserClosure, id: 'different-id' };

			const hash1 = computeClosureHash([], [mockUserClosure]);
			const hash2 = computeClosureHash([], [different]);

			expect(hash1).not.toBe(hash2);
		});

		it('should handle empty arrays', () => {
			const hash = computeClosureHash([], []);
			expect(typeof hash).toBe('string');
		});

		it('should be consistent regardless of order', () => {
			const closure1: OfficialClosure = { ...mockOfficialClosure, id: 'a' };
			const closure2: OfficialClosure = { ...mockOfficialClosure, id: 'b' };

			const hash1 = computeClosureHash([closure1, closure2], []);
			const hash2 = computeClosureHash([closure2, closure1], []);

			// Due to sorting, order should not matter
			expect(hash1).toBe(hash2);
		});

		it('should detect changes in user closure updatedAt', () => {
			const updated: UserClosure = {
				...mockUserClosure,
				updatedAt: '2024-01-16T09:00:00Z'
			};

			const hash1 = computeClosureHash([], [mockUserClosure]);
			const hash2 = computeClosureHash([], [updated]);

			expect(hash1).not.toBe(hash2);
		});

		it('should include fid in official closure hash', () => {
			const different: OfficialClosure = { ...mockOfficialClosure, fid: 99999 };

			const hash1 = computeClosureHash([mockOfficialClosure], []);
			const hash2 = computeClosureHash([different], []);

			expect(hash1).not.toBe(hash2);
		});
	});

	describe('computeServerHash', () => {
		it('should return a string hash', () => {
			const hash = computeServerHash(10, 5, new Date(), new Date());
			expect(typeof hash).toBe('string');
			expect(hash.length).toBeGreaterThan(0);
		});

		it('should return same hash for same input', () => {
			const date = new Date('2024-01-15T12:00:00Z');
			const hash1 = computeServerHash(10, 5, date, date);
			const hash2 = computeServerHash(10, 5, date, date);
			expect(hash1).toBe(hash2);
		});

		it('should return different hash for different counts', () => {
			const date = new Date();
			const hash1 = computeServerHash(10, 5, date, date);
			const hash2 = computeServerHash(11, 5, date, date);
			expect(hash1).not.toBe(hash2);
		});

		it('should return different hash for different timestamps', () => {
			const date1 = new Date('2024-01-15T12:00:00Z');
			const date2 = new Date('2024-01-16T12:00:00Z');
			const hash1 = computeServerHash(10, 5, date1, date1);
			const hash2 = computeServerHash(10, 5, date2, date2);
			expect(hash1).not.toBe(hash2);
		});

		it('should handle null dates', () => {
			const hash = computeServerHash(10, 5, null, null);
			expect(typeof hash).toBe('string');
		});

		it('should handle mixed null and non-null dates', () => {
			const date = new Date();
			const hash1 = computeServerHash(10, 5, date, null);
			const hash2 = computeServerHash(10, 5, null, date);
			expect(hash1).not.toBe(hash2);
		});
	});

	describe('hash properties', () => {
		it('should produce alphanumeric hashes', () => {
			const hash = computeClosureHash([mockOfficialClosure], [mockUserClosure]);
			expect(hash).toMatch(/^[a-z0-9]+$/);
		});

		it('should produce short hashes (base36)', () => {
			const hash = computeServerHash(1000, 500, new Date(), new Date());
			// Base36 hash should be relatively short
			expect(hash.length).toBeLessThan(20);
		});
	});
});

import { describe, it, expect } from 'vitest';
import { generatePost, type SelectedClosure } from '../postGenerator';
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
	location: 'Les Banques, St Peter Port',
	promoter: 'States of Jersey',
	workType: 'Maintenance',
	authority: 'E&I',
	tia: 'Medium',
	timing: '09:00-17:00',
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
	locationName: 'Route de la Marette',
	latitude: '49.4548',
	longitude: '-2.5336',
	geometry: null,
	type: 'accident',
	severity: 'medium',
	description: 'Car accident blocking road',
	startTime: '2024-01-15T10:00:00Z',
	endTime: '2024-01-15T18:00:00Z',
	trustScore: 50,
	status: 'active',
	createdAt: '2024-01-15T09:00:00Z',
	updatedAt: '2024-01-15T09:00:00Z',
	resolvedAt: null
};

describe('postGenerator', () => {
	describe('generatePost', () => {
		it('should handle empty closure array', () => {
			const result = generatePost([], 'plain');

			expect(result.closureCount).toBe(0);
			expect(result.text).toBe('');
			expect(result.characterCount).toBe(0);
		});

		it('should return correct closure count', () => {
			const closures: SelectedClosure[] = [
				{ closure: mockOfficialClosure, type: 'official' },
				{ closure: mockUserClosure, type: 'user' }
			];

			const result = generatePost(closures, 'plain');

			expect(result.closureCount).toBe(2);
		});

		it('should return character count', () => {
			const closures: SelectedClosure[] = [{ closure: mockOfficialClosure, type: 'official' }];

			const result = generatePost(closures, 'plain');

			expect(result.characterCount).toBe(result.text.length);
			expect(result.characterCount).toBeGreaterThan(0);
		});

		describe('plain format', () => {
			it('should include location name', () => {
				const closures: SelectedClosure[] = [{ closure: mockOfficialClosure, type: 'official' }];

				const result = generatePost(closures, 'plain');

				expect(result.text).toContain('Les Banques, St Peter Port');
			});

			it('should include closure type', () => {
				const closures: SelectedClosure[] = [{ closure: mockOfficialClosure, type: 'official' }];

				const result = generatePost(closures, 'plain');

				expect(result.text).toContain('Road Closure');
			});

			it('should include date range', () => {
				const closures: SelectedClosure[] = [{ closure: mockOfficialClosure, type: 'official' }];

				const result = generatePost(closures, 'plain');

				expect(result.text).toContain('15 Jan');
				expect(result.text).toContain('20 Jan');
			});

			it('should not include hashtags', () => {
				const closures: SelectedClosure[] = [{ closure: mockOfficialClosure, type: 'official' }];

				const result = generatePost(closures, 'plain');

				expect(result.text).not.toContain('#');
			});

			it('should include roads.je reference', () => {
				const closures: SelectedClosure[] = [{ closure: mockOfficialClosure, type: 'official' }];

				const result = generatePost(closures, 'plain');

				expect(result.text).toContain('roads.je');
			});
		});

		describe('social format', () => {
			it('should include hashtags', () => {
				const closures: SelectedClosure[] = [{ closure: mockOfficialClosure, type: 'official' }];

				const result = generatePost(closures, 'social');

				expect(result.text).toContain('#Jersey');
				expect(result.text).toContain('#RoadClosure');
				expect(result.text).toContain('#TrafficUpdate');
			});

			it('should include emojis', () => {
				const closures: SelectedClosure[] = [{ closure: mockOfficialClosure, type: 'official' }];

				const result = generatePost(closures, 'social');

				expect(result.text).toMatch(/[🚫🚨🌳🌊🎉🚧⚠️📍📅🚗📲]/);
			});

			it('should include location emoji', () => {
				const closures: SelectedClosure[] = [{ closure: mockOfficialClosure, type: 'official' }];

				const result = generatePost(closures, 'social');

				expect(result.text).toContain('📍');
			});
		});

		describe('user closures', () => {
			it('should include user closure location name', () => {
				const closures: SelectedClosure[] = [{ closure: mockUserClosure, type: 'user' }];

				const result = generatePost(closures, 'plain');

				expect(result.text).toContain('Route de la Marette');
			});

			it('should include severity for user closures', () => {
				const closures: SelectedClosure[] = [{ closure: mockUserClosure, type: 'user' }];

				const result = generatePost(closures, 'plain');

				expect(result.text).toContain('Medium');
			});

			it('should show correct type label for user closures', () => {
				const closures: SelectedClosure[] = [{ closure: mockUserClosure, type: 'user' }];

				const result = generatePost(closures, 'plain');

				expect(result.text).toContain('Accident');
			});
		});

		describe('mixed closures', () => {
			it('should handle both official and user closures', () => {
				const closures: SelectedClosure[] = [
					{ closure: mockOfficialClosure, type: 'official' },
					{ closure: mockUserClosure, type: 'user' }
				];

				const result = generatePost(closures, 'plain');

				expect(result.text).toContain('Les Banques, St Peter Port');
				expect(result.text).toContain('Route de la Marette');
				expect(result.closureCount).toBe(2);
			});
		});

		describe('timing display', () => {
			it('should include timing when not 24/7', () => {
				const closures: SelectedClosure[] = [{ closure: mockOfficialClosure, type: 'official' }];

				const result = generatePost(closures, 'plain');

				expect(result.text).toContain('09:00-17:00');
			});

			it('should not show timing when 24/7', () => {
				const closure247: OfficialClosure = {
					...mockOfficialClosure,
					timing: '24/7'
				};
				const closures: SelectedClosure[] = [{ closure: closure247, type: 'official' }];

				const result = generatePost(closures, 'plain');

				expect(result.text).not.toContain('24/7');
			});
		});

		describe('different closure types', () => {
			it('should show correct emoji for accident', () => {
				const closures: SelectedClosure[] = [{ closure: mockUserClosure, type: 'user' }];

				const result = generatePost(closures, 'social');

				expect(result.text).toContain('🚨');
			});

			it('should show correct emoji for tree_down', () => {
				const treeDownClosure: UserClosure = {
					...mockUserClosure,
					type: 'tree_down'
				};
				const closures: SelectedClosure[] = [{ closure: treeDownClosure, type: 'user' }];

				const result = generatePost(closures, 'social');

				expect(result.text).toContain('🌳');
			});

			it('should show correct emoji for flooding', () => {
				const floodingClosure: UserClosure = {
					...mockUserClosure,
					type: 'flooding'
				};
				const closures: SelectedClosure[] = [{ closure: floodingClosure, type: 'user' }];

				const result = generatePost(closures, 'social');

				expect(result.text).toContain('🌊');
			});

			it('should show correct emoji for roadworks', () => {
				const roadworksClosure: UserClosure = {
					...mockUserClosure,
					type: 'roadworks'
				};
				const closures: SelectedClosure[] = [{ closure: roadworksClosure, type: 'user' }];

				const result = generatePost(closures, 'social');

				expect(result.text).toContain('🚧');
			});
		});

		describe('edge cases', () => {
			it('should handle closure with no end date', () => {
				const noEndDate: UserClosure = {
					...mockUserClosure,
					endTime: null
				};
				const closures: SelectedClosure[] = [{ closure: noEndDate, type: 'user' }];

				const result = generatePost(closures, 'plain');

				expect(result.text).toContain('From 15 Jan');
			});

			it('should handle closure with null timing', () => {
				const noTiming: OfficialClosure = {
					...mockOfficialClosure,
					timing: null
				};
				const closures: SelectedClosure[] = [{ closure: noTiming, type: 'official' }];

				const result = generatePost(closures, 'plain');

				// Should not throw and should still include location
				expect(result.text).toContain('Les Banques');
			});

			it('should handle unknown location gracefully', () => {
				const unknownLocation: OfficialClosure = {
					...mockOfficialClosure,
					location: null
				};
				const closures: SelectedClosure[] = [{ closure: unknownLocation, type: 'official' }];

				const result = generatePost(closures, 'plain');

				expect(result.text).toContain('Unknown location');
			});
		});
	});
});

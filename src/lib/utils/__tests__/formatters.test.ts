import { describe, it, expect } from 'vitest';
import {
	formatDate,
	formatDateOnly,
	formatTimeOnly,
	formatDateTime,
	toUKFormat,
	fromUKFormat
} from '../formatters';

describe('formatters', () => {
	describe('formatDate', () => {
		it('should format valid Date object correctly', () => {
			const date = new Date('2024-01-22T14:30:00Z');
			const result = formatDate(date);

			// Should contain day, month, year, time
			expect(result).toContain('22');
			expect(result).toContain('Jan');
			expect(result).toContain('2024');
			// Time should be present (exact format depends on locale)
			expect(result).toMatch(/\d{2}:\d{2}/);
		});

		it('should format valid ISO string correctly', () => {
			const result = formatDate('2024-01-22T14:30:00Z');

			expect(result).toContain('22');
			expect(result).toContain('Jan');
			expect(result).toContain('2024');
		});

		it('should handle null date', () => {
			const result = formatDate(null);
			expect(result).toBe('Never');
		});

		it('should handle midnight time', () => {
			const result = formatDate('2024-01-22T00:00:00Z');

			expect(result).toContain('22');
			expect(result).toContain('Jan');
			expect(result).toMatch(/00:00/);
		});

		it('should handle year boundary', () => {
			const result = formatDate('2023-12-31T23:59:00Z');

			expect(result).toContain('31');
			expect(result).toContain('Dec');
			expect(result).toContain('2023');
		});

		it('should handle leap year date', () => {
			const result = formatDate('2024-02-29T12:00:00Z');

			expect(result).toContain('29');
			expect(result).toContain('Feb');
			expect(result).toContain('2024');
		});
	});

	describe('formatDateOnly', () => {
		it('should format date without time', () => {
			const result = formatDateOnly('2024-01-22T14:30:00Z');

			expect(result).toContain('22');
			expect(result).toContain('Jan');
			expect(result).toContain('2024');
			expect(result).toContain('Mon');
		});

		it('should handle null date', () => {
			const result = formatDateOnly(null);
			expect(result).toBe('N/A');
		});

		it('should format Date object', () => {
			const date = new Date('2024-01-22T14:30:00Z');
			const result = formatDateOnly(date);

			expect(result).toContain('22');
			expect(result).toContain('Jan');
		});

		it('should include weekday', () => {
			const result = formatDateOnly('2024-01-22T00:00:00Z');
			// Monday
			expect(result).toContain('Mon');
		});

		it('should handle different weekdays', () => {
			const sunday = formatDateOnly('2024-01-21T00:00:00Z');
			expect(sunday).toContain('Sun');

			const saturday = formatDateOnly('2024-01-27T00:00:00Z');
			expect(saturday).toContain('Sat');
		});
	});

	describe('formatTimeOnly', () => {
		it('should format time only', () => {
			const result = formatTimeOnly('2024-01-22T14:30:00Z');

			// Should be HH:MM format
			expect(result).toMatch(/\d{2}:\d{2}/);
		});

		it('should handle null date', () => {
			const result = formatTimeOnly(null);
			expect(result).toBe('N/A');
		});

		it('should format Date object', () => {
			const date = new Date('2024-01-22T14:30:00Z');
			const result = formatTimeOnly(date);

			expect(result).toMatch(/\d{2}:\d{2}/);
		});

		it('should handle midnight', () => {
			const result = formatTimeOnly('2024-01-22T00:00:00Z');
			expect(result).toMatch(/00:00/);
		});

		it('should handle end of day', () => {
			const result = formatTimeOnly('2024-01-22T23:59:00Z');
			expect(result).toMatch(/23:59/);
		});
	});

	describe('formatDateTime', () => {
		it('should format date and time together', () => {
			const result = formatDateTime('2024-01-22T14:30:00Z');

			expect(result).toContain('22');
			expect(result).toContain('Jan');
			expect(result).toContain('2024');
			expect(result).toContain('at');
			expect(result).toMatch(/\d{2}:\d{2}/);
		});

		it('should handle null date', () => {
			const result = formatDateTime(null);
			expect(result).toBe('N/A');
		});

		it('should format Date object', () => {
			const date = new Date('2024-01-22T14:30:00Z');
			const result = formatDateTime(date);

			expect(result).toContain('22');
			expect(result).toContain('at');
		});

		it('should combine formatDateOnly and formatTimeOnly', () => {
			const dateStr = '2024-01-22T14:30:00Z';
			const combined = formatDateTime(dateStr);
			const dateOnly = formatDateOnly(dateStr);
			const timeOnly = formatTimeOnly(dateStr);

			expect(combined).toContain(dateOnly);
			expect(combined).toContain(timeOnly);
		});
	});

	describe('toUKFormat', () => {
		it('should convert ISO date to UK format', () => {
			const result = toUKFormat('2024-01-22');
			expect(result).toBe('22/01/2024');
		});

		it('should handle null date', () => {
			const result = toUKFormat(null);
			expect(result).toBe('');
		});

		it('should handle single digit day and month', () => {
			const result = toUKFormat('2024-03-05');
			expect(result).toBe('05/03/2024');
		});

		it('should handle end of year', () => {
			const result = toUKFormat('2024-12-31');
			expect(result).toBe('31/12/2024');
		});

		it('should handle start of year', () => {
			const result = toUKFormat('2024-01-01');
			expect(result).toBe('01/01/2024');
		});

		it('should handle leap year date', () => {
			const result = toUKFormat('2024-02-29');
			expect(result).toBe('29/02/2024');
		});
	});

	describe('fromUKFormat', () => {
		it('should convert UK format to ISO date', () => {
			const result = fromUKFormat('22/01/2024');
			expect(result).toBe('2024-01-22');
		});

		it('should handle invalid format - no slashes', () => {
			const result = fromUKFormat('22-01-2024');
			expect(result).toBeNull();
		});

		it('should handle invalid format - wrong number of parts', () => {
			const result = fromUKFormat('22/01');
			expect(result).toBeNull();
		});

		it('should handle invalid format - letters', () => {
			const result = fromUKFormat('ab/cd/efgh');
			expect(result).toBeNull();
		});

		it('should handle invalid format - empty string', () => {
			const result = fromUKFormat('');
			expect(result).toBeNull();
		});

		it('should handle single digit day and month', () => {
			const result = fromUKFormat('05/03/2024');
			expect(result).toBe('2024-03-05');
		});

		it('should handle end of year', () => {
			const result = fromUKFormat('31/12/2024');
			expect(result).toBe('2024-12-31');
		});

		it('should handle start of year', () => {
			const result = fromUKFormat('01/01/2024');
			expect(result).toBe('2024-01-01');
		});

		it('should handle leap year date', () => {
			const result = fromUKFormat('29/02/2024');
			expect(result).toBe('2024-02-29');
		});

		it('should handle invalid format - wrong digit count', () => {
			const result = fromUKFormat('1/1/24');
			expect(result).toBeNull();
		});

		it('should be inverse of toUKFormat', () => {
			const original = '2024-01-22';
			const uk = toUKFormat(original);
			const back = fromUKFormat(uk);
			expect(back).toBe(original);
		});
	});

	describe('edge cases', () => {
		it('should handle dates at different timezones', () => {
			// This should still format correctly regardless of timezone
			const result = formatDate('2024-01-22T14:30:00+05:00');
			expect(result).toContain('Jan');
			expect(result).toContain('2024');
		});

		it('should handle very old dates', () => {
			const result = formatDate('1900-01-01T00:00:00Z');
			expect(result).toContain('1900');
		});

		it('should handle far future dates', () => {
			const result = formatDate('2099-12-31T23:59:59Z');
			expect(result).toContain('2099');
		});
	});
});

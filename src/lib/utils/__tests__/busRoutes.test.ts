import { describe, it, expect } from 'vitest';
import { parseBusRoutes, groupBusRoutes, BUS_ROUTE_CODES } from '../busRoutes';

describe('busRoutes', () => {
	describe('parseBusRoutes', () => {
		it('should parse school bus routes with spaces', () => {
			const result = parseBusRoutes('LBHS 1A');

			expect(result).toHaveLength(1);
			expect(result[0]).toEqual({
				school: 'Les Beaucamps HS',
				route: '1A',
				original: 'LBHS 1A'
			});
		});

		it('should parse multiple routes separated by semicolons', () => {
			const result = parseBusRoutes('LBHS 1A; LVHS 4B; 42');

			expect(result).toHaveLength(3);
			expect(result[0]).toEqual({
				school: 'Les Beaucamps HS',
				route: '1A',
				original: 'LBHS 1A'
			});
			expect(result[1]).toEqual({
				school: 'Les Varendes HS',
				route: '4B',
				original: 'LVHS 4B'
			});
			expect(result[2]).toEqual({
				school: 'Bus',
				route: '42',
				original: '42'
			});
		});

		it('should handle routes with spaces in code (LV HS)', () => {
			const result = parseBusRoutes('LV HS 4B');

			expect(result).toHaveLength(1);
			expect(result[0]).toEqual({
				school: 'Les Varendes HS',
				route: '4B',
				original: 'LV HS 4B'
			});
		});

		it('should handle regular numbered bus routes', () => {
			const result = parseBusRoutes('42');

			expect(result).toHaveLength(1);
			expect(result[0]).toEqual({
				school: 'Bus',
				route: '42',
				original: '42'
			});
		});

		it('should handle bus routes with letters', () => {
			const result = parseBusRoutes('42A');

			expect(result).toHaveLength(1);
			expect(result[0]).toEqual({
				school: 'Bus',
				route: '42A',
				original: '42A'
			});
		});

		it('should handle P routes', () => {
			const result = parseBusRoutes('P2');

			expect(result).toHaveLength(1);
			expect(result[0]).toEqual({
				school: 'Route P',
				route: '2',
				original: 'P2'
			});
		});

		it('should handle N routes', () => {
			const result = parseBusRoutes('N1');

			expect(result).toHaveLength(1);
			expect(result[0]).toEqual({
				school: 'Route N',
				route: '1',
				original: 'N1'
			});
		});

		it('should handle null input', () => {
			const result = parseBusRoutes(null);
			expect(result).toEqual([]);
		});

		it('should handle empty string', () => {
			const result = parseBusRoutes('');
			expect(result).toEqual([]);
		});

		it('should handle whitespace only', () => {
			const result = parseBusRoutes('   ');
			expect(result).toEqual([]);
		});

		it('should trim whitespace around routes', () => {
			const result = parseBusRoutes('  LBHS 1A  ;  LVHS 4B  ');

			expect(result).toHaveLength(2);
			expect(result[0].original).toBe('LBHS 1A');
			expect(result[1].original).toBe('LVHS 4B');
		});

		it('should handle routes without numbers', () => {
			const result = parseBusRoutes('LBHS');

			expect(result).toHaveLength(1);
			expect(result[0]).toEqual({
				school: 'Les Beaucamps HS',
				route: '',
				original: 'LBHS'
			});
		});

		it('should handle unknown route formats', () => {
			const result = parseBusRoutes('Unknown Route XYZ');

			expect(result).toHaveLength(1);
			expect(result[0]).toEqual({
				school: '',
				route: 'Unknown Route XYZ',
				original: 'Unknown Route XYZ'
			});
		});

		it('should handle all known school codes', () => {
			const codes = Object.keys(BUS_ROUTE_CODES);

			for (const code of codes) {
				const result = parseBusRoutes(`${code} 1`);
				expect(result).toHaveLength(1);
				expect(result[0].school).toBe(BUS_ROUTE_CODES[code]);
			}
		});

		it('should handle LMDC routes', () => {
			const result = parseBusRoutes('LMDC 3');

			expect(result).toHaveLength(1);
			expect(result[0]).toEqual({
				school: 'La Mare de Carteret',
				route: '3',
				original: 'LMDC 3'
			});
		});

		it('should handle St Sampson\'s routes', () => {
			const result = parseBusRoutes('SS 2A');

			expect(result).toHaveLength(1);
			expect(result[0]).toEqual({
				school: 'St Sampson\'s',
				route: '2A',
				original: 'SS 2A'
			});
		});

		it('should handle Grammar School routes', () => {
			const result = parseBusRoutes('GGS 1');

			expect(result).toHaveLength(1);
			expect(result[0]).toEqual({
				school: 'Grammar School',
				route: '1',
				original: 'GGS 1'
			});
		});

		it('should handle Blanchelande routes', () => {
			const result = parseBusRoutes('BLZ 4');

			expect(result).toHaveLength(1);
			expect(result[0]).toEqual({
				school: 'Blanchelande',
				route: '4',
				original: 'BLZ 4'
			});
		});

		it('should handle mixed route types', () => {
			const result = parseBusRoutes('LBHS 1A; 42; P2; N1; LVHS 3B');

			expect(result).toHaveLength(5);
			expect(result[0].school).toBe('Les Beaucamps HS');
			expect(result[1].school).toBe('Bus');
			expect(result[2].school).toBe('Route P');
			expect(result[3].school).toBe('Route N');
			expect(result[4].school).toBe('Les Varendes HS');
		});

		it('should filter out empty semicolon-separated values', () => {
			const result = parseBusRoutes('LBHS 1A;;; LVHS 4B');

			expect(result).toHaveLength(2);
		});
	});

	describe('groupBusRoutes', () => {
		it('should group routes by school', () => {
			const routes = parseBusRoutes('LBHS 1A; LBHS 2B; LVHS 4B');
			const grouped = groupBusRoutes(routes);

			expect(grouped.size).toBe(2);
			expect(grouped.get('Les Beaucamps HS')).toEqual(['1A', '2B']);
			expect(grouped.get('Les Varendes HS')).toEqual(['4B']);
		});

		it('should handle empty routes array', () => {
			const grouped = groupBusRoutes([]);

			expect(grouped.size).toBe(0);
		});

		it('should group regular bus routes under "Bus"', () => {
			const routes = parseBusRoutes('42; 43A; 44');
			const grouped = groupBusRoutes(routes);

			expect(grouped.size).toBe(1);
			expect(grouped.get('Bus')).toEqual(['42', '43A', '44']);
		});

		it('should group unknown routes under "Other"', () => {
			const routes = parseBusRoutes('Unknown Route');
			const grouped = groupBusRoutes(routes);

			expect(grouped.size).toBe(1);
			expect(grouped.get('Other')).toEqual(['Unknown Route']);
		});

		it('should handle mixed route types', () => {
			const routes = parseBusRoutes('LBHS 1A; 42; LVHS 3B; 43');
			const grouped = groupBusRoutes(routes);

			expect(grouped.size).toBe(3);
			expect(grouped.get('Les Beaucamps HS')).toEqual(['1A']);
			expect(grouped.get('Bus')).toEqual(['42', '43']);
			expect(grouped.get('Les Varendes HS')).toEqual(['3B']);
		});

		it('should preserve route order within groups', () => {
			const routes = parseBusRoutes('LBHS 3A; LBHS 1B; LBHS 2C');
			const grouped = groupBusRoutes(routes);

			expect(grouped.get('Les Beaucamps HS')).toEqual(['3A', '1B', '2C']);
		});

		it('should handle routes without route numbers', () => {
			const routes = parseBusRoutes('LBHS');
			const grouped = groupBusRoutes(routes);

			// When there's no route number (route is empty), fallback to original
			// The route will be empty string but groupBusRoutes uses original as fallback
			expect(grouped.get('Les Beaucamps HS')).toEqual(['LBHS']);
		});

		it('should fallback to original if route is empty', () => {
			const routes = [
				{ school: 'Test School', route: '', original: 'TS' }
			];
			const grouped = groupBusRoutes(routes);

			expect(grouped.get('Test School')).toEqual(['TS']);
		});

		it('should handle all school types together', () => {
			const routes = parseBusRoutes('LBHS 1; LVHS 2; LMDC 3; SS 4; GGS 5; BLZ 6; P7; N8; 42');
			const grouped = groupBusRoutes(routes);

			expect(grouped.size).toBe(9);
			expect(grouped.has('Les Beaucamps HS')).toBe(true);
			expect(grouped.has('Les Varendes HS')).toBe(true);
			expect(grouped.has('La Mare de Carteret')).toBe(true);
			expect(grouped.has('St Sampson\'s')).toBe(true);
			expect(grouped.has('Grammar School')).toBe(true);
			expect(grouped.has('Blanchelande')).toBe(true);
			expect(grouped.has('Route P')).toBe(true);
			expect(grouped.has('Route N')).toBe(true);
			expect(grouped.has('Bus')).toBe(true);
		});
	});

	describe('integration tests', () => {
		it('should parse and group complex route string', () => {
			const routeStr = 'LBHS 1A; LBHS 2B; LVHS 4B; 42; 43A; P2; LMDC 3';
			const parsed = parseBusRoutes(routeStr);
			const grouped = groupBusRoutes(parsed);

			expect(grouped.size).toBe(5);
			expect(grouped.get('Les Beaucamps HS')).toEqual(['1A', '2B']);
			expect(grouped.get('Les Varendes HS')).toEqual(['4B']);
			expect(grouped.get('Bus')).toEqual(['42', '43A']);
			expect(grouped.get('Route P')).toEqual(['2']);
			expect(grouped.get('La Mare de Carteret')).toEqual(['3']);
		});

		it('should handle real-world example', () => {
			const routeStr = 'LBHS 1A; LBHS 1B; LBHS 2A; LVHS 4B; LVHS 5A; 42; 43A';
			const parsed = parseBusRoutes(routeStr);
			const grouped = groupBusRoutes(parsed);

			expect(grouped.size).toBe(3);
			expect(grouped.get('Les Beaucamps HS')).toHaveLength(3);
			expect(grouped.get('Les Varendes HS')).toHaveLength(2);
			expect(grouped.get('Bus')).toHaveLength(2);
		});
	});
});

/**
 * Bus route parsing utilities for Jersey school and public bus routes
 *
 * Handles parsing of bus route codes like "LBHS 1A", "LV HS 4B", "P2", "42"
 * and groups them by school or route type.
 */

/**
 * Parsed bus route with school/category and route number
 */
export interface ParsedBusRoute {
	school: string;
	route: string;
	original: string;
}

/**
 * Known bus route code expansions for Jersey schools and routes
 */
export const BUS_ROUTE_CODES: Record<string, string> = {
	'LBHS': 'Les Beaucamps HS',
	'LB HS': 'Les Beaucamps HS',
	'LVHS': 'Les Varendes HS',
	'LV HS': 'Les Varendes HS',
	'LMDC': 'La Mare de Carteret',
	'SS': 'St Sampson\'s',
	'GGS': 'Grammar School',
	'BLZ': 'Blanchelande',
	'P': 'Route P',
	'N': 'Route N'
};

/**
 * Parse a semicolon-separated string of bus routes into structured data
 *
 * @param routesStr - Raw bus routes string (e.g., "LBHS 1A; LVHS 4B; 42")
 * @returns Array of parsed bus routes with school and route number
 *
 * @example
 * parseBusRoutes("LBHS 1A; LV HS 4B; 42")
 * // Returns:
 * // [
 * //   { school: 'Les Beaucamps HS', route: '1A', original: 'LBHS 1A' },
 * //   { school: 'Les Varendes HS', route: '4B', original: 'LV HS 4B' },
 * //   { school: 'Bus', route: '42', original: '42' }
 * // ]
 */
export function parseBusRoutes(routesStr: string | null): ParsedBusRoute[] {
	if (!routesStr) return [];

	// Split by semicolons and clean up
	const routes = routesStr.split(';').map(r => r.trim()).filter(Boolean);

	return routes.map(route => {
		// Try to match known patterns like "LBHS 1A", "LV HS 4B", "P2", "42"
		for (const [code, name] of Object.entries(BUS_ROUTE_CODES)) {
			if (route.startsWith(code + ' ') || route.startsWith(code)) {
				const routeNum = route.slice(code.length).trim();
				return { school: name, route: routeNum, original: route };
			}
		}

		// Check if it's just a number (regular bus route)
		if (/^\d+[A-Za-z]?$/.test(route)) {
			return { school: 'Bus', route: route, original: route };
		}

		// Unknown format, return as-is
		return { school: '', route: route, original: route };
	});
}

/**
 * Group parsed bus routes by school or category
 *
 * @param routes - Array of parsed bus routes
 * @returns Map of school/category names to arrays of route numbers
 *
 * @example
 * const parsed = parseBusRoutes("LBHS 1A; LBHS 2B; LVHS 4B");
 * groupBusRoutes(parsed)
 * // Returns:
 * // Map {
 * //   'Les Beaucamps HS' => ['1A', '2B'],
 * //   'Les Varendes HS' => ['4B']
 * // }
 */
export function groupBusRoutes(routes: ParsedBusRoute[]): Map<string, string[]> {
	const grouped = new Map<string, string[]>();
	for (const route of routes) {
		const key = route.school || 'Other';
		if (!grouped.has(key)) {
			grouped.set(key, []);
		}
		grouped.get(key)!.push(route.route || route.original);
	}
	return grouped;
}

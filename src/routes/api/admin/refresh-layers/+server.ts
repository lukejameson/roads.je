import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	refreshBusStops,
	refreshBusRoutes,
	refreshRoadRestrictions,
	refreshSchoolZones,
	refreshRoadEmbargos,
	refreshAllReferenceLayers
} from '$lib/server/arcgis';

export const POST: RequestHandler = async ({ locals, request }) => {
	// Check admin access
	if (!locals.user || locals.user.role !== 'admin') {
		throw error(403, 'Admin access required');
	}

	const body = await request.json().catch(() => ({}));
	const { layer } = body;

	try {
		if (layer) {
			// Refresh specific layer
			switch (layer) {
				case 'busStops':
					await refreshBusStops();
					break;
				case 'busRoutes':
					await refreshBusRoutes();
					break;
				case 'roadRestrictions':
					await refreshRoadRestrictions();
					break;
				case 'schoolZones':
					await refreshSchoolZones();
					break;
				case 'roadEmbargos':
					await refreshRoadEmbargos();
					break;
				default:
					throw error(400, `Unknown layer: ${layer}`);
			}
			return json({ success: true, message: `Refreshed ${layer}` });
		} else {
			// Refresh all layers
			await refreshAllReferenceLayers();
			return json({ success: true, message: 'Refreshed all reference layers' });
		}
	} catch (e) {
		console.error('[Admin] Layer refresh error:', e);
		throw error(500, `Failed to refresh layers: ${(e as Error).message}`);
	}
};

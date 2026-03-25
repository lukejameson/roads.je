import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { db, siteSettings, busStops, busRoutes, roadRestrictions, schoolZones, roadEmbargos } from '$lib/server/db';
import { eq } from 'drizzle-orm';

// Default layer visibility settings
const DEFAULT_LAYER_SETTINGS = {
	busStops: false,
	busRoutes: false,
	roadRestrictions: false,
	schoolZones: false,
	roadEmbargos: false
};

interface LayerVisibility {
	busStops: boolean;
	busRoutes: boolean;
	roadRestrictions: boolean;
	schoolZones: boolean;
	roadEmbargos: boolean;
}

export const GET: RequestHandler = async () => {
	// Get layer visibility settings
	const [layerSetting] = await db
		.select()
		.from(siteSettings)
		.where(eq(siteSettings.key, 'layer_visibility'));

	const visibility = (layerSetting?.value as LayerVisibility) || DEFAULT_LAYER_SETTINGS;

	// Build response with only enabled layers
	const response: {
		visibility: LayerVisibility;
		busStops?: any[];
		busRoutes?: any[];
		roadRestrictions?: any[];
		schoolZones?: any[];
		roadEmbargos?: any[];
	} = {
		visibility
	};

	// Fetch enabled layers in parallel
	const promises: Promise<void>[] = [];

	if (visibility.busStops) {
		promises.push(
			db.select().from(busStops).then(data => {
				response.busStops = data;
			})
		);
	}

	if (visibility.busRoutes) {
		promises.push(
			db.select().from(busRoutes).then(data => {
				response.busRoutes = data;
			})
		);
	}

	if (visibility.roadRestrictions) {
		promises.push(
			db.select().from(roadRestrictions).then(data => {
				response.roadRestrictions = data;
			})
		);
	}

	if (visibility.schoolZones) {
		promises.push(
			db.select().from(schoolZones).then(data => {
				response.schoolZones = data;
			})
		);
	}

	if (visibility.roadEmbargos) {
		promises.push(
			db.select().from(roadEmbargos).then(data => {
				response.roadEmbargos = data;
			})
		);
	}

	await Promise.all(promises);

	return json(response);
};

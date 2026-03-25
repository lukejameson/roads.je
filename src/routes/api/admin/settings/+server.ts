import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { db, siteSettings } from "$lib/server/db";
import { eq } from "drizzle-orm";
import { invalidateCache } from "$lib/server/cache";

// Default layer visibility settings
const DEFAULT_LAYER_SETTINGS = {
  busStops: false,
  busRoutes: false,
  roadRestrictions: false,
  schoolZones: false,
  roadEmbargos: false,
};

export const GET: RequestHandler = async ({ locals }) => {
  // Check admin access
  if (!locals.user || locals.user.role !== "admin") {
    throw error(403, "Admin access required");
  }

  // Get layer visibility settings
  const [layerSetting] = await db
    .select()
    .from(siteSettings)
    .where(eq(siteSettings.key, "layer_visibility"));

  const layerVisibility = layerSetting?.value || DEFAULT_LAYER_SETTINGS;

  return json({
    layerVisibility,
  });
};

export const POST: RequestHandler = async ({ locals, request }) => {
  // Check admin access
  if (!locals.user || locals.user.role !== "admin") {
    throw error(403, "Admin access required");
  }

  const body = await request.json();
  const { layerVisibility } = body;

  if (!layerVisibility || typeof layerVisibility !== "object") {
    throw error(400, "Invalid layer visibility settings");
  }

  // Validate the settings object has expected keys
  const validKeys = [
    "busStops",
    "busRoutes",
    "roadRestrictions",
    "schoolZones",
    "roadEmbargos",
  ];
  const sanitizedSettings: Record<string, boolean> = {};

  for (const key of validKeys) {
    sanitizedSettings[key] = Boolean(layerVisibility[key]);
  }

  // Upsert the settings
  const existing = await db
    .select()
    .from(siteSettings)
    .where(eq(siteSettings.key, "layer_visibility"));

  if (existing.length > 0) {
    await db
      .update(siteSettings)
      .set({
        value: sanitizedSettings,
        updatedAt: new Date(),
        updatedBy: locals.user.id,
      })
      .where(eq(siteSettings.key, "layer_visibility"));
  } else {
    await db.insert(siteSettings).values({
      key: "layer_visibility",
      value: sanitizedSettings,
      updatedBy: locals.user.id,
    });
  }

  // Invalidate the cache so the map page loads fresh data
  invalidateCache("page:/");

  return json({
    success: true,
    layerVisibility: sanitizedSettings,
  });
};

-- Remove Mapbox fallback tracking column
-- Mapbox is no longer used for geocoding
ALTER TABLE "search_analytics" DROP COLUMN IF EXISTS "fell_back_to_mapbox";

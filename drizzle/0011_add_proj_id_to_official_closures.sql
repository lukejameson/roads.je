-- Add proj_id column to official_closures for grouping related restrictions
ALTER TABLE "official_closures" ADD COLUMN IF NOT EXISTS "proj_id" VARCHAR(255);
CREATE INDEX IF NOT EXISTS "official_closures_proj_id_idx" ON "official_closures" ("proj_id");

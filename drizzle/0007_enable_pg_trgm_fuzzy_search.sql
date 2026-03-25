-- Enable pg_trgm extension for fuzzy text search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Create GIN index on road names for fast trigram similarity searches
-- This significantly speeds up fuzzy matching queries
CREATE INDEX IF NOT EXISTS idx_roads_road_trgm ON roads USING gin (road gin_trgm_ops);

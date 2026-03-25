-- Create table for tracking search analytics
-- Helps identify missing roads and common typos
CREATE TABLE IF NOT EXISTS "search_analytics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"query" varchar(255) NOT NULL,
	"result_count" integer NOT NULL DEFAULT 0,
	"fell_back_to_mapbox" boolean NOT NULL DEFAULT false,
	"created_at" timestamp DEFAULT now() NOT NULL
);

-- Index for querying analytics by date and query
CREATE INDEX IF NOT EXISTS "search_analytics_created_at_idx" ON "search_analytics" USING btree ("created_at");
CREATE INDEX IF NOT EXISTS "search_analytics_query_idx" ON "search_analytics" USING btree ("query");
CREATE INDEX IF NOT EXISTS "search_analytics_no_results_idx" ON "search_analytics" USING btree ("result_count") WHERE "result_count" = 0;

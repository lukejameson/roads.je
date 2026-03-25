CREATE TABLE IF NOT EXISTS "postcodes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"postcode" varchar(10) NOT NULL,
	"lat" numeric(10, 7) NOT NULL,
	"lng" numeric(10, 7) NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"data_version" varchar(50) NOT NULL,
	"fetched_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "postcodes_postcode_unique" UNIQUE("postcode")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "road_postcode_metadata" (
	"key" varchar(50) PRIMARY KEY NOT NULL,
	"data_version" varchar(50) NOT NULL,
	"total_records" integer NOT NULL,
	"extraction_started_at" timestamp,
	"extraction_completed_at" timestamp,
	"last_updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "roads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usrn" integer NOT NULL,
	"road" varchar(255) NOT NULL,
	"parish" varchar(100) NOT NULL,
	"geometry" jsonb NOT NULL,
	"center_lat" numeric(10, 7) NOT NULL,
	"center_lng" numeric(10, 7) NOT NULL,
	"bbox_min_lng" numeric(10, 7) NOT NULL,
	"bbox_min_lat" numeric(10, 7) NOT NULL,
	"bbox_max_lng" numeric(10, 7) NOT NULL,
	"bbox_max_lat" numeric(10, 7) NOT NULL,
	"data_version" varchar(50) NOT NULL,
	"fetched_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "roads_usrn_unique" UNIQUE("usrn")
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "debug_mode" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "postcodes_postcode_idx" ON "postcodes" USING btree ("postcode");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "postcodes_lat_idx" ON "postcodes" USING btree ("lat");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "postcodes_lng_idx" ON "postcodes" USING btree ("lng");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "postcodes_data_version_idx" ON "postcodes" USING btree ("data_version");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "roads_usrn_idx" ON "roads" USING btree ("usrn");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "roads_road_idx" ON "roads" USING btree ("road");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "roads_parish_idx" ON "roads" USING btree ("parish");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "roads_road_parish_idx" ON "roads" USING btree ("road","parish");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "roads_data_version_idx" ON "roads" USING btree ("data_version");
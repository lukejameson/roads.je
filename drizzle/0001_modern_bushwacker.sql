CREATE TABLE IF NOT EXISTS "bus_routes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fid" integer NOT NULL,
	"route_name" varchar(255),
	"geometry" jsonb,
	"fetched_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "bus_routes_fid_unique" UNIQUE("fid")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "bus_stops" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fid" integer NOT NULL,
	"name" varchar(255) NOT NULL,
	"code" integer,
	"latitude" numeric(10, 7) NOT NULL,
	"longitude" numeric(10, 7) NOT NULL,
	"fetched_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "bus_stops_fid_unique" UNIQUE("fid")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "road_embargos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fid" integer NOT NULL,
	"embargo_id" varchar(255),
	"road_name" varchar(255),
	"timing" varchar(100),
	"start_date" varchar(100),
	"notes" text,
	"geometry" jsonb,
	"fetched_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "road_embargos_fid_unique" UNIQUE("fid")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "road_restrictions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fid" integer NOT NULL,
	"road_name" varchar(255),
	"parish" varchar(100),
	"height_restriction" numeric(5, 2),
	"width_restriction" varchar(50),
	"weight_restriction" numeric(5, 2),
	"length_restriction" numeric(5, 2),
	"one_way" varchar(10),
	"bus_route" varchar(50),
	"geometry" jsonb,
	"latitude" numeric(10, 7),
	"longitude" numeric(10, 7),
	"fetched_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "road_restrictions_fid_unique" UNIQUE("fid")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "saved_areas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"latitude" numeric(10, 7) NOT NULL,
	"longitude" numeric(10, 7) NOT NULL,
	"radius_meters" integer DEFAULT 500 NOT NULL,
	"notify_email" timestamp DEFAULT NULL,
	"notify_push" timestamp DEFAULT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "saved_closures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"official_closure_id" uuid,
	"user_closure_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "school_zones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fid" integer NOT NULL,
	"road_name" varchar(255),
	"parish" varchar(100),
	"is_school_route" boolean DEFAULT false,
	"geometry" jsonb,
	"fetched_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "school_zones_fid_unique" UNIQUE("fid")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "site_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" varchar(100) NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"updated_by" uuid,
	CONSTRAINT "site_settings_key_unique" UNIQUE("key")
);
--> statement-breakpoint
ALTER TABLE "official_closures" ADD COLUMN "job_id" varchar(255);--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "saved_areas" ADD CONSTRAINT "saved_areas_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "saved_closures" ADD CONSTRAINT "saved_closures_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "saved_closures" ADD CONSTRAINT "saved_closures_official_closure_id_official_closures_id_fk" FOREIGN KEY ("official_closure_id") REFERENCES "public"."official_closures"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "saved_closures" ADD CONSTRAINT "saved_closures_user_closure_id_user_closures_id_fk" FOREIGN KEY ("user_closure_id") REFERENCES "public"."user_closures"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "bus_stops_name_idx" ON "bus_stops" USING btree ("name");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "road_embargos_road_name_idx" ON "road_embargos" USING btree ("road_name");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "road_embargos_timing_idx" ON "road_embargos" USING btree ("timing");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "road_restrictions_road_name_idx" ON "road_restrictions" USING btree ("road_name");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "saved_areas_user_id_idx" ON "saved_areas" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "saved_closures_user_id_idx" ON "saved_closures" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "saved_closures_user_official_unique_idx" ON "saved_closures" USING btree ("user_id","official_closure_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "saved_closures_user_user_closure_unique_idx" ON "saved_closures" USING btree ("user_id","user_closure_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "school_zones_road_name_idx" ON "school_zones" USING btree ("road_name");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "site_settings_key_idx" ON "site_settings" USING btree ("key");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "official_closures_job_id_idx" ON "official_closures" USING btree ("job_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "official_closures_tia_idx" ON "official_closures" USING btree ("tia");
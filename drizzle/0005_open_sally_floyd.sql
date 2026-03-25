CREATE TABLE IF NOT EXISTS "adhoc_notices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fid" integer NOT NULL,
	"job_id" varchar(255),
	"s_date" timestamp,
	"e_date" timestamp,
	"status" varchar(100),
	"type" varchar(100),
	"location" varchar(500),
	"description" text,
	"latitude" numeric(10, 7) NOT NULL,
	"longitude" numeric(10, 7) NOT NULL,
	"fetched_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "adhoc_notices_fid_unique" UNIQUE("fid")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "adhoc_notices_s_date_idx" ON "adhoc_notices" USING btree ("s_date");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "adhoc_notices_e_date_idx" ON "adhoc_notices" USING btree ("e_date");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "adhoc_notices_status_idx" ON "adhoc_notices" USING btree ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "adhoc_notices_fetched_at_idx" ON "adhoc_notices" USING btree ("fetched_at");
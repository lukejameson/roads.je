DO $$ BEGIN
 CREATE TYPE "public"."official_dispute_reason" AS ENUM('road_open', 'wrong_dates', 'wrong_location', 'other');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "official_closure_votes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"official_closure_id" uuid NOT NULL,
	"user_id" uuid,
	"vote_type" "vote_type" NOT NULL,
	"dispute_reason" "official_dispute_reason",
	"ip_address" varchar(45) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "official_closures" ADD COLUMN "info" text;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "official_closure_votes" ADD CONSTRAINT "official_closure_votes_official_closure_id_official_closures_id_fk" FOREIGN KEY ("official_closure_id") REFERENCES "public"."official_closures"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "official_closure_votes" ADD CONSTRAINT "official_closure_votes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "official_closure_votes_closure_id_idx" ON "official_closure_votes" USING btree ("official_closure_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "official_closure_votes_ip_closure_idx" ON "official_closure_votes" USING btree ("ip_address","official_closure_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "official_closure_votes_user_closure_unique_idx" ON "official_closure_votes" USING btree ("user_id","official_closure_id");
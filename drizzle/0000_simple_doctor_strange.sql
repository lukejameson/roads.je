DO $$ BEGIN
 CREATE TYPE "public"."closure_status" AS ENUM('active', 'resolved', 'hidden');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."closure_type" AS ENUM('accident', 'tree_down', 'flooding', 'event', 'roadworks', 'other');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."severity" AS ENUM('low', 'medium', 'high');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."user_role" AS ENUM('user', 'admin');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."vote_type" AS ENUM('confirm', 'dispute', 'resolved');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "api_cache" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cache_key" varchar(255) NOT NULL,
	"data" jsonb NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "api_cache_cache_key_unique" UNIQUE("cache_key")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "official_closures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fid" integer NOT NULL,
	"s_date" timestamp,
	"e_date" timestamp,
	"status" varchar(100),
	"type" varchar(100),
	"location" varchar(500),
	"promoter" varchar(255),
	"work_type" varchar(255),
	"authority" varchar(255),
	"tia" varchar(255),
	"timing" varchar(255),
	"description" text,
	"geometry" jsonb,
	"fetched_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "official_closures_fid_unique" UNIQUE("fid")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "official_signs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fid" integer NOT NULL,
	"job_id" varchar(255),
	"s_date" timestamp,
	"e_date" timestamp,
	"sign_type" integer NOT NULL,
	"status" varchar(100),
	"tia" varchar(255),
	"timing" varchar(255),
	"latitude" numeric(10, 7) NOT NULL,
	"longitude" numeric(10, 7) NOT NULL,
	"fetched_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "official_signs_fid_unique" UNIQUE("fid")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_closure_id" uuid,
	"filename" varchar(255) NOT NULL,
	"filepath" varchar(500) NOT NULL,
	"filesize" integer NOT NULL,
	"uploaded_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "user_closures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"submitted_by" varchar(30),
	"location_name" varchar(500) NOT NULL,
	"latitude" numeric(10, 7) NOT NULL,
	"longitude" numeric(10, 7) NOT NULL,
	"geometry" jsonb,
	"type" "closure_type" NOT NULL,
	"severity" "severity" NOT NULL,
	"description" text,
	"start_time" timestamp NOT NULL,
	"end_time" timestamp,
	"trust_score" integer DEFAULT 1 NOT NULL,
	"status" "closure_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"resolved_at" timestamp
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(255) NOT NULL,
	"username" varchar(30),
	"password_hash" varchar(255) NOT NULL,
	"role" "user_role" DEFAULT 'user' NOT NULL,
	"reputation_score" integer DEFAULT 0 NOT NULL,
	"email_verified" timestamp,
	"verification_code" varchar(6),
	"verification_code_expires_at" timestamp,
	"reset_token" varchar(64),
	"reset_token_expires_at" timestamp,
	"banned_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"last_login" timestamp,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "votes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_closure_id" uuid NOT NULL,
	"user_id" uuid,
	"vote_type" "vote_type" NOT NULL,
	"ip_address" varchar(45) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "photos" ADD CONSTRAINT "photos_user_closure_id_user_closures_id_fk" FOREIGN KEY ("user_closure_id") REFERENCES "public"."user_closures"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "user_closures" ADD CONSTRAINT "user_closures_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "votes" ADD CONSTRAINT "votes_user_closure_id_user_closures_id_fk" FOREIGN KEY ("user_closure_id") REFERENCES "public"."user_closures"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "votes" ADD CONSTRAINT "votes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "api_cache_cache_key_idx" ON "api_cache" USING btree ("cache_key");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "api_cache_expires_at_idx" ON "api_cache" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "official_closures_s_date_idx" ON "official_closures" USING btree ("s_date");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "official_closures_e_date_idx" ON "official_closures" USING btree ("e_date");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "official_closures_status_idx" ON "official_closures" USING btree ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "official_closures_fetched_at_idx" ON "official_closures" USING btree ("fetched_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "official_signs_job_id_idx" ON "official_signs" USING btree ("job_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "official_signs_sign_type_idx" ON "official_signs" USING btree ("sign_type");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "official_signs_fetched_at_idx" ON "official_signs" USING btree ("fetched_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "photos_user_closure_id_idx" ON "photos" USING btree ("user_closure_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sessions_user_id_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sessions_expires_at_idx" ON "sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_closures_status_idx" ON "user_closures" USING btree ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_closures_trust_score_idx" ON "user_closures" USING btree ("trust_score");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_closures_created_at_idx" ON "user_closures" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_closures_lat_lng_idx" ON "user_closures" USING btree ("latitude","longitude");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "users_email_idx" ON "users" USING btree ("email");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "users_username_idx" ON "users" USING btree ("username");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "votes_user_closure_id_idx" ON "votes" USING btree ("user_closure_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "votes_ip_closure_idx" ON "votes" USING btree ("ip_address","user_closure_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "votes_user_closure_unique_idx" ON "votes" USING btree ("user_id","user_closure_id");
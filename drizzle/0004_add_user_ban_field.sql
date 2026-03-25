-- Add bannedAt field to users table for user suspension/ban functionality
ALTER TABLE "users" ADD COLUMN "banned_at" timestamp;

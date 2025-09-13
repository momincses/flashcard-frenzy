ALTER TABLE "matches" ADD COLUMN "answered_incorrectly_by" jsonb;--> statement-breakpoint
ALTER TABLE "matches" DROP COLUMN "incorrectly_answered_by";
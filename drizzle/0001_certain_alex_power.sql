-- This is the corrected line
ALTER TABLE "matches" ALTER COLUMN "incorrectly_answered_by" SET DATA TYPE jsonb USING "incorrectly_answered_by"::jsonb;
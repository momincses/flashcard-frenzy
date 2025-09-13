ALTER TABLE "matches" ADD COLUMN "flashcard_ids" jsonb;--> statement-breakpoint
ALTER TABLE "flashcards" DROP COLUMN "temp";
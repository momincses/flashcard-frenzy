// db/schema.ts
import {
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
  integer,
  jsonb,
  primaryKey,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// This table will store user profiles, linking to Supabase's auth system
export const users = pgTable("users", {
  id: text("id").primaryKey(), // The user's ID from Supabase Auth
  fullName: varchar("full_name", { length: 256 }),
  avatarUrl: text("avatar_url"),
});

// This table will store the flashcard questions and answers
export const flashcards = pgTable("flashcards", {
  id: uuid("id").defaultRandom().primaryKey(),
  questionImageUrl: text("question_image_url").notNull(),
  options: jsonb("options").$type<string[]>().notNull(), // e.g., ['A', 'B', 'C', 'D']
  correctAnswer: text("correct_answer").notNull(),
});

// This table represents a single game match
export const matches = pgTable("matches", {
  id: uuid("id").defaultRandom().primaryKey(),
  status: text("status", { enum: ["waiting", "in-progress", "completed"] })
    .default("waiting")
    .notNull(),
  createdBy: text("created_by")
    .notNull()
    .references(() => users.id),
  winnerId: text("winner_id").references(() => users.id),
  currentCardIndex: integer("current_card_index").default(0).notNull(),
  answeredIncorrectlyBy: jsonb("answered_incorrectly_by").$type<string[]>(),
  answeredBy: jsonb("answered_by").$type<string[]>(),
  questionStartTime: timestamp("question_start_time"),
  flashcardIds: jsonb("flashcard_ids").$type<string[]>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// This is a "join table" that links users to matches and stores their scores
export const matchParticipants = pgTable(
  "match_participants",
  {
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    score: integer("score").default(0).notNull(),
  },
  // This ensures a user can only be in a match once
  (table) => {
    return {
      pk: primaryKey({ columns: [table.matchId, table.userId] }),
    };
  }
);


// RELATIONS DEFINITIONS - NEW CODE STARTS HERE

export const usersRelations = relations(users, ({ many }) => ({
  matches: many(matchParticipants),
}));

export const matchesRelations = relations(matches, ({ one, many }) => ({
  creator: one(users, {
    fields: [matches.createdBy],
    references: [users.id],
  }),
  winner: one(users, {
    fields: [matches.winnerId],
    references: [users.id],
  }),
  participants: many(matchParticipants),
}));

export const matchParticipantsRelations = relations(matchParticipants, ({ one }) => ({
  match: one(matches, {
    fields: [matchParticipants.matchId],
    references: [matches.id],
  }),
  user: one(users, {
    fields: [matchParticipants.userId],
    references: [users.id],
  }),
}));
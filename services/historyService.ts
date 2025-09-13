// services/historyService.ts
'use server';

import { db } from "@/lib/db";
import { matchParticipants, matches } from "@/db/schema";
import { eq, desc, inArray } from "drizzle-orm";

export async function getMatchHistory(userId: string) {
  try {
    // Step 1: Find all match IDs the user has participated in
    const userMatchIds = await db
      .select({ matchId: matchParticipants.matchId })
      .from(matchParticipants)
      .where(eq(matchParticipants.userId, userId));

    if (userMatchIds.length === 0) {
      return []; // User has no match history
    }

    const ids = userMatchIds.map(um => um.matchId);

    // Step 2: Fetch all details for those specific matches
    const history = await db.query.matches.findMany({
      orderBy: [desc(matches.createdAt)],
      where: inArray(matches.id, ids),
      with: {
        participants: {
          // Select the score directly from the participants relation
          columns: {
            score: true, 
          },
          with: {
            user: {
              columns: {
                id: true,
                fullName: true,
                avatarUrl: true,
              },
            },
          },
        },
        winner: {
          columns: {
            id: true,
            fullName: true,
          },
        },
      },
    });
    
    return history;
    
  } catch (error) {
    console.error("Failed to get match history:", error);
    return [];
  }
}
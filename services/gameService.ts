// // services/gameService.ts

// "use server";

// import { db } from "@/lib/db";
// import { matchParticipants, matches, flashcards } from "@/db/schema";
// import { revalidatePath } from "next/cache";
// import { eq, sql, and, inArray } from "drizzle-orm";

// // ----------------------
// // Flashcards
// // ----------------------
// export async function getFlashcards(limit: number = 10) {
//   try {
//     // Fetch random flashcards
//     const cards = await db
//       .select()
//       .from(flashcards)
//       .orderBy(sql`RANDOM()`)
//       .limit(limit);
//     return cards;
//   } catch (error) {
//     console.error("Failed to get flashcards:", error);
//     return [];
//   }
// }

// // Get flashcards by specific IDs (new function)
// export async function getFlashcardsByIds(ids: string[]) {
//   if (ids.length === 0) return [];
//   try {
//     const cards = await db
//       .select()
//       .from(flashcards)

//       .where(inArray(flashcards.id, ids)); // Ensure cards are returned in the same order as ids

//     const orderedCards = ids
//       .map((id) => cards.find((card) => card.id === id))
//       .filter((card): card is NonNullable<typeof card> => card !== undefined);

//     if (orderedCards.length !== ids.length) {
//       console.warn(
//         `Expected ${ids.length} flashcards, but only found ${orderedCards.length}`
//       );
//     }

//     return orderedCards;
//   } catch (error) {
//     console.error("Failed to get flashcards by IDs:", error);
//     return [];
//   }
// }

// // ----------------------
// // Game Lifecycle
// // ----------------------
// export async function createGame(userId: string) {
//   try {
//     const newGame = await db.transaction(async (tx) => {
//       // Create the match
//       const [newMatch] = await tx
//         .insert(matches)
//         .values({ createdBy: userId })

//         .returning({ id: matches.id }); // Add creator as participant

//       await tx.insert(matchParticipants).values({
//         matchId: newMatch.id,
//         userId: userId,
//         score: 0,
//       });

//       return newMatch;
//     });

//     revalidatePath("/"); // revalidate dashboard
//     return { success: true, gameId: newGame.id };
//   } catch (error) {
//     console.error("Failed to create game:", error);
//     return { success: false, message: "Failed to create game." };
//   }
// }

// // Updated startGame (new logic)
// export async function startGame(gameId: string) {
//   try {
//     const cards = await getFlashcards(5); // Get 5 random cards
//     const cardIds = cards.map((card) => card.id);

//     await db
//       .update(matches)
//       .set({
//         status: "in-progress",
//         flashcardIds: cardIds, // store flashcard IDs
//         currentCardIndex: 0,
//         answeredBy: [],
//         answeredIncorrectlyBy: [],
//         questionStartTime: new Date(),
//       })
//       .where(eq(matches.id, gameId));

//     revalidatePath(`/game/${gameId}`);
//     return { success: true };
//   } catch (error) {
//     console.error("Failed to start game:", error);
//     return { success: false, message: "Failed to start game" };
//   }
// }

// export async function getGameDetails(gameId: string) {
//   try {
//     const gameDetails = await db.query.matches.findFirst({
//       where: eq(matches.id, gameId),
//       with: {
//         participants: {
//           with: {
//             user: {
//               columns: {
//                 fullName: true,
//                 avatarUrl: true,
//                 id: true,
//               },
//             },
//           },
//         },
//       },
//     });
//     return gameDetails;
//   } catch (error) {
//     console.error("Failed to get game details:", error);
//     return null;
//   }
// }

// export async function joinGame(gameId: string, userId: string) {
//   try {
//     const participants = await db
//       .select()
//       .from(matchParticipants)
//       .where(eq(matchParticipants.matchId, gameId));

//     const isAlreadyInGame = participants.some((p) => p.userId === userId);
//     if (isAlreadyInGame) {
//       return { success: true, message: "Already in game." };
//     }

//     if (participants.length >= 2) {
//       return { success: false, message: "Lobby is full." };
//     }

//     await db.insert(matchParticipants).values({
//       matchId: gameId,
//       userId: userId,
//       score: 0,
//     });

//     revalidatePath(`/game/${gameId}`);
//     return { success: true };
//   } catch (error) {
//     console.error("Failed to join game:", error);
//     return { success: false, message: "Failed to join game." };
//   }
// }

// // ----------------------
// // Gameplay: Submit Answer - FIXED VERSION
// // ----------------------
// // Debug version of submitAnswer function
// export async function submitAnswer(
//   gameId: string,
//   userId: string,
//   cardId: string,
//   answer: string
// ) {
//   console.log("=== SUBMIT ANSWER START ===");
//   console.log({ gameId, userId, cardId, answer });

//   try {
//     const result = await db.transaction(async (tx) => {
//       console.log("1. Getting match state..."); // 1. Get the current, locked state of the match to prevent race conditions

//       const [match] = await tx
//         .select()
//         .from(matches)
//         .where(eq(matches.id, gameId))
//         .for("update");

//       console.log("Current match state:", match);

//       if (!match || match.status !== "in-progress") {
//         console.log("Game not active or not found");
//         throw new Error("Game not active.");
//       } // 2. Verify this is the correct card for the current round

//       const expectedCardId = match.flashcardIds?.[match.currentCardIndex];

//       console.log(
//         "Expected card ID:",
//         expectedCardId,
//         "Received card ID:",
//         cardId
//       );

//       if (cardId !== expectedCardId) {
//         console.log("Card ID mismatch - round already over");
//         return { success: false, message: "Too late! Round is already over." };
//       } // 3. Check if user already answered this round

//       const answeredBy = match.answeredBy || [];
//       const incorrectlyAnsweredBy = match.answeredIncorrectlyBy || [];

//       console.log("Already answered by:", answeredBy);
//       console.log("Incorrectly answered by:", incorrectlyAnsweredBy);

//       if (
//         answeredBy.includes(userId) ||
//         incorrectlyAnsweredBy.includes(userId)
//       ) {
//         console.log("User already answered this round");
//         return { success: false, message: "You already answered this round." };
//       } // 4. Get all participants to know total player count

//       const participants = await tx
//         .select()
//         .from(matchParticipants)
//         .where(eq(matchParticipants.matchId, gameId));

//       const totalPlayers = participants.length;

//       console.log("Total players:", totalPlayers); // 5. Check if the answer is correct

//       const flashcard = await tx.query.flashcards.findFirst({
//         where: eq(flashcards.id, cardId),
//       });

//       if (!flashcard) {
//         console.log("Flashcard not found");
//         throw new Error("Flashcard not found.");
//       }

//       console.log(
//         "Correct answer:",
//         flashcard.correctAnswer,
//         "User answer:",
//         answer
//       );

//       if (flashcard.correctAnswer === answer) {
//         console.log("=== CORRECT ANSWER LOGIC ==="); // Award point to the user

//         const updateResult = await tx
//           .update(matchParticipants)

//           .set({ score: sql`${matchParticipants.score} + 1` })

//           .where(
//             and(
//               eq(matchParticipants.matchId, gameId),

//               eq(matchParticipants.userId, userId)
//             )
//           );

//         console.log("Score updated:", updateResult); // Advance the game to the next card immediately

//         const nextCardIndex = match.currentCardIndex + 1;
//         console.log("Advancing to card index:", nextCardIndex);

//         const matchUpdateResult = await tx
//           .update(matches)

//           .set({
//             currentCardIndex: nextCardIndex,
//             answeredBy: [], // Reset for next round
//             answeredIncorrectlyBy: [], // Reset for next round
//             questionStartTime: new Date(), // Reset timer
//           })
//           .where(eq(matches.id, gameId));

//         console.log("Match updated:", matchUpdateResult);

//         return {
//           success: true,

//           correct: true,

//           message: "Correct! Moving to next question.",

//           nextCard: nextCardIndex < (match.flashcardIds?.length || 0),
//         };
      
//       } else {
//         console.log("=== INCORRECT ANSWER LOGIC ===");

//         const newIncorrectlyAnsweredBy = [...incorrectlyAnsweredBy, userId];

//         console.log("New incorrectly answered by:", newIncorrectlyAnsweredBy); // Check if all players have now answered incorrectly

//         if (newIncorrectlyAnsweredBy.length >= totalPlayers) {
//           console.log("All players answered incorrectly - advancing card"); // All players answered incorrectly - move to next card

//           const nextCardIndex = match.currentCardIndex + 1;

//           const matchUpdateResult = await tx
//             .update(matches)

//             .set({
//               currentCardIndex: nextCardIndex,
//               answeredBy: [], // Reset for next round
//               answeredIncorrectlyBy: [], // Reset for next round
//               questionStartTime: new Date(), // Reset timer
//             })
//             .where(eq(matches.id, gameId));

//           console.log("Match updated (all incorrect):", matchUpdateResult);

//           return {
//             success: true,

//             correct: false,

//             message:
//               "All players answered incorrectly. Moving to next question.",

//             allIncorrect: true,

//             nextCard: nextCardIndex < (match.flashcardIds?.length || 0),
//           };
//         } else {
//           console.log("Not all players have answered incorrectly yet"); // Not all players have answered incorrectly yet

//           const matchUpdateResult = await tx
//             .update(matches)

//             .set({ answeredIncorrectlyBy: newIncorrectlyAnsweredBy })
//             .where(eq(matches.id, gameId));

//           console.log("Match updated (waiting for others):", matchUpdateResult);

//           return {
//             success: true,

//             correct: false,

//             message: "Incorrect answer. Waiting for other players.",

//             waitingForOthers: true,
//           };
//         }
//       }
//     });

//     console.log("=== SUBMIT ANSWER RESULT ===", result);
//     revalidatePath(`/game/${gameId}`);
//     return result;
//   } catch (error) {
//     console.error("=== SUBMIT ANSWER ERROR ===", error);
//     return { success: false, message: "Server error." };
//   }
// }

// // Handle timeout when timer runs out
// export async function handleQuestionTimeout(gameId: string) {
//   try {
//     const result = await db.transaction(async (tx) => {
//       const [match] = await tx
//         .select()
//         .from(matches)
//         .where(eq(matches.id, gameId))
//         .for("update");

//       if (!match || match.status !== "in-progress") {
//         return { success: false, message: "Game not active." };
//       }

//       const nextCardIndex = match.currentCardIndex + 1;

//       await tx
//         .update(matches)

//         .set({
//           currentCardIndex: nextCardIndex,
//           answeredBy: [],
//           answeredIncorrectlyBy: [],
//           questionStartTime: new Date(),
//         })
//         .where(eq(matches.id, gameId));

//       return {
//         success: true,

//         nextCard: nextCardIndex < (match.flashcardIds?.length || 0),
//       };
//     });

//     revalidatePath(`/game/${gameId}`);
//     return result;
//   } catch (error) {
//     console.error("Failed to handle timeout:", error);
//     return { success: false, message: "Failed to handle timeout." };
//   }
// }


// services/gameService.ts (updated client version)

// ----------------------
// Game Lifecycle
// ----------------------
export async function createGame(userId: string) {
  try {
    const response = await fetch('/api/games', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'create', userId }),
    });
    
    const result = await response.json();
    return result;
  } catch (error) {
    console.error("Failed to create game:", error);
    return { success: false, message: "Failed to create game." };
  }
}

export async function startGame(gameId: string) {
  try {
    const response = await fetch('/api/games', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'start', gameId }),
    });
    
    const result = await response.json();
    return result;
  } catch (error) {
    console.error("Failed to start game:", error);
    return { success: false, message: "Failed to start game" };
  }
}

export async function getGameDetails(gameId: string) {
  try {
    const response = await fetch(`/api/games/${gameId}`, {
      method: 'GET',
      cache: 'no-store', // Ensure fresh data
    });
    
    if (!response.ok) {
      throw new Error('Failed to fetch game details');
    }
    
    const gameDetails = await response.json();
    return gameDetails;
  } catch (error) {
    console.error("Failed to get game details:", error);
    return null;
  }
}

export async function joinGame(gameId: string, userId: string) {
  try {
    const response = await fetch('/api/games', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'join', gameId, userId }),
    });
    
    const result = await response.json();
    return result;
  } catch (error) {
    console.error("Failed to join game:", error);
    return { success: false, message: "Failed to join game." };
  }
}

// ----------------------
// Gameplay
// ----------------------
export async function submitAnswer(
  gameId: string,
  userId: string,
  cardId: string,
  answer: string
) {
  try {
    const response = await fetch('/api/games', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        action: 'submit-answer', 
        gameId, 
        userId, 
        cardId, 
        answer 
      }),
    });
    
    const result = await response.json();
    return result;
  } catch (error) {
    console.error("Failed to submit answer:", error);
    return { success: false, message: "Server error." };
  }
}

export async function handleQuestionTimeout(gameId: string) {
  try {
    const response = await fetch('/api/games', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'timeout', gameId }),
    });
    
    const result = await response.json();
    return result;
  } catch (error) {
    console.error("Failed to handle timeout:", error);
    return { success: false, message: "Failed to handle timeout." };
  }
}

// ----------------------
// Flashcards
// ----------------------
export async function getFlashcardsByIds(ids: string[]) {
  try {
    const response = await fetch('/api/flashcards', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids }),
    });
    
    const cards = await response.json();
    return cards;
  } catch (error) {
    console.error("Failed to get flashcards by IDs:", error);
    return [];
  }
}
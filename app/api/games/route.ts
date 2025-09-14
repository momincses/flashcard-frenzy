
// Example: app/api/games/route.ts (updated to use server client if needed)
import { NextRequest, NextResponse } from 'next/server';
import { db } from "@/lib/db";
import { createSupabaseServerClient } from "@/lib/supabase/server"; // Add this if you need Supabase in API routes
import { matchParticipants, matches, flashcards } from "@/db/schema";
import { eq, sql, and, inArray } from "drizzle-orm";

export async function POST(request: NextRequest) {
  try {
    const { action, ...data } = await request.json();

    // Only create Supabase client if you need user authentication in API routes
    // const supabase = await createSupabaseServerClient();
    // const { data: { user } } = await supabase.auth.getUser();
    
    // if (!user) {
    //   return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    // }

    switch (action) {
      case 'create':
        return await createGameHandler(data);
      case 'join':
        return await joinGameHandler(data);
      case 'start':
        return await startGameHandler(data);
      case 'submit-answer':
        return await submitAnswerHandler(data);
      case 'timeout':
        return await handleTimeoutHandler(data);
      default:
        return NextResponse.json({ success: false, message: 'Invalid action' }, { status: 400 });
    }
  } catch (error) {
    console.error('API Error:', error);
    return NextResponse.json({ success: false, message: 'Server error' }, { status: 500 });
  }
}

async function createGameHandler({ userId }: { userId: string }) {
  const newGame = await db.transaction(async (tx) => {
    const [newMatch] = await tx
      .insert(matches)
      .values({ createdBy: userId })
      .returning({ id: matches.id });

    await tx.insert(matchParticipants).values({
      matchId: newMatch.id,
      userId: userId,
      score: 0,
    });

    return newMatch;
  });

  return NextResponse.json({ success: true, gameId: newGame.id });
}

async function joinGameHandler({ gameId, userId }: { gameId: string; userId: string }) {
  const participants = await db
    .select()
    .from(matchParticipants)
    .where(eq(matchParticipants.matchId, gameId));

  const isAlreadyInGame = participants.some((p) => p.userId === userId);
  if (isAlreadyInGame) {
    return NextResponse.json({ success: true, message: "Already in game." });
  }

  if (participants.length >= 2) {
    return NextResponse.json({ success: false, message: "Lobby is full." });
  }

  await db.insert(matchParticipants).values({
    matchId: gameId,
    userId: userId,
    score: 0,
  });

  return NextResponse.json({ success: true });
}

async function startGameHandler({ gameId }: { gameId: string }) {
  const cards = await db
    .select()
    .from(flashcards)
    .orderBy(sql`RANDOM()`)
    .limit(5);
  
  const cardIds = cards.map((card) => card.id);

  await db
    .update(matches)
    .set({
      status: "in-progress",
      flashcardIds: cardIds,
      currentCardIndex: 0,
      answeredBy: [],
      answeredIncorrectlyBy: [],
      questionStartTime: new Date(),
    })
    .where(eq(matches.id, gameId));

  return NextResponse.json({ success: true });
}

async function submitAnswerHandler({ 
  gameId, 
  userId, 
  cardId, 
  answer 
}: { 
  gameId: string; 
  userId: string; 
  cardId: string; 
  answer: string; 
}) {
  const result = await db.transaction(async (tx) => {
    const [match] = await tx
      .select()
      .from(matches)
      .where(eq(matches.id, gameId))
      .for("update");

    if (!match || match.status !== "in-progress") {
      throw new Error("Game not active.");
    }

    const expectedCardId = match.flashcardIds?.[match.currentCardIndex];
    if (cardId !== expectedCardId) {
      return { success: false, message: "Too late! Round is already over." };
    }

    const answeredBy = match.answeredBy || [];
    const incorrectlyAnsweredBy = match.answeredIncorrectlyBy || [];

    if (answeredBy.includes(userId) || incorrectlyAnsweredBy.includes(userId)) {
      return { success: false, message: "You already answered this round." };
    }

    const participants = await tx
      .select()
      .from(matchParticipants)
      .where(eq(matchParticipants.matchId, gameId));

    const totalPlayers = participants.length;

    const flashcard = await tx.query.flashcards.findFirst({
      where: eq(flashcards.id, cardId),
    });

    if (!flashcard) {
      throw new Error("Flashcard not found.");
    }

    if (flashcard.correctAnswer === answer) {
      await tx
        .update(matchParticipants)
        .set({ score: sql`${matchParticipants.score} + 1` })
        .where(
          and(
            eq(matchParticipants.matchId, gameId),
            eq(matchParticipants.userId, userId)
          )
        );

      const nextCardIndex = match.currentCardIndex + 1;

      await tx
        .update(matches)
        .set({
          currentCardIndex: nextCardIndex,
          answeredBy: [],
          answeredIncorrectlyBy: [],
          questionStartTime: new Date(),
        })
        .where(eq(matches.id, gameId));

      return {
        success: true,
        correct: true,
        message: "Correct! Moving to next question.",
        nextCard: nextCardIndex < (match.flashcardIds?.length || 0),
      };
    } else {
      const newIncorrectlyAnsweredBy = [...incorrectlyAnsweredBy, userId];

      if (newIncorrectlyAnsweredBy.length >= totalPlayers) {
        const nextCardIndex = match.currentCardIndex + 1;

        await tx
          .update(matches)
          .set({
            currentCardIndex: nextCardIndex,
            answeredBy: [],
            answeredIncorrectlyBy: [],
            questionStartTime: new Date(),
          })
          .where(eq(matches.id, gameId));

        return {
          success: true,
          correct: false,
          message: "All players answered incorrectly. Moving to next question.",
          allIncorrect: true,
          nextCard: nextCardIndex < (match.flashcardIds?.length || 0),
        };
      } else {
        await tx
          .update(matches)
          .set({ answeredIncorrectlyBy: newIncorrectlyAnsweredBy })
          .where(eq(matches.id, gameId));

        return {
          success: true,
          correct: false,
          message: "Incorrect answer. Waiting for other players.",
          waitingForOthers: true,
        };
      }
    }
  });

  return NextResponse.json(result);
}

async function handleTimeoutHandler({ gameId }: { gameId: string }) {
  const result = await db.transaction(async (tx) => {
    const [match] = await tx
      .select()
      .from(matches)
      .where(eq(matches.id, gameId))
      .for("update");

    if (!match || match.status !== "in-progress") {
      return { success: false, message: "Game not active." };
    }

    const nextCardIndex = match.currentCardIndex + 1;

    await tx
      .update(matches)
      .set({
        currentCardIndex: nextCardIndex,
        answeredBy: [],
        answeredIncorrectlyBy: [],
        questionStartTime: new Date(),
      })
      .where(eq(matches.id, gameId));

    return {
      success: true,
      nextCard: nextCardIndex < (match.flashcardIds?.length || 0),
    };
  });

  return NextResponse.json(result);
}
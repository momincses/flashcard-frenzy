// app/api/flashcards/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from "@/lib/db";
import { flashcards } from "@/db/schema";
import { inArray } from "drizzle-orm";

export async function POST(request: NextRequest) {
  try {
    const { ids } = await request.json();
    
    if (!ids || ids.length === 0) {
      return NextResponse.json([]);
    }

    const cards = await db
      .select()
      .from(flashcards)
      .where(inArray(flashcards.id, ids));

    const orderedCards = ids
      .map((id: string) => cards.find((card) => card.id === id))
      .filter((card: any): card is NonNullable<typeof card> => card !== undefined);

    return NextResponse.json(orderedCards);
  } catch (error) {
    console.error('Failed to get flashcards:', error);
    return NextResponse.json([]);
  }
}
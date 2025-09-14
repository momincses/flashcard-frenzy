// app/api/games/[gameId]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from "@/lib/db";
import { matches } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ gameId: string }> }
) {
  try {
    const { gameId } = await params;
    const gameDetails = await db.query.matches.findFirst({
      where: eq(matches.id, gameId),
      with: {
        participants: {
          with: {
            user: {
              columns: {
                fullName: true,
                avatarUrl: true,
                id: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json(gameDetails);
  } catch (error) {
    console.error('Failed to get game details:', error);
    return NextResponse.json(null, { status: 404 });
  }
}
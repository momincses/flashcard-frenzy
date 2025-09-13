// app/(main)/page.tsx
"use client";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthProvider";
import { createGame } from "@/services/gameService";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function DashboardPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  const handleCreateGame = async () => {
    if (!user) return; // Should not happen if page is protected
    setIsLoading(true);
    const result = await createGame(user.id);
    if (result.success && result.gameId) {
      router.push(`/game/${result.gameId}`);
    } else {
      // Handle error, maybe with a toast notification
      console.error(result.message);
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-full p-8">
      <div className="text-center space-y-6">
        <h1 className="text-4xl font-bold">
          Welcome, {user?.user_metadata.full_name || "Player"}!
        </h1>
        <p className="text-lg text-muted-foreground">
          Ready to challenge a friend? Create a new game to get started.
        </p>
          <Button onClick={handleCreateGame} disabled={isLoading}> {/* This button is now blue */}
          {isLoading ? "Creating..." : "Create New Game"}
        </Button>
      </div>
    </div>
  );
}

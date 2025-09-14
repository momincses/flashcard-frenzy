// app/(main)/page.tsx
"use client";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthProvider";
import { createGame } from "@/services/gameService";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { Swords, History, Hand, Zap, ShieldAlert, Clock, LogIn } from "lucide-react"; // Added LogIn icon
import Link from "next/link";
import { FcGoogle } from "react-icons/fc";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input"; // Added Input for the new modal
import { createClient } from "@/lib/supabase/client";

// --- Rules Component ---
function RulesSection() {
  return (
    <div className="w-full max-w-4xl mt-12">
      <h2 className="text-3xl font-bold text-center mb-6">How to Play</h2>
      <div className="grid md:grid-cols-3 gap-6 text-center">
        <div className="p-6 border rounded-lg">
          <Zap className="mx-auto h-10 w-10 text-primary mb-3" />
          <h3 className="font-semibold">First Correct Answer Wins</h3>
          <p className="text-sm text-muted-foreground mt-1">
            If you answer correctly first, you get the point, and the round
            ends immediately.
          </p>
        </div>
        <div className="p-6 border rounded-lg">
          <ShieldAlert className="mx-auto h-10 w-10 text-secondary mb-3" />
          <h3 className="font-semibold">Incorrect Answer Penalty</h3>
          <p className="text-sm text-muted-foreground mt-1">
            If you answer incorrectly, your opponent gets a chance to steal the
            point before the timer runs out.
          </p>
        </div>
        <div className="p-6 border rounded-lg">
          <Clock className="mx-auto h-10 w-10 text-muted-foreground mb-3" />
          <h3 className="font-semibold">Race Against the Clock</h3>
          <p className="text-sm text-muted-foreground mt-1">
            If the timer ends before anyone answers correctly, the round is
            over, and no points are awarded.
          </p>
        </div>
      </div>
    </div>
  );
}

// --- Login Modal Component ---
function LoginModal() {
  // ... (This component remains unchanged)
  const supabase = createClient();
  const handleLoginWithGoogle = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${location.origin}/`,
      },
    });
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="lg">
          <FcGoogle className="mr-2 h-5 w-5" />
          Login with Google to Play
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md bg-background/80 backdrop-blur-sm">
        <DialogHeader className="text-center">
          <Hand className="mx-auto h-12 w-12 text-primary mb-4" />
          <DialogTitle className="text-2xl font-bold tracking-tight">Join the Frenzy!</DialogTitle>
          <DialogDescription>
            Sign in with your Google account to start playing.
          </DialogDescription>
        </DialogHeader>
        <Button
          onClick={handleLoginWithGoogle}
          className="w-full flex items-center justify-center gap-2"
          size="lg"
        >
          <FcGoogle size={22} />
          <span>Sign in with Google</span>
        </Button>
      </DialogContent>
    </Dialog>
  );
}

// --- Join Game Modal Component (New) ---
function JoinGameModal() {
  const router = useRouter();
  const [gameUrl, setGameUrl] = useState("");
  const [error, setError] = useState("");

  const handleJoinGame = (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); // Reset error on new submission

    // Basic validation to check for the presence of '/game/'
    if (!gameUrl.includes("/game/")) {
      setError("Please enter a valid game link.");
      return;
    }

    try {
      const url = new URL(gameUrl);
      const pathSegments = url.pathname.split('/');
      
      // Find the index of "game" and get the next segment as the ID
      const gameIdIndex = pathSegments.findIndex(segment => segment === 'game');
      
      if (gameIdIndex !== -1 && pathSegments.length > gameIdIndex + 1) {
        const gameId = pathSegments[gameIdIndex + 1];
        if(gameId) {
            router.push(`/game/${gameId}`);
        } else {
            setError("Could not find a valid Game ID in the link.");
        }
      } else {
        setError("Invalid game link format.");
      }
    } catch (err) {
      // This catches errors from `new URL()` if the input is not a valid URL
      setError("Invalid URL. Please paste the full game link.");
    }
  };

  return (
    <Dialog onOpenChange={() => { setGameUrl(""); setError(""); }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="lg" className="w-full sm:w-auto">
          <LogIn className="mr-2 h-5 w-5" />
          Join Game
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">Join an Existing Game</DialogTitle>
          <DialogDescription>
            Paste the game link you received to join the match.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleJoinGame} className="space-y-4 pt-2">
          <div>
            <label htmlFor="game-url" className="sr-only">Game Link</label>
            <Input
              id="game-url"
              placeholder="https://yourapp.com/game/..."
              value={gameUrl}
              onChange={(e) => setGameUrl(e.target.value)}
              required
            />
            {error && <p className="text-sm text-red-500 mt-2">{error}</p>}
          </div>
          <Button type="submit" className="w-full">
            Let's Go!
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}


// --- Main Dashboard Page ---
export default function DashboardPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const [isCreatingGame, setIsCreatingGame] = useState(false);

  const handleCreateGame = async () => {
    if (!user) return;
    setIsCreatingGame(true);
    const result = await createGame(user.id);
    if (result.success && result.gameId) {
      router.push(`/game/${result.gameId}`);
    } else {
      console.error(result.message);
      setIsCreatingGame(false);
    }
  };
  
  // A simple loading state while auth is being checked
  if (isLoading) {
    return <div className="flex items-center justify-center h-[calc(100vh-4rem)]">Loading...</div>;
  }

  return (
    <div className="container flex flex-col items-center justify-center h-[calc(100vh-4rem)] text-center p-4">
      {user ? (
        // --- Logged-In View ---
        <div className="space-y-6 animate-fade-in">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight">
            Welcome back, {user.user_metadata.full_name || "Player"}!
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Challenge a friend to a fast-paced sign language showdown or review your past battles.
          </p>
          <div className="flex flex-col sm:flex-row justify-center items-center gap-4">
            <Button
              onClick={handleCreateGame}
              disabled={isCreatingGame}
              size="lg"
              className="w-full sm:w-auto"
            >
              <Swords className="mr-2 h-5 w-5" />
              {isCreatingGame ? "Creating Game..." : "Create New Game"}
            </Button>
            
            {/* --- ADDED JOIN GAME MODAL --- */}
            <JoinGameModal /> 

            <Button variant="secondary" size="lg" asChild className="w-full sm:w-auto">
              <Link href="/history">
                <History className="mr-2 h-5 w-5" />
                View Match History
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        // --- Logged-Out View ---
        <div className="space-y-6 animate-fade-in">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight">
            Welcome to Flashcard Frenzy!
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            The ultimate multiplayer sign language challenge. Sign in to start playing.
          </p>
          <LoginModal />
        </div>
      )}

      <RulesSection />
    </div>
  );
}
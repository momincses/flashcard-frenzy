// app/(main)/game/[gameId]/page.tsx

'use client';

import React, { useEffect, useState, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Copy } from "lucide-react";
import {
  getGameDetails,
  joinGame,
  startGame,
  submitAnswer,
  getFlashcardsByIds,
  handleQuestionTimeout,
} from "@/services/gameService";
import { useAuth } from "@/context/AuthProvider";
import { createClient } from "@/lib/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { flashcards } from "@/db/schema";

// -------------------- Types --------------------
type Flashcard = typeof flashcards.$inferSelect;

type Participant = {
  user: {
    id: string;
    fullName: string | null;
    avatarUrl: string | null;
  };
  score: number;
};

// -------------------- Loading Skeleton --------------------
function QuestionSkeleton() {
  return (
    <div className="w-full max-w-md text-center animate-pulse">
      {/* Scoreboard skeleton */}
      <div className="mb-4 p-2 border rounded-lg bg-gray-100">
        <div className="h-5 bg-gray-200 rounded mb-2 w-20"></div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-gray-200 rounded-full"></div>
              <div className="h-4 bg-gray-200 rounded w-16"></div>
            </div>
            <div className="h-4 bg-gray-200 rounded w-8"></div>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-gray-200 rounded-full"></div>
              <div className="h-4 bg-gray-200 rounded w-16"></div>
            </div>
            <div className="h-4 bg-gray-200 rounded w-8"></div>
          </div>
        </div>
      </div>

      {/* Timer skeleton */}
      <div className="mb-4">
        <div className="h-6 bg-gray-200 rounded mb-2 w-20 mx-auto"></div>
        <div className="h-8 bg-gray-200 rounded-full w-16 mx-auto"></div>
      </div>

      {/* Question header skeleton */}
      <div className="h-8 bg-gray-200 rounded mb-4 w-48 mx-auto"></div>

      {/* Image skeleton */}
      <div className="mx-auto mb-4 bg-gray-200 rounded-lg w-full h-64"></div>

      {/* Answer options skeleton */}
      <div className="grid grid-cols-2 gap-4">
        <div className="h-16 bg-gray-200 rounded"></div>
        <div className="h-16 bg-gray-200 rounded"></div>
        <div className="h-16 bg-gray-200 rounded"></div>
        <div className="h-16 bg-gray-200 rounded"></div>
      </div>

      {/* Loading text */}
      <div className="mt-4 text-gray-500 text-sm">Loading next question...</div>
    </div>
  );
}

// -------------------- Scoreboard --------------------
function Scoreboard({ participants }: { participants: Participant[] }) {
  return (
    <div className="mb-4 p-2 border rounded-lg bg-gray-100">
      <h3 className="font-semibold mb-2">Scoreboard</h3>
      <div className="space-y-1">
        {participants.map((p) => (
          <div key={p.user.id} className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Avatar>
                <AvatarImage src={p.user.avatarUrl ?? ""} />
                <AvatarFallback>{p.user.fullName?.charAt(0)}</AvatarFallback>
              </Avatar>
              <span>{p.user.fullName}</span>
            </div>
            <span className="font-bold">{p.score}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// -------------------- Game Component --------------------
function GameComponent({
  gameId,
  participants,
  initialCards,
  initialGameData,
}: {
  gameId: string;
  participants: Participant[];
  initialCards: Flashcard[];
  initialGameData: any;
}) {
  const { user } = useAuth();
  const supabase = createClient();
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const previousCardIndexRef = useRef<number>(-1);

  const [cards] = useState<Flashcard[]>(initialCards);
  const [gameState, setGameState] = useState(initialGameData);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState(30);
  const [timerActive, setTimerActive] = useState(true);
  const [hasUserAnsweredThisRound, setHasUserAnsweredThisRound] = useState(false);
  
  // Add loading state for card transitions
  const [isCardTransitioning, setIsCardTransitioning] = useState(false);

  // Use the latest game state values
  const currentCardIndex = gameState?.currentCardIndex ?? 0;
  const answeredIncorrectlyBy = gameState?.answeredIncorrectlyBy || [];
  const hasUserAnsweredIncorrectly = user ? answeredIncorrectlyBy.includes(user.id) : false;

  console.log("Render - currentCardIndex:", currentCardIndex, "gameState:", gameState);

  // Clear timer function
  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // Start timer function
  const startTimer = useCallback(() => {
    clearTimer();
    setTimeLeft(30);
    setTimerActive(true);
   
    const tick = (remaining: number) => {
      if (remaining <= 0) {
        setTimeLeft(0);
        setTimerActive(false);
        handleQuestionTimeout(gameId);
        toast.error("Time's up! Moving to next question.");
        return;
      }
     
      setTimeLeft(remaining);
      timerRef.current = setTimeout(() => tick(remaining - 1), 1000);
    };
   
    tick(30);
  }, [gameId, clearTimer]);

  // Handle answer submission
  const handleAnswer = async (answer: string) => {
    if (hasUserAnsweredThisRound || !user || selectedAnswer || !timerActive || isCardTransitioning) {
      console.log("Answer blocked:", { hasUserAnsweredThisRound, user: !!user, selectedAnswer, timerActive, isCardTransitioning });
      return;
    }
   
    const currentCard = cards[currentCardIndex];
    if (!currentCard) {
      console.error("No current card found for index:", currentCardIndex);
      return;
    }
   
    console.log("Submitting answer:", { answer, cardId: currentCard.id, currentCardIndex });
   
    setSelectedAnswer(answer);
    setHasUserAnsweredThisRound(true);
   
    const result = await submitAnswer(gameId, user.id, currentCard.id, answer);
   
    console.log("Submit answer result:", result);
   
    if (result.success) {
      if (result.correct || result.allIncorrect) {
        // Show loading state when transitioning
        // setIsCardTransitioning(true);
        
        if (result.correct) {
          toast.success("Correct! Moving to next question.");
        } else {
          toast.error("All players answered incorrectly. Moving to next question.");
        }
        clearTimer();
      } else {
        if (result.waitingForOthers) {
          toast.error("Incorrect! Waiting for other players.");
        }
      }
    } else {
      toast.error(result.message || "Failed to submit answer");
      // Reset if submission failed
      setSelectedAnswer(null);
      setHasUserAnsweredThisRound(false);
    }
  };

  // Reset state when card changes - IMPROVED WITH LOADING STATE
  useEffect(() => {
    if (previousCardIndexRef.current !== currentCardIndex) {
      console.log("Card changed from", previousCardIndexRef.current, "to", currentCardIndex);
     
      // Show loading skeleton briefly for smooth transition
      setIsCardTransitioning(true);
      
      // Reset UI state for new question after a brief delay
      setTimeout(() => {
        setSelectedAnswer(null);
        setHasUserAnsweredThisRound(false);
        setIsCardTransitioning(false);
        startTimer();
      }, 500); // Small delay to show loading state
     
      previousCardIndexRef.current = currentCardIndex;
    }
  }, [currentCardIndex, startTimer]);

  // Listen for real-time game state changes - CRITICAL FIX
  useEffect(() => {
    console.log("Setting up real-time listener for game:", gameId);
   
    const channel = supabase
      .channel(`game-realtime-${gameId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "matches",
          filter: `id=eq.${gameId}`,
        },
        async (payload) => {
          console.log("=== REAL-TIME UPDATE RECEIVED ===");
          console.log("Previous game state:", gameState);
          console.log("New game state:", payload.new);
          console.log("Current card index changed from", gameState?.currentCardIndex, "to", payload.new.currentCardIndex);
         
          // If this is a card advancement, show loading state first
          if (payload.new.currentCardIndex !== gameState?.currentCardIndex) {
            console.log("Card index changed - showing loading state");
            setIsCardTransitioning(true);
          }
         
          // Force immediate state update
          setGameState(payload.new);
         
          // If this is a card advancement, also refresh the entire game data
          if (payload.new.currentCardIndex !== gameState?.currentCardIndex) {
            console.log("Card index changed - refreshing game data");
            try {
              const freshGameData = await getGameDetails(gameId);
              if (freshGameData) {
                console.log("Fresh game data:", freshGameData);
                setGameState(freshGameData);
              }
            } catch (error) {
              console.error("Failed to refresh game data:", error);
            }
          }
        }
      )
      .subscribe((status) => {
        console.log("Real-time subscription status:", status);
      });

    return () => {
      console.log("Cleaning up real-time listener");
      supabase.removeChannel(channel);
      clearTimer();
    };
  }, [supabase, gameId, clearTimer]); // Removed gameState from deps to prevent re-subscription

  // Clean up timer on unmount
  useEffect(() => {
    return () => clearTimer();
  }, [clearTimer]);

  if (cards.length === 0) return <div>Loading questions...</div>;
  
  if (currentCardIndex >= cards.length) {
    clearTimer();
    return (
      <div className="text-center">
        <h2 className="text-3xl font-bold mb-4">🎉 Game Over!</h2>
        <Scoreboard participants={participants} />
      </div>
    );
  }

  // Show loading skeleton during card transitions
  if (isCardTransitioning) {
    return <QuestionSkeleton />;
  }

  const currentCard = cards[currentCardIndex];
 
  if (!currentCard) {
    console.error("Current card not found:", { currentCardIndex, cardsLength: cards.length });
    return <QuestionSkeleton />;
  }

  return (
    <div className="w-full max-w-md text-center">
      <Scoreboard participants={participants} />
     
      {/* Debug info - KEEP THIS DURING TESTING */}
      <div className="mb-2 p-2 text-xs text-gray-600 bg-yellow-50 rounded">
        <div>Card {currentCardIndex + 1} of {cards.length}</div>
        <div>Card ID: {currentCard.id}</div>
        <div>Has Answered: {hasUserAnsweredThisRound ? 'Yes' : 'No'}</div>
        <div>Timer Active: {timerActive ? 'Yes' : 'No'}</div>
        <div>Transitioning: {isCardTransitioning ? 'Yes' : 'No'}</div>
      </div>
     
      {/* Timer */}
      <div className="mb-4">
        <div className="text-lg font-semibold mb-2">Time Left</div>
        <div className={`text-3xl font-bold ${
          timeLeft <= 10 ? 'text-red-500' :
          timeLeft <= 20 ? 'text-yellow-500' :
          'text-green-500'
        }`}>
          {timeLeft}s
        </div>
      </div>

      <h2 className="text-2xl font-bold mb-4">
        Question {currentCardIndex + 1} of {cards.length}
      </h2>
     
      {/* Status message */}
      {hasUserAnsweredThisRound && (
        <div className="mb-4 p-2 bg-gray-100 rounded-lg">
          {hasUserAnsweredIncorrectly
            ? "You answered incorrectly. Waiting for others..."
            : "Answer submitted. Waiting for results..."}
        </div>
      )}
     
      <img
        src={currentCard.questionImageUrl}
        alt="Sign language question"
        className="mx-auto mb-4 border rounded-lg max-w-full h-auto"
        key={`question-${currentCardIndex}-${currentCard.id}`}
      />
     
      <div className="grid grid-cols-2 gap-4">
        {currentCard.options?.map((option, idx) => {
          const isCorrect = option === currentCard.correctAnswer;
          const isSelected = option === selectedAnswer;
          const showResults = selectedAnswer !== null || !timerActive;
          const isDisabled = hasUserAnsweredThisRound || !timerActive || timeLeft === 0 || isCardTransitioning;

          let buttonClass = "";
          if (showResults) {
            if (isSelected && isCorrect) {
              buttonClass = "bg-green-500 hover:bg-green-600 text-white";
            } else if (isSelected && !isCorrect) {
              buttonClass = "bg-red-500 hover:bg-red-600 text-white";
            } else if (isCorrect) {
              buttonClass = "bg-green-200 text-green-800";
            } else {
              buttonClass = "bg-gray-200 text-gray-600";
            }
          } else {
            buttonClass = isDisabled 
              ? "bg-gray-300 text-gray-500 cursor-not-allowed"
              : "bg-blue-500 hover:bg-blue-600 text-white";
          }

          return (
            <Button
              key={`card-${currentCardIndex}-option-${idx}-${option}`}
              className={`p-4 h-auto text-lg transition-all duration-300 ${buttonClass}`}
              onClick={() => handleAnswer(option)}
              disabled={isDisabled}
            >
              {option}
            </Button>
          );
        })}
      </div>
    </div>
  );
}

// -------------------- Main Game Page --------------------
export default function GamePage({ params: paramsPromise }: { params: Promise<{ gameId: string }> }) {
  const params = React.use(paramsPromise);
  const { user } = useAuth();
  const supabase = createClient();

  const [gameUrl, setGameUrl] = useState("");
  const [gameData, setGameData] = useState<any>(null);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);

  // Fetch game data
  const fetchAndSetGameData = useCallback(async () => {
    const details = await getGameDetails(params.gameId);
    setGameData(details);
  }, [params.gameId]);

  // Initialize game
  useEffect(() => {
    setGameUrl(window.location.href);

    if (user) {
      const initialize = async () => {
        await joinGame(params.gameId, user.id);
        await fetchAndSetGameData();
      };
      initialize();
    }
  }, [user, params.gameId, fetchAndSetGameData]);

  // Real-time subscriptions for lobby changes
  useEffect(() => {
    const channel = supabase
      .channel(`game:${params.gameId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'matches',
        filter: `id=eq.${params.gameId}`
      }, () => fetchAndSetGameData())
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'match_participants',
        filter: `match_id=eq.${params.gameId}`
      }, () => fetchAndSetGameData())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [supabase, params.gameId, fetchAndSetGameData]);

  // Load flashcards when game starts
  useEffect(() => {
    if (gameData?.status === 'in-progress' && gameData.flashcardIds?.length > 0 && flashcards.length === 0) {
      const fetchCardsForGame = async () => {
        const cards = await getFlashcardsByIds(gameData.flashcardIds);
        setFlashcards(cards);
      };
      fetchCardsForGame();
    }
  }, [gameData, flashcards.length]);

  const handleStartGame = async () => {
    await startGame(params.gameId);
  };

  if (!gameData) return <div>Loading Lobby...</div>;

  const isCreator = gameData.createdBy === user?.id;

  // Game in progress - render game component
  if (gameData.status === "in-progress") {
    if (flashcards.length === 0) return <div>Loading Questions...</div>;
    return (
      <div className="flex items-center justify-center min-h-full p-4">
        <GameComponent
          gameId={params.gameId}
          participants={gameData.participants}
          initialCards={flashcards}
          initialGameData={gameData}
        />
      </div>
    );
  }

  // Lobby view
  return (
    <div className="flex items-center justify-center min-h-full p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Game Lobby</CardTitle>
          <CardDescription>
            {gameData.participants.length < 2 ? "Waiting for player..." : "Ready to start!"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <h3 className="font-semibold">Players Joined ({gameData.participants.length}/2):</h3>
            <div className="space-y-2">
              {gameData.participants.map((p: any) => (
                <div key={p.user.id} className="flex items-center gap-2">
                  <Avatar>
                    <AvatarImage src={p.user.avatarUrl ?? ""} />
                    <AvatarFallback>{p.user.fullName?.charAt(0)}</AvatarFallback>
                  </Avatar>
                  <span>{p.user.fullName}</span>
                  {p.user.id === gameData.createdBy && (
                    <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">Host</span>
                  )}
                </div>
              ))}
            </div>
          </div>
         
          {/* Sharing Link */}
          <div className="space-y-2">
            <h3 className="font-semibold">Share Game Link:</h3>
            <div className="flex gap-2">
              <Input
                value={gameUrl}
                readOnly
                className="flex-1"
              />
              <Button
                size="sm"
                onClick={() => {
                  navigator.clipboard.writeText(gameUrl);
                  toast.success("Link copied to clipboard!");
                }}
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {isCreator && gameData.participants.length >= 2 && (
            <Button onClick={handleStartGame} className="w-full">
              Start Game
            </Button>
          )}
         
          {!isCreator && gameData.participants.length >= 2 && (
            <div className="text-center text-gray-600">
              Waiting for host to start the game...
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
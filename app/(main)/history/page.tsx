// app/(main)/history/page.tsx
'use client';

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthProvider";
import { getMatchHistory } from "@/services/historyService";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import StatsCharts from "./StatsCharts";
import { Button } from "@/components/ui/button";
import { Swords } from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

type MatchHistory = Awaited<ReturnType<typeof getMatchHistory>>;

export default function HistoryPage() {
  const { user } = useAuth();
  const [history, setHistory] = useState<MatchHistory>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (user) {
      const fetchHistory = async () => {
        setIsLoading(true);
        const data = await getMatchHistory(user.id);
        setHistory(data);
        setIsLoading(false);
      };
      fetchHistory();
    }
  }, [user]);

  if (isLoading) return <div className="text-center p-10">Loading match history...</div>;

  // Empty State for new players
  if (history.length === 0) {
    return (
      <div className="container mx-auto py-20 text-center">
        <Swords className="mx-auto h-12 w-12 text-muted-foreground" />
        <h2 className="mt-4 text-2xl font-semibold">No Matches Played Yet</h2>
        <p className="mt-2 text-muted-foreground">
          Create a new game from the dashboard to see your stats!
        </p>
        <Button asChild className="mt-6">
          <Link href="/">Play Your First Game</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="border-box container mx-auto p-4 md:p-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Your Stats</h1>
        <p className="text-muted-foreground">A summary of your game performance.</p>
      </div>

      <StatsCharts history={history} userId={user!.id} />

      <Card>
        <CardHeader>
          <CardTitle>Match History</CardTitle>
          <CardDescription>A list of your most recent matches.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Opponent</TableHead>
                <TableHead className="text-center">Result</TableHead>
                <TableHead className="text-center">Your Score</TableHead>
                <TableHead className="text-center">Opponent's Score</TableHead>
                <TableHead className="text-right">Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.map((match) => {
                const currentUserParticipant = match.participants.find(p => p.user.id === user?.id);
                const opponentParticipant = match.participants.find(p => p.user.id !== user?.id);

                const myScore = currentUserParticipant?.score ?? 0;
                const opponentScore = opponentParticipant?.score ?? 0;

                let result: 'Win' | 'Loss' | 'Tie' = 'Tie';
                if (myScore > opponentScore) result = 'Win';
                if (myScore < opponentScore) result = 'Loss';

                return (
                  <TableRow key={match.id}>
                    <TableCell className="font-medium flex items-center gap-2">
                       <Avatar className="h-8 w-8">
                          <AvatarImage src={opponentParticipant?.user.avatarUrl ?? ""} />
                          <AvatarFallback>{opponentParticipant?.user.fullName?.charAt(0)}</AvatarFallback>
                       </Avatar>
                      {opponentParticipant?.user.fullName ?? "Unknown"}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant={result === 'Win' ? 'default' : result === 'Loss' ? 'destructive' : 'secondary'}>
                        {result}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center font-semibold">{myScore}</TableCell>
                    <TableCell className="text-center">{opponentScore}</TableCell>
                    <TableCell className="text-right">{new Date(match.createdAt).toLocaleDateString()}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
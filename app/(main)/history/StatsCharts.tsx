// components/history/StatsCharts.tsx
"use client";

import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Legend,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type MatchHistory = any[];

// Using our theme colors
const COLORS = {
  wins: "hsl(217, 91%, 60%)", // Vibrant Blue (Primary)
  losses: "hsl(24, 94%, 51%)", // Warm Orange (Secondary)
  ties: "hsl(222, 9%, 47%)", // Slate
};

export default function StatsCharts({
  history,
  userId,
}: {
  history: MatchHistory;
  userId: string;
}) {
  if (!history || history.length === 0) {
    return (
      <p className="text-center text-muted-foreground">
        Play some games to see your stats!
      </p>
    );
  }

  // Calculate stats for Pie Chart
  const stats = history.reduce(
    (acc, match) => {
      const myScore =
        match.participants.find((p: any) => p.user.id === userId)?.score ?? 0;
      const opponentScore =
        match.participants.find((p: any) => p.user.id !== userId)?.score ?? 0;
      if (myScore > opponentScore) acc.wins += 1;
      else if (myScore < opponentScore) acc.losses += 1;
      else acc.ties += 1;
      return acc;
    },
    { wins: 0, losses: 0, ties: 0 }
  );

  const pieData = [
    { name: "Wins", value: stats.wins },
    { name: "Losses", value: stats.losses },
    { name: "Ties", value: stats.ties },
  ].filter((d) => d.value > 0);

  // Data for Bar Chart (last 5 games)
  const barData = history
    .slice(0, 5)
    .reverse()
    .map((match, index) => ({
      name: `Game ${history.length - index}`,
      score:
        match.participants.find((p: any) => p.user.id === userId)?.score ?? 0,
    }));

  return (
    <div className="grid md:grid-cols-2 gap-6 mb-8">
      <Card>
        <CardHeader>
          <CardTitle className="text-center">Win/Loss Ratio</CardTitle>
        </CardHeader>
        <CardContent className="w-full h-80">
          <ResponsiveContainer>
            <PieChart>
              <Pie
                data={pieData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={100}
                labelLine={false}
                // Use 'any' to bypass the complex type checking
                label={({ name, percent }: any) =>
                  `${name} ${(percent * 100).toFixed(0)}%`
                }
              >
                {pieData.map((entry) => (
                  <Cell
                    key={`cell-${entry.name}`}
                    fill={
                      COLORS[entry.name.toLowerCase() as keyof typeof COLORS]
                    }
                  />
                ))}
              </Pie>
              <Legend />
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-center">Recent Scores</CardTitle>
        </CardHeader>
        <CardContent className="w-full h-80">
          <ResponsiveContainer>
            <BarChart
              data={barData}
              margin={{ top: 5, right: 20, left: -10, bottom: 5 }}
            >
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip cursor={{ fill: "hsl(var(--muted))" }} />
              <Bar dataKey="score" fill={COLORS.wins} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
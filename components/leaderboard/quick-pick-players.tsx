"use client";

import { PlayerIdentity } from "@/components/leaderboard/rank-tier-mark";
import { formatElo } from "@/lib/leaderboard-stats";
import type { LeaderboardPlayer } from "@/types";

interface QuickPickPlayersProps {
  /** Ranked players, best first. Only the first `limit` are shown. */
  players: readonly LeaderboardPlayer[];
  onPick: (playerId: string) => void;
  heading: string;
  limit?: number;
}

/** One-tap shortcuts for empty states, so a first visit starts on real data. */
export function QuickPickPlayers({ players, onPick, heading, limit = 6 }: QuickPickPlayersProps) {
  const top = players.slice(0, limit);
  if (top.length === 0) return null;

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{heading}</p>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {top.map((player) => (
          <li key={player.id}>
            <button
              type="button"
              onClick={() => onPick(player.id)}
              className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-border/60 bg-card px-3 py-2 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98]"
            >
              <PlayerIdentity name={player.name} tier={player.tier} nameClassName="font-medium" />
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {formatElo(player.elo)} Elo
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

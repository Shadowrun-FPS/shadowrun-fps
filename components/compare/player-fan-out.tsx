"use client";

import { RankTierMark } from "@/components/leaderboard/rank-tier-mark";
import { cn } from "@/lib/utils";
import type { LeaderboardPlayer } from "@/types";

/**
 * Selected players as overlapping tier avatars that fan apart on hover or
 * keyboard focus. New players pop in; clicking one opens their sheet.
 */
export function PlayerFanOut({
  players,
  onOpen,
}: {
  players: readonly LeaderboardPlayer[];
  onOpen: (playerId: string) => void;
}) {
  if (players.length === 0) return null;
  return (
    <div
      className="group flex items-center py-1"
      role="group"
      aria-label="Selected players"
    >
      {players.map((player, index) => (
        <button
          key={player.id}
          type="button"
          onClick={() => onOpen(player.id)}
          title={player.name}
          aria-label={`Open ${player.name}`}
          style={{ zIndex: players.length - index }}
          className={cn(
            "relative flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card shadow-sm transition-[margin,transform] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] animate-in zoom-in-50 fade-in hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95 motion-reduce:transition-none motion-reduce:animate-none",
            index > 0 && "-ml-3 group-focus-within:ml-1.5 group-hover:ml-1.5",
          )}
        >
          <RankTierMark tier={player.tier} size={28} />
        </button>
      ))}
    </div>
  );
}

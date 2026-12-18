"use client";

import { memo, useCallback } from "react";

import { RacePortrait } from "@/components/leaderboard/race-portrait";
import { PlayerIdentity } from "@/components/leaderboard/rank-tier-mark";
import { SortableColumnHeader } from "@/components/matches/sortable-column-header";
import { formatElo, formatKd, formatPercent } from "@/lib/leaderboard-stats";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { cn } from "@/lib/utils";
import type {
  LeaderboardPlayer,
  LeaderboardSort,
  LeaderboardSortKey,
  RaceLeaderboardRow,
  RankedRace,
} from "@/types";

interface LeaderboardTableProps {
  players: LeaderboardPlayer[];
  raceRows?: RaceLeaderboardRow[];
  race?: RankedRace;
  sort: LeaderboardSort;
  onSort: (key: LeaderboardSortKey) => void;
  onSelectPlayer: (playerId: string) => void;
  highlightedName?: string | null;
}

const CAREER_COLUMNS: {
  key: LeaderboardSortKey;
  label: string;
  shortLabel: string;
  align: "left" | "right";
}[] = [
  { key: "rank", label: "Rank", shortLabel: "#", align: "left" },
  { key: "elo", label: "Elo", shortLabel: "Elo", align: "right" },
  { key: "wins", label: "W/L Record", shortLabel: "W/L", align: "right" },
  { key: "winRate", label: "Win %", shortLabel: "WR", align: "right" },
  { key: "kd", label: "Career K/D", shortLabel: "K/D", align: "right" },
  { key: "matches", label: "Matches", shortLabel: "M", align: "right" },
];

const RACE_COLUMNS: typeof CAREER_COLUMNS = [
  { key: "rank", label: "Rank", shortLabel: "#", align: "left" },
  { key: "maps", label: "Maps", shortLabel: "Maps", align: "right" },
  { key: "wins", label: "W/L Record", shortLabel: "W/L", align: "right" },
  { key: "winRate", label: "Win %", shortLabel: "WR", align: "right" },
  { key: "kd", label: "K/D", shortLabel: "K/D", align: "right" },
];

/**
 * Fixed widths, so the table does not re-balance its columns when a sort puts
 * different rows on the page. Each fits its header label with the sort arrow;
 * the Player column takes whatever is left.
 */
const COLUMN_WIDTH: Record<LeaderboardSortKey, string> = {
  rank: "w-[5.75rem]",
  elo: "w-[4.5rem]",
  wins: "w-24",
  winRate: "w-[4.6rem]",
  kd: "w-[5.8rem]",
  matches: "w-[6.7rem]",
  maps: "w-[4.6rem]",
};

function nameIsHighlighted(name: string, highlightedName?: string | null): boolean {
  return (
    highlightedName != null &&
    name.trim().toLowerCase() === highlightedName.trim().toLowerCase()
  );
}

export const LeaderboardTable = memo(function LeaderboardTable({
  players,
  raceRows,
  race,
  sort,
  onSort,
  onSelectPlayer,
  highlightedName,
}: LeaderboardTableProps) {
  const handleSort = useCallback(
    (key: LeaderboardSortKey) => {
      onSort(key);
    },
    [onSort],
  );
  const columns = raceRows && race ? RACE_COLUMNS : CAREER_COLUMNS;

  return (
    <div className="hidden overflow-x-auto rounded-xl border border-border/60 md:block">
      <table className="w-full min-w-[40rem] table-fixed border-collapse text-sm">
        <thead className="bg-muted/40 text-muted-foreground">
          <tr>
            {columns.slice(0, 1).map((column) => (
              <SortableColumnHeader
                key={column.key}
                label={column.label}
                shortLabel={column.shortLabel}
                align={column.align}
                direction={sort.key === column.key ? sort.direction : undefined}
                onSort={() => handleSort(column.key)}
                className={COLUMN_WIDTH[column.key]}
              />
            ))}
            <th
              scope="col"
              className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider"
            >
              Player
            </th>
            {raceRows && race ? (
              <th
                scope="col"
                className="w-16 px-2 py-3 text-center text-xs font-medium uppercase tracking-wider"
              >
                Race
              </th>
            ) : null}
            {columns.slice(1).map((column) => (
              <SortableColumnHeader
                key={column.key}
                label={column.label}
                shortLabel={column.shortLabel}
                align={column.align}
                direction={sort.key === column.key ? sort.direction : undefined}
                onSort={() => handleSort(column.key)}
                className={COLUMN_WIDTH[column.key]}
              />
            ))}
          </tr>
        </thead>
        <tbody>
          {raceRows && race
            ? raceRows.map((row) => (
                <RaceStandingRow
                  key={row.player.id}
                  row={row}
                  race={race}
                  highlighted={nameIsHighlighted(row.player.name, highlightedName)}
                  onSelectPlayer={onSelectPlayer}
                />
              ))
            : players.map((player) => (
                <tr
                  key={player.id}
                  data-flip-id={player.id}
                  tabIndex={0}
                  className={cn(
                    "cursor-pointer border-t border-border/50 transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                    nameIsHighlighted(player.name, highlightedName) && "bg-primary/10",
                  )}
                  onClick={() => onSelectPlayer(player.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onSelectPlayer(player.id);
                    }
                  }}
                >
                  <td className="px-4 py-2.5 font-semibold tabular-nums text-muted-foreground">
                    {player.rank}
                  </td>
                  <td className="px-4 py-2.5">
                    <PlayerIdentity
                      name={player.name}
                      tier={player.tier}
                      nameClassName="font-medium"
                    />
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                    <AnimatedNumber value={formatElo(player.elo)} initial="none" />
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                    {player.wins}–{player.losses}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {formatPercent(player.winRate)}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {formatKd(player.kd)}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                    {player.matches}
                  </td>
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  );
});

const RaceStandingRow = memo(function RaceStandingRow({
  row,
  race,
  highlighted,
  onSelectPlayer,
}: {
  row: RaceLeaderboardRow;
  race: RankedRace;
  highlighted: boolean;
  onSelectPlayer: (playerId: string) => void;
}) {
  return (
    <tr
      data-flip-id={row.player.id}
      tabIndex={0}
      className={cn(
        "cursor-pointer border-t border-border/50 transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        highlighted && "bg-primary/10",
      )}
      onClick={() => onSelectPlayer(row.player.id)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelectPlayer(row.player.id);
        }
      }}
    >
      <td className="px-4 py-2.5 font-semibold tabular-nums text-muted-foreground">
        {row.rank}
      </td>
      <td className="px-4 py-2.5">
        <PlayerIdentity
          name={row.player.name}
          tier={row.player.tier}
          nameClassName="font-medium"
        />
      </td>
      <td className="px-2 py-2.5">
        <span className="flex justify-center">
          <RacePortrait race={race} team={row.team} size={22} />
        </span>
      </td>
      <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{row.maps}</td>
      <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
        {row.wins}–{row.losses}
      </td>
      <td className="px-4 py-2.5 text-right tabular-nums">{formatPercent(row.winRate)}</td>
      <td className="px-4 py-2.5 text-right tabular-nums">{formatKd(row.kd)}</td>
    </tr>
  );
});

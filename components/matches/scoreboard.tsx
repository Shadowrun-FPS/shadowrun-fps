"use client";

import { memo, useCallback, useMemo, useRef, useState, type CSSProperties } from "react";
import localFont from "next/font/local";

import { useFlipList } from "@/hooks/use-flip-list";
import { useHeldHeight } from "@/hooks/use-held-height";
import { RANKED_TEAM_LABELS } from "@/lib/leaderboard-stats";
import { cn } from "@/lib/utils";
import {
  SCOREBOARD_VIEWS,
  bonusTotal,
  formatScoreboardValue,
  playerHasScoreboard,
  scoreboardColumns,
} from "@/lib/scoreboard-pages";
import type { MatchScoreboardPlayer, RankedMatchGame, RankedTeamId } from "@/types";

import { ScoreboardPlayerName } from "./scoreboard-player-name";

/** Retail scoreboard face. The Xbox file is named xarialuni; the face is Univers LT 57 Condensed. */
const scoreboardFont = localFont({
  src: "../../fonts/Univers-LT-57-Condensed.ttf",
  variable: "--font-scoreboard",
  weight: "400",
  display: "swap",
  adjustFontFallback: false,
});

interface ScoreboardProps {
  game: RankedMatchGame;
  onSelectPlayer?: (playerId: string) => void;
  selectablePlayerIds?: ReadonlySet<string>;
  /** Highlights this player's row. */
  focusedPlayerId?: string;
  /** Makes names links, keyed by player id. The highlighted player is not linked. */
  playerPaths?: Readonly<Record<string, string>>;
  /** Shows each player's Elo change beside their name. The game itself does not. */
  showEloChange?: boolean;
}

/**
 * Widths for a narrow scoreboard, where the name and three stats fill the screen
 * and any further stats are a sideways scroll away.
 */
function narrowWidths(statCount: number): CSSProperties {
  const name = 46;
  const stat = 18;
  const table = name + stat * statCount;
  return {
    "--narrow-table": `${table}%`,
    "--narrow-who": `${(name / table) * 100}%`,
    "--narrow-stat": `${(stat / table) * 100}%`,
  } as CSSProperties;
}

interface ColumnSort {
  key: string;
  direction: "asc" | "desc";
}

function ScoreboardSortHeader({
  label,
  unit,
  sortKey,
  sort,
  align = "center",
  onSort,
}: {
  label: string;
  unit?: string;
  sortKey: string;
  sort: ColumnSort | null;
  align?: "left" | "center";
  onSort: (key: string) => void;
}) {
  const active = sort?.key === sortKey;
  const direction = active ? sort.direction : undefined;

  return (
    <th
      scope="col"
      aria-sort={direction === "asc" ? "ascending" : direction === "desc" ? "descending" : "none"}
    >
      <button
        type="button"
        className={`scoreboard-sort${align === "left" ? " scoreboard-sort-left" : ""}`}
        onClick={() => onSort(sortKey)}
      >
        <span>
          {label}
          {direction ? <span aria-hidden="true">{direction === "asc" ? " ↑" : " ↓"}</span> : null}
        </span>
        {unit ? <small>{unit}</small> : null}
      </button>
    </th>
  );
}

function compareScoreboardPlayers(
  first: MatchScoreboardPlayer,
  second: MatchScoreboardPlayer,
  sort: ColumnSort,
  read: ((player: MatchScoreboardPlayer) => number | null) | undefined,
): number {
  if (sort.key === "player") {
    const byName = first.name.localeCompare(second.name);
    return sort.direction === "asc" ? byName : -byName;
  }

  const firstValue = read?.(first) ?? null;
  const secondValue = read?.(second) ?? null;
  if (firstValue == null && secondValue == null) return first.name.localeCompare(second.name);
  if (firstValue == null) return 1;
  if (secondValue == null) return -1;

  const delta = sort.direction === "asc" ? firstValue - secondValue : secondValue - firstValue;
  return delta === 0 ? first.name.localeCompare(second.name) : delta;
}

/** In-game scoreboard frame, result line, and team stat rows. */
export const Scoreboard = memo(function Scoreboard({
  game,
  onSelectPlayer,
  selectablePlayerIds,
  focusedPlayerId,
  playerPaths,
  showEloChange = false,
}: ScoreboardProps) {
  const [viewIndex, setViewIndex] = useState(0);
  const [sort, setSort] = useState<ColumnSort | null>(null);
  const [direction, setDirection] = useState<"next" | "prev" | null>(null);
  const view = SCOREBOARD_VIEWS[viewIndex] ?? SCOREBOARD_VIEWS[0];
  const columns = useMemo(() => scoreboardColumns(view, false), [view]);
  const hasScoreboard = game.players.some(playerHasScoreboard);
  const loserTeam: RankedTeamId = game.winningTeam === 1 ? 0 : 1;
  const teams = useMemo(
    () =>
      ([0, 1] as const).map((team) => ({
        team,
        players: game.players
          .filter((player) => player.team === team)
          .sort((first, second) => bonusTotal(second) - bonusTotal(first)),
      })),
    [game.players],
  );
  const sortedPlayers = useMemo(() => {
    if (!sort) return null;
    const column = columns.find((entry) => entry?.label === sort.key);
    return [...game.players].sort((first, second) =>
      compareScoreboardPlayers(first, second, sort, column?.read),
    );
  }, [columns, game.players, sort]);

  const tableRef = useFlipList<HTMLTableElement>(
    `${view.id}:${(sortedPlayers ?? []).map((player) => player.id).join(",")}`,
    260,
  );

  // The stat table is replaced on each view, so the frame holds its height meanwhile.
  const { ref: stageRef, hold: holdHeight } = useHeldHeight<HTMLElement>(view.id);

  const showView = useCallback((index: number, dir?: "next" | "prev") => {
    holdHeight();
    setDirection(dir ?? (index > viewIndex ? "next" : "prev"));
    setViewIndex(index);
    setSort(null);
  }, [holdHeight, viewIndex]);

  const stepView = useCallback(
    (delta: number) => {
      showView(
        (viewIndex + delta + SCOREBOARD_VIEWS.length) % SCOREBOARD_VIEWS.length,
        delta > 0 ? "next" : "prev",
      );
    },
    [showView, viewIndex],
  );

  // Horizontal swipe on touch devices steps through the stat views, unless
  // the table itself needs to scroll sideways.
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = useCallback((event: React.TouchEvent<HTMLElement>) => {
    const touch = event.touches[0];
    swipeStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
  }, []);
  const onTouchEnd = useCallback(
    (event: React.TouchEvent<HTMLElement>) => {
      const start = swipeStart.current;
      swipeStart.current = null;
      const touch = event.changedTouches[0];
      if (!start || !touch) return;
      const list = (event.currentTarget as HTMLElement).querySelector(".scoreboard-list");
      if (list && list.scrollWidth > list.clientWidth + 1) return;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      stepView(dx < 0 ? 1 : -1);
    },
    [stepView],
  );

  const toggleSort = useCallback((key: string) => {
    setSort((current) => {
      if (current?.key !== key) {
        return { key, direction: key === "player" ? "asc" : "desc" };
      }
      return { key, direction: current.direction === "asc" ? "desc" : "asc" };
    });
  }, []);

  return (
    <section
      ref={stageRef}
      className={`scoreboard-stage ${scoreboardFont.variable}`}
      aria-label="In-game scoreboard"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="scoreboard-chrome">
        <header className="scoreboard-game-header">
          <h2>
            {RANKED_TEAM_LABELS[game.winningTeam]} won, {game.score[game.winningTeam]}–
            {game.score[loserTeam]}
          </h2>
          <span>{game.mode}</span>
        </header>
        <div className="scoreboard-view-picker">
          <button type="button" aria-label="Previous stat view" onClick={() => stepView(-1)} />
          <select
            aria-label="Stat view"
            value={view.id}
            onChange={(event) => {
              const next = SCOREBOARD_VIEWS.findIndex((entry) => entry.id === event.target.value);
              if (next >= 0) showView(next);
            }}
          >
            {SCOREBOARD_VIEWS.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.title}
              </option>
            ))}
          </select>
          <button type="button" aria-label="Next stat view" onClick={() => stepView(1)} />
        </div>
      </div>
      {hasScoreboard ? (
        <div
          key={view.id}
          className={cn(
            "scoreboard-list",
            direction &&
              "animate-in fade-in duration-200 motion-reduce:animate-none",
            direction === "next" && "slide-in-from-right-4",
            direction === "prev" && "slide-in-from-left-4",
          )}
          tabIndex={0}
          aria-label="Player statistics"
        >
          <table ref={tableRef} style={narrowWidths(columns.filter(Boolean).length)}>
            <caption className="sr-only">
              {game.mapName}, {view.title}
            </caption>
            <colgroup>
              <col className="scoreboard-who" />
              {columns.map((column, index) => (
                <col key={index} className={column ? "scoreboard-stat" : "scoreboard-slot"} />
              ))}
            </colgroup>
            <thead>
              <tr>
                <ScoreboardSortHeader
                  label="Player"
                  unit={showEloChange ? "Elo change" : undefined}
                  sortKey="player"
                  sort={sort}
                  align="left"
                  onSort={toggleSort}
                />
                {columns.map((column, index) =>
                  column ? (
                    <ScoreboardSortHeader
                      key={column.label}
                      label={column.label}
                      unit={view.id === "accuracy" ? undefined : column.unit}
                      sortKey={column.label}
                      sort={sort}
                      onSort={toggleSort}
                    />
                  ) : (
                    <th key={`empty-${index}`} aria-hidden="true" />
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {(sortedPlayers ?? teams.flatMap((team) => team.players)).map((player) => (
                <tr
                  key={player.id}
                  data-flip-id={player.id}
                  data-team={player.team}
                  data-focused={player.id === focusedPlayerId || undefined}
                >
                  <th scope="row">
                    <ScoreboardPlayerName
                      player={player}
                      focused={player.id === focusedPlayerId}
                      href={
                        player.id === focusedPlayerId ? undefined : playerPaths?.[player.id]
                      }
                      showEloChange={showEloChange}
                      onSelectPlayer={
                        selectablePlayerIds?.has(player.id) ? onSelectPlayer : undefined
                      }
                    />
                  </th>
                  {columns.map((column, index) =>
                    column ? (
                      <td key={column.label}>
                        {formatScoreboardValue(column.read(player), column.unit)}
                      </td>
                    ) : (
                      <td key={`empty-${index}`} data-empty="" aria-hidden="true" />
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="scoreboard-empty">No end-game stats for this match.</p>
      )}
    </section>
  );
});

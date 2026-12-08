"use client";

import { memo, useCallback, useMemo, useState } from "react";
import localFont from "next/font/local";

import { RANKED_TEAM_LABELS } from "@/lib/leaderboard-stats";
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
}: ScoreboardProps) {
  const [viewIndex, setViewIndex] = useState(0);
  const [sort, setSort] = useState<ColumnSort | null>(null);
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

  const showView = useCallback((index: number) => {
    setViewIndex(index);
    setSort(null);
  }, []);

  const stepView = useCallback(
    (delta: number) => {
      showView((viewIndex + delta + SCOREBOARD_VIEWS.length) % SCOREBOARD_VIEWS.length);
    },
    [showView, viewIndex],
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
      className={`scoreboard-stage ${scoreboardFont.variable}`}
      aria-label="In-game scoreboard"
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
        <div className="scoreboard-list" tabIndex={0} aria-label="Player statistics">
          <table>
            <caption className="sr-only">
              {game.mapName}, {view.title}
            </caption>
            <colgroup>
              <col className="scoreboard-who" />
              <col />
              <col />
              <col />
              <col />
              <col />
            </colgroup>
            <thead>
              <tr>
                <ScoreboardSortHeader
                  label="Player"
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
                <tr key={player.id} data-team={player.team}>
                  <th scope="row">
                    <ScoreboardPlayerName
                      player={player}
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

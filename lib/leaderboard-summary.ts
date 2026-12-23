import { getLeaderboardHighlights, recentRecords } from "@/lib/leaderboard-stats";
import {
  isAllRoster,
  ladderForRoster,
  ladderHoldingRoster,
  postedLeaderboardRosters,
  standingsForRoster,
  standingsForSeats,
} from "@/lib/roster-size";
import type {
  LeaderboardHighlight,
  LeaderboardPayload,
  LeaderboardPlayer,
  RankedLadderBoard,
  RankedLadderId,
  RecentRecord,
} from "@/types";

/**
 * What /leaderboard's first view works out from match history, computed on the
 * server so the page can leave the history out. It covers the team sizes and
 * the "last 30 days" cards and table; the race filter and player sheets load history.
 */
export interface LeaderboardSummary {
  rosterLabels: string[];
  /** Who is listed at each size that only shows part of its ladder. */
  seated: Record<string, string[]>;
  /** Sizes other than 2v2 whose matches are rated on the 2v2 ladder. */
  duoRated: string[];
  highlights: Record<string, Array<Omit<LeaderboardHighlight, "player"> & { playerId: string }>>;
  /** Each size's last-30-day records, by player id. */
  recent: Record<string, Record<string, RecentRecord>>;
}

export function summarizeLeaderboard(
  payload: LeaderboardPayload,
  now = new Date(),
): LeaderboardSummary {
  const summary: LeaderboardSummary = {
    rosterLabels: postedLeaderboardRosters(payload),
    seated: {},
    duoRated: [],
    highlights: {},
    recent: {},
  };

  for (const roster of summary.rosterLabels) {
    const board = standingsForRoster(payload, roster);
    if (!isAllRoster(roster) && roster !== "2v2") {
      summary.seated[roster] = [...board.players, ...board.unlistedPlayers].map(
        (player) => player.id,
      );
    }
    if (roster !== "2v2" && ladderHoldingRoster(payload, roster) === "2v2") {
      summary.duoRated.push(roster);
    }
    summary.highlights[roster] = getLeaderboardHighlights(
      board.players,
      board.matches,
      "season",
      now,
    ).map(({ player, ...highlight }) => ({ ...highlight, playerId: player.id }));
    summary.recent[roster] = Object.fromEntries(recentRecords(board.matches, now));
  }

  return summary;
}

/** The ladder a size is rated on, from the summary alone. */
export function ladderFromSummary(summary: LeaderboardSummary, roster: string): RankedLadderId {
  return summary.duoRated.includes(roster) ? "2v2" : ladderForRoster(roster);
}

/** The standings for a size, from a payload with no match history. */
export function boardFromSummary(
  payload: LeaderboardPayload,
  roster: string,
  summary: LeaderboardSummary,
): RankedLadderBoard {
  const board = payload.ladders[ladderFromSummary(summary, roster)];
  const seated = summary.seated[roster];
  return seated ? { ...standingsForSeats(board, new Set(seated)), matches: [] } : board;
}

/** The precomputed "last 30 days" cards, or null if this size has none stored. */
export function highlightsFromSummary(
  summary: LeaderboardSummary,
  roster: string,
  players: LeaderboardPlayer[],
): LeaderboardHighlight[] | null {
  const stored = summary.highlights[roster];
  if (!stored) return null;
  const byId = new Map(players.map((player) => [player.id, player]));
  return stored.flatMap(({ playerId, ...highlight }) => {
    const player = byId.get(playerId);
    return player ? [{ ...highlight, player }] : [];
  });
}

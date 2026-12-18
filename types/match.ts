import type {
  RankedLadderId,
  RankedMatchFormat,
  RankedPlayerTotals,
  RankedTeamId,
} from "./leaderboard";
import type { RankedPlayerScoreboard } from "./ranked-scoreboard";

/** One ranked series, best of 1 or best of 3. */
export type MatchFormat = RankedMatchFormat;

export interface MatchScoreboardPlayer {
  id: string;
  name: string;
  team: RankedTeamId;
  /**
   * Elo the player entered this match with.
   * Rank icons use this so the scoreboard shows the tier from that game,
   * not their current leaderboard tier.
   */
  elo: number | null;
  /** Elo change from this match, rounded for display. */
  eloChange: number | null;
  /** False when the export has Elo but no end-game scoreboard. */
  performanceUsed: boolean;
  scoreboard: RankedPlayerScoreboard | null;
  /** Combat totals for this map. Used for per-map peaks. */
  stats: RankedPlayerTotals | null;
  /** Race played on this map, when the export sent one. */
  race: string | null;
}

export interface RankedMatchGame {
  id: string;
  /** 1-based index within a series. Singles are always 1. */
  gameNumber: number;
  /** Monotonic match number from the ranked export, when present. */
  rankedNumber: number;
  finishedAt: string;
  mapId: string;
  mapName: string;
  mapImage: string | null;
  mode: string;
  winningTeam: RankedTeamId;
  /** Rounds won by team 0 (RNA) and team 1 (Lineage). */
  score: [number, number];
  players: MatchScoreboardPlayer[];
}

/** Series-level player used for Elo, aggregate stats, and the slim history row. */
export interface RankedSeriesPlayer {
  id: string;
  name: string;
  team: RankedTeamId;
  eloBefore: number;
  eloAfter: number;
  eloChange: number | null;
  performanceUsed: boolean;
  stats: RankedPlayerTotals | null;
  damagePercent: number | null;
  race: string | null;
}

/**
 * Browse unit for /matches.
 * One completed export row is one series.
 */
export interface RankedMatchSeries {
  id: string;
  format: MatchFormat;
  ladder: RankedLadderId;
  /** Roster label such as 4v4 or 2v2. */
  rosterLabel: string;
  /** Monotonic match number from the ranked export, when present. */
  number: number;
  playedAt: string;
  games: RankedMatchGame[];
  /** Games won by team 0 and team 1. A best of 1 is 1-0 or 0-1. */
  seriesScore: [number, number];
  winner: RankedTeamId | null;
  roster: RankedSeriesPlayer[];
}

export interface RankedMatchesPayload {
  schema: string;
  updatedAt: string;
  series: RankedMatchSeries[];
}

export interface MatchFilters {
  /** Case-insensitive player name search. */
  query: string;
  /** Map id or "all". */
  mapId: string;
  /** Series or match winner, or "all". */
  winner: RankedTeamId | "all";
  /** Inclusive yyyy-mm-dd in Pacific time, or empty. */
  dateFrom: string;
  dateTo: string;
}

export type SortDirection = "asc" | "desc";

export interface ScoreboardSort {
  /** "player" sorts by name; otherwise a scoreboard column id. */
  key: string;
  direction: SortDirection;
}

export interface MatchMapOption {
  id: string;
  name: string;
  image: string | null;
}

/** A game as the match list needs it: the card header and filters, no scoreboard. */
export type RankedMatchGameSummary = Omit<RankedMatchGame, "players">;

/** One row of the match list. The full series loads when its card is opened. */
export interface RankedMatchSeriesSummary
  extends Omit<RankedMatchSeries, "games" | "roster"> {
  games: RankedMatchGameSummary[];
  /** Everyone on any scoreboard in the series, for the player search. */
  playerNames: string[];
}

export interface RankedMatchListPayload
  extends Omit<RankedMatchesPayload, "series"> {
  series: RankedMatchSeriesSummary[];
}

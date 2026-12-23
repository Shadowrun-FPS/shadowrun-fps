export const RANKED_LEADERBOARD_SCHEMA = "shadowrun.ranked.leaderboard.v2";
export const RANKED_MATCHES_SCHEMA = "shadowrun.ranked.matches.v2";

export type RankedLadderId = "team" | "2v2";
export type RankedMatchFormat = "bo1" | "bo3";

export const RANKED_RACES = ["Dwarf", "Elf", "Human", "Troll"] as const;
export type RankedRace = (typeof RANKED_RACES)[number];
export type RaceMapCounts = Record<RankedRace, number>;

export interface RankedPlayerTotals {
  artifactPickups: number;
  artifactScores: number;
  deaths: number;
  friendlyFireTotal: number;
  kills: number;
  resurrects: number;
  scoreboardBonus: number;
  shotsFired: number;
  shotsHit: number;
}

export type LeaderboardRankTier =
  | "obsidian"
  | "diamond"
  | "platinum"
  | "gold"
  | "silver"
  | "bronze";

/** The figures the standings table shows for a limited time range. */
export type RecentRecord = Pick<
  LeaderboardPlayer,
  "wins" | "losses" | "matches" | "statsMatches" | "winRate" | "kd"
>;

export interface LeaderboardPlayer {
  id: string;
  name: string;
  rank: number;
  elo: number;
  wins: number;
  losses: number;
  matches: number;
  statsMatches: number;
  /** Wins / matches, or null when the player has no games. */
  winRate: number | null;
  /** Kills / deaths, or kills when deaths is 0. Null with no combat stats. */
  kd: number | null;
  /** Hits / shots, or null when no shots were recorded. */
  accuracy: number | null;
  avgKills: number | null;
  avgDeaths: number | null;
  avgResurrects: number | null;
  /** Career scoreboard bonus / stats matches (per match). */
  avgBonus: number | null;
  /**
   * Snapshot match bonus / rounds played with stats.
   * Rounds are the sum of map round totals, not a series score.
   */
  avgBonusPerRound: number | null;
  /**
   * Profile picture (https URL) from the ranked export.
   * Undefined while the export sends no avatars, so the UI keeps the tier mark alone.
   * Null once avatars exist but this player has none; the UI draws an initials fallback.
   */
  avatarUrl?: string | null;
  /** Maps played on each race. Zero until the export records race. */
  raceMaps: RaceMapCounts;
  /** Maps whose race was known. Race counts stay hidden at 0. */
  mapsWithKnownRace: number;
  /**
   * Worst single-match friendly-fire money in the snapshot
   * (most negative seating with combat stats).
   */
  peakFriendlyFire: number | null;
  /**
   * Highest Elo observed in the snapshot (match elo before/after),
   * floored at current Elo.
   */
  peakElo: number | null;
  /** Highest single-match kill count in the snapshot (combat stats only). */
  peakKills: number | null;
  /** Highest single-match scoreboard bonus in the snapshot (combat stats only). */
  peakBonus: number | null;
  totals: RankedPlayerTotals;
  tier: LeaderboardRankTier;
}

export type LeaderboardHighlightScope = "season" | "career";

export type LeaderboardHighlightId =
  | "most_improved"
  | "most_games"
  | "peak_kills"
  | "peak_bonus"
  | "peak_elo"
  | "highest_kd"
  | "avg_bonus"
  | "most_resurrects"
  | "best_win_rate";

/** Highlight card shown above the standings list. */
export interface LeaderboardHighlight {
  id: LeaderboardHighlightId;
  label: string;
  /** Primary stat shown on the right, e.g. "+662" or "26 kills". */
  value: string;
  /** Optional secondary line, e.g. season Elo path "1,500 → 2,162". */
  detail?: string;
  player: LeaderboardPlayer;
}

export type RankedTeamId = 0 | 1;

export interface LeaderboardMatchPlayer {
  id: string;
  name: string;
  team: RankedTeamId;
  eloBefore: number;
  eloAfter: number;
  eloChange: number;
  /** False when the snapshot has Elo but no end-game combat card. */
  performanceUsed: boolean;
  stats: RankedPlayerTotals | null;
  /**
   * This match's combat damage share, already in percent points.
   * Null when the scoreboard did not record it.
   */
  damagePercent: number | null;
  /** Race for this series when the export sent one. */
  race: string | null;
  /** Highest kills on a single map in this series. */
  mapPeakKills: number | null;
  /** Highest scoreboard bonus on a single map in this series. */
  mapPeakBonus: number | null;
  /** Most negative friendly-fire total on a single map in this series. */
  mapPeakFriendlyFire: number | null;
}

export interface LeaderboardMatch {
  id: string;
  finishedAt: string;
  /** Display label. A best of 3 joins the map names. */
  map: string;
  /** Individual map names, used by filters. */
  maps: string[];
  mode: string;
  number: number;
  /**
   * Score shown in history. Best-of-1 is the round score.
   * Best-of-3 is games won, such as 2–0.
   */
  score: [number, number];
  /** Round score summed across maps. Close games use this, not `score`. */
  roundScore: [number, number];
  /** Sum of both teams' rounds across maps. */
  rounds: number;
  ladder: RankedLadderId;
  format: RankedMatchFormat;
  /** Roster label such as 4v4 or 2v2. */
  rosterLabel: string;
  winningTeam: RankedTeamId;
  /**
   * True only when the export named team 0 or 1 and that side's score is
   * strictly higher. Tied or undeclared results stay in history, but they
   * are not wins or losses.
   */
  decisive: boolean;
  players: LeaderboardMatchPlayer[];
}

/** Per-race record built from series that named that race. */
export interface RaceBreakdown {
  race: RankedRace;
  /** Side from the player's most recent series of this race. */
  team: RankedTeamId;
  /** Series that recorded this race. */
  maps: number;
  wins: number;
  losses: number;
  /** Wins / decisive series. Null when none of those series had a winner. */
  winRate: number | null;
  kd: number | null;
  accuracy: number | null;
  avgKills: number | null;
  peakKills: number | null;
  avgBonus: number | null;
  peakBonus: number | null;
  /** Scoreboard bonus / rounds, using the same round total as the career stat. */
  avgBonusPerRound: number | null;
  /** Sum of friendly-fire money. Null when the race has no combat card. */
  friendlyFire: number | null;
  peakFriendlyFire: number | null;
  /** Sum of resurrects. Null when the race has no combat card. */
  resurrects: number | null;
  avgResurrects: number | null;
  matches: LeaderboardMatch[];
}

/** One public player, ranked by their record on a single race. */
export interface RaceLeaderboardRow {
  player: LeaderboardPlayer;
  /** Standing by maps, then win rate, then K/D. */
  rank: number;
  maps: number;
  wins: number;
  losses: number;
  winRate: number | null;
  kd: number | null;
  /** Side from the player's newest series of this race. */
  team: RankedTeamId;
}

/** One ladder's public standings and the slim series history that belongs to it. */
export interface RankedLadderBoard {
  /** Public standings only. Excluded players are not listed here. */
  players: LeaderboardPlayer[];
  /**
   * Career profiles kept off the public leaderboard (e.g. intentional exclusions).
   * Used for match scoreboard player sheets and in-match roster tiers.
   */
  unlistedPlayers: LeaderboardPlayer[];
  matches: LeaderboardMatch[];
}

export interface LeaderboardPayload {
  schema: string;
  updatedAt: string;
  ladders: Record<RankedLadderId, RankedLadderBoard>;
}

export type LeaderboardSortKey =
  | "rank"
  | "elo"
  | "wins"
  | "winRate"
  | "kd"
  | "matches"
  | "maps";

export type LeaderboardSortDirection = "asc" | "desc";

export interface LeaderboardSort {
  key: LeaderboardSortKey;
  direction: LeaderboardSortDirection;
}

export interface LeaderboardFilters {
  query: string;
  /** Inclusive minimum career matches. 0 shows placement players. */
  minMatches: number;
  tier: LeaderboardRankTier | "all";
  /** Public race standing. All keeps the career Elo list. */
  race: RankedRace | "all";
}

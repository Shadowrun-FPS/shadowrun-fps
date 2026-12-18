import { parseAvatarUrl } from "@/lib/avatar-url";
import { projectSlimMatches } from "@/lib/ranked-history";
import { emptyLadderBoard } from "@/lib/ranked-ladder";
import { getRankedMatchesRaw, normalizeRankedMatches } from "@/lib/ranked-matches";
import { parseRaceMaps } from "@/lib/ranked-race";
import { assertSafeRankedUrl, fetchRankedJson } from "@/lib/ranked-upstream";
import { cachedQuery } from "@/lib/query-cache";
import { safeLog, sanitizeString } from "@/lib/security";
import { getRankTier } from "@/lib/leaderboard-stats";
import {
  RANKED_LEADERBOARD_SCHEMA,
  type LeaderboardMatch,
  type LeaderboardPayload,
  type LeaderboardPlayer,
  type RankedLadderBoard,
  type RankedLadderId,
  type RankedPlayerTotals,
} from "@/types";

const DEFAULT_LEADERBOARD_URL =
  "https://test-downloads.shadowrunfps.com/ranked/v1/leaderboard.json";
const FETCH_TIMEOUT_MS = 8_000;
const MAX_BODY_BYTES = 1_000_000;
const CACHE_TTL_MS = 60_000;
const RAW_CACHE_KEY = "ranked:leaderboard:v2";
const CACHE_KEY = "leaderboard:public:v18";
const MAX_PLAYERS = 5_000;
const MAX_NAME_LENGTH = 64;
const PLAYER_ID_PATTERN = /^[a-f0-9]{24}$/i;

/**
 * Player ids omitted from public standings.
 * Their career profile still ships in `unlistedPlayers` for match sheets.
 */
const EXCLUDED_PLAYER_IDS = new Set(["dbbe8bde3b43ed17249712a3"]);

const LADDERS: RankedLadderId[] = ["team", "2v2"];

export function isUnlistedLeaderboardPlayer(playerId: string): boolean {
  return EXCLUDED_PLAYER_IDS.has(playerId.toLowerCase());
}

interface RankedSnapshotPlayer {
  /** Export field name for the profile picture; change here if the upstream key differs. */
  avatarUrl?: unknown;
  elo: unknown;
  id: unknown;
  losses: unknown;
  mapsWithKnownRace: unknown;
  matches: unknown;
  name: unknown;
  raceMaps: unknown;
  rank: unknown;
  statsMatches: unknown;
  totals: unknown;
  wins: unknown;
}

interface RankedSnapshot {
  duos: unknown;
  players: unknown;
  schema: unknown;
  updatedAt: unknown;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function asNonNegativeInt(value: unknown, fallback = 0): number {
  if (!isFiniteNumber(value)) return fallback;
  return Math.max(0, Math.trunc(value));
}

function asFiniteNumber(value: unknown, fallback = 0): number {
  return isFiniteNumber(value) ? value : fallback;
}

function ratio(numerator: number, denominator: number): number | null {
  if (denominator <= 0) return null;
  return numerator / denominator;
}

function recordExtreme(
  map: Map<string, number>,
  id: string,
  value: number,
  prefer: "min" | "max",
): void {
  const prior = map.get(id);
  if (prior == null || (prefer === "max" ? value > prior : value < prior)) {
    map.set(id, value);
  }
}

function parseTotals(value: unknown): RankedPlayerTotals {
  const totals =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};

  return {
    artifactPickups: asNonNegativeInt(totals.artifactPickups),
    artifactScores: asNonNegativeInt(totals.artifactScores),
    deaths: asNonNegativeInt(totals.deaths),
    friendlyFireTotal: asFiniteNumber(totals.friendlyFireTotal),
    kills: asNonNegativeInt(totals.kills),
    resurrects: asNonNegativeInt(totals.resurrects),
    scoreboardBonus: asFiniteNumber(totals.scoreboardBonus),
    shotsFired: asNonNegativeInt(totals.shotsFired),
    shotsHit: asNonNegativeInt(totals.shotsHit),
  };
}

function combatKd(totals: RankedPlayerTotals, statsMatches: number): number | null {
  if (statsMatches <= 0) return null;
  if (totals.deaths === 0) return totals.kills > 0 ? totals.kills : null;
  return totals.kills / totals.deaths;
}

function parseLadder(entries: unknown): RankedLadderBoard {
  if (!Array.isArray(entries)) {
    throw new Error("Ranked ladder is missing players.");
  }
  if (entries.length > MAX_PLAYERS) {
    throw new Error("Ranked snapshot exceeds size limits.");
  }

  const players: LeaderboardPlayer[] = [];
  const unlistedPlayers: LeaderboardPlayer[] = [];

  for (const entry of entries as RankedSnapshotPlayer[]) {
    if (!entry || typeof entry !== "object") continue;
    if (typeof entry.id !== "string" || !PLAYER_ID_PATTERN.test(entry.id)) continue;

    const name = sanitizeString(
      typeof entry.name === "string" ? entry.name : "",
      MAX_NAME_LENGTH,
    );
    if (!name) continue;

    const matchesPlayed = asNonNegativeInt(entry.matches);
    if (matchesPlayed < 1) continue;

    const wins = asNonNegativeInt(entry.wins);
    const losses = asNonNegativeInt(entry.losses);
    const statsMatches = asNonNegativeInt(entry.statsMatches);
    const totals = parseTotals(entry.totals);
    const elo = asFiniteNumber(entry.elo);
    const id = entry.id.toLowerCase();
    const player: LeaderboardPlayer = {
      id,
      name,
      rank: asNonNegativeInt(entry.rank, players.length + unlistedPlayers.length + 1),
      elo,
      wins,
      losses,
      matches: matchesPlayed,
      statsMatches,
      winRate: ratio(wins, matchesPlayed),
      kd: combatKd(totals, statsMatches),
      accuracy: ratio(totals.shotsHit, totals.shotsFired),
      avgKills: ratio(totals.kills, statsMatches),
      avgDeaths: ratio(totals.deaths, statsMatches),
      avgResurrects: ratio(totals.resurrects, statsMatches),
      avgBonus: ratio(totals.scoreboardBonus, statsMatches),
      avgBonusPerRound: null,
      peakFriendlyFire: null,
      peakElo: elo,
      peakKills: null,
      peakBonus: null,
      totals,
      tier: getRankTier(elo),
      raceMaps: parseRaceMaps(entry.raceMaps),
      mapsWithKnownRace: asNonNegativeInt(entry.mapsWithKnownRace),
      // Left undefined while the export has no avatars at all (see below).
      ...("avatarUrl" in entry ? { avatarUrl: parseAvatarUrl(entry.avatarUrl) } : {}),
    };

    if (EXCLUDED_PLAYER_IDS.has(id)) unlistedPlayers.push(player);
    else players.push(player);
  }

  // Once any player has an avatar, give everyone a defined value so every row
  // uses the avatar layout (null draws the initials fallback) instead of mixing styles.
  const everyone = [...players, ...unlistedPlayers];
  if (everyone.some((player) => typeof player.avatarUrl === "string")) {
    for (const player of everyone) player.avatarUrl ??= null;
  }

  players.sort((first, second) => first.rank - second.rank || first.name.localeCompare(second.name));
  players.forEach((player, index) => {
    player.rank = index + 1;
  });

  return { players, unlistedPlayers, matches: [] };
}

function applyHistory(board: RankedLadderBoard, matches: LeaderboardMatch[]): void {
  const names = new Map<string, string>();
  for (const player of [...board.players, ...board.unlistedPlayers]) {
    names.set(player.id, player.name);
  }
  for (const match of matches) {
    for (const player of match.players) {
      const name = names.get(player.id);
      if (name) player.name = name;
    }
  }

  const bonusPerRound = new Map<string, { bonus: number; rounds: number }>();
  const peakFriendlyFire = new Map<string, number>();
  const peakElo = new Map<string, number>();
  const peakKills = new Map<string, number>();
  const peakBonus = new Map<string, number>();

  for (const player of [...board.players, ...board.unlistedPlayers]) {
    peakElo.set(player.id, player.elo);
  }

  for (const match of matches) {
    for (const seat of match.players) {
      recordExtreme(peakElo, seat.id, seat.eloBefore, "max");
      recordExtreme(peakElo, seat.id, seat.eloAfter, "max");
      if (seat.mapPeakKills != null) recordExtreme(peakKills, seat.id, seat.mapPeakKills, "max");
      if (seat.mapPeakBonus != null) recordExtreme(peakBonus, seat.id, seat.mapPeakBonus, "max");
      if (seat.mapPeakFriendlyFire != null) {
        recordExtreme(peakFriendlyFire, seat.id, seat.mapPeakFriendlyFire, "min");
      }
      if (seat.stats && match.rounds > 0) {
        const accrued = bonusPerRound.get(seat.id) ?? { bonus: 0, rounds: 0 };
        accrued.bonus += seat.stats.scoreboardBonus;
        accrued.rounds += match.rounds;
        bonusPerRound.set(seat.id, accrued);
      }
    }
  }

  const apply = (player: LeaderboardPlayer) => {
    const accrued = bonusPerRound.get(player.id);
    player.avgBonusPerRound = accrued ? ratio(accrued.bonus, accrued.rounds) : null;
    player.peakFriendlyFire = peakFriendlyFire.get(player.id) ?? null;
    player.peakElo = peakElo.get(player.id) ?? player.elo;
    player.peakKills = peakKills.get(player.id) ?? null;
    player.peakBonus = peakBonus.get(player.id) ?? null;
  };

  board.players.forEach(apply);
  board.unlistedPlayers.forEach(apply);
  board.matches = matches;
}

export function assembleRankedFeeds(boardRaw: unknown, matchesRaw: unknown): LeaderboardPayload {
  if (!boardRaw || typeof boardRaw !== "object") {
    throw new Error("Ranked snapshot is empty.");
  }

  const snapshot = boardRaw as RankedSnapshot;
  if (snapshot.schema !== RANKED_LEADERBOARD_SCHEMA) {
    throw new Error("Ranked snapshot schema is unsupported.");
  }
  if (typeof snapshot.updatedAt !== "string" || !snapshot.updatedAt.trim()) {
    throw new Error("Ranked snapshot is missing updatedAt.");
  }

  const ladders: LeaderboardPayload["ladders"] = {
    team: parseLadder(snapshot.players),
    "2v2": Array.isArray(snapshot.duos) ? parseLadder(snapshot.duos) : emptyLadderBoard(),
  };

  const history = projectSlimMatches(normalizeRankedMatches(matchesRaw).series);
  for (const ladder of LADDERS) {
    applyHistory(
      ladders[ladder],
      history.filter((match) => match.ladder === ladder),
    );
  }

  return {
    schema: RANKED_LEADERBOARD_SCHEMA,
    updatedAt: sanitizeString(snapshot.updatedAt, 40),
    ladders,
  };
}

async function fetchLeaderboardFile(): Promise<unknown> {
  const rawUrl = process.env.RANKED_LEADERBOARD_URL?.trim() || DEFAULT_LEADERBOARD_URL;
  const url = assertSafeRankedUrl(rawUrl, "Ranked leaderboard");
  return fetchRankedJson(url, {
    timeoutMs: FETCH_TIMEOUT_MS,
    maxBytes: MAX_BODY_BYTES,
    label: "Ranked leaderboard",
  });
}

export async function getRankedLeaderboardRaw(): Promise<unknown> {
  return cachedQuery(RAW_CACHE_KEY, fetchLeaderboardFile, CACHE_TTL_MS);
}

async function loadLeaderboard(): Promise<LeaderboardPayload> {
  const [board, matches] = await Promise.all([
    getRankedLeaderboardRaw(),
    getRankedMatchesRaw(),
  ]);
  return assembleRankedFeeds(board, matches);
}

/** Cached public payload for SSR. Returns null when upstream is unavailable. */
export async function getLeaderboard(): Promise<LeaderboardPayload | null> {
  try {
    return await cachedQuery(CACHE_KEY, loadLeaderboard, CACHE_TTL_MS);
  } catch (error) {
    safeLog.error("Failed to load leaderboard:", error);
    return null;
  }
}

/** Same payload as getLeaderboard, but throws for API error handling. */
export async function getLeaderboardOrThrow(): Promise<LeaderboardPayload> {
  return cachedQuery(CACHE_KEY, loadLeaderboard, CACHE_TTL_MS);
}

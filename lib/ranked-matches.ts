import { resolveRankedMap } from "@/lib/match-maps";
import { cachedQuery } from "@/lib/query-cache";
import { readKnownRaces } from "@/lib/ranked-race";
import { assertSafeRankedUrl, fetchRankedJson } from "@/lib/ranked-upstream";
import { safeLog, sanitizeString } from "@/lib/security";
import {
  RANKED_MATCHES_SCHEMA,
  type MatchFormat,
  type MatchScoreboardPlayer,
  type RankedAccuracyStats,
  type RankedArtifactStats,
  type RankedCombatStats,
  type RankedFriendlyFireStats,
  type RankedLadderId,
  type RankedMatchGame,
  type RankedMatchSeries,
  type RankedMatchesPayload,
  type RankedMoneyColumns,
  type RankedPlayerScoreboard,
  type RankedPlayerTotals,
  type RankedRoundEndStats,
  type RankedSeriesPlayer,
  type RankedStatSummary,
  type RankedTeamId,
  type RankedTeamPlayStats,
} from "@/types";

const DEFAULT_MATCHES_URL =
  "https://test-downloads.shadowrunfps.com/ranked/v1/matches.json";
const FETCH_TIMEOUT_MS = 20_000;
const MAX_BODY_BYTES = 8 * 1024 * 1024;
const CACHE_TTL_MS = 60_000;
const RAW_CACHE_KEY = "ranked:matches:v2";
const CACHE_KEY = "matches:public:v5";
const MAX_RAW_MATCHES = 2_000;
const MAX_COMPLETED_MATCHES = 500;
const MAX_MATCH_PLAYERS = 16;
const MAX_NAME_LENGTH = 64;
const PLAYER_ID_PATTERN = /^[a-f0-9]{24}$/i;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function asCount(value: unknown): number | null {
  if (!isFiniteNumber(value)) return null;
  return Math.max(0, Math.trunc(value));
}

function asNumber(value: unknown): number | null {
  return isFiniteNumber(value) ? value : null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function readRequiredCounts(
  source: Record<string, unknown>,
  keys: string[],
): number[] | null {
  const values: number[] = [];
  for (const key of keys) {
    const value = asCount(source[key]);
    if (value == null) return null;
    values.push(value);
  }
  return values;
}

function readRequiredNumbers(
  source: Record<string, unknown>,
  keys: string[],
): number[] | null {
  const values: number[] = [];
  for (const key of keys) {
    const value = asNumber(source[key]);
    if (value == null) return null;
    values.push(value);
  }
  return values;
}

function parseStatSummary(value: unknown): RankedStatSummary | null {
  const source = asRecord(value);
  if (!source) return null;
  const counts = readRequiredCounts(source, ["deaths", "kills", "resurrects"]);
  const money = readRequiredNumbers(source, ["bonus_total", "friendly_fire_total"]);
  if (!counts || !money) return null;
  return {
    deaths: counts[0],
    kills: counts[1],
    resurrects: counts[2],
    bonus_total: money[0],
    friendly_fire_total: money[1],
  };
}

function parseCombat(value: unknown): RankedCombatStats | null {
  const source = asRecord(value);
  if (!source) return null;
  const kills = asCount(source.kills);
  const percents = readRequiredNumbers(source, [
    "body_clear_percent",
    "damage_percent",
  ]);
  const total = asNumber(source.combat_total);
  if (kills == null || !percents || total == null) return null;
  return {
    kills,
    body_clear_percent: percents[0],
    damage_percent: percents[1],
    combat_total: total,
  };
}

function parseAccuracy(value: unknown): RankedAccuracyStats | null {
  const source = asRecord(value);
  if (!source) return null;
  const hitPercent = asNumber(source.hit_percent);
  const shots = readRequiredCounts(source, ["shots_fired", "shots_hit"]);
  if (hitPercent == null || !shots) return null;
  return {
    hit_percent: hitPercent,
    shots_fired: shots[0],
    shots_hit: shots[1],
  };
}

function parseArtifact(value: unknown): RankedArtifactStats | null {
  const source = asRecord(value);
  if (!source) return null;
  const counts = readRequiredCounts(source, ["pickups", "scores"]);
  const total = asNumber(source.artifact_total);
  const carry = asNumber(source.carry_percent);
  if (!counts || total == null || carry == null) return null;
  return {
    pickups: counts[0],
    scores: counts[1],
    artifact_total: total,
    carry_percent: carry,
  };
}

function parseTeamPlay(value: unknown): RankedTeamPlayStats | null {
  const source = asRecord(value);
  if (!source) return null;
  const resurrects = asCount(source.resurrects);
  const healing = asNumber(source.healing_percent);
  const extra = asNumber(source.res_extra_money);
  const total = asNumber(source.team_play_total);
  if (resurrects == null || healing == null || extra == null || total == null) {
    return null;
  }
  return {
    resurrects,
    healing_percent: healing,
    res_extra_money: extra,
    team_play_total: total,
  };
}

function parseFriendlyFire(value: unknown): RankedFriendlyFireStats | null {
  const source = asRecord(value);
  if (!source) return null;
  const penalties = asCount(source.penalties);
  const damage = asNumber(source.damage_percent);
  const total = asNumber(source.friendly_fire_total);
  if (penalties == null || damage == null || total == null) return null;
  return {
    penalties,
    damage_percent: damage,
    friendly_fire_total: total,
  };
}

function parseRoundEnd(value: unknown): RankedRoundEndStats | null {
  const source = asRecord(value);
  if (!source) return null;
  const counts = readRequiredCounts(source, ["major_wins", "minor_wins", "rounds"]);
  const money = readRequiredNumbers(source, ["round_end_total", "upkeep_money"]);
  if (!counts || !money) return null;
  return {
    major_wins: counts[0],
    minor_wins: counts[1],
    rounds: counts[2],
    round_end_total: money[0],
    upkeep_money: money[1],
  };
}

function parseMoneyArray(value: unknown, maxLength: number): number[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, maxLength).map((entry) => asNumber(entry) ?? 0);
}

function parseMoneyColumns(value: unknown): RankedMoneyColumns | null {
  const source = asRecord(value);
  if (!source) return null;
  const columns: RankedMoneyColumns = {
    artifact: parseMoneyArray(source.artifact, 8),
    combat: parseMoneyArray(source.combat, 8),
    friendly_fire: parseMoneyArray(source.friendly_fire, 8),
    round_end: parseMoneyArray(source.round_end, 8),
    team_play: parseMoneyArray(source.team_play, 8),
  };
  const hasAny = Object.values(columns).some((column) => column.length > 0);
  return hasAny ? columns : null;
}

export function parsePlayerScoreboard(value: unknown): RankedPlayerScoreboard | null {
  const source = asRecord(value);
  if (!source) return null;

  const scoreboard: RankedPlayerScoreboard = {
    stat_summary: parseStatSummary(source.stat_summary),
    combat: parseCombat(source.combat),
    accuracy: parseAccuracy(source.accuracy),
    artifact: parseArtifact(source.artifact),
    team_play: parseTeamPlay(source.team_play),
    friendly_fire: parseFriendlyFire(source.friendly_fire),
    round_end: parseRoundEnd(source.round_end),
    moneyColumns: parseMoneyColumns(source.moneyColumns),
  };

  const hasSection = Object.values(scoreboard).some((section) => section != null);
  return hasSection ? scoreboard : null;
}

function asNonNegative(value: unknown): number {
  const count = asCount(value);
  return count ?? 0;
}

function parseTotals(value: unknown): RankedPlayerTotals | null {
  const source = asRecord(value);
  if (!source) return null;
  return {
    artifactPickups: asNonNegative(source.artifactPickups),
    artifactScores: asNonNegative(source.artifactScores),
    deaths: asNonNegative(source.deaths),
    friendlyFireTotal: asNumber(source.friendlyFireTotal) ?? 0,
    kills: asNonNegative(source.kills),
    resurrects: asNonNegative(source.resurrects),
    scoreboardBonus: asNumber(source.scoreboardBonus) ?? 0,
    shotsFired: asNonNegative(source.shotsFired),
    shotsHit: asNonNegative(source.shotsHit),
  };
}

function readDamagePercent(scoreboard: unknown): number | null {
  const combat = asRecord(asRecord(scoreboard)?.combat);
  const value = combat?.damage_percent;
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function pairScore(value: unknown): [number, number] | null {
  if (!Array.isArray(value) || value.length < 2) return null;
  const left = asCount(value[0]);
  const right = asCount(value[1]);
  if (left == null || right == null) return null;
  return [left, right];
}

function teamId(value: unknown): RankedTeamId {
  return value === 1 ? 1 : 0;
}

function declaredTeam(value: unknown): RankedTeamId | null {
  return value === 0 || value === 1 ? value : null;
}

function decisiveWinner(
  declared: RankedTeamId | null,
  score: [number, number],
): RankedTeamId | null {
  if (declared === 0 && score[0] > score[1]) return 0;
  if (declared === 1 && score[1] > score[0]) return 1;
  return null;
}

function readLadder(value: unknown): RankedLadderId {
  return value === "2v2" ? "2v2" : "team";
}

function readFormat(value: unknown, mapCount: number): MatchFormat {
  return value === "bo3" || mapCount > 1 ? "bo3" : "bo1";
}

function rosterLabel(players: Array<{ team: RankedTeamId }>): string {
  let rna = 0;
  let lineage = 0;
  for (const player of players) {
    if (player.team === 1) lineage += 1;
    else rna += 1;
  }
  return `${rna}v${lineage}`;
}

function playerName(value: unknown, fallback: string): string {
  const name = sanitizeString(typeof value === "string" ? value : "", MAX_NAME_LENGTH);
  return name || fallback;
}

interface RawMatchPlayer {
  eloAfter?: unknown;
  eloBefore?: unknown;
  eloChange?: unknown;
  id?: unknown;
  name?: unknown;
  performanceUsed?: unknown;
  race?: unknown;
  racesPlayed?: unknown;
  scoreboard?: unknown;
  stats?: unknown;
  team?: unknown;
}

function usableStats(raw: RawMatchPlayer): RankedPlayerTotals | null {
  if (raw.performanceUsed === false) return null;
  return parseTotals(raw.stats);
}

function buildRosterPlayer(raw: RawMatchPlayer): RankedSeriesPlayer | null {
  if (typeof raw.id !== "string" || !PLAYER_ID_PATTERN.test(raw.id)) return null;
  const id = raw.id.toLowerCase();
  const stats = usableStats(raw);
  const scoreboard = stats ? parsePlayerScoreboard(raw.scoreboard) : null;
  return {
    id,
    name: playerName(raw.name, "Unknown"),
    team: teamId(raw.team),
    eloBefore: asNumber(raw.eloBefore) ?? 0,
    eloAfter: asNumber(raw.eloAfter) ?? 0,
    eloChange: asNumber(raw.eloChange),
    performanceUsed: stats != null && scoreboard != null,
    stats,
    damagePercent: stats ? readDamagePercent(raw.scoreboard) : null,
    race: readKnownRaces(raw.race, raw.racesPlayed),
  };
}

function buildMapPlayer(
  raw: RawMatchPlayer,
  seriesPlayer: RankedSeriesPlayer | undefined,
): MatchScoreboardPlayer | null {
  if (typeof raw.id !== "string" || !PLAYER_ID_PATTERN.test(raw.id)) return null;
  const id = raw.id.toLowerCase();
  const stats = parseTotals(raw.stats);
  const scoreboard = stats ? parsePlayerScoreboard(raw.scoreboard) : null;
  return {
    id,
    name: playerName(raw.name, seriesPlayer?.name ?? "Unknown"),
    team: teamId(raw.team),
    elo: seriesPlayer ? seriesPlayer.eloBefore : null,
    eloChange: seriesPlayer?.eloChange ?? null,
    performanceUsed: scoreboard != null,
    scoreboard,
    stats,
    race: readKnownRaces(raw.race, raw.racesPlayed) ?? seriesPlayer?.race ?? null,
  };
}

function buildSeries(entry: Record<string, unknown>): RankedMatchSeries | null {
  if (entry.status !== "completed") return null;
  if (typeof entry.id !== "string" || !PLAYER_ID_PATTERN.test(entry.id)) return null;
  if (typeof entry.finishedAt !== "string" || !entry.finishedAt.trim()) return null;
  if (!Array.isArray(entry.players) || entry.players.length > MAX_MATCH_PLAYERS) return null;
  if (!Array.isArray(entry.maps) || entry.maps.length === 0) return null;

  const roster: RankedSeriesPlayer[] = [];
  for (const raw of entry.players as RawMatchPlayer[]) {
    if (!raw || typeof raw !== "object") continue;
    const player = buildRosterPlayer(raw);
    if (player) roster.push(player);
  }
  if (roster.length === 0) return null;

  const rosterById = new Map(roster.map((player) => [player.id, player]));
  const games: RankedMatchGame[] = [];
  entry.maps.forEach((rawMap, index) => {
    const mapRecord = asRecord(rawMap);
    if (!mapRecord) return;
    const score = pairScore(mapRecord.score);
    if (!score) return;
    const mapName = sanitizeString(
      typeof mapRecord.map === "string" ? mapRecord.map : "Unknown",
      MAX_NAME_LENGTH,
    );
    const map = resolveRankedMap(mapName || "Unknown");
    const players: MatchScoreboardPlayer[] = [];
    if (Array.isArray(mapRecord.players)) {
      for (const rawPlayer of mapRecord.players as RawMatchPlayer[]) {
        if (!rawPlayer || typeof rawPlayer !== "object") continue;
        const player = buildMapPlayer(rawPlayer, rosterById.get(
          typeof rawPlayer.id === "string" ? rawPlayer.id.toLowerCase() : "",
        ));
        if (player) players.push(player);
      }
    }
    const finishedAt = sanitizeString(
      typeof mapRecord.finishedAt === "string" ? mapRecord.finishedAt : entry.finishedAt as string,
      40,
    );
    games.push({
      id: `${entry.id as string}-${index + 1}`.toLowerCase(),
      gameNumber: index + 1,
      rankedNumber: asCount(entry.number) ?? 0,
      finishedAt,
      mapId: map.id,
      mapName: map.name,
      mapImage: map.image,
      mode: sanitizeString(typeof mapRecord.mode === "string" ? mapRecord.mode : "Ranked", 32),
      winningTeam: declaredTeam(mapRecord.winningTeam) ?? teamId(score[1] > score[0] ? 1 : 0),
      score,
      players,
    });
  });

  if (games.length === 0) return null;

  const format = readFormat(entry.format, games.length);
  const roundScore = games.reduce<[number, number]>(
    (total, game) => [total[0] + game.score[0], total[1] + game.score[1]],
    [0, 0],
  );
  const seriesScore =
    format === "bo3"
      ? (pairScore(entry.score) ?? [0, 0])
      : decisiveWinner(declaredTeam(entry.winningTeam), roundScore) === 1
        ? ([0, 1] as [number, number])
        : decisiveWinner(declaredTeam(entry.winningTeam), roundScore) === 0
          ? ([1, 0] as [number, number])
          : ([0, 0] as [number, number]);
  const winner =
    format === "bo3"
      ? decisiveWinner(declaredTeam(entry.winningTeam), seriesScore)
      : decisiveWinner(declaredTeam(entry.winningTeam), roundScore);

  return {
    id: entry.id.toLowerCase(),
    format,
    ladder: readLadder(entry.ladder),
    rosterLabel: rosterLabel(roster),
    number: asCount(entry.number) ?? 0,
    playedAt: sanitizeString(entry.finishedAt as string, 40),
    games,
    seriesScore,
    winner,
    roster,
  };
}

export function normalizeRankedMatches(raw: unknown): RankedMatchesPayload {
  if (!raw || typeof raw !== "object") {
    throw new Error("Ranked matches are empty.");
  }

  const snapshot = raw as { matches?: unknown; schema?: unknown; updatedAt?: unknown };
  if (snapshot.schema !== RANKED_MATCHES_SCHEMA) {
    throw new Error("Ranked matches schema is unsupported.");
  }
  if (typeof snapshot.updatedAt !== "string" || !snapshot.updatedAt.trim()) {
    throw new Error("Ranked matches are missing updatedAt.");
  }
  if (!Array.isArray(snapshot.matches)) {
    throw new Error("Ranked matches are missing matches.");
  }
  if (snapshot.matches.length > MAX_RAW_MATCHES) {
    throw new Error("Ranked matches exceed size limits.");
  }

  const series: RankedMatchSeries[] = [];
  for (const entry of snapshot.matches) {
    const record = asRecord(entry);
    if (!record) continue;
    const built = buildSeries(record);
    if (built) series.push(built);
  }

  series.sort((first, second) => second.playedAt.localeCompare(first.playedAt));
  const kept = series.slice(0, MAX_COMPLETED_MATCHES);

  return {
    schema: RANKED_MATCHES_SCHEMA,
    updatedAt: sanitizeString(snapshot.updatedAt, 40),
    series: kept,
  };
}

async function fetchMatchesFile(): Promise<unknown> {
  const rawUrl = process.env.RANKED_MATCHES_URL?.trim() || DEFAULT_MATCHES_URL;
  const url = assertSafeRankedUrl(rawUrl, "Ranked matches");
  return fetchRankedJson(url, {
    timeoutMs: FETCH_TIMEOUT_MS,
    maxBytes: MAX_BODY_BYTES,
    label: "Ranked matches",
    dataCache: false,
  });
}

export async function getRankedMatchesRaw(): Promise<unknown> {
  return cachedQuery(RAW_CACHE_KEY, fetchMatchesFile, CACHE_TTL_MS);
}

async function loadRankedMatches(): Promise<RankedMatchesPayload> {
  return normalizeRankedMatches(await getRankedMatchesRaw());
}

/** Cached rich match list for /matches. Returns null when upstream is unavailable. */
export async function getRankedMatches(): Promise<RankedMatchesPayload | null> {
  try {
    return await cachedQuery(CACHE_KEY, loadRankedMatches, CACHE_TTL_MS);
  } catch (error) {
    safeLog.error("Failed to load ranked matches:", error);
    return null;
  }
}

/** Same payload as getRankedMatches, but throws for API error handling. */
export async function getRankedMatchesOrThrow(): Promise<RankedMatchesPayload> {
  return cachedQuery(CACHE_KEY, loadRankedMatches, CACHE_TTL_MS);
}


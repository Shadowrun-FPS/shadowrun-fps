import type {
  LeaderboardFilters,
  LeaderboardHighlight,
  LeaderboardHighlightScope,
  LeaderboardMatch,
  LeaderboardMatchPlayer,
  LeaderboardPlayer,
  LeaderboardRankTier,
  LeaderboardSort,
  LeaderboardSortKey,
  RankedTeamId,
  RecentRecord,
} from "@/types";

export const RANK_TIER_LABELS: Record<LeaderboardRankTier, string> = {
  obsidian: "Obsidian",
  diamond: "Diamond",
  platinum: "Platinum",
  gold: "Gold",
  silver: "Silver",
  bronze: "Bronze",
};

export const RANK_TIER_ORDER: LeaderboardRankTier[] = [
  "obsidian",
  "diamond",
  "platinum",
  "gold",
  "silver",
  "bronze",
];

/** Inclusive Elo floor for each ranked tier. */
export const RANK_TIER_MIN_ELO: Record<LeaderboardRankTier, number> = {
  obsidian: 2300,
  diamond: 1900,
  platinum: 1500,
  gold: 1200,
  silver: 900,
  bronze: 0,
};

export const RANK_TIER_EMBLEM: Record<LeaderboardRankTier, string> = {
  bronze: "/ranked/01_bronze.png",
  silver: "/ranked/02_silver.png",
  gold: "/ranked/03_gold.png",
  platinum: "/ranked/04_platinum.png",
  diamond: "/ranked/05_diamond.png",
  obsidian: "/ranked/06_obsidian.png",
};

export const DEFAULT_LEADERBOARD_FILTERS: LeaderboardFilters = {
  query: "",
  minMatches: 1,
  tier: "all",
  race: "all",
};

export const DEFAULT_LEADERBOARD_SORT: LeaderboardSort = {
  key: "elo",
  direction: "desc",
};

export function getRankTier(elo: number): LeaderboardRankTier {
  if (elo >= RANK_TIER_MIN_ELO.obsidian) return "obsidian";
  if (elo >= RANK_TIER_MIN_ELO.diamond) return "diamond";
  if (elo >= RANK_TIER_MIN_ELO.platinum) return "platinum";
  if (elo >= RANK_TIER_MIN_ELO.gold) return "gold";
  if (elo >= RANK_TIER_MIN_ELO.silver) return "silver";
  return "bronze";
}

export const RANKED_TEAM_LABELS: Record<RankedTeamId, string> = {
  0: "RNA",
  1: "Lineage",
};

export function formatElo(elo: number): string {
  return Math.round(elo).toLocaleString("en-US");
}

export function formatEloChange(change: number): string {
  return change > 0 ? `+${Math.round(change)}` : `${Math.round(change)}`;
}

export function formatBonus(amount: number | null | undefined): string {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return "—";
  const rounded = Math.round(amount);
  const absolute = Math.abs(rounded).toLocaleString("en-US");
  return rounded < 0 ? `-$${absolute}` : `$${absolute}`;
}

export function matchPlayerAccuracy(
  player: LeaderboardMatchPlayer,
): number | null {
  const stats = player.stats;
  if (!stats || stats.shotsFired <= 0) return null;
  return stats.shotsHit / stats.shotsFired;
}

export function sortMatchRoster(
  players: LeaderboardMatchPlayer[],
  focusedPlayerId?: string,
): LeaderboardMatchPlayer[] {
  return [...players].sort((first, second) => {
    if (focusedPlayerId) {
      if (first.id === focusedPlayerId) return -1;
      if (second.id === focusedPlayerId) return 1;
    }

    const firstBonus = first.stats?.scoreboardBonus ?? Number.NEGATIVE_INFINITY;
    const secondBonus =
      second.stats?.scoreboardBonus ?? Number.NEGATIVE_INFINITY;
    if (secondBonus !== firstBonus) return secondBonus - firstBonus;

    const firstKills = first.stats?.kills ?? -1;
    const secondKills = second.stats?.kills ?? -1;
    if (secondKills !== firstKills) return secondKills - firstKills;

    return first.name.localeCompare(second.name);
  });
}

export function getOpposingTeam(team: RankedTeamId): RankedTeamId {
  return team === 1 ? 0 : 1;
}

export function getPlayerTeam(
  match: LeaderboardMatch,
  playerId: string,
): RankedTeamId | null {
  const entry = match.players.find((player) => player.id === playerId);
  return entry ? entry.team : null;
}

/** Player's team rounds first, opponent second. A win reads 6–4, not 4–6. */
export function formatPlayerMatchScore(
  match: LeaderboardMatch,
  playerId: string,
): string {
  const team = getPlayerTeam(match, playerId);
  if (team == null) {
    return `${match.score[0]}–${match.score[1]}`;
  }

  const opponent = getOpposingTeam(team);
  return `${match.score[team]}–${match.score[opponent]}`;
}

function isFiniteNumber(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function perStatsMatch(
  total: number,
  statsMatches: number,
): number | null {
  if (statsMatches <= 0) return null;
  return total / statsMatches;
}

export function formatPercent(rate: number | null | undefined): string {
  if (!isFiniteNumber(rate)) return "—";
  return `${Math.round(rate * 100)}%`;
}

export function formatKd(kd: number | null | undefined): string {
  if (!isFiniteNumber(kd)) return "—";
  return kd.toFixed(2);
}

export function formatStatAverage(value: number | null | undefined): string {
  if (!isFiniteNumber(value)) return "—";
  return value.toFixed(1);
}

export function namesMatch(
  playerName: string,
  sessionName: string | null | undefined,
): boolean {
  if (!sessionName) return false;
  return playerName.trim().toLowerCase() === sessionName.trim().toLowerCase();
}

function numericOrLast(value: number | null): number {
  return value === null ? Number.NEGATIVE_INFINITY : value;
}

function comparePlayers(
  first: LeaderboardPlayer,
  second: LeaderboardPlayer,
  key: LeaderboardSortKey,
): number {
  switch (key) {
    case "rank":
      return first.rank - second.rank;
    case "elo":
      return first.elo - second.elo;
    case "wins":
      return first.wins - second.wins;
    case "matches":
      return first.matches - second.matches;
    case "winRate":
      return numericOrLast(first.winRate) - numericOrLast(second.winRate);
    case "kd":
      return numericOrLast(first.kd) - numericOrLast(second.kd);
    case "maps":
      return 0;
    default:
      return first.rank - second.rank;
  }
}

/** Place of each entry, best first. Equal values share a place (1, 2, 2, 4). */
export function sharedPlaces<T>(
  entries: readonly T[],
  idOf: (entry: T) => string,
  valueOf: (entry: T) => number,
): Map<string, number> {
  const best = [...entries].sort((first, second) => {
    const a = valueOf(first);
    const b = valueOf(second);
    return a === b ? 0 : b > a ? 1 : -1;
  });
  const places = new Map<string, number>();
  let place = 0;
  best.forEach((entry, index) => {
    if (index === 0 || valueOf(entry) !== valueOf(best[index - 1])) place = index + 1;
    places.set(idOf(entry), place);
  });
  return places;
}

/**
 * The number beside each player for the current sort. It does not depend on the
 * sort direction, so #1 is always the best, and Elo keeps the ladder rank.
 */
export function leaderboardPlaces(
  players: readonly LeaderboardPlayer[],
  key: LeaderboardSortKey,
): Map<string, number> {
  if (key === "wins" || key === "matches" || key === "winRate" || key === "kd") {
    const valueOf = (player: LeaderboardPlayer) =>
      key === "wins" || key === "matches" ? player[key] : numericOrLast(player[key]);
    return sharedPlaces(players, (player) => player.id, valueOf);
  }
  return new Map(players.map((player) => [player.id, player.rank]));
}

export function filterLeaderboardPlayers(
  players: LeaderboardPlayer[],
  filters: LeaderboardFilters,
): LeaderboardPlayer[] {
  const query = filters.query.trim().toLowerCase();

  return players.filter((player) => {
    if (player.matches < filters.minMatches) return false;
    if (filters.tier !== "all" && player.tier !== filters.tier) return false;
    if (query && !player.name.toLowerCase().includes(query)) return false;
    return true;
  });
}

export function sortLeaderboardPlayers(
  players: LeaderboardPlayer[],
  sort: LeaderboardSort,
): LeaderboardPlayer[] {
  const directionFactor = sort.direction === "asc" ? 1 : -1;

  return [...players].sort((first, second) => {
    const primary = comparePlayers(first, second, sort.key);
    if (primary !== 0) return primary * directionFactor;
    return first.rank - second.rank;
  });
}

export const LEADERBOARD_SEASON_DAYS = 30;

/**
 * Fewest games to count, so one lucky game cannot top a list. Every highlight
 * card and the table's win % ranking use it, at every team size and time range.
 */
export const MIN_RANKED_GAMES = 5;

interface SeasonForm {
  games: number;
  wins: number;
  losses: number;
  firstElo: number;
  peakKills: number | null;
  peakBonus: number | null;
  statsGames: number;
  kills: number;
  deaths: number;
  bonusTotal: number;
  resurrects: number;
}

function pickHighlightPlayer(
  players: LeaderboardPlayer[],
  read: (player: LeaderboardPlayer) => number | null,
  prefer: "max" | "min",
): LeaderboardPlayer | null {
  let best: LeaderboardPlayer | null = null;
  let bestScore: number | null = null;

  for (const player of players) {
    const score = read(player);
    if (score == null || !Number.isFinite(score)) continue;

    if (
      best == null ||
      bestScore == null ||
      (prefer === "max" ? score > bestScore : score < bestScore) ||
      (score === bestScore && player.elo > best.elo)
    ) {
      best = player;
      bestScore = score;
    }
  }

  return best;
}

function pacificCalendarDay(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function pickDailyRotation<T>(items: readonly T[], dayKey: string): T {
  let hash = 0;
  for (let index = 0; index < dayKey.length; index += 1) {
    hash = (hash * 31 + dayKey.charCodeAt(index)) >>> 0;
  }
  return items[hash % items.length] as T;
}

function pickRotatingHighlight(
  candidates: Array<LeaderboardHighlight | null>,
  now: Date,
): LeaderboardHighlight | null {
  const rotating = candidates.filter(
    (highlight): highlight is LeaderboardHighlight => highlight != null,
  );
  if (rotating.length === 0) return null;
  if (rotating.length === 1) return rotating[0];
  return pickDailyRotation(rotating, pacificCalendarDay(now));
}

function fromSeason(
  player: LeaderboardPlayer | null,
  form: Map<string, SeasonForm>,
  build: (
    player: LeaderboardPlayer,
    season: SeasonForm,
  ) => LeaderboardHighlight | null,
): LeaderboardHighlight | null {
  if (!player) return null;
  const season = form.get(player.id);
  if (!season) return null;
  return build(player, season);
}

function pickWithMinSample(
  players: LeaderboardPlayer[],
  sample: (player: LeaderboardPlayer) => number,
  score: (player: LeaderboardPlayer) => number | null,
): LeaderboardPlayer | null {
  return pickHighlightPlayer(
    players,
    (player) => (sample(player) >= MIN_RANKED_GAMES ? score(player) : null),
    "max",
  );
}

function highlightGames(count: number): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? "game" : "games"}`;
}

function combatRatio(kills: number, deaths: number): number | null {
  if (deaths === 0) return kills > 0 ? kills : null;
  return kills / deaths;
}

/** Matches that finished in the last 30 days. */
export function recentMatches(
  matches: LeaderboardMatch[],
  now = new Date(),
): LeaderboardMatch[] {
  const cutoff = now.getTime() - LEADERBOARD_SEASON_DAYS * 24 * 60 * 60 * 1000;
  return matches.filter((match) => {
    const finishedAt = Date.parse(match.finishedAt);
    return Number.isFinite(finishedAt) && finishedAt >= cutoff;
  });
}

function seasonFormByPlayer(
  matches: LeaderboardMatch[],
): Map<string, SeasonForm> {
  const form = new Map<string, SeasonForm>();
  const ordered = [...matches].sort(
    (first, second) =>
      Date.parse(first.finishedAt) - Date.parse(second.finishedAt),
  );

  for (const match of ordered) {
    for (const seat of match.players) {
      const current = form.get(seat.id);
      if (!current) {
        form.set(seat.id, {
          games: 1,
          wins: match.decisive && seat.team === match.winningTeam ? 1 : 0,
          losses: match.decisive && seat.team !== match.winningTeam ? 1 : 0,
          firstElo: seat.eloBefore,
          peakKills: seat.mapPeakKills ?? seat.stats?.kills ?? null,
          peakBonus: seat.mapPeakBonus ?? seat.stats?.scoreboardBonus ?? null,
          statsGames: seat.stats ? 1 : 0,
          kills: seat.stats?.kills ?? 0,
          deaths: seat.stats?.deaths ?? 0,
          bonusTotal: seat.stats?.scoreboardBonus ?? 0,
          resurrects: seat.stats?.resurrects ?? 0,
        });
        continue;
      }

      current.games += 1;
      if (match.decisive) {
        if (seat.team === match.winningTeam) current.wins += 1;
        else current.losses += 1;
      }
      if (seat.stats) {
        current.statsGames += 1;
        current.kills += seat.stats.kills;
        current.deaths += seat.stats.deaths;
        current.bonusTotal += seat.stats.scoreboardBonus;
        current.resurrects += seat.stats.resurrects;
        const peakKills = seat.mapPeakKills ?? seat.stats.kills;
        const peakBonus = seat.mapPeakBonus ?? seat.stats.scoreboardBonus;
        if (current.peakKills == null || peakKills > current.peakKills) {
          current.peakKills = peakKills;
        }
        if (current.peakBonus == null || peakBonus > current.peakBonus) {
          current.peakBonus = peakBonus;
        }
      }
    }
  }

  return form;
}

/** A player's table figures over the last 30 days, by player id. */
export function recentRecords(
  matches: LeaderboardMatch[],
  now = new Date(),
): Map<string, RecentRecord> {
  const form = seasonFormByPlayer(recentMatches(matches, now));
  return new Map(
    [...form].map(([id, season]) => [
      id,
      {
        wins: season.wins,
        losses: season.losses,
        matches: season.games,
        statsMatches: season.statsGames,
        winRate: season.wins / season.games,
        kd: season.statsGames > 0 ? combatRatio(season.kills, season.deaths) : null,
      },
    ]),
  );
}

/**
 * The players with a record, showing it in place of their career figures and
 * ranked among themselves. `players` must already be in rank order.
 */
export function withRecentRecords(
  players: readonly LeaderboardPlayer[],
  records: ReadonlyMap<string, RecentRecord>,
): LeaderboardPlayer[] {
  return players
    .flatMap((player) => {
      const record = records.get(player.id);
      return record ? [{ ...player, ...record }] : [];
    })
    .map((player, index) => ({ ...player, rank: index + 1 }));
}

function getSeasonHighlights(
  players: LeaderboardPlayer[],
  matches: LeaderboardMatch[],
  now: Date,
): LeaderboardHighlight[] {
  const windowMatches = recentMatches(matches, now);
  const form = seasonFormByPlayer(windowMatches);
  const listed = players.filter(
    (player) => (form.get(player.id)?.games ?? 0) >= MIN_RANKED_GAMES,
  );
  const highlights: LeaderboardHighlight[] = [];

  const mostImproved = pickHighlightPlayer(
    listed,
    (player) => {
      const season = form.get(player.id);
      if (!season) return null;
      return player.elo - season.firstElo;
    },
    "max",
  );
  if (mostImproved) {
    const season = form.get(mostImproved.id);
    const delta = season ? mostImproved.elo - season.firstElo : 0;
    if (season && delta > 0) {
      highlights.push({
        id: "most_improved",
        label: "Most improved",
        value: formatEloChange(delta),
        detail: `${formatElo(season.firstElo)} → ${formatElo(mostImproved.elo)}`,
        player: mostImproved,
      });
    }
  }

  const mostGames = pickHighlightPlayer(
    listed,
    (player) => form.get(player.id)?.games ?? null,
    "max",
  );
  if (mostGames) {
    const games = form.get(mostGames.id)?.games ?? 0;
    if (games > 0) {
      highlights.push({
        id: "most_games",
        label: "Most games played",
        value: highlightGames(games),
        player: mostGames,
      });
    }
  }

  const mostKills = pickHighlightPlayer(
    listed,
    (player) => form.get(player.id)?.peakKills ?? null,
    "max",
  );
  const mostBonus = pickHighlightPlayer(
    listed,
    (player) => form.get(player.id)?.peakBonus ?? null,
    "max",
  );
  const hottestKd = pickWithMinSample(
    listed,
    (player) => form.get(player.id)?.statsGames ?? 0,
    (player) => {
      const season = form.get(player.id);
      return season ? combatRatio(season.kills, season.deaths) : null;
    },
  );
  const avgBonus = pickWithMinSample(
    listed,
    (player) => form.get(player.id)?.statsGames ?? 0,
    (player) => {
      const season = form.get(player.id);
      if (!season || season.statsGames <= 0) return null;
      return season.bonusTotal / season.statsGames;
    },
  );
  const mostRes = pickWithMinSample(
    listed,
    (player) => form.get(player.id)?.statsGames ?? 0,
    (player) => form.get(player.id)?.resurrects ?? null,
  );
  const bestWinRate = pickWithMinSample(
    listed,
    (player) => form.get(player.id)?.games ?? 0,
    (player) => {
      const season = form.get(player.id);
      if (!season || season.games <= 0) return null;
      return season.wins / season.games;
    },
  );

  const third = pickRotatingHighlight(
    [
      fromSeason(mostKills, form, (player, season) =>
        season.peakKills == null
          ? null
          : {
              id: "peak_kills",
              label: "Most kills in a game",
              value: `${season.peakKills.toLocaleString("en-US")} kills`,
              player,
            },
      ),
      fromSeason(mostBonus, form, (player, season) =>
        season.peakBonus == null
          ? null
          : {
              id: "peak_bonus",
              label: "Highest bonus in a game",
              value: formatBonus(season.peakBonus),
              player,
            },
      ),
      fromSeason(hottestKd, form, (player, season) => ({
        id: "highest_kd",
        label: "Hottest K/D",
        value: formatKd(combatRatio(season.kills, season.deaths)),
        detail: highlightGames(season.statsGames),
        player,
      })),
      fromSeason(avgBonus, form, (player, season) => ({
        id: "avg_bonus",
        label: "Highest avg bonus",
        value: formatBonus(season.bonusTotal / season.statsGames),
        detail: highlightGames(season.statsGames),
        player,
      })),
      fromSeason(mostRes, form, (player, season) =>
        season.resurrects <= 0
          ? null
          : {
              id: "most_resurrects",
              label: "Most resurrects",
              value: `${season.resurrects.toLocaleString("en-US")} res`,
              player,
            },
      ),
      fromSeason(bestWinRate, form, (player, season) => ({
        id: "best_win_rate",
        label: "Best win %",
        value: formatPercent(season.wins / season.games),
        detail: highlightGames(season.games),
        player,
      })),
    ],
    now,
  );
  if (third) highlights.push(third);

  return highlights;
}

function getCareerHighlights(
  players: LeaderboardPlayer[],
  now: Date,
): LeaderboardHighlight[] {
  const listed = players.filter((player) => player.matches >= MIN_RANKED_GAMES);
  const highlights: LeaderboardHighlight[] = [];

  const peakElo = pickHighlightPlayer(
    listed,
    (player) => player.peakElo ?? player.elo,
    "max",
  );
  if (peakElo) {
    const peak = peakElo.peakElo ?? peakElo.elo;
    highlights.push({
      id: "peak_elo",
      label: "Peak Elo",
      value: formatElo(peak),
      detail: peak > peakElo.elo ? `Current ${formatElo(peakElo.elo)}` : undefined,
      player: peakElo,
    });
  }

  const mostGames = pickHighlightPlayer(
    listed,
    (player) => player.matches,
    "max",
  );
  if (mostGames != null && mostGames.matches > 0) {
    highlights.push({
      id: "most_games",
      label: "Most games played",
      value: highlightGames(mostGames.matches),
      player: mostGames,
    });
  }

  const mostKills = pickHighlightPlayer(
    listed,
    (player) => player.peakKills,
    "max",
  );
  const mostBonus = pickHighlightPlayer(
    listed,
    (player) => player.peakBonus,
    "max",
  );
  const highestKd = pickWithMinSample(
    listed,
    (player) => player.statsMatches,
    (player) => player.kd,
  );
  const avgBonus = pickWithMinSample(
    listed,
    (player) => player.statsMatches,
    (player) => player.avgBonus,
  );
  const mostRes = pickWithMinSample(
    listed,
    (player) => player.statsMatches,
    (player) => player.totals.resurrects,
  );
  const bestWinRate = pickWithMinSample(
    listed,
    (player) => player.matches,
    (player) => player.winRate,
  );

  const third = pickRotatingHighlight(
    [
      mostKills?.peakKills != null
        ? {
            id: "peak_kills" as const,
            label: "Most kills in a game",
            value: `${mostKills.peakKills.toLocaleString("en-US")} kills`,
            player: mostKills,
          }
        : null,
      mostBonus?.peakBonus != null
        ? {
            id: "peak_bonus" as const,
            label: "Highest bonus in a game",
            value: formatBonus(mostBonus.peakBonus),
            player: mostBonus,
          }
        : null,
      highestKd?.kd != null
        ? {
            id: "highest_kd" as const,
            label: "Highest K/D",
            value: formatKd(highestKd.kd),
            detail: highlightGames(highestKd.statsMatches),
            player: highestKd,
          }
        : null,
      avgBonus?.avgBonus != null
        ? {
            id: "avg_bonus" as const,
            label: "Highest avg bonus",
            value: formatBonus(avgBonus.avgBonus),
            detail: highlightGames(avgBonus.statsMatches),
            player: avgBonus,
          }
        : null,
      mostRes && mostRes.totals.resurrects > 0
        ? {
            id: "most_resurrects" as const,
            label: "Most resurrects",
            value: `${mostRes.totals.resurrects.toLocaleString("en-US")} res`,
            player: mostRes,
          }
        : null,
      bestWinRate?.winRate != null
        ? {
            id: "best_win_rate" as const,
            label: "Best win %",
            value: formatPercent(bestWinRate.winRate),
            detail: highlightGames(bestWinRate.matches),
            player: bestWinRate,
          }
        : null,
    ],
    now,
  );
  if (third) highlights.push(third);

  return highlights;
}

/** Highlights above the standings for season (default) or career scope. */
export function getLeaderboardHighlights(
  players: LeaderboardPlayer[],
  matches: LeaderboardMatch[],
  scope: LeaderboardHighlightScope = "season",
  now = new Date(),
): LeaderboardHighlight[] {
  if (scope === "career") {
    return getCareerHighlights(players, now);
  }
  return getSeasonHighlights(players, matches, now);
}

export function getPlayerMatches(
  matches: LeaderboardMatch[],
  playerId: string,
  limit?: number,
): LeaderboardMatch[] {
  const games = matches
    .filter((match) => match.players.some((player) => player.id === playerId))
    .sort(
      (first, second) =>
        Date.parse(second.finishedAt) - Date.parse(first.finishedAt),
    );

  return limit == null ? games : games.slice(0, limit);
}

export function didPlayerWin(
  match: LeaderboardMatch,
  playerId: string,
): boolean | null {
  const player = match.players.find((entry) => entry.id === playerId);
  if (!player || !match.decisive) return null;
  return player.team === match.winningTeam;
}

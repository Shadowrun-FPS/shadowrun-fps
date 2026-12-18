import { sharedPlaces } from "@/lib/leaderboard-stats";
import { isRankedRace } from "@/lib/ranked-race";
import { RANKED_RACES } from "@/types";
import type {
  LeaderboardMatch,
  LeaderboardMatchPlayer,
  LeaderboardPlayer,
  LeaderboardSort,
  RaceBreakdown,
  RaceLeaderboardRow,
  RaceMapCounts,
  RankedRace,
  RankedTeamId,
} from "@/types";

/** A player's most-played race and the side they last played it on. */
export interface MainRace {
  race: RankedRace;
  team: RankedTeamId;
}

/**
 * Most-played race for a leaderboard row, or null until the export records race.
 * `matches` must already be newest first.
 */
export function mainRaceFor(
  player: LeaderboardPlayer,
  matches: readonly LeaderboardMatch[],
): MainRace | null {
  if (player.mapsWithKnownRace <= 0) return null;
  const race = racesByMaps(player.raceMaps)[0];
  if (!race || player.raceMaps[race] <= 0) return null;
  return { race, team: portraitTeam(matches, player.id, race, player.raceMaps) };
}

/** Local faction headshot. Team 0 is RNA and team 1 is Lineage. */
export function racePortraitSrc(race: RankedRace, team: RankedTeamId): string {
  const side = team === 0 ? "rna" : "lineage";
  return `/races/graphics_race_beauty_${side}_${race.toLowerCase()}.png`;
}

/** Small in-game scoreboard icon. Team 0 is RNA and team 1 is Lineage. */
export function raceIconSrc(race: RankedRace, team: RankedTeamId): string {
  const side = team === 0 ? "rna" : "lineage";
  return `/races/icons/btn_race_${side}_${race.toLowerCase()}.png`;
}

/** Known races named on a series or map seat, in file order. */
export function knownRaces(race: string | null | undefined): RankedRace[] {
  if (!race) return [];
  const found: RankedRace[] = [];
  for (const part of race.split(",")) {
    const canonical = RANKED_RACES.find(
      (name) => name.toLowerCase() === part.trim().toLowerCase(),
    );
    if (!canonical || !isRankedRace(canonical) || found.includes(canonical)) continue;
    found.push(canonical);
  }
  return found;
}

/**
 * Side from the newest series that recorded this race.
 * `matches` must already be newest first.
 */
export function latestRaceTeam(
  matches: readonly LeaderboardMatch[],
  playerId: string,
  race: RankedRace,
): RankedTeamId | null {
  for (const match of matches) {
    const seat = match.players.find((player) => player.id === playerId);
    if (!seat) continue;
    if (knownRaces(seat.race).includes(race)) return seat.team;
  }
  return null;
}

/** Most-played race first. Equal map counts stay in Dwarf, Elf, Human, Troll order. */
export function racesByMaps(counts: RaceMapCounts | null): RankedRace[] {
  const races = [...RANKED_RACES];
  if (!counts) return races;
  return races.sort((left, right) => {
    const delta = counts[right] - counts[left];
    if (delta !== 0) return delta;
    return RANKED_RACES.indexOf(left) - RANKED_RACES.indexOf(right);
  });
}

export interface RaceStanding {
  maps: number;
  wins: number;
  losses: number;
  kd: number | null;
}

/** Win rate from decisive games. Null when the race has no wins or losses yet. */
export function raceWinRate(wins: number, losses: number): number | null {
  const played = wins + losses;
  if (played <= 0) return null;
  return wins / played;
}

/**
 * Race table order.
 * Most maps first. A tied map count uses win rate, then K/D.
 * Anything still tied stays in Dwarf, Elf, Human, Troll order.
 */
export function orderRaces(
  standings: Record<RankedRace, RaceStanding> | null,
): RankedRace[] {
  const races = [...RANKED_RACES];
  if (!standings) return races;
  return races.sort((leftName, rightName) => {
    const left = standings[leftName];
    const right = standings[rightName];
    if (left.maps !== right.maps) return right.maps - left.maps;
    const leftRate = raceWinRate(left.wins, left.losses);
    const rightRate = raceWinRate(right.wins, right.losses);
    if (leftRate !== rightRate) {
      if (leftRate == null) return 1;
      if (rightRate == null) return -1;
      return rightRate - leftRate;
    }
    const leftKd = left.kd ?? Number.NEGATIVE_INFINITY;
    const rightKd = right.kd ?? Number.NEGATIVE_INFINITY;
    if (leftKd !== rightKd) return rightKd - leftKd;
    return RANKED_RACES.indexOf(leftName) - RANKED_RACES.indexOf(rightName);
  });
}

export function raceStandings(
  counts: RaceMapCounts | null,
  breakdowns: readonly Pick<RaceBreakdown, "race" | "wins" | "losses" | "kd">[],
): Record<RankedRace, RaceStanding> | null {
  if (!counts) return null;
  const byRace = new Map(breakdowns.map((row) => [row.race, row]));
  const standings = {} as Record<RankedRace, RaceStanding>;
  for (const race of RANKED_RACES) {
    const row = byRace.get(race);
    standings[race] = {
      maps: counts[race],
      wins: row?.wins ?? 0,
      losses: row?.losses ?? 0,
      kd: row?.kd ?? null,
    };
  }
  return standings;
}

/**
 * Portrait side for a race cell.
 * A race they have played uses that series. The others use the side of their most-played race.
 */
export function portraitTeam(
  matches: readonly LeaderboardMatch[],
  playerId: string,
  race: RankedRace,
  counts: RaceMapCounts | null,
): RankedTeamId {
  const played = latestRaceTeam(matches, playerId, race);
  if (played != null) return played;
  for (const candidate of racesByMaps(counts)) {
    const team = latestRaceTeam(matches, playerId, candidate);
    if (team != null) return team;
  }
  for (const match of matches) {
    const seat = match.players.find((player) => player.id === playerId);
    if (seat) return seat.team;
  }
  return 0;
}

function seriesKd(kills: number, deaths: number, samples: number): number | null {
  if (samples <= 0) return null;
  if (deaths === 0) return kills > 0 ? kills : null;
  return kills / deaths;
}

function perSample(total: number, samples: number): number | null {
  if (samples <= 0) return null;
  return total / samples;
}

function raisePeak(current: number | null, value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return current;
  if (current == null || value > current) return value;
  return current;
}

function lowerPeak(current: number | null, value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return current;
  if (current == null || value < current) return value;
  return current;
}

interface RaceBucket {
  team: RankedTeamId;
  maps: number;
  wins: number;
  losses: number;
  kills: number;
  deaths: number;
  shotsFired: number;
  shotsHit: number;
  bonus: number;
  friendlyFire: number;
  resurrects: number;
  samples: number;
  rounds: number;
  peakKills: number | null;
  peakBonus: number | null;
  peakFriendlyFire: number | null;
  matches: LeaderboardMatch[];
}

function emptyBucket(team: RankedTeamId): RaceBucket {
  return {
    team,
    maps: 0,
    wins: 0,
    losses: 0,
    kills: 0,
    deaths: 0,
    shotsFired: 0,
    shotsHit: 0,
    bonus: 0,
    friendlyFire: 0,
    resurrects: 0,
    samples: 0,
    rounds: 0,
    peakKills: null,
    peakBonus: null,
    peakFriendlyFire: null,
    matches: [],
  };
}

function addRaceSeries(
  bucket: RaceBucket,
  match: LeaderboardMatch,
  seat: LeaderboardMatchPlayer,
): void {
  bucket.maps += 1;
  if (match.decisive) {
    if (seat.team === match.winningTeam) bucket.wins += 1;
    else bucket.losses += 1;
  }
  const stats = seat.stats;
  if (!stats) return;
  bucket.kills += stats.kills;
  bucket.deaths += stats.deaths;
  bucket.shotsFired += stats.shotsFired;
  bucket.shotsHit += stats.shotsHit;
  bucket.bonus += stats.scoreboardBonus;
  bucket.friendlyFire += stats.friendlyFireTotal;
  bucket.resurrects += stats.resurrects;
  bucket.samples += 1;
  if (match.rounds > 0) bucket.rounds += match.rounds;
  bucket.peakKills = raisePeak(bucket.peakKills, seat.mapPeakKills ?? stats.kills);
  bucket.peakBonus = raisePeak(bucket.peakBonus, seat.mapPeakBonus ?? stats.scoreboardBonus);
  bucket.peakFriendlyFire = lowerPeak(
    bucket.peakFriendlyFire,
    seat.mapPeakFriendlyFire ?? stats.friendlyFireTotal,
  );
}

function breakdownFromBucket(race: RankedRace, bucket: RaceBucket): RaceBreakdown {
  return {
    race,
    team: bucket.team,
    maps: bucket.maps,
    wins: bucket.wins,
    losses: bucket.losses,
    winRate: raceWinRate(bucket.wins, bucket.losses),
    kd: seriesKd(bucket.kills, bucket.deaths, bucket.samples),
    accuracy: bucket.shotsFired > 0 ? bucket.shotsHit / bucket.shotsFired : null,
    avgKills: perSample(bucket.kills, bucket.samples),
    peakKills: bucket.peakKills,
    avgBonus: perSample(bucket.bonus, bucket.samples),
    peakBonus: bucket.peakBonus,
    avgBonusPerRound: bucket.rounds > 0 ? bucket.bonus / bucket.rounds : null,
    friendlyFire: bucket.samples > 0 ? bucket.friendlyFire : null,
    peakFriendlyFire: bucket.peakFriendlyFire,
    resurrects: bucket.samples > 0 ? bucket.resurrects : null,
    avgResurrects: perSample(bucket.resurrects, bucket.samples),
    matches: bucket.matches,
  };
}

/**
 * W/L, combat, and money for each race that appears on at least one series.
 * `matches` must already be newest first.
 */
export function raceBreakdowns(
  matches: readonly LeaderboardMatch[],
  playerId: string,
): RaceBreakdown[] {
  const buckets = new Map<RankedRace, RaceBucket>();

  for (const match of matches) {
    const seat = match.players.find((player) => player.id === playerId);
    if (!seat) continue;
    for (const race of knownRaces(seat.race)) {
      const current = buckets.get(race) ?? emptyBucket(seat.team);
      addRaceSeries(current, match, seat);
      current.matches.push(match);
      buckets.set(race, current);
    }
  }

  return RANKED_RACES.flatMap((race) => {
    const bucket = buckets.get(race);
    return bucket ? [breakdownFromBucket(race, bucket)] : [];
  });
}

/**
 * Public players who have at least one series of this race, in the current match list.
 * Rank is maps, then win rate, then K/D. `matches` must already be newest first.
 */
export function rankPlayersByRace(
  players: readonly LeaderboardPlayer[],
  matches: readonly LeaderboardMatch[],
  race: RankedRace,
): RaceLeaderboardRow[] {
  const allowed = new Map(players.map((player) => [player.id, player]));
  const buckets = new Map<string, RaceBucket>();

  for (const match of matches) {
    for (const seat of match.players) {
      if (!allowed.has(seat.id) || !knownRaces(seat.race).includes(race)) continue;
      const current = buckets.get(seat.id) ?? emptyBucket(seat.team);
      addRaceSeries(current, match, seat);
      buckets.set(seat.id, current);
    }
  }

  const rows: RaceLeaderboardRow[] = [];
  for (const [playerId, bucket] of buckets) {
    const player = allowed.get(playerId);
    if (!player || bucket.maps <= 0) continue;
    const record = breakdownFromBucket(race, bucket);
    rows.push({
      player,
      rank: 0,
      maps: record.maps,
      wins: record.wins,
      losses: record.losses,
      winRate: record.winRate,
      kd: record.kd,
      team: record.team,
    });
  }

  rows.sort((left, right) => {
    if (left.maps !== right.maps) return right.maps - left.maps;
    const leftRate = left.winRate ?? -1;
    const rightRate = right.winRate ?? -1;
    if (leftRate !== rightRate) return rightRate - leftRate;
    const leftKd = left.kd ?? Number.NEGATIVE_INFINITY;
    const rightKd = right.kd ?? Number.NEGATIVE_INFINITY;
    if (leftKd !== rightKd) return rightKd - leftKd;
    return left.player.name.localeCompare(right.player.name);
  });

  return rows.map((row, index) => ({ ...row, rank: index + 1 }));
}

export interface PlayerRaceBoard {
  race: RankedRace;
  byPlayer: Map<string, RaceBreakdown>;
}

/**
 * Races at least one of these players recorded in `matches`.
 * Most combined maps first. Equal counts stay in Dwarf, Elf, Human, Troll order.
 */
export function raceBoardsForPlayers(
  matches: readonly LeaderboardMatch[],
  playerIds: readonly string[],
): PlayerRaceBoard[] {
  const newest = [...matches].sort((left, right) => right.finishedAt.localeCompare(left.finishedAt));
  const breakdowns = playerIds.map((playerId) => ({
    playerId,
    rows: raceBreakdowns(newest, playerId),
  }));
  const played = RANKED_RACES.filter((race) =>
    breakdowns.some((player) => player.rows.some((row) => row.race === race && row.maps > 0)),
  );
  played.sort((left, right) => {
    const maps = (race: RankedRace) =>
      breakdowns.reduce(
        (total, player) => total + (player.rows.find((row) => row.race === race)?.maps ?? 0),
        0,
      );
    const delta = maps(right) - maps(left);
    if (delta !== 0) return delta;
    return RANKED_RACES.indexOf(left) - RANKED_RACES.indexOf(right);
  });

  return played.map((race) => ({
    race,
    byPlayer: new Map(
      breakdowns.flatMap((player) => {
        const row = player.rows.find((entry) => entry.race === race && entry.maps > 0);
        return row ? [[player.playerId, row] as const] : [];
      }),
    ),
  }));
}

const RACE_SORT_KEYS = new Set<LeaderboardSort["key"]>([
  "rank",
  "maps",
  "wins",
  "winRate",
  "kd",
]);

function compareRaceRows(
  first: RaceLeaderboardRow,
  second: RaceLeaderboardRow,
  key: LeaderboardSort["key"],
): number {
  switch (key) {
    case "maps":
      return first.maps - second.maps;
    case "wins":
      return first.wins - second.wins;
    case "winRate":
      return (first.winRate ?? Number.NEGATIVE_INFINITY) - (second.winRate ?? Number.NEGATIVE_INFINITY);
    case "kd":
      return (first.kd ?? Number.NEGATIVE_INFINITY) - (second.kd ?? Number.NEGATIVE_INFINITY);
    default:
      return first.rank - second.rank;
  }
}

/** The number beside each player in a race standing, for the current sort. */
export function racePlaces(
  rows: readonly RaceLeaderboardRow[],
  key: LeaderboardSort["key"],
): Map<string, number> {
  if (key === "wins" || key === "winRate" || key === "kd") {
    return sharedPlaces(
      rows,
      (row) => row.player.id,
      (row) => row[key] ?? Number.NEGATIVE_INFINITY,
    );
  }
  return new Map(rows.map((row) => [row.player.id, row.rank]));
}

/** Column sort for a race standing. Ties keep the maps, win rate, K/D rank. */
export function sortRaceLeaderboard(
  rows: readonly RaceLeaderboardRow[],
  sort: LeaderboardSort,
): RaceLeaderboardRow[] {
  const key = RACE_SORT_KEYS.has(sort.key) ? sort.key : "rank";
  const direction = sort.direction === "asc" ? 1 : -1;
  return [...rows].sort((first, second) => {
    const delta = compareRaceRows(first, second, key);
    if (delta !== 0) return delta * direction;
    return first.rank - second.rank;
  });
}

import { emptyRaceMaps, isRankedRace } from "@/lib/ranked-race";
import { RANKED_RACES } from "@/types";
import type {
  LeaderboardMatch,
  LeaderboardPayload,
  LeaderboardPlayer,
  RaceMapCounts,
  RankedLadderBoard,
} from "@/types";

export function findLadderProfile(
  board: RankedLadderBoard,
  playerId: string,
): LeaderboardPlayer | null {
  return (
    board.players.find((player) => player.id === playerId) ??
    board.unlistedPlayers.find((player) => player.id === playerId) ??
    null
  );
}

/** Team and duo series, unfiltered by the page's size tab. */
export function sheetHistoryMatches(history: LeaderboardPayload): LeaderboardMatch[] {
  return [...history.ladders.team.matches, ...history.ladders["2v2"].matches];
}

/**
 * Race counts across team and 2v2.
 * Career map totals win when the export has them. Otherwise series races are counted.
 * Null until either source has a known race.
 */
export function combinedRaceCounts(
  matches: readonly LeaderboardMatch[],
  playerId: string,
  profiles: readonly LeaderboardPlayer[],
): RaceMapCounts | null {
  const career = emptyRaceMaps();
  let careerKnown = 0;
  for (const profile of profiles) {
    if (profile.mapsWithKnownRace <= 0) continue;
    careerKnown += profile.mapsWithKnownRace;
    for (const race of RANKED_RACES) career[race] += profile.raceMaps[race];
  }
  if (careerKnown > 0) return career;
  return sheetRaceCounts(matches, playerId);
}

/**
 * Series counts for Dwarf, Elf, Human, and Troll.
 * Null until at least one series recorded a known race.
 */
export function sheetRaceCounts(
  matches: readonly LeaderboardMatch[],
  playerId: string,
): RaceMapCounts | null {
  const counts = emptyRaceMaps();
  let known = 0;
  for (const match of matches) {
    const seat = match.players.find((player) => player.id === playerId);
    const race = seat?.race;
    if (!race) continue;
    for (const part of race.split(",")) {
      const canonical = (Object.keys(counts) as Array<keyof RaceMapCounts>).find(
        (name) => name.toLowerCase() === part.trim().toLowerCase(),
      );
      if (!canonical || !isRankedRace(canonical)) continue;
      counts[canonical] += 1;
      known += 1;
    }
  }
  return known > 0 ? counts : null;
}

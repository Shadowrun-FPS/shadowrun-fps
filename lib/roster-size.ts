import type {
  LeaderboardPayload,
  LeaderboardPlayer,
  RankedLadderBoard,
  RankedLadderId,
} from "@/types";

export const DEFAULT_ROSTER_LABEL = "4v4";
/** Every recorded meeting across posted sizes, including 2v2 and team formats. */
export const ALL_ROSTER_LABEL = "All";

export function isAllRoster(label: string | null | undefined): boolean {
  return label === ALL_ROSTER_LABEL;
}

function rosterSortKey(label: string): [number, number, string] {
  const match = /^(\d+)v(\d+)$/i.exec(label.trim());
  if (!match) return [Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, label];
  const left = Number(match[1]);
  const right = Number(match[2]);
  return [Math.max(left, right), Math.min(left, right), label];
}

export function compareRosterLabels(left: string, right: string): number {
  if (left === ALL_ROSTER_LABEL) return right === ALL_ROSTER_LABEL ? 0 : -1;
  if (right === ALL_ROSTER_LABEL) return 1;
  const leftKey = rosterSortKey(left);
  const rightKey = rosterSortKey(right);
  if (leftKey[0] !== rightKey[0]) return leftKey[0] - rightKey[0];
  if (leftKey[1] !== rightKey[1]) return leftKey[1] - rightKey[1];
  return leftKey[2].localeCompare(rightKey[2]);
}

/** Roster labels that have at least one completed series, smallest side first. */
export function postedRosterLabels(seriesList: readonly { rosterLabel: string }[]): string[] {
  return [
    ...new Set(seriesList.map((series) => series.rosterLabel).filter((label) => label.length > 0)),
  ].sort(compareRosterLabels);
}

/**
 * Posted sizes plus All when more than one size is posted.
 * All is the union of every size tab, including 2v2.
 */
export function withAllRosterLabel(labels: readonly string[]): string[] {
  const sizes = [...labels].filter((label) => label !== ALL_ROSTER_LABEL).sort(compareRosterLabels);
  return sizes.length > 1 ? [ALL_ROSTER_LABEL, ...sizes] : sizes;
}

/** 2v2 is its own Elo ladder. All uses the team board for standings and merges both ladders' matches. */
export function ladderForRoster(label: string): RankedLadderId {
  return label === "2v2" ? "2v2" : "team";
}

/**
 * Explicit `roster` wins. A focused match opens its own size. An old
 * `ladder=2v2` link still opens 2v2. Otherwise the page default, then 4v4,
 * then the first posted size.
 */
export function resolveRosterLabel(
  available: readonly string[],
  requested: string | null,
  options?: { focusLabel?: string | null; ladder?: string | null; defaultLabel?: string },
): string | null {
  if (available.length === 0) return null;
  if (requested && available.includes(requested)) return requested;
  const focusLabel = options?.focusLabel;
  if (!requested && focusLabel && available.includes(focusLabel)) return focusLabel;
  if (!requested && options?.ladder === "2v2" && available.includes("2v2")) return "2v2";
  const preferred = options?.defaultLabel;
  if (preferred && available.includes(preferred)) return preferred;
  if (available.includes(DEFAULT_ROSTER_LABEL)) return DEFAULT_ROSTER_LABEL;
  return available[0] ?? null;
}

/** Sizes that appear in either ladder's recorded matches, with All first when team games exist. */
export function postedLeaderboardRosters(payload: LeaderboardPayload): string[] {
  return withAllRosterLabel(
    postedRosterLabels([
      ...payload.ladders.team.matches,
      ...payload.ladders["2v2"].matches,
    ]),
  );
}

/** True when this series belongs under the selected size control. */
export function seriesMatchesRoster(
  series: { ladder: RankedLadderId; rosterLabel: string },
  roster: string,
): boolean {
  if (isAllRoster(roster)) return true;
  return series.rosterLabel === roster;
}

/**
 * The ladder a size's matches are rated on. Larger sizes are normally team
 * matches, but a size filed only under the 2v2 ladder (as 3v3 has been) reads
 * from there, or its tab would list nobody.
 */
export function ladderHoldingRoster(
  payload: LeaderboardPayload,
  roster: string,
): RankedLadderId {
  if (isAllRoster(roster)) return "team";
  if (roster === "2v2") return "2v2";
  const recorded = (ladder: RankedLadderId) =>
    payload.ladders[ladder].matches.some((match) => match.rosterLabel === roster);
  return !recorded("team") && recorded("2v2") ? "2v2" : "team";
}

/**
 * 2v2 is its own Elo ladder, so the full duo board stays.
 * All keeps the team standings list and merges every recorded meeting from
 * both ladders (2v2 plus every team size).
 * Other sizes list the players with a recorded match at that size, ordered by
 * the Elo of the ladder those matches are rated on.
 */
export function standingsForRoster(
  payload: LeaderboardPayload,
  roster: string,
): RankedLadderBoard {
  const board = payload.ladders[ladderHoldingRoster(payload, roster)];
  if (roster === "2v2") return board;
  if (isAllRoster(roster)) {
    return {
      players: board.players,
      unlistedPlayers: board.unlistedPlayers,
      matches: [...payload.ladders.team.matches, ...payload.ladders["2v2"].matches],
    };
  }

  const matches = board.matches.filter((match) => match.rosterLabel === roster);
  const played = new Set(matches.flatMap((match) => match.players.map((player) => player.id)));
  return { ...standingsForSeats(board, played), matches };
}

/** A ladder's players cut to those in `played`, ranked among themselves. */
export function standingsForSeats(
  board: RankedLadderBoard,
  played: ReadonlySet<string>,
): Pick<RankedLadderBoard, "players" | "unlistedPlayers"> {
  const rankAmong = (players: LeaderboardPlayer[]): LeaderboardPlayer[] =>
    players
      .filter((player) => played.has(player.id))
      .sort((first, second) => first.rank - second.rank || first.name.localeCompare(second.name))
      .map((player, index) => ({ ...player, rank: index + 1 }));

  return {
    players: rankAmong(board.players),
    unlistedPlayers: rankAmong(board.unlistedPlayers),
  };
}

/** Same payload with one ladder limited to the recorded matches for that size. */
export function payloadForRoster(
  payload: LeaderboardPayload,
  roster: string,
): LeaderboardPayload {
  const ladder = ladderForRoster(roster);
  return {
    ...payload,
    ladders: {
      ...payload.ladders,
      [ladder]: standingsForRoster(payload, roster),
    },
  };
}

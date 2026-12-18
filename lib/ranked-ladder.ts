import type {
  LeaderboardPayload,
  LeaderboardPlayer,
  RankedLadderBoard,
  RankedLadderId,
} from "@/types";

export function parseRankedLadder(value: string | null | undefined): RankedLadderId {
  return value === "2v2" ? "2v2" : "team";
}

export function emptyLadderBoard(): RankedLadderBoard {
  return { players: [], unlistedPlayers: [], matches: [] };
}

export function ladderBoard(
  payload: LeaderboardPayload,
  ladder: RankedLadderId,
): RankedLadderBoard {
  return payload.ladders[ladder];
}

export function ladderRoster(
  payload: LeaderboardPayload,
  ladder: RankedLadderId,
): LeaderboardPlayer[] {
  const board = ladderBoard(payload, ladder);
  return [...board.players, ...board.unlistedPlayers];
}

export function ladderLabel(ladder: RankedLadderId): string {
  // Named for the sizes each one rates: 3v3 counts toward the smaller ladder.
  return ladder === "2v2" ? "2v2/3v3" : "4v4+";
}

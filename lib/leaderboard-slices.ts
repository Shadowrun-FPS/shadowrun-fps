import type { LeaderboardPayload, RankedLadderBoard } from "@/types";

/*
 * The full payload is mostly match history, and whatever a page passes to the
 * browser is written into its cached HTML. These cut it to what a page shows.
 */

function eachLadder(
  payload: LeaderboardPayload,
  slice: (board: RankedLadderBoard) => RankedLadderBoard,
): LeaderboardPayload {
  return {
    ...payload,
    ladders: {
      team: slice(payload.ladders.team),
      "2v2": slice(payload.ladders["2v2"]),
    },
  };
}

/** Standings and players, no match history. Load `/api/leaderboard` when history is needed. */
export function withoutMatchHistory(payload: LeaderboardPayload): LeaderboardPayload {
  return eachLadder(payload, (board) => ({ ...board, matches: [] }));
}

/**
 * One player's matches, plus everyone who appears in them so a match sheet
 * can still name each seat. Ranks are stored on each entry, so they do not change.
 */
export function payloadForPlayer(
  payload: LeaderboardPayload,
  playerId: string,
): LeaderboardPayload {
  return eachLadder(payload, (board) => {
    const matches = board.matches.filter((match) =>
      match.players.some((seat) => seat.id === playerId),
    );
    const needed = new Set([
      playerId,
      ...matches.flatMap((match) => match.players.map((seat) => seat.id)),
    ]);
    return {
      players: board.players.filter((player) => needed.has(player.id)),
      unlistedPlayers: board.unlistedPlayers.filter((player) => needed.has(player.id)),
      matches,
    };
  });
}

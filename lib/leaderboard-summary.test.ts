import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { withoutMatchHistory } from "@/lib/leaderboard-slices";
import { boardFromSummary, summarizeLeaderboard } from "@/lib/leaderboard-summary";
import { standingsForRoster } from "@/lib/roster-size";
import type { LeaderboardPayload } from "@/types";

const person = (id: string, rank: number) => ({ id, rank, name: id, matches: 0, totals: {} });
const game = (rosterLabel: string, seats: string[]) => ({
  id: seats.join("-"),
  rosterLabel,
  finishedAt: "2026-12-01T00:00:00.000Z",
  players: seats.map((id) => ({ id })),
});

const payload = {
  updatedAt: "2026-12-17T00:00:00.000Z",
  ladders: {
    team: {
      players: [person("ann", 1), person("bo", 2), person("cy", 3)],
      unlistedPlayers: [],
      matches: [game("4v4", ["bo", "cy"]), game("3v3", ["ann"])],
    },
    "2v2": { players: [], unlistedPlayers: [], matches: [] },
  },
} as unknown as LeaderboardPayload;

describe("a size filed under the 2v2 ladder", () => {
  const duoFiled = {
    ...payload,
    ladders: {
      team: { ...payload.ladders.team, matches: [game("4v4", ["bo", "cy"])] },
      "2v2": {
        players: [person("dee", 1), person("ann", 2)],
        unlistedPlayers: [],
        matches: [game("3v3", ["ann"])],
      },
    },
  } as unknown as LeaderboardPayload;

  it("lists that ladder's players and ratings", () => {
    const summary = summarizeLeaderboard(duoFiled);
    const listed = boardFromSummary(withoutMatchHistory(duoFiled), "3v3", summary).players;

    assert.deepEqual(summary.duoRated, ["3v3"]);
    assert.deepEqual(listed.map(({ id, rank }) => [id, rank]), [["ann", 1]]);
    assert.deepEqual(listed, standingsForRoster(duoFiled, "3v3").players);
  });
});

describe("boardFromSummary", () => {
  it("lists and ranks each size as the full history would", () => {
    const summary = summarizeLeaderboard(payload);
    const slim = withoutMatchHistory(payload);

    assert.deepEqual(summary.rosterLabels, ["All", "3v3", "4v4"]);
    for (const roster of summary.rosterLabels) {
      assert.deepEqual(
        boardFromSummary(slim, roster, summary).players,
        standingsForRoster(payload, roster).players,
        roster,
      );
    }
    assert.deepEqual(
      boardFromSummary(slim, "4v4", summary).players.map(({ id, rank }) => [id, rank]),
      [["bo", 1], ["cy", 2]],
    );
  });
});

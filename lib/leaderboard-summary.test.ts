import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { withoutMatchHistory } from "@/lib/leaderboard-slices";
import { recentRecords, withRecentRecords } from "@/lib/leaderboard-stats";
import { boardFromSummary, summarizeLeaderboard } from "@/lib/leaderboard-summary";
import { standingsForRoster } from "@/lib/roster-size";
import type { LeaderboardMatch, LeaderboardPayload, LeaderboardPlayer } from "@/types";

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

describe("last 30 days", () => {
  const now = new Date("2026-12-19T00:00:00.000Z");
  const series = (finishedAt: string, winningTeam: number) =>
    ({
      finishedAt,
      decisive: true,
      winningTeam,
      players: [
        { id: "ann", team: 0 },
        { id: "bo", team: 1 },
      ],
    }) as unknown as LeaderboardMatch;
  const history = [
    series("2026-12-10T00:00:00.000Z", 0),
    series("2026-12-11T00:00:00.000Z", 0),
    series("2026-12-12T00:00:00.000Z", 1),
    series("2026-10-01T00:00:00.000Z", 1),
  ];

  it("counts only the matches inside the window", () => {
    const ann = recentRecords(history, now).get("ann");

    assert.deepEqual([ann?.wins, ann?.losses, ann?.matches], [2, 1, 3]);
    assert.equal(ann?.winRate, 2 / 3);
  });

  it("lists only who played, ranked among themselves", () => {
    const players = ["cy", "bo", "ann"].map(
      (id, index) => ({ id, rank: index + 1, wins: 9 }) as unknown as LeaderboardPlayer,
    );
    const listed = withRecentRecords(players, recentRecords(history, now));

    assert.deepEqual(listed.map(({ id, rank, wins }) => [id, rank, wins]), [
      ["bo", 1, 1],
      ["ann", 2, 2],
    ]);
  });
});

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

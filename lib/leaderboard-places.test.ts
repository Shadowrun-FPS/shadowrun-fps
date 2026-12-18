import assert from "node:assert/strict";
import test from "node:test";

import { leaderboardPlaces, sharedPlaces } from "@/lib/leaderboard-stats";
import type { LeaderboardPlayer } from "@/types";

const player = (id: string, rank: number, matches: number, winRate: number | null) =>
  ({ id, rank, matches, wins: matches, winRate, kd: null }) as LeaderboardPlayer;

const players = [
  player("top-elo", 1, 4, 50),
  player("busiest", 2, 59, 50),
  player("unplayed", 3, 1, null),
];

test("Elo order keeps the ladder rank", () => {
  assert.deepEqual([...leaderboardPlaces(players, "elo")], [["top-elo", 1], ["busiest", 2], ["unplayed", 3]]);
});

test("another column numbers players by that column", () => {
  const places = leaderboardPlaces(players, "matches");
  assert.equal(places.get("busiest"), 1);
  assert.equal(places.get("top-elo"), 2);
});

test("ties share a place and a missing value comes last", () => {
  const places = leaderboardPlaces(players, "winRate");
  assert.equal(places.get("top-elo"), 1);
  assert.equal(places.get("busiest"), 1);
  assert.equal(places.get("unplayed"), 3);
});

test("two missing values also share a place", () => {
  const places = sharedPlaces(["a", "b"], (id) => id, () => Number.NEGATIVE_INFINITY);
  assert.deepEqual([...places.values()], [1, 1]);
});

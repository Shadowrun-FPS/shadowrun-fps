import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { payloadForPlayer, withoutMatchHistory } from "@/lib/leaderboard-slices";
import type { LeaderboardPayload } from "@/types";

const person = (id: string, rank: number) => ({ id, rank, name: id });
const game = (id: string, seats: string[]) => ({ id, players: seats.map((seat) => ({ id: seat })) });

const payload = {
  updatedAt: "2026-12-17T00:00:00.000Z",
  ladders: {
    team: {
      players: [person("ann", 1), person("bo", 2), person("cy", 3)],
      unlistedPlayers: [person("dee", 0)],
      matches: [game("m1", ["ann", "dee"]), game("m2", ["bo", "cy"])],
    },
    "2v2": {
      players: [person("cy", 1)],
      unlistedPlayers: [],
      matches: [game("m3", ["cy", "bo"])],
    },
  },
} as unknown as LeaderboardPayload;

const ids = (entries: { id: string }[]) => entries.map((entry) => entry.id);

describe("payloadForPlayer", () => {
  it("keeps the player's matches and everyone seated in them", () => {
    const slice = payloadForPlayer(payload, "ann");

    assert.deepEqual(ids(slice.ladders.team.matches), ["m1"]);
    assert.deepEqual(ids(slice.ladders.team.players), ["ann"]);
    assert.deepEqual(ids(slice.ladders.team.unlistedPlayers), ["dee"]);
    assert.deepEqual(slice.ladders["2v2"].matches, []);
  });

  it("keeps ranks as they were", () => {
    assert.equal(payloadForPlayer(payload, "cy").ladders.team.players[1]?.rank, 3);
  });
});

describe("withoutMatchHistory", () => {
  it("drops matches, keeps players, and leaves the original alone", () => {
    const slim = withoutMatchHistory(payload);

    assert.deepEqual(slim.ladders.team.matches, []);
    assert.deepEqual(slim.ladders["2v2"].matches, []);
    assert.equal(slim.ladders.team.players.length, 3);
    assert.equal(payload.ladders.team.matches.length, 2);
  });
});

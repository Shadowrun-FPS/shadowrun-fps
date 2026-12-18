import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  directoryFromPlayers,
  lookupPlayer,
  playerStatsPath,
  rankedPlayerMatch,
  rankedProfileHref,
  resolvePlayerParam,
  slugifyPlayerName,
} from "@/lib/player-slug";
import type { LeaderboardPayload } from "@/types";

const LEFT = "111111111111111111111111";
const RIGHT = "222222222222222222222222";

describe("player slugs", () => {
  it("keeps a unique name readable", () => {
    assert.equal(slugifyPlayerName("Tanasinn [AZ]"), "tanasinn-az");
    const directory = directoryFromPlayers([
      { id: LEFT, name: "Tanasinn [AZ]" },
      { id: RIGHT, name: "robert8267" },
    ]);
    assert.equal(directory.byId.get(LEFT), "tanasinn-az");
    assert.equal(resolvePlayerParam(directory, "Tanasinn-AZ"), LEFT);
    assert.equal(resolvePlayerParam(directory, LEFT), LEFT);
  });

  it("suffixes shared names and still accepts the raw id", () => {
    const directory = directoryFromPlayers([
      { id: LEFT, name: "Jon" },
      { id: RIGHT, name: "jon" },
    ]);
    assert.equal(directory.byId.get(LEFT), "jon-111111");
    assert.equal(directory.byId.get(RIGHT), "jon-222222");
    assert.equal(resolvePlayerParam(directory, "jon"), null);
    assert.equal(resolvePlayerParam(directory, RIGHT), RIGHT);
    assert.equal(playerStatsPath("jon-222222"), "/players/jon-222222");
  });

  it("uses the id when the name has no slug characters", () => {
    const directory = directoryFromPlayers([{ id: LEFT, name: "..." }]);
    assert.equal(directory.byId.get(LEFT), LEFT);
    assert.equal(resolvePlayerParam(directory, LEFT), LEFT);
  });

  it("resolves a player from either ladder", () => {
    const payload = {
      schema: "test",
      updatedAt: "2026-12-06T00:00:00Z",
      ladders: {
        team: {
          players: [],
          unlistedPlayers: [],
          matches: [],
        },
        "2v2": {
          players: [
            {
              id: RIGHT,
              name: "Zupzupbngbng",
            },
          ],
          unlistedPlayers: [],
          matches: [],
        },
      },
    } as unknown as LeaderboardPayload;

    assert.deepEqual(lookupPlayer(payload, "zupzupbngbng"), {
      playerId: RIGHT,
      slug: "zupzupbngbng",
    });
    assert.equal(lookupPlayer(payload, "missing"), null);
  });

  it("links one signed-in name and skips a name shared by two players", () => {
    const payload = {
      schema: "test",
      updatedAt: "2026-12-06T00:00:00Z",
      ladders: {
        team: {
          players: [
            { id: LEFT, name: "Ada", matches: 2 },
            { id: RIGHT, name: "Jon", matches: 1 },
          ],
          unlistedPlayers: [],
          matches: [],
        },
        "2v2": {
          players: [{ id: "3".repeat(24), name: "jon", matches: 1 }],
          unlistedPlayers: [{ id: "4".repeat(24), name: "Skip", matches: 0 }],
          matches: [],
        },
      },
    } as unknown as LeaderboardPayload;

    assert.equal(rankedProfileHref(payload, ["guild", "Ada"]), "/players/ada");
    assert.equal(rankedProfileHref(payload, ["Jon"]), null);
    assert.equal(rankedProfileHref(payload, ["Skip"]), null);
    assert.equal(rankedProfileHref(payload, ["Nobody"]), null);

    assert.deepEqual(rankedPlayerMatch(payload, ["guild", "Ada"]), { id: LEFT, ladder: "team" });
    assert.equal(rankedPlayerMatch(payload, ["Jon"]), null);
    assert.equal(rankedPlayerMatch(payload, ["Skip"]), null);
  });

  it("reports the 2v2 ladder for a player who only has 2v2 games", () => {
    const payload = {
      schema: "test",
      updatedAt: "2026-12-06T00:00:00Z",
      ladders: {
        team: { players: [{ id: LEFT, name: "Ada", matches: 1 }], unlistedPlayers: [], matches: [] },
        "2v2": { players: [{ id: RIGHT, name: "Solo", matches: 3 }], unlistedPlayers: [], matches: [] },
      },
    } as unknown as LeaderboardPayload;

    assert.deepEqual(rankedPlayerMatch(payload, ["Solo"]), { id: RIGHT, ladder: "2v2" });
  });
});

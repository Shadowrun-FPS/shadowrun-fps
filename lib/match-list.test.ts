import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DEFAULT_MATCH_FILTERS, filterMatchSeries, seriesMatchesFocus } from "@/lib/match-browse";
import { summarizeSeries } from "@/lib/match-list";
import type { RankedMatchSeries } from "@/types";

const series = {
  id: "s1",
  playedAt: "2026-12-17T00:00:00.000Z",
  winner: 1,
  roster: [{ id: "a" }],
  games: [
    { id: "g1", mapId: "lobby", players: [{ name: "Ann" }, { name: "Bo" }] },
    { id: "g2", mapId: "maze", players: [{ name: "Ann" }, { name: "Cy" }] },
  ],
} as unknown as RankedMatchSeries;

describe("summarizeSeries", () => {
  const summary = summarizeSeries(series);

  it("drops scoreboards and the roster", () => {
    assert.ok(!("roster" in summary));
    assert.ok(summary.games.every((game) => !("players" in game)));
    assert.equal(series.games[0]?.players.length, 2);
  });

  it("can still be searched by anyone who played any game", () => {
    assert.deepEqual(summary.playerNames, ["Ann", "Bo", "Cy"]);
    const search = (query: string) =>
      filterMatchSeries([summary], { ...DEFAULT_MATCH_FILTERS, query }).length;
    assert.equal(search("cy"), 1);
    assert.equal(search("dee"), 0);
  });

  it("still resolves a link to any game in the series", () => {
    assert.ok(seriesMatchesFocus(summary, "g2"));
    assert.ok(seriesMatchesFocus(summary, "s1"));
  });
});

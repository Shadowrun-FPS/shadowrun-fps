import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { knownRaces, latestRaceTeam, orderRaces, portraitTeam, raceBoardsForPlayers, raceBreakdowns, raceIconSrc, racePortraitSrc, racesByMaps, rankPlayersByRace } from "@/lib/player-race";
import type { LeaderboardMatch, LeaderboardPlayer, RankedPlayerTotals } from "@/types";

const PLAYER = "aaaaaaaaaaaaaaaaaaaaaaaa";

const TOTALS: RankedPlayerTotals = {
  artifactPickups: 0,
  artifactScores: 0,
  deaths: 2,
  friendlyFireTotal: 0,
  kills: 4,
  resurrects: 0,
  scoreboardBonus: 0,
  shotsFired: 10,
  shotsHit: 5,
};

function match(
  id: string,
  finishedAt: string,
  race: string,
  team: 0 | 1,
  winningTeam: 0 | 1,
): LeaderboardMatch {
  return {
    id,
    finishedAt,
    map: "Power Station",
    maps: ["Power Station"],
    mode: "Attrition",
    number: 1,
    score: winningTeam === 0 ? [1, 0] : [0, 1],
    roundScore: [6, 4],
    rounds: 10,
    ladder: "2v2",
    format: "bo1",
    rosterLabel: "2v2",
    winningTeam,
    decisive: true,
    players: [
      {
        id: PLAYER,
        name: "Ada",
        team,
        eloBefore: 1500,
        eloAfter: 1510,
        eloChange: 10,
        performanceUsed: true,
        stats: TOTALS,
        damagePercent: null,
        race,
        mapPeakKills: null,
        mapPeakBonus: null,
        mapPeakFriendlyFire: null,
      },
    ],
  };
}

describe("race portraits and breakdowns", () => {
  it("maps a side and race to the local headshot", () => {
    assert.equal(racePortraitSrc("Dwarf", 0), "/races/graphics_race_beauty_rna_dwarf.png");
    assert.equal(racePortraitSrc("Troll", 1), "/races/graphics_race_beauty_lineage_troll.png");
    assert.equal(raceIconSrc("Human", 0), "/races/icons/btn_race_rna_human.png");
    assert.equal(raceIconSrc("Elf", 1), "/races/icons/btn_race_lineage_elf.png");
    assert.deepEqual(knownRaces("dwarf, Elf"), ["Dwarf", "Elf"]);
  });

  it("uses the newest series for the portrait and sums that race", () => {
    const older = match("older", "2026-12-06T00:00:00Z", "Dwarf", 0, 0);
    const newer = match("newer", "2026-12-06T01:00:00Z", "Dwarf", 1, 0);
    const matches = [newer, older];

    assert.equal(latestRaceTeam(matches, PLAYER, "Dwarf"), 1);
    assert.equal(latestRaceTeam(matches, PLAYER, "Human"), null);

    const ordered = racesByMaps({ Dwarf: 1, Elf: 3, Human: 0, Troll: 3 });
    assert.deepEqual(ordered, ["Elf", "Troll", "Dwarf", "Human"]);
    assert.equal(portraitTeam(matches, PLAYER, "Human", { Dwarf: 2, Elf: 0, Human: 0, Troll: 0 }), 1);

    const [dwarf] = raceBreakdowns(matches, PLAYER);
    assert.equal(dwarf?.race, "Dwarf");
    assert.equal(dwarf?.team, 1);
    assert.equal(dwarf?.maps, 2);
    assert.equal(dwarf?.wins, 1);
    assert.equal(dwarf?.losses, 1);
    assert.equal(dwarf?.kd, 2);
    assert.equal(dwarf?.accuracy, 0.5);
    assert.equal(dwarf?.winRate, 0.5);
    assert.equal(dwarf?.avgKills, 4);
    assert.equal(dwarf?.peakKills, 4);
    assert.equal(dwarf?.resurrects, 0);
    assert.equal(dwarf?.friendlyFire, 0);
    assert.equal(raceBreakdowns([], PLAYER).length, 0);
  });

  it("breaks equal map counts with win rate, then K/D", () => {
    assert.deepEqual(
      orderRaces({
        Dwarf: { maps: 2, wins: 1, losses: 1, kd: 3 },
        Elf: { maps: 2, wins: 2, losses: 0, kd: 0.4 },
        Human: { maps: 2, wins: 2, losses: 0, kd: 1.5 },
        Troll: { maps: 1, wins: 1, losses: 0, kd: 9 },
      }),
      ["Human", "Elf", "Dwarf", "Troll"],
    );
  });

  it("ranks players on a race by maps, then win rate, then K/D", () => {
    const ada = standing("aaaaaaaaaaaaaaaaaaaaaaaa", "Ada");
    const bea = standing("bbbbbbbbbbbbbbbbbbbbbbbb", "Bea");
    const ranked = rankPlayersByRace(
      [ada, bea],
      [
        series("one", ada, "Dwarf", true, 2, 4),
        series("two", bea, "Dwarf", true, 8, 2),
        series("three", bea, "Dwarf", false, 1, 4),
        series("four", ada, "Elf", true, 9, 1),
      ],
      "Dwarf",
    );

    assert.deepEqual(
      ranked.map((row) => row.player.name),
      ["Bea", "Ada"],
    );
    assert.equal(ranked[0]?.maps, 2);
    assert.equal(ranked[0]?.wins, 1);
    assert.equal(ranked[1]?.maps, 1);
    assert.equal(ranked[1]?.winRate, 1);
  });

  it("builds a board only for races someone played", () => {
    const ada = standing("aaaaaaaaaaaaaaaaaaaaaaaa", "Ada");
    const bea = standing("bbbbbbbbbbbbbbbbbbbbbbbb", "Bea");
    const boards = raceBoardsForPlayers(
      [
        series("one", ada, "Dwarf", true, 4, 2),
        series("two", bea, "Elf", false, 1, 3),
      ],
      [ada.id, bea.id],
    );
    assert.deepEqual(
      boards.map((board) => board.race),
      ["Dwarf", "Elf"],
    );
    assert.equal(boards[0]?.byPlayer.get(ada.id)?.wins, 1);
    assert.equal(boards[0]?.byPlayer.has(bea.id), false);
    assert.equal(boards[1]?.byPlayer.get(bea.id)?.losses, 1);
  });
});

function standing(id: string, name: string): LeaderboardPlayer {
  return {
    id,
    name,
    rank: 1,
    elo: 1000,
    wins: 1,
    losses: 0,
    matches: 1,
    statsMatches: 1,
    winRate: 1,
    kd: 1,
    accuracy: 0.5,
    avgKills: 1,
    avgDeaths: 1,
    avgResurrects: 0,
    avgBonus: 0,
    avgBonusPerRound: null,
    raceMaps: { Dwarf: 0, Elf: 0, Human: 0, Troll: 0 },
    mapsWithKnownRace: 0,
    peakFriendlyFire: null,
    peakElo: 1000,
    peakKills: null,
    peakBonus: null,
    totals: TOTALS,
    tier: "silver",
  };
}

function series(
  id: string,
  player: LeaderboardPlayer,
  race: string,
  won: boolean,
  kills: number,
  deaths: number,
): LeaderboardMatch {
  return {
    ...match(id, `2026-12-06T00:00:0${id.length}Z`, race, 0, won ? 0 : 1),
    players: [
      {
        id: player.id,
        name: player.name,
        team: 0,
        eloBefore: 1000,
        eloAfter: 1010,
        eloChange: 10,
        performanceUsed: true,
        stats: { ...TOTALS, kills, deaths },
        damagePercent: null,
        race,
        mapPeakKills: kills,
        mapPeakBonus: 0,
        mapPeakFriendlyFire: 0,
      },
    ],
  };
}

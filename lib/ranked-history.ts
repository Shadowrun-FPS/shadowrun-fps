import type {
  LeaderboardMatch,
  LeaderboardMatchPlayer,
  RankedMatchSeries,
} from "@/types";

interface MapPeak {
  kills: number;
  bonus: number;
  friendlyFire: number;
}

/** One slim row per completed series. Rates use summed rounds, peaks stay per map. */
export function projectSlimMatches(seriesList: RankedMatchSeries[]): LeaderboardMatch[] {
  const matches = seriesList.map((series) => {
    const roundScore: [number, number] = series.games.reduce(
      (total, game) => [total[0] + game.score[0], total[1] + game.score[1]],
      [0, 0] as [number, number],
    );
    const mapNames = [...new Set(series.games.map((game) => game.mapName))];
    const peaks = new Map<string, MapPeak>();

    for (const game of series.games) {
      for (const player of game.players) {
        if (!player.stats) continue;
        const prior = peaks.get(player.id);
        if (!prior) {
          peaks.set(player.id, {
            kills: player.stats.kills,
            bonus: player.stats.scoreboardBonus,
            friendlyFire: player.stats.friendlyFireTotal,
          });
          continue;
        }
        prior.kills = Math.max(prior.kills, player.stats.kills);
        prior.bonus = Math.max(prior.bonus, player.stats.scoreboardBonus);
        prior.friendlyFire = Math.min(prior.friendlyFire, player.stats.friendlyFireTotal);
      }
    }

    const players: LeaderboardMatchPlayer[] = series.roster.map((player) => {
      const peak = peaks.get(player.id);
      return {
        id: player.id,
        name: player.name,
        team: player.team,
        eloBefore: player.eloBefore,
        eloAfter: player.eloAfter,
        eloChange: player.eloChange ?? 0,
        performanceUsed: player.performanceUsed,
        stats: player.stats,
        damagePercent: player.damagePercent,
        race: player.race,
        mapPeakKills: peak?.kills ?? player.stats?.kills ?? null,
        mapPeakBonus: peak?.bonus ?? player.stats?.scoreboardBonus ?? null,
        mapPeakFriendlyFire: peak?.friendlyFire ?? player.stats?.friendlyFireTotal ?? null,
      };
    });

    const leadGame = series.games[0];
    return {
      id: series.id,
      finishedAt: series.playedAt,
      map: mapNames.join(" · ") || "Unknown",
      maps: mapNames,
      mode: series.format === "bo3" ? "Best of 3" : (leadGame?.mode ?? "Ranked"),
      number: series.number,
      score: series.format === "bo3" ? series.seriesScore : (leadGame?.score ?? series.seriesScore),
      roundScore,
      rounds: roundScore[0] + roundScore[1],
      ladder: series.ladder,
      format: series.format,
      rosterLabel: series.rosterLabel,
      winningTeam: series.winner === 1 ? 1 : 0,
      decisive: series.winner != null,
      players,
    } satisfies LeaderboardMatch;
  });

  matches.sort((first, second) => second.finishedAt.localeCompare(first.finishedAt));
  return matches;
}

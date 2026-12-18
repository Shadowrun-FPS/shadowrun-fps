import { RANKED_TEAM_LABELS } from "@/lib/leaderboard-stats";
import { formatMatchDateTimeWithZone } from "@/lib/match-date";
import type { RankedMatchSeries, RankedTeamId } from "@/types";

/** What a shared match says about itself: its maps, and the score with the winner first. */
export function matchShareSummary(series: RankedMatchSeries) {
  const isSeries = series.format === "bo3";
  const score = isSeries ? series.seriesScore : (series.games[0]?.score ?? [0, 0]);
  // Lineage leads a tie, as it does on the site.
  const rnaWon = series.winner != null ? series.winner === 0 : score[0] > score[1];
  const order: RankedTeamId[] = rnaWon ? [0, 1] : [1, 0];
  const teams = order.map((team) => ({ team, name: RANKED_TEAM_LABELS[team], score: score[team] }));
  const maps = [...new Set(series.games.map((game) => game.mapName))].join(", ");
  const kind = [series.rosterLabel, isSeries ? "best of 3" : series.games[0]?.mode]
    .filter(Boolean)
    .join(" ");
  const when = formatMatchDateTimeWithZone(series.playedAt);
  return {
    maps,
    kind,
    when,
    teams,
    score: teams.map((entry) => `${entry.name} ${entry.score}`).join(", "),
  };
}

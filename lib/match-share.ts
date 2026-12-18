import { RANKED_TEAM_LABELS } from "@/lib/leaderboard-stats";
import type { RankedMatchSeries } from "@/types";

/** What a shared match says about itself: its maps and the score as the site shows it. */
export function matchShareSummary(series: RankedMatchSeries) {
  const isSeries = series.format === "bo3";
  const [rna, lineage] = isSeries ? series.seriesScore : (series.games[0]?.score ?? [0, 0]);
  const maps = [...new Set(series.games.map((game) => game.mapName))].join(", ");
  const kind = [series.rosterLabel, isSeries ? "best of 3" : series.games[0]?.mode]
    .filter(Boolean)
    .join(" ");
  const day = new Date(series.playedAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "America/Los_Angeles",
  });
  return {
    maps,
    kind,
    day,
    lineage,
    rna,
    score: `${RANKED_TEAM_LABELS[1]} ${lineage}, ${RANKED_TEAM_LABELS[0]} ${rna}`,
  };
}

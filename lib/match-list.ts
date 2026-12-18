import type {
  RankedMatchesPayload,
  RankedMatchListPayload,
  RankedMatchSeries,
  RankedMatchSeriesSummary,
} from "@/types";

/*
 * Scoreboards are most of the match payload, and only opened cards show them.
 * The list keeps what a closed card and the filters read.
 */

export function summarizeSeries(series: RankedMatchSeries): RankedMatchSeriesSummary {
  const { games, roster, ...summary } = series;
  const playerNames = games.flatMap((game) => game.players.map((player) => player.name));
  return {
    ...summary,
    playerNames: [...new Set(playerNames)],
    games: games.map(({ players, ...game }) => game),
  };
}

export function summarizeMatches(payload: RankedMatchesPayload): RankedMatchListPayload {
  return { ...payload, series: payload.series.map(summarizeSeries) };
}

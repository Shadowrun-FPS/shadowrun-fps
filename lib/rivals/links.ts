import { DEFAULT_ROSTER_LABEL } from "@/lib/roster-size";
import type { RankedLadderId } from "@/types";

function withSize(
  params: URLSearchParams,
  ladder?: RankedLadderId | null,
  roster?: string | null,
): string {
  if (roster && roster !== DEFAULT_ROSTER_LABEL) params.set("roster", roster);
  else if (ladder === "2v2") params.set("ladder", "2v2");
  return params.toString();
}

export function rivalryHref(
  pairKey: string,
  playerId?: string | null,
  ladder?: RankedLadderId | null,
  roster?: string | null,
): string {
  const params = new URLSearchParams();
  if (playerId) params.set("player", playerId);
  const query = withSize(params, ladder, roster);
  return `/leaderboard/rivals/${pairKey}${query ? `?${query}` : ""}`;
}

export function rivalsOverviewHref(
  playerId?: string | null,
  ladder?: RankedLadderId | null,
  roster?: string | null,
): string {
  const params = new URLSearchParams();
  if (playerId) params.set("player", playerId);
  const query = withSize(params, ladder, roster);
  return query ? `/leaderboard/rivals?${query}` : "/leaderboard/rivals";
}

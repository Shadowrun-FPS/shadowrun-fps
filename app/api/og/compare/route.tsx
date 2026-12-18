import { NextRequest, NextResponse } from "next/server";

import { withApiSecurity } from "@/lib/api-wrapper";
import { buildMetricRows } from "@/lib/compare/present";
import { parseCompareSearch } from "@/lib/compare/query";
import { buildComparison, listMaps, listModes } from "@/lib/compare/sample";
import { getLeaderboard } from "@/lib/leaderboard";
import { comparisonCard } from "@/lib/og-card";
import { ladderRoster } from "@/lib/ranked-ladder";
import {
  DEFAULT_ROSTER_LABEL,
  ladderForRoster,
  payloadForRoster,
  postedLeaderboardRosters,
  resolveRosterLabel,
} from "@/lib/roster-size";
import { safeLog } from "@/lib/security";

/** The page's headline numbers, in the order the card lists them. */
const CARD_ROWS = ["matches", "winRate", "kd", "killsPerMatch"];

/**
 * Social card for a shared comparison. The players and filters are in the query,
 * and the numbers are worked out the way the page works them out.
 */
async function getCompareCard(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  try {
    const data = await getLeaderboard();
    if (!data) return NextResponse.json({ error: "Unavailable." }, { status: 502 });
    const roster = resolveRosterLabel(postedLeaderboardRosters(data), query.get("roster"), {
      ladder: query.get("ladder"),
      defaultLabel: DEFAULT_ROSTER_LABEL,
    });
    const scoped = roster ? payloadForRoster(data, roster) : data;
    const ladder = ladderForRoster(roster ?? DEFAULT_ROSTER_LABEL);
    const byId = new Map(ladderRoster(scoped, ladder).map((player) => [player.id, player]));
    const matches = scoped.ladders[ladder].matches;
    const filters = parseCompareSearch(
      {
        players: query.get("players"),
        window: query.get("window"),
        map: query.get("map"),
        mode: query.get("mode"),
        scope: query.get("scope"),
      },
      { playerIds: new Set(byId.keys()), maps: new Set(listMaps(matches)), modes: listModes(matches) },
    );
    if (filters.playerIds.length < 2) {
      return NextResponse.json({ error: "Not found." }, { status: 404 });
    }
    const rows = buildMetricRows(buildComparison(scoped, filters, ladder).players);
    const card = await comparisonCard(
      filters.playerIds.map((id) => byId.get(id)?.name ?? "Player"),
      CARD_ROWS.flatMap((id) => {
        const row = rows.find((entry) => entry.id === id);
        if (!row) return [];
        // The page skips small samples when marking a leader and says so. A card
        // cannot, so it simply marks the largest number.
        const top = row.cells.reduce((best, cell) => ((cell.plot ?? -1) > (best.plot ?? -1) ? cell : best));
        const cells = filters.playerIds.map((playerId) => {
          const cell = row.cells.find((entry) => entry.playerId === playerId);
          return {
            text: cell?.text ?? "—",
            // By the text shown, so two values that read the same are marked alike.
            highest: row.higherIsBetter && top.plot != null && cell?.text === top.text,
          };
        });
        return [{ label: row.name, cells }];
      }),
      [
        roster && roster !== "All" ? `${roster} matches` : "All matches",
        filters.window === "all" ? null : `last ${filters.window.replace("d", " days")}`,
        filters.map,
        filters.mode,
      ]
        .filter(Boolean)
        .join(", "),
    );
    return new NextResponse(card.body, { headers: card.headers });
  } catch (error) {
    safeLog.error("Comparison card failed:", error);
    return NextResponse.json({ error: "Unavailable." }, { status: 502 });
  }
}

export const GET = withApiSecurity(getCompareCard, { rateLimiter: "publicRead" });

import { NextRequest, NextResponse } from "next/server";

import { withApiSecurity } from "@/lib/api-wrapper";
import { getLeaderboard } from "@/lib/leaderboard";
import { rivalryCard } from "@/lib/og-card";
import { ladderRoster } from "@/lib/ranked-ladder";
import { parsePairParam, rivalIndexFromPayload, seriesRecord } from "@/lib/rivals/pairs";
import {
  ALL_ROSTER_LABEL,
  ladderForRoster,
  payloadForRoster,
  postedLeaderboardRosters,
  resolveRosterLabel,
} from "@/lib/roster-size";
import { safeLog } from "@/lib/security";

/**
 * Social card for a shared rivalry. It counts the same matches as the page the
 * link opens, so the match size is read from the query the way the page reads it.
 */
async function getRivalryCard(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const pair = parsePairParam(query.get("pair") ?? "");
  if (!pair) return NextResponse.json({ error: "Not found." }, { status: 404 });
  try {
    const data = await getLeaderboard();
    if (!data) return NextResponse.json({ error: "Unavailable." }, { status: 502 });
    const roster = resolveRosterLabel(postedLeaderboardRosters(data), query.get("roster"), {
      ladder: query.get("ladder"),
      defaultLabel: ALL_ROSTER_LABEL,
    });
    const scoped = roster ? payloadForRoster(data, roster) : data;
    const ladder = ladderForRoster(roster ?? ALL_ROSTER_LABEL);
    const byId = new Map(ladderRoster(scoped, ladder).map((player) => [player.id, player]));
    const [first, second] = pair.playerIds.map((id) => byId.get(id));
    const series = rivalIndexFromPayload(scoped, ladder).seriesByKey.get(pair.key);
    if (!first || !second || !series) {
      return NextResponse.json({ error: "Not found." }, { status: 404 });
    }
    const record = seriesRecord(series.encounters, first.id);
    const card = await rivalryCard(
      [
        { name: first.name, elo: first.elo, wins: record.wins },
        { name: second.name, elo: second.elo, wins: record.losses },
      ],
      record.meetings,
    );
    return new NextResponse(card.body, { headers: card.headers });
  } catch (error) {
    safeLog.error("Rivalry card failed:", error);
    return NextResponse.json({ error: "Unavailable." }, { status: 502 });
  }
}

export const GET = withApiSecurity(getRivalryCard, { rateLimiter: "publicRead" });

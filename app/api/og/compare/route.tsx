import { NextRequest, NextResponse } from "next/server";

import { withApiSecurity } from "@/lib/api-wrapper";
import { parseCompareSearch } from "@/lib/compare/query";
import { getLeaderboard } from "@/lib/leaderboard";
import { versusCard } from "@/lib/og-card";
import { ladderRoster, parseRankedLadder } from "@/lib/ranked-ladder";
import { safeLog } from "@/lib/security";

/** Social card for a shared comparison. The players are in the query, so it is its own address. */
async function getCompareCard(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const ladder = parseRankedLadder(query.get("ladder"));
  try {
    const data = await getLeaderboard();
    if (!data) return NextResponse.json({ error: "Unavailable." }, { status: 502 });
    const byId = new Map(ladderRoster(data, ladder).map((player) => [player.id, player]));
    const { playerIds } = parseCompareSearch(
      { players: query.get("players") },
      { playerIds: new Set(byId.keys()) },
    );
    const players = playerIds.flatMap((id) => byId.get(id) ?? []);
    if (players.length < 2) return NextResponse.json({ error: "Not found." }, { status: 404 });
    const card = await versusCard(players, "Side by side");
    return new NextResponse(card.body, { headers: card.headers });
  } catch (error) {
    safeLog.error("Comparison card failed:", error);
    return NextResponse.json({ error: "Unavailable." }, { status: 502 });
  }
}

export const GET = withApiSecurity(getCompareCard, { rateLimiter: "publicRead" });

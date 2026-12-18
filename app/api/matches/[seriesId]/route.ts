import { NextRequest, NextResponse } from "next/server";

import { withApiSecurity } from "@/lib/api-wrapper";
import { getRankedMatchesOrThrow } from "@/lib/ranked-matches";
import { safeLog } from "@/lib/security";

export const dynamic = "force-dynamic";

/** One series with its scoreboards, for a card opened on /matches. */
async function getSeriesHandler(
  _request: NextRequest,
  { params }: { params: Promise<{ seriesId: string }> },
) {
  const { seriesId } = await params;
  try {
    const { series } = await getRankedMatchesOrThrow();
    const found = series.find((entry) => entry.id === seriesId);
    if (!found) {
      return NextResponse.json({ error: "Match not found." }, { status: 404 });
    }
    // Set here, not by the wrapper, so that errors are never cached.
    return NextResponse.json(found, {
      headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" },
    });
  } catch (error) {
    safeLog.error("Series lookup failed:", error);
    return NextResponse.json(
      { error: "Matches are temporarily unavailable." },
      { status: 502 },
    );
  }
}

export const GET = withApiSecurity(getSeriesHandler, { rateLimiter: "publicRead" });

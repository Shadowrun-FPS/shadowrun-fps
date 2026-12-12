import { NextResponse } from "next/server";

/**
 * Liveness check for uptime monitors. Keep probes on this route.
 * A separate, slower check can hit `/` if the full page needs watching.
 * This response is static and does not touch the session, database, or launcher.
 */
export const dynamic = "force-static";

export function GET() {
  return NextResponse.json(
    { ok: true },
    {
      headers: {
        "Cache-Control":
          "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
      },
    }
  );
}

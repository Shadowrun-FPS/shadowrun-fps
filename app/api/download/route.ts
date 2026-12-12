import { NextResponse } from "next/server";
import { PORTABLE_LAUNCHER_URL } from "@/lib/download-urls";

/**
 * Old links still request /api/download. Redirect to Cloudflare instead of
 * copying the launcher through a function. next.config.js redirects this
 * path at the edge first; this handler is the fallback if a request arrives
 * here, and it must stay a redirect.
 */
export const dynamic = "force-static";

export function GET() {
  const response = NextResponse.redirect(PORTABLE_LAUNCHER_URL, 308);
  response.headers.set(
    "Cache-Control",
    "public, max-age=86400, s-maxage=86400"
  );
  return response;
}

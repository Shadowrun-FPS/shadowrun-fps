import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { rateLimit, adminRateLimit, authRateLimit } from "./lib/rate-limiting";

const criticalAuthPaths = [
  "/api/auth/session",
  "/api/auth/csrf",
  "/api/auth/providers",
  "/api/auth/signin",
  "/api/auth/callback",
];

/**
 * API rate limiting only. Every request that matches costs a function run, so
 * pages and files are left out. Security headers are set in next.config.js.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (criticalAuthPaths.some((path) => pathname.startsWith(path))) {
    return NextResponse.next();
  }

  let rateLimitResult;
  if (pathname.startsWith("/api/admin/")) {
    rateLimitResult = adminRateLimit(request);
  } else if (
    pathname.startsWith("/api/auth/") ||
    pathname.startsWith("/api/discord/")
  ) {
    rateLimitResult = authRateLimit(request);
  } else {
    rateLimitResult = rateLimit(request);
  }

  if (!rateLimitResult.success) {
    return rateLimitResult.error!;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};

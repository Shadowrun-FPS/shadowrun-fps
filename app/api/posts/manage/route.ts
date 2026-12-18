import { NextResponse } from "next/server";
import { canManageContentLive } from "@/lib/content-auth";
import { getManagedPosts } from "@/lib/posts";
import { withApiSecurity } from "@/lib/api-wrapper";

// GET the live posts with who last changed each, for the manager.
async function getManagedPostsHandler() {
  return NextResponse.json(await getManagedPosts(), {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export const GET = withApiSecurity(getManagedPostsHandler, {
  rateLimiter: "admin",
  requireAuth: true,
  authorize: canManageContentLive,
});

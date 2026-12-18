import { NextResponse } from "next/server";
import { canManageContentLive } from "@/lib/content-auth";
import { getDeletedPosts } from "@/lib/posts";
import { withApiSecurity } from "@/lib/api-wrapper";

// GET the posts in the trash.
async function getDeletedPostsHandler() {
  return NextResponse.json(await getDeletedPosts(), {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export const GET = withApiSecurity(getDeletedPostsHandler, {
  rateLimiter: "admin",
  requireAuth: true,
  authorize: canManageContentLive,
});

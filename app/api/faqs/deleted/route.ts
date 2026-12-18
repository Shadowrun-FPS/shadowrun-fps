import { NextResponse } from "next/server";
import { canManageContentLive } from "@/lib/content-auth";
import { getDeletedFaqs } from "@/lib/faqs";
import { withApiSecurity } from "@/lib/api-wrapper";

// GET the entries in the trash.
async function getFaqsDeletedHandler() {
  return NextResponse.json(await getDeletedFaqs(), {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export const GET = withApiSecurity(getFaqsDeletedHandler, {
  rateLimiter: "admin",
  requireAuth: true,
  authorize: canManageContentLive,
});

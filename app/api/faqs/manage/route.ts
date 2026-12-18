import { NextResponse } from "next/server";
import { canManageContentLive } from "@/lib/content-auth";
import { getEditorFaqs } from "@/lib/faqs";
import { withApiSecurity } from "@/lib/api-wrapper";

// GET the entries as stored right now, for editing.
async function getFaqsManageHandler() {
  return NextResponse.json(await getEditorFaqs(), {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export const GET = withApiSecurity(getFaqsManageHandler, {
  rateLimiter: "admin",
  requireAuth: true,
  authorize: canManageContentLive,
});

import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import clientPromise from "@/lib/mongodb";
import { canManageContentLive } from "@/lib/content-auth";
import { createError } from "@/lib/error-handling";
import { withApiSecurity } from "@/lib/api-wrapper";
import { parseFaqOrder } from "@/lib/faq-input";
import { FAQ_NOT_IN_TRASH } from "@/lib/faqs";

// POST endpoint to batch update FAQ order
async function reorderFaqsHandler(req: NextRequest) {
  const faqs = parseFaqOrder(await req.json().catch(() => null));
  if (!faqs) {
    throw createError.badRequest("Send every FAQ once, each with its own position");
  }

  const client = await clientPromise;
  const result = await client
    .db("ShadowrunWeb")
    .collection("FAQs")
    .bulkWrite(
      faqs.map(({ _id, order }) => ({
        updateOne: {
          filter: { _id: new ObjectId(_id), ...FAQ_NOT_IN_TRASH },
          update: { $set: { order, updatedAt: new Date() } },
        },
      }))
    );

  return NextResponse.json({ success: true, modifiedCount: result.modifiedCount });
}

export const POST = withApiSecurity(reorderFaqsHandler, {
  rateLimiter: "admin",
  requireAuth: true,
  authorize: canManageContentLive,
  revalidatePaths: ["/troubleshoot"],
});

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { canManageContentLive } from "@/lib/content-auth";
import { createError } from "@/lib/error-handling";
import { secureLogger } from "@/lib/secure-logger";
import { parseReorderRequest } from "@/lib/post-input";
import { changeRecord, invalidatePostsCache } from "@/lib/posts";
import { withApiSecurity } from "@/lib/api-wrapper";
import { revalidatePath } from "next/cache";

// POST a new order for the posts.
async function reorderPostsHandler(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    throw createError.unauthorized("Authentication required to reorder posts");
  }

  const client = await clientPromise;
  const db = client.db("ShadowrunWeb");

  const body = await req.json();

  const request = parseReorderRequest(body);
  if (!request) {
    throw createError.badRequest("Send every post once, with positions counted from 0");
  }

  const bulkOps = request.posts.map((post) => ({
    updateOne: {
      filter: { _id: new ObjectId(post._id), deletedAt: { $exists: false } },
      update: {
        $set: {
          order: post.order,
          updatedAt: new Date(),
          // Only the post that was moved, not the ones that shifted around it.
          ...(post._id === request.movedId
            ? { lastChange: changeRecord("moved", session.user) }
            : {}),
        },
      },
    },
  }));

  const result = await db.collection("Posts").bulkWrite(bulkOps);

  // Invalidate cache and revalidate paths
  invalidatePostsCache();
  revalidatePath("/");
  revalidatePath("/events");

  secureLogger.info("Posts reordered successfully", {
    postCount: request.posts.length,
    modifiedCount: result.modifiedCount,
    adminId: session.user.id,
  });

  return NextResponse.json({
    success: true,
    modifiedCount: result.modifiedCount,
  });
}

export const POST = withApiSecurity(reorderPostsHandler, {
  rateLimiter: "admin",
  requireAuth: true,
  authorize: canManageContentLive,
  revalidatePaths: ["/", "/events", "/events/[id]"],
});

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { canManageContentLive } from "@/lib/content-auth";
import { createError } from "@/lib/error-handling";
import { secureLogger } from "@/lib/secure-logger";
import { sanitizeString } from "@/lib/security";
import { changeRecord, deletePostImageIfUnused, invalidatePostsCache } from "@/lib/posts";
import { withApiSecurity } from "@/lib/api-wrapper";
import { revalidatePath } from "next/cache";

type PostContext = { params: Promise<{ postId: string }> | { postId: string } };

const IN_TRASH = { deletedAt: { $exists: true } };
const NOT_IN_TRASH = { deletedAt: { $exists: false } };

/** The signed-in admin, the post's id and the collection it lives in. */
async function readRequest(context: PostContext) {
  const params = await context.params;
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    throw createError.unauthorized("Authentication required to manage posts");
  }

  const postId = sanitizeString(params.postId, 50);
  if (!ObjectId.isValid(postId)) {
    throw createError.badRequest("Invalid post ID");
  }

  const client = await clientPromise;
  return {
    admin: session.user,
    adminId: session.user.id,
    postId,
    _id: new ObjectId(postId),
    posts: client.db("ShadowrunWeb").collection("Posts"),
  };
}

function refreshPublicPages() {
  invalidatePostsCache();
  revalidatePath("/");
  revalidatePath("/events");
}

// DELETE moves a post to the trash. With ?permanent=1 it removes a trashed post for good.
async function deletePostHandler(req: NextRequest, context: PostContext) {
  const { admin, adminId, postId, _id, posts } = await readRequest(context);

  if (req.nextUrl.searchParams.get("permanent") === "1") {
    const post = await posts.findOne({ _id, ...IN_TRASH }, { projection: { imageUrl: 1 } });
    if (!post) throw createError.notFound("Post not found in the trash");

    await posts.deleteOne({ _id, ...IN_TRASH });
    // Remove the uploaded cover along with its post, unless another post reuses it
    await deletePostImageIfUnused(post.imageUrl);
    secureLogger.info("Post deleted permanently", { postId, adminId });
  } else {
    const result = await posts.updateOne(
      { _id, ...NOT_IN_TRASH },
      {
        $set: {
          deletedAt: new Date(),
          deletedBy: adminId,
          deletedByName: admin.nickname || admin.name || "Unknown",
        },
      }
    );
    if (!result.matchedCount) throw createError.notFound("Post not found");
    secureLogger.info("Post moved to trash", { postId, adminId });
  }

  refreshPublicPages();
  return NextResponse.json({ success: true });
}

// POST restores a post from the trash.
async function restorePostHandler(req: NextRequest, context: PostContext) {
  const { admin, adminId, postId, _id, posts } = await readRequest(context);

  const result = await posts.updateOne(
    { _id, ...IN_TRASH },
    {
      $unset: { deletedAt: "", deletedBy: "", deletedByName: "" },
      $set: { updatedAt: new Date(), lastChange: changeRecord("restored", admin) },
    }
  );
  if (!result.matchedCount) throw createError.notFound("Post not found in the trash");

  secureLogger.info("Post restored", { postId, adminId });
  refreshPublicPages();
  return NextResponse.json({ success: true });
}

const options = {
  rateLimiter: "admin" as const,
  requireAuth: true,
  authorize: canManageContentLive,
  revalidatePaths: ["/", "/events", "/events/[id]"],
};

export const DELETE = withApiSecurity(deletePostHandler, options);
export const POST = withApiSecurity(restorePostHandler, options);

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";
import { canManageContentLive } from "@/lib/content-auth";
import { sanitizeString } from "@/lib/security";
import { withApiSecurity, validateBody } from "@/lib/api-wrapper";
import { revalidatePath, revalidateTag } from "next/cache";
import {
  extractYouTubeVideoId,
  parseHttpsUrl,
  parseTwitchChannel,
  youTubeWatchUrl,
} from "@/lib/featured-video";

export const dynamic = 'force-dynamic';

async function getFeaturedVideoHandler() {
  const client = await clientPromise;
  const db = client.db();

  const doc = await db
    .collection("ui_settings")
    .findOne({ component: "featured_video" });

  const raw = (doc?.settings ?? {}) as {
    type?: string;
    youtubeUrl?: string;
    twitchChannel?: string;
    title?: string;
    moreUrl?: string;
    updatedAt?: Date | string;
  };

  const updatedAt = raw.updatedAt;
  const lastUpdated =
    updatedAt instanceof Date
      ? updatedAt.toISOString()
      : typeof updatedAt === "string"
        ? updatedAt
        : null;

  // Only public fields: the saved document also holds who edited it.
  const response = NextResponse.json({
    type: raw.type ?? "none",
    youtubeUrl: raw.youtubeUrl ?? "",
    twitchChannel: raw.twitchChannel ?? "",
    title: raw.title ?? "",
    moreUrl: raw.moreUrl ?? "",
    lastUpdated,
  });
  // Use shorter cache with tag for easy invalidation
  response.headers.set(
    "Cache-Control",
    "public, s-maxage=10, stale-while-revalidate=30"
  );
  // Add cache tag for revalidation
  response.headers.set("Cache-Tag", "featured-video");
  return response;
}

async function updateFeaturedVideoHandler(req: Request) {
  const session = await getServerSession(authOptions);
  // Auth is enforced by the wrapper; session is only needed for updatedBy.
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const validation = validateBody(body, {
    type: { type: "string", required: true, maxLength: 20 },
    youtubeUrl: { type: "string", required: false, maxLength: 500 },
    twitchChannel: { type: "string", required: false, maxLength: 100 },
    title: { type: "string", required: false, maxLength: 200 },
    moreUrl: { type: "string", required: false, maxLength: 500 },
  });

  if (!validation.valid) {
    return NextResponse.json(
      { error: validation.errors?.join(", ") || "Invalid input" },
      { status: 400 }
    );
  }

  const { type, youtubeUrl, twitchChannel, title, moreUrl } = validation.data! as {
    type: string;
    youtubeUrl?: string;
    twitchChannel?: string;
    title?: string;
    moreUrl?: string;
  };

  // Validate type
  if (!["none", "youtube", "twitch"].includes(type)) {
    return NextResponse.json(
      { error: "Invalid type. Must be 'none', 'youtube', or 'twitch'" },
      { status: 400 }
    );
  }

  // Check the source itself, not just that something was typed. Whatever is
  // valid is kept even while the broadcast is off, so switching it back on
  // does not mean pasting the link again. Only the selected source must work.
  const youtubeId = extractYouTubeVideoId(youtubeUrl ?? "");
  const twitchSaved = parseTwitchChannel(twitchChannel ?? "");
  if (type === "youtube" && !youtubeId) {
    return NextResponse.json(
      { error: "That is not a YouTube video link. Use a watch, youtu.be, shorts or embed link." },
      { status: 400 }
    );
  }
  if (type === "twitch" && !twitchSaved) {
    return NextResponse.json(
      { error: "That is not a Twitch channel. Use 4–25 letters, numbers or underscores, or a twitch.tv link." },
      { status: 400 }
    );
  }
  const youtubeSaved = youtubeId ? youTubeWatchUrl(youtubeId) : "";

  let moreSaved = "";
  if (moreUrl && moreUrl.trim()) {
    moreSaved = parseHttpsUrl(moreUrl);
    if (!moreSaved) {
      return NextResponse.json(
        { error: "The Watch more link must start with https://" },
        { status: 400 }
      );
    }
  }

  const client = await clientPromise;
  const db = client.db();

  const settings = {
    type: sanitizeString(type, 20),
    youtubeUrl: youtubeSaved,
    twitchChannel: twitchSaved,
    title: title ? sanitizeString(title, 200) : "",
    moreUrl: moreSaved,
    updatedAt: new Date(),
    updatedBy: session.user.id,
  };

  await db
    .collection("ui_settings")
    .updateOne(
      { component: "featured_video" },
      { $set: { component: "featured_video", settings } },
      { upsert: true }
    );

  revalidatePath("/");
  revalidateTag("featured-video", "max");

  const { updatedBy: _updatedBy, ...publicSettings } = settings;
  return NextResponse.json({ success: true, settings: publicSettings });
}

export const GET = withApiSecurity(getFeaturedVideoHandler, {
  rateLimiter: "publicRead",
  cacheable: true,
  cacheMaxAge: 10, // Reduced from 60 to 10 seconds for faster updates
});

export const PUT = withApiSecurity(updateFeaturedVideoHandler, {
  rateLimiter: "admin",
  requireAuth: true,
  authorize: canManageContentLive,
  cacheable: false,
});


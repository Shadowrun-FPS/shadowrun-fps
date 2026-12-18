import { NextRequest, NextResponse } from "next/server";
import clientPromise from "@/lib/mongodb";
import { canManageContentLive } from "@/lib/content-auth";
import { safeLog, sanitizeString } from "@/lib/security";
import { withApiSecurity } from "@/lib/api-wrapper";
import { readFaqFields } from "@/lib/faq-input";
import { FAQ_NOT_IN_TRASH } from "@/lib/faqs";
import { changeRecord } from "@/lib/posts";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

async function getFaqsHandler(req: NextRequest) {
  try {
    const client = await clientPromise;
    const db = client.db("ShadowrunWeb");

    const categoryParam = req.nextUrl.searchParams.get("category");
    const category = categoryParam ? sanitizeString(categoryParam, 50) : null;

    const query = { ...(category ? { category } : {}), ...FAQ_NOT_IN_TRASH };
    const faqs = await db
      .collection("FAQs")
      // Editors' names stay out of the public list.
      .find(query, { projection: { lastChange: 0 } })
      .sort({ order: 1, createdAt: -1 })
      .toArray();

    const response = NextResponse.json(faqs);
    response.headers.set(
      "Cache-Control",
      "public, s-maxage=3600, stale-while-revalidate=86400"
    );
    return response;
  } catch (error) {
    // Soft-fail reads when Mongo is unreachable so docs pages still render
    safeLog.error("Failed to fetch FAQs:", error);
    const response = NextResponse.json([]);
    response.headers.set(
      "Cache-Control",
      "public, s-maxage=60, stale-while-revalidate=300"
    );
    return response;
  }
}

export const GET = withApiSecurity(getFaqsHandler, {
  rateLimiter: "api",
  cacheable: true,
  cacheMaxAge: 3600,
});

async function postFaqsHandler(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const input = readFaqFields(await req.json().catch(() => null), { isNew: true });
  if ("error" in input) {
    return NextResponse.json({ error: input.error }, { status: 400 });
  }
  const { title, content, list, href, link, category, version, numbered } = input.fields;

  const client = await clientPromise;
  const db = client.db("ShadowrunWeb");

  // Get the highest order value
  const highestOrder = await db
    .collection("FAQs")
    .find({})
    .sort({ order: -1 })
    .limit(1)
    .toArray();

  const newOrder = highestOrder.length > 0 ? (highestOrder[0].order || 0) + 1 : 0;

  const faq = {
    title,
    content: content ?? "",
    list: list ?? [],
    href: href ?? "",
    link: link ?? "",
    category: category || "errors",
    ...(version ? { version } : {}),
    numbered: numbered ?? false,
    lastChange: changeRecord("edited", session.user),
    order: newOrder,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const result = await db.collection("FAQs").insertOne(faq);

  return NextResponse.json({
    success: true,
    faq: { ...faq, _id: result.insertedId },
  });
}

export const POST = withApiSecurity(postFaqsHandler, {
  rateLimiter: "admin",
  requireAuth: true,
  authorize: canManageContentLive,
  revalidatePaths: ["/troubleshoot"],
});


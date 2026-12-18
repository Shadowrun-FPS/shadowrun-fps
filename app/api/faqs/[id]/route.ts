import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { ObjectId } from "mongodb";
import { authOptions } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";
import { canManageContentLive } from "@/lib/content-auth";
import { createError } from "@/lib/error-handling";
import { secureLogger } from "@/lib/secure-logger";
import { withApiSecurity } from "@/lib/api-wrapper";
import { readExpectedEdit, readFaqFields } from "@/lib/faq-input";
import { changeRecord } from "@/lib/posts";
import { FAQ_IN_TRASH, FAQ_NOT_IN_TRASH } from "@/lib/faqs";

type FaqContext = { params: Promise<{ id: string }> | { id: string } };

/** The signed-in admin, the entry's id and the collection it lives in. */
async function readRequest(context: FaqContext) {
  const { id } = await context.params;
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    throw createError.unauthorized("Authentication required to manage fixes");
  }
  if (!ObjectId.isValid(id)) {
    throw createError.badRequest("Invalid FAQ ID");
  }

  const client = await clientPromise;
  return {
    admin: session.user,
    id,
    _id: new ObjectId(id),
    faqs: client.db("ShadowrunWeb").collection("FAQs"),
  };
}

async function putFaqHandler(req: NextRequest, context: FaqContext) {
  const { admin, _id, faqs } = await readRequest(context);
  const body = await req.json().catch(() => null);
  const input = readFaqFields(body);
  if ("error" in input) throw createError.badRequest(input.error);
  const edit = readExpectedEdit(body);
  if ("error" in edit) throw createError.badRequest(edit.error);

  const fields = { ...input.fields };
  if (fields.category === "") fields.category = "errors";

  // Only save over the copy the editor started from, when they say which it was.
  const unchanged =
    edit.expected === undefined
      ? {}
      : { "lastChange.at": edit.expected ?? { $exists: false } };
  const result = await faqs.updateOne(
    { _id, ...FAQ_NOT_IN_TRASH, ...unchanged },
    { $set: { ...fields, updatedAt: new Date(), lastChange: changeRecord("edited", admin) } }
  );

  if (!result.matchedCount) {
    const current = await faqs.findOne({ _id, ...FAQ_NOT_IN_TRASH });
    if (!current) throw createError.notFound("This fix no longer exists");
    const name = current.lastChange?.name || "Someone";
    return NextResponse.json(
      {
        error: `${name} changed this fix while you were editing.`,
        editedAt: current.lastChange?.at ?? null,
      },
      { status: 409 }
    );
  }

  return NextResponse.json({ success: true });
}

// DELETE moves an entry to the trash. With ?permanent=1 it removes a trashed one for good.
async function deleteFaqHandler(req: NextRequest, context: FaqContext) {
  const { admin, id, _id, faqs } = await readRequest(context);

  if (req.nextUrl.searchParams.get("permanent") === "1") {
    const result = await faqs.deleteOne({ _id, ...FAQ_IN_TRASH });
    if (!result.deletedCount) throw createError.notFound("FAQ not found in the trash");
    secureLogger.info("FAQ deleted permanently", { faqId: id, adminId: admin.id });
  } else {
    const result = await faqs.updateOne(
      { _id, ...FAQ_NOT_IN_TRASH },
      {
        $set: {
          deletedAt: new Date(),
          deletedBy: admin.id,
          deletedByName: admin.nickname || admin.name || "Unknown",
        },
      }
    );
    if (!result.matchedCount) throw createError.notFound("FAQ not found");
    secureLogger.info("FAQ moved to trash", { faqId: id, adminId: admin.id });
  }

  return NextResponse.json({ success: true });
}

// POST restores an entry from the trash.
async function restoreFaqHandler(req: NextRequest, context: FaqContext) {
  const { admin, id, _id, faqs } = await readRequest(context);

  const result = await faqs.updateOne(
    { _id, ...FAQ_IN_TRASH },
    {
      $unset: { deletedAt: "", deletedBy: "", deletedByName: "" },
      $set: { updatedAt: new Date() },
    }
  );
  if (!result.matchedCount) throw createError.notFound("FAQ not found in the trash");
  secureLogger.info("FAQ restored", { faqId: id, adminId: admin.id });

  return NextResponse.json({ success: true });
}

const options = {
  rateLimiter: "admin" as const,
  requireAuth: true,
  authorize: canManageContentLive,
  revalidatePaths: ["/troubleshoot"],
};

export const PUT = withApiSecurity(putFaqHandler, options);
export const DELETE = withApiSecurity(deleteFaqHandler, options);
export const POST = withApiSecurity(restoreFaqHandler, options);

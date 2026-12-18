import clientPromise from "@/lib/mongodb";
import type { DeletedFaq, FAQ } from "@/types";

type FaqAnswerSource = Pick<FAQ, "content" | "list" | "href" | "link">;

/** Plain-text answer for FAQPage JSON-LD (content, steps, and optional link). */
export function formatFaqAnswerText(faq: FaqAnswerSource): string {
  const parts: string[] = [];

  if (faq.content?.trim()) {
    parts.push(faq.content.trim());
  }

  if (faq.list?.length) {
    parts.push(faq.list.map((item) => `• ${item}`).join("\n"));
  }

  if (faq.href?.trim()) {
    const label = faq.link?.trim();
    parts.push(label ? `${label}: ${faq.href.trim()}` : faq.href.trim());
  }

  return parts.join("\n\n");
}

/** Entries in the trash carry `deletedAt`; everything public leaves them out. */
export const FAQ_IN_TRASH = { deletedAt: { $exists: true } };
export const FAQ_NOT_IN_TRASH = { deletedAt: { $exists: false } };

function serializeFaq(faq: Record<string, unknown>, index: number): FAQ {
  return {
    _id: String(faq._id),
    title: typeof faq.title === "string" ? faq.title : "",
    content: typeof faq.content === "string" ? faq.content : "",
    list: Array.isArray(faq.list)
      ? faq.list.filter((item): item is string => typeof item === "string")
      : [],
    href: typeof faq.href === "string" ? faq.href : "",
    link: typeof faq.link === "string" ? faq.link : "",
    category: typeof faq.category === "string" ? faq.category : "errors",
    order: typeof faq.order === "number" ? faq.order : index,
    version: faq.version === "main" || faq.version === "gfwl" ? faq.version : undefined,
    numbered: faq.numbered === true,
  };
}

/** Adds who last changed the text. For editors only; visitors never get names. */
function serializeForEditor(faq: Record<string, unknown>, index: number): FAQ {
  const change = faq.lastChange as { at?: Date; name?: unknown } | undefined;
  return {
    ...serializeFaq(faq, index),
    editedAt: change?.at ? new Date(change.at).toISOString() : undefined,
    editedByName: typeof change?.name === "string" ? change.name : undefined,
  };
}

async function faqCollection() {
  const client = await clientPromise;
  return client.db("ShadowrunWeb").collection("FAQs");
}

async function findErrorFaqs() {
  return (await faqCollection())
    .find({ category: "errors", ...FAQ_NOT_IN_TRASH })
    .sort({ order: 1 })
    .toArray();
}

/** The error entries as stored right now, for editing. */
export async function getEditorFaqs(): Promise<FAQ[]> {
  return (await findErrorFaqs()).map(serializeForEditor);
}

/** Entries in the trash, most recently deleted first. Admin only, so never cached. */
export async function getDeletedFaqs(): Promise<DeletedFaq[]> {
  const faqs = await (await faqCollection())
    .find(FAQ_IN_TRASH)
    .sort({ deletedAt: -1 })
    .limit(50)
    .toArray();
  return faqs.map((faq, index) => ({
    ...serializeFaq(faq, index),
    deletedAt: new Date(faq.deletedAt).toISOString(),
    deletedByName: typeof faq.deletedByName === "string" ? faq.deletedByName : undefined,
  }));
}

/** Load troubleshooting FAQs for SSR and structured data. */
export async function getFaqsForTroubleshoot(): Promise<FAQ[]> {
  try {
    return (await findErrorFaqs()).map(serializeFaq);
  } catch {
    return [];
  }
}

/** Checks what the troubleshooting editor sends. Pure, so it can be tested. */
import { parseReorderRequest } from "./post-input";

export const MAX_LIST_ITEMS = 40;
export const FAQ_LIMITS = { title: 200, content: 5000, item: 1000, href: 500, link: 500, category: 50 };
const LIMITS = FAQ_LIMITS;

export interface FaqFields {
  title?: string;
  content?: string;
  list?: string[];
  href?: string;
  link?: string;
  category?: string;
  version?: "main" | "gfwl";
  numbered?: boolean;
}

/** Only web addresses may become links; `javascript:` and the like could run code. */
export function isWebAddress(value: string): boolean {
  try {
    const { protocol, hostname } = new URL(value);
    return (protocol === "http:" || protocol === "https:") && hostname.length > 0;
  } catch {
    return false;
  }
}

/** Trims, and drops control characters other than new lines and tabs. */
const clean = (value: string) => value.replace(/[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]/g, "").trim();

/**
 * The fields present in a request, cleaned, or a sentence saying what is wrong.
 * A new entry must have a title; an edit may send only what changed.
 */
export function readFaqFields(
  body: unknown,
  { isNew = false } = {}
): { fields: FaqFields } | { error: string } {
  if (typeof body !== "object" || body === null) return { error: "Nothing to save" };
  const input = body as Record<string, unknown>;
  const fields: FaqFields = {};

  for (const key of ["title", "content", "href", "link", "category"] as const) {
    const value = input[key];
    if (value === undefined || value === null) continue;
    if (typeof value !== "string") return { error: `${key} must be text` };
    const text = clean(value);
    if (text.length > LIMITS[key]) return { error: `${key} is too long` };
    fields[key] = text;
  }

  if (input.list !== undefined && input.list !== null) {
    const { list } = input;
    if (!Array.isArray(list) || list.length > MAX_LIST_ITEMS) return { error: "Too many steps" };
    if (!list.every((item) => typeof item === "string" && item.length <= LIMITS.item)) {
      return { error: "Each step must be a short piece of text" };
    }
    fields.list = (list as string[]).map(clean).filter(Boolean);
  }

  if (input.version !== undefined && input.version !== null) {
    if (input.version !== "main" && input.version !== "gfwl") {
      return { error: "Choose the main list or Original GFWL" };
    }
    fields.version = input.version;
  }
  if (input.numbered !== undefined && input.numbered !== null) {
    if (typeof input.numbered !== "boolean") return { error: "numbered must be true or false" };
    fields.numbered = input.numbered;
  }

  if (isNew ? !fields.title : fields.title === "") return { error: "A title is required" };
  if (fields.href && !isWebAddress(fields.href)) {
    return { error: "The link must start with http:// or https://" };
  }
  return { fields };
}

/** The new positions of every entry, each used exactly once, or null. */
export function parseFaqOrder(body: unknown) {
  const { faqs } = (body ?? {}) as { faqs?: unknown };
  return parseReorderRequest({ posts: faqs })?.posts ?? null;
}

/**
 * When the editor's copy was last edited, so two people can't silently overwrite
 * each other. `undefined` means don't check; `null` means never edited.
 */
export function readExpectedEdit(body: unknown): { expected: Date | null | undefined } | { error: string } {
  const value = (body as { expectedEditedAt?: unknown } | null)?.expectedEditedAt;
  if (value === undefined || value === null) return { expected: value };
  const date = typeof value === "string" ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return { error: "Invalid edit time" };
  return { expected: date };
}

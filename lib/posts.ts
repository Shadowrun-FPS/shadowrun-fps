import type { Document, ObjectId } from "mongodb";
import { deletePostImageByUrl, isUploadedPostImageUrl } from "@/lib/r2-media";
import clientPromise from "@/lib/mongodb";
import { cachedQuery, queryCache } from "@/lib/query-cache";
import { normalizePostType } from "@/lib/post-display";
import type { DeletedPost, ManagedPost, Post, PostChange } from "@/types";

// Bump the suffix when the serialized post shape changes so old cached entries are dropped.
const POSTS_CACHE_KEY = "posts:all:v3";
const POSTS_CACHE_TTL_MS = 5 * 60 * 1000;

function toText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function toIsoString(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") return value;
  return "";
}

/** Converts a stored Mongo document into a JSON-safe `Post`, filling in legacy field names. */
export function serializePost(doc: Document): Post {
  const date = toIsoString(doc.date) || toIsoString(doc.createdAt);
  return {
    _id: String(doc._id),
    title: toText(doc.title) || "Untitled",
    description:
      toText(doc.description) || toText(doc.excerpt) || toText(doc.summary),
    imageUrl:
      toText(doc.imageUrl) ||
      toText(doc.image) ||
      toText(doc.thumbnail) ||
      toText(doc.featuredImage),
    type: normalizePostType(doc.type),
    link:
      toText(doc.link) ||
      toText(doc.linkAddress) ||
      toText(doc.url) ||
      toText(doc.externalLink) ||
      toText(doc.href),
    author:
      toText(doc.author) ||
      toText(doc.authorNickname) ||
      toText(doc.creator) ||
      "Unknown",
    authorId: toText(doc.authorId),
    date,
    datePublished: toText(doc.datePublished) || date,
    startsAt: toIsoString(doc.startsAt) || undefined,
    published: doc.published !== false,
    order: typeof doc.order === "number" ? doc.order : 0,
    updatedAt: toIsoString(doc.updatedAt) || undefined,
  };
}

/**
 * Every post in the order readers see (manual order first), straight from the
 * database. For pages: Next already caches them, and a second cache in memory
 * could hand a freshly revalidated page the old post.
 */
export async function readPosts(): Promise<Post[]> {
  const client = await clientPromise;
  const documents = await client
    .db("ShadowrunWeb")
    .collection("Posts")
    .find({ deletedAt: { $exists: false } })
    .sort({ order: 1, date: 1, datePublished: 1 })
    .toArray();
  return documents.map(serializePost);
}

/** The same list, held in memory for routes Next does not cache. */
export async function getPosts(): Promise<Post[]> {
  return cachedQuery(POSTS_CACHE_KEY, readPosts, POSTS_CACHE_TTL_MS);
}

/** The stored note of who last changed a post, and how. */
export function changeRecord(
  action: PostChange["action"],
  user: { id: string; nickname?: string | null; name?: string | null }
) {
  return { action, by: user.id, name: user.nickname || user.name || "Unknown", at: new Date() };
}

function serializeChange(value: unknown): PostChange | undefined {
  const change = value as Partial<Record<keyof PostChange, unknown>> | undefined;
  if (!change?.action) return undefined;
  return {
    action: change.action as PostChange["action"],
    name: toText(change.name) || "Unknown",
    at: toIsoString(change.at),
  };
}

/** Posts for the manager: always current, with who last changed each. Admin only. */
export async function getManagedPosts(): Promise<ManagedPost[]> {
  const client = await clientPromise;
  const documents = await client
    .db("ShadowrunWeb")
    .collection("Posts")
    .find({ deletedAt: { $exists: false } })
    .sort({ order: 1, date: 1, datePublished: 1 })
    .toArray();
  return documents.map((doc) => ({
    ...serializePost(doc),
    lastChange: serializeChange(doc.lastChange),
  }));
}

/** Posts in the trash, most recently deleted first. Admin only, so never cached. */
export async function getDeletedPosts(): Promise<DeletedPost[]> {
  const client = await clientPromise;
  const documents = await client
    .db("ShadowrunWeb")
    .collection("Posts")
    .find({ deletedAt: { $exists: true } })
    .sort({ deletedAt: -1 })
    .limit(50)
    .toArray();
  return documents.map((doc) => ({
    ...serializePost(doc),
    deletedAt: toIsoString(doc.deletedAt),
    deletedByName: toText(doc.deletedByName),
  }));
}

const CALENDAR_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Reads the date a composer submits. A calendar day (`YYYY-MM-DD`) is stored as
 * that exact day, so it reads the same in every timezone.
 */
export function resolvePostDate(
  value: unknown
): { date: Date; datePublished: string } | null {
  if (typeof value !== "string" || !value) return null;

  if (CALENDAR_DAY_PATTERN.test(value)) {
    const date = new Date(`${value}T00:00:00.000Z`);
    return isNaN(date.getTime()) ? null : { date, datePublished: value };
  }

  const date = new Date(value);
  return isNaN(date.getTime()) ? null : { date, datePublished: date.toISOString() };
}

/**
 * A submitted event start: an ISO instant, "" to clear it, or null when the
 * value is not a time.
 */
export function parseStartsAt(value: unknown): string | null {
  if (value === "" || value === null || value === undefined) return "";
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T/.test(value)) return null;
  const start = new Date(value);
  return isNaN(start.getTime()) ? null : start.toISOString();
}

/** URLs from the list that at least one saved post still uses as its cover. */
export async function findPostImageUrlsInUse(
  imageUrls: string[],
  options: { excludePostId?: ObjectId } = {}
): Promise<Set<string>> {
  if (imageUrls.length === 0) return new Set();

  const client = await clientPromise;
  const posts = await client
    .db("ShadowrunWeb")
    .collection("Posts")
    .find(
      {
        imageUrl: { $in: imageUrls },
        ...(options.excludePostId ? { _id: { $ne: options.excludePostId } } : {}),
      },
      { projection: { imageUrl: 1 } }
    )
    .toArray();
  return new Set(posts.map((post) => post.imageUrl as string));
}

/**
 * Deletes an uploaded cover unless another post reuses it. Covers can be shared
 * through the image library, so removing a post or its cover must check first.
 */
export async function deletePostImageIfUnused(
  imageUrl: string | undefined | null,
  options: { excludePostId?: ObjectId } = {}
) {
  if (!imageUrl || !isUploadedPostImageUrl(imageUrl)) return;

  const inUse = await findPostImageUrlsInUse([imageUrl], options);
  if (inUse.has(imageUrl)) return;

  await deletePostImageByUrl(imageUrl);
}

export function invalidatePostsCache() {
  queryCache.invalidate(POSTS_CACHE_KEY);
}

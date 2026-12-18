/** Checks for what admins send when they edit or reorder posts. Pure, so they can be tested. */

const OBJECT_ID_PATTERN = /^[0-9a-f]{24}$/i;
/** Far more posts than the site holds; a bigger request is a mistake. */
export const MAX_REORDER_POSTS = 500;

const REQUIRED_TEXT = ["title", "description", "imageUrl", "author"] as const;

/** Why an edit cannot be accepted, or null. Fields left out are not changed. */
export function findPostUpdateProblem(update: Record<string, unknown>): string | null {
  for (const field of REQUIRED_TEXT) {
    const value = update[field];
    if (value !== undefined && (typeof value !== "string" || !value.trim())) {
      return `${field} cannot be empty`;
    }
  }
  if (update.link !== undefined && typeof update.link !== "string") {
    return "link must be text";
  }
  if (update.published !== undefined && typeof update.published !== "boolean") {
    return "published must be true or false";
  }
  if (update.order !== undefined && !Number.isInteger(update.order)) {
    return "order must be a whole number";
  }
  return null;
}

export interface ReorderRequest {
  posts: { _id: string; order: number }[];
  /** The post the admin moved. The others only shifted to make room. */
  movedId: string | null;
}

/** A full new ordering: each post once, with each position from 0 used once. */
export function parseReorderRequest(body: unknown): ReorderRequest | null {
  const { posts, movedId } = (body ?? {}) as { posts?: unknown; movedId?: unknown };
  if (!Array.isArray(posts) || posts.length === 0 || posts.length > MAX_REORDER_POSTS) {
    return null;
  }

  const ids = new Set<string>();
  const positions = new Set<number>();
  const entries: ReorderRequest["posts"] = [];
  for (const post of posts) {
    const { _id, order } = (post ?? {}) as { _id?: unknown; order?: unknown };
    if (typeof _id !== "string" || !OBJECT_ID_PATTERN.test(_id)) return null;
    if (typeof order !== "number" || !Number.isInteger(order)) return null;
    if (order < 0 || order >= posts.length) return null;
    ids.add(_id);
    positions.add(order);
    entries.push({ _id, order });
  }
  if (ids.size !== entries.length || positions.size !== entries.length) return null;

  return {
    posts: entries,
    movedId: typeof movedId === "string" && ids.has(movedId) ? movedId : null,
  };
}

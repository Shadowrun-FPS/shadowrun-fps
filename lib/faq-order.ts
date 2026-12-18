import { movePost } from "./post-order";

/**
 * Moves an entry to where another one in the same group is. Entries outside the
 * group keep their places, so the two groups on the page never mix.
 */
export function moveWithinGroup<T extends { _id: string }>(
  all: T[],
  groupIds: readonly string[],
  id: string,
  targetId: string
): T[] {
  if (!groupIds.includes(id) || !groupIds.includes(targetId)) return all;
  const group = all.filter((entry) => groupIds.includes(entry._id));
  const moved = movePost(group, id, targetId);
  if (moved === group) return all;

  let next = 0;
  return all.map((entry) => (groupIds.includes(entry._id) ? moved[next++] : entry));
}

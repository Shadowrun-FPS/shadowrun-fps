/**
 * The list with `postId` moved to where `targetId` is. Moving up lands before the
 * target and moving down lands after it, so hidden posts in between are skipped.
 */
export function movePost<T extends { _id: string }>(
  posts: T[],
  postId: string,
  targetId: string
): T[] {
  const from = posts.findIndex((post) => post._id === postId);
  const to = posts.findIndex((post) => post._id === targetId);
  if (from === -1 || to === -1 || from === to) return posts;

  const next = [...posts];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

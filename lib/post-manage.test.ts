import assert from "node:assert/strict";
import { test } from "node:test";

import { MAX_REORDER_POSTS, findPostUpdateProblem, parseReorderRequest } from "./post-input";
import { movePost } from "./post-order";

const list = ["a", "b", "c", "d"].map((_id) => ({ _id }));
const ids = (posts: { _id: string }[]) => posts.map((post) => post._id).join("");

test("moving past a hidden post lands on the far side of the visible one", () => {
  // With b and c filtered out, d moves up to where a is, and a moves down past d.
  assert.equal(ids(movePost(list, "d", "a")), "dabc");
  assert.equal(ids(movePost(list, "a", "d")), "bcda");
  assert.equal(ids(movePost(list, "a", "missing")), "abcd");
});

const id = (n: number) => n.toString(16).padStart(24, "0");

test("accepts a complete ordering and remembers the moved post", () => {
  const posts = [{ _id: id(1), order: 1 }, { _id: id(2), order: 0 }];
  assert.deepEqual(parseReorderRequest({ posts, movedId: id(2) }), { posts, movedId: id(2) });
  assert.equal(parseReorderRequest({ posts, movedId: id(9) })?.movedId, null);
});

test("rejects repeats, odd positions and oversized requests", () => {
  const bad = [
    [],
    [{ _id: "nope", order: 0 }],
    [{ _id: id(1), order: 0 }, { _id: id(1), order: 1 }],
    [{ _id: id(1), order: 0 }, { _id: id(2), order: 0 }],
    [{ _id: id(1), order: -1 }],
    [{ _id: id(1), order: 0.5 }],
    [{ _id: id(1), order: 5 }],
    Array.from({ length: MAX_REORDER_POSTS + 1 }, (_, i) => ({ _id: id(i), order: i })),
  ];
  for (const posts of bad) assert.equal(parseReorderRequest({ posts }), null);
  assert.equal(parseReorderRequest(null), null);
});

test("checks edited fields but leaves omitted ones alone", () => {
  assert.equal(findPostUpdateProblem({}), null);
  assert.equal(findPostUpdateProblem({ title: "Night", link: "", published: true }), null);
  assert.match(findPostUpdateProblem({ title: "  " })!, /title/);
  assert.match(findPostUpdateProblem({ published: "yes" })!, /published/);
  assert.match(findPostUpdateProblem({ order: Number.NaN })!, /order/);
});

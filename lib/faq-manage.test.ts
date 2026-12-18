import assert from "node:assert/strict";
import { test } from "node:test";

import { isWebAddress, parseFaqOrder, readExpectedEdit, readFaqFields } from "./faq-input";
import { faqVersion, splitPastedSteps } from "./faq-text";
import { moveWithinGroup } from "./faq-order";

test("accepts web addresses only", () => {
  assert.equal(isWebAddress("https://www.microsoft.com/download"), true);
  assert.equal(isWebAddress("http://example.com"), true);
  assert.equal(isWebAddress("javascript:alert(1)"), false);
  assert.equal(isWebAddress("data:text/html,hi"), false);
  assert.equal(isWebAddress("example.com"), false);
});

test("cleans an entry and drops empty steps", () => {
  assert.deepEqual(readFaqFields({ title: "  Crash ", list: ["Restart", "  "] }, { isNew: true }), {
    fields: { title: "Crash", list: ["Restart"] },
  });
});

test("says what is wrong with an entry", () => {
  assert.ok("error" in readFaqFields({ content: "x" }, { isNew: true }));
  assert.ok("error" in readFaqFields({ title: "" }));
  assert.ok("error" in readFaqFields({ href: "javascript:alert(1)" }));
  assert.ok("error" in readFaqFields({ list: [{ $gt: "" }] }));
  assert.ok("error" in readFaqFields({ title: 5 }));
});

test("an edit may send one field, and an empty link clears it", () => {
  assert.deepEqual(readFaqFields({ href: "" }), { fields: { href: "" } });
});

test("an order must place every entry once", () => {
  const id = (n: number) => String(n).padStart(24, "0");
  const good = [{ _id: id(1), order: 1 }, { _id: id(2), order: 0 }];
  assert.deepEqual(parseFaqOrder({ faqs: good }), good);
  assert.equal(parseFaqOrder({ faqs: [good[0], { _id: id(2), order: 1 }] }), null);
  assert.equal(parseFaqOrder({ faqs: "no" }), null);
});

const all = ["a", "x", "b", "y", "c"].map((_id) => ({ _id }));
const ids = (list: { _id: string }[]) => list.map((entry) => entry._id).join("");

test("moves within a group and leaves the others where they are", () => {
  assert.equal(ids(moveWithinGroup(all, ["a", "b", "c"], "c", "a")), "cxayb");
  assert.equal(ids(moveWithinGroup(all, ["x", "y"], "x", "y")), "aybxc");
});

test("refuses to move across groups", () => {
  assert.equal(moveWithinGroup(all, ["a", "b", "c"], "a", "x"), all);
});

test("takes a version and numbering, and nothing odd", () => {
  assert.deepEqual(readFaqFields({ version: "gfwl", numbered: true }), {
    fields: { version: "gfwl", numbered: true },
  });
  assert.ok("error" in readFaqFields({ version: "both" }));
  assert.ok("error" in readFaqFields({ numbered: "yes" }));
});

test("a chosen version wins over the words", () => {
  assert.equal(faqVersion({ title: "Reinstall GFWL" }), "gfwl");
  assert.equal(faqVersion({ title: "Reinstall GFWL", version: "main" }), "main");
  assert.equal(faqVersion({ title: "Update drivers" }), "main");
});

test("splits pasted lines into steps", () => {
  assert.deepEqual(splitPastedSteps("1. Open regedit\r\n2) Delete it\n\n- Restart\n2007 version"), [
    "Open regedit",
    "Delete it",
    "Restart",
    "2007 version",
  ]);
});

test("reads when the editor's copy was last edited", () => {
  assert.deepEqual(readExpectedEdit({}), { expected: undefined });
  assert.deepEqual(readExpectedEdit({ expectedEditedAt: null }), { expected: null });
  assert.deepEqual(readExpectedEdit({ expectedEditedAt: "2026-12-18T10:00:00.000Z" }), {
    expected: new Date("2026-12-18T10:00:00.000Z"),
  });
  assert.ok("error" in readExpectedEdit({ expectedEditedAt: { $gt: "" } }));
});

import assert from "node:assert/strict";
import { test } from "node:test";

import { googleCalendarUrl, icsFile } from "./post-calendar";
import { combineDateAndTime, toCalendarDay, getPostDate } from "./post-date";
import { parsePostDate } from "./post-date";

const post = {
  _id: "abc",
  title: "Community night; 4v4, all welcome",
  description: "Line one\nLine two",
  link: "",
  date: "2026-12-20T00:00:00.000Z",
  datePublished: "2026-12-20",
};
const page = "https://www.shadowrunfps.com/events";
const unfold = (file: string) => file.replace(/\r\n /g, "");

test("a start time becomes a two hour entry in UTC", () => {
  const timed = { ...post, startsAt: "2026-12-21T04:00:00.000Z" };

  const file = unfold(icsFile(timed, page)!);
  assert.match(file, /DTSTART:20261221T040000Z\r\nDTEND:20261221T060000Z/);
  const dates = new URL(googleCalendarUrl(timed, page)!).searchParams.get("dates");
  assert.equal(dates, "20261221T040000Z/20261221T060000Z");
});

test("a date alone becomes an all day entry", () => {
  const file = unfold(icsFile(post, page)!);
  assert.match(file, /DTSTART;VALUE=DATE:20261220\r\nDTEND;VALUE=DATE:20261221/);
});

test("escapes text and keeps lines within 75 bytes", () => {
  const file = icsFile({ ...post, description: "é".repeat(200) }, page)!;
  assert.match(unfold(file), /SUMMARY:Community night\\; 4v4\\, all welcome/);
  for (const line of file.split("\r\n")) {
    assert.ok(Buffer.byteLength(line) <= 75, line);
  }
});

test("combines a day and a local time, and ignores a missing one", () => {
  const day = parsePostDate("2026-12-20")!;
  const startsAt = combineDateAndTime(day, "20:30");

  const start = getPostDate({ ...post, startsAt })!;
  assert.deepEqual([toCalendarDay(start), start.getHours(), start.getMinutes()], ["2026-12-20", 20, 30]);
  assert.equal(combineDateAndTime(day, ""), "");
  assert.equal(combineDateAndTime(day, "25:00"), "");
});

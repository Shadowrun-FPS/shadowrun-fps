import { format } from "date-fns";
import type { Post } from "@/types";

const CALENDAR_DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_DAY_YEAR_PATTERN = /^(\d{1,2})-(\d{1,2})-(\d{4})$/;

/** Reads a stored post date. Calendar days (`YYYY-MM-DD`) resolve to local midnight of that day. */
export function parsePostDate(value: unknown): Date | undefined {
  if (!value) return undefined;

  if (value instanceof Date) {
    return isNaN(value.getTime()) ? undefined : value;
  }

  if (typeof value !== "string") return undefined;

  const calendarMatch = value.match(CALENDAR_DAY_PATTERN);
  if (calendarMatch) {
    const [, year, month, day] = calendarMatch;
    return new Date(Number(year), Number(month) - 1, Number(day));
  }

  const monthDayYearMatch = value.match(MONTH_DAY_YEAR_PATTERN);
  if (monthDayYearMatch) {
    const [, month, day, year] = monthDayYearMatch;
    return new Date(Number(year), Number(month) - 1, Number(day));
  }

  const parsed = new Date(value);
  return isNaN(parsed.getTime()) ? undefined : parsed;
}

/** Calendar day (`YYYY-MM-DD`) of a local date. The composer sends this instead of a UTC timestamp. */
export function toCalendarDay(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

function getPostDateValue(post: Pick<Post, "datePublished" | "date">) {
  return post.datePublished || post.date;
}

/** With a start time this is that instant, so the day follows the reader's time zone. */
export function getPostDate(
  post: Pick<Post, "datePublished" | "date" | "startsAt">
): Date | undefined {
  return parsePostDate(post.startsAt || getPostDateValue(post));
}

/** The instant of `HH:mm` on a local calendar day, or "" without a time. */
export function combineDateAndTime(day: Date, time: string): string {
  const match = time.match(/^([01]\d|2[0-3]):([0-5]\d)/);
  if (!match) return "";
  const start = new Date(day);
  start.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return start.toISOString();
}

export function formatPostDate(
  post: Pick<Post, "datePublished" | "date" | "startsAt">,
  pattern = "MMM d, yyyy"
): string {
  const date = getPostDate(post);
  return date ? format(date, pattern) : "No date";
}

/** True while the post's calendar day is today or later. */
export function isUpcomingPost(
  post: Pick<Post, "datePublished" | "date" | "startsAt" | "type">,
  now: Date = new Date()
): boolean {
  if (post.type !== "EVENT") return false;
  const date = getPostDate(post);
  if (!date) return false;
  return toCalendarDay(date) >= toCalendarDay(now);
}

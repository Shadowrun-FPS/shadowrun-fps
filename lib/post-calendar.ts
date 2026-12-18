import { addDays, addHours, format } from "date-fns";
import { getPostDate } from "@/lib/post-date";
import type { Post } from "@/types";

// Posts have no end time, so calendar entries assume this length.
const EVENT_HOURS = 2;
const MAX_DETAILS = 1000;

type CalendarPost = Pick<
  Post,
  "_id" | "title" | "description" | "link" | "date" | "datePublished" | "startsAt"
>;

interface CalendarEntry {
  title: string;
  details: string;
  /** True for a date without a time: an all-day entry. */
  allDay: boolean;
  start: string;
  end: string;
}

const utcStamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, "");

function toEntry(post: CalendarPost, pageUrl: string): CalendarEntry | null {
  const date = getPostDate(post);
  if (!date) return null;

  const link = post.link || pageUrl;
  const details = [post.description.slice(0, MAX_DETAILS), link].filter(Boolean).join("\n\n");
  const allDay = !post.startsAt;

  return {
    title: post.title,
    details,
    allDay,
    // An all-day entry ends on the following day.
    start: allDay ? format(date, "yyyyMMdd") : utcStamp(date),
    end: allDay ? format(addDays(date, 1), "yyyyMMdd") : utcStamp(addHours(date, EVENT_HOURS)),
  };
}

export function googleCalendarUrl(post: CalendarPost, pageUrl: string): string | null {
  const entry = toEntry(post, pageUrl);
  if (!entry) return null;

  const query = new URLSearchParams({
    action: "TEMPLATE",
    text: entry.title,
    dates: `${entry.start}/${entry.end}`,
    details: entry.details,
  });
  return `https://calendar.google.com/calendar/render?${query}`;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Calendar files wrap lines at 75 bytes, continuing with a leading space. */
function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  let folded = "";
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > 75) {
      folded += "\r\n ";
      size = 1;
    }
    folded += char;
    size += bytes;
  }
  return folded;
}

/** An .ics file for Apple Calendar, Outlook and others. */
export function icsFile(post: CalendarPost, pageUrl: string, now = new Date()): string | null {
  const entry = toEntry(post, pageUrl);
  if (!entry) return null;

  const valueType = entry.allDay ? ";VALUE=DATE" : "";
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Shadowrun FPS//Events//EN",
    "BEGIN:VEVENT",
    `UID:${post._id}@shadowrunfps.com`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART${valueType}:${entry.start}`,
    `DTEND${valueType}:${entry.end}`,
    `SUMMARY:${escapeIcsText(entry.title)}`,
    `DESCRIPTION:${escapeIcsText(entry.details)}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(foldIcsLine)
    .join("\r\n");
}

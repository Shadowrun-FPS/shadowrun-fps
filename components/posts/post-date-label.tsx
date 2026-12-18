"use client";

import { format } from "date-fns";
import { useEffect, useState } from "react";
import { formatPostDate, getPostDate } from "@/lib/post-date";
import type { Post } from "@/types";

interface PostDateLabelProps {
  post: Pick<Post, "date" | "datePublished" | "startsAt">;
  pattern?: string;
  className?: string;
}

/**
 * The post's day, plus the start time in the reader's own time zone when it has
 * one. The time is filled in after mount because the server cannot know the zone.
 */
export function PostDateLabel({ post, pattern = "MMM d, yyyy", className }: PostDateLabelProps) {
  const { date, datePublished, startsAt } = post;
  const [localStart, setLocalStart] = useState<string | null>(null);

  useEffect(() => {
    const start = startsAt ? getPostDate({ date, datePublished, startsAt }) : undefined;
    if (!start) return;
    const time = start.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    });
    setLocalStart(`${format(start, pattern)} at ${time}`);
  }, [date, datePublished, startsAt, pattern]);

  if (!startsAt) {
    return (
      <span className={className} suppressHydrationWarning>
        {formatPostDate(post, pattern)}
      </span>
    );
  }

  return (
    <time dateTime={startsAt} className={className}>
      {localStart ?? "…"}
    </time>
  );
}

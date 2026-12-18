"use client";

import { CalendarPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { googleCalendarUrl, icsFile } from "@/lib/post-calendar";
import { cn } from "@/lib/utils";
import type { Post } from "@/types";

function eventsPageUrl() {
  return `${window.location.origin}/events`;
}

// Built in the browser, so adding to a calendar costs no server requests.
function downloadIcs(post: Post) {
  const file = icsFile(post, eventsPageUrl());
  if (!file) return;
  const url = URL.createObjectURL(new Blob([file], { type: "text/calendar" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${post.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "event"}.ics`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function openGoogleCalendar(post: Post) {
  const url = googleCalendarUrl(post, eventsPageUrl());
  if (url) window.open(url, "_blank", "noopener,noreferrer");
}

export function AddToCalendar({ post, className }: { post: Post; className?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={cn("min-h-[2.75rem] sm:min-h-0", className)}
        >
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
          Add to calendar
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem
          className="min-h-[2.75rem] cursor-pointer sm:min-h-0"
          onSelect={() => openGoogleCalendar(post)}
        >
          Google Calendar
        </DropdownMenuItem>
        <DropdownMenuItem
          className="min-h-[2.75rem] cursor-pointer sm:min-h-0"
          onSelect={() => downloadIcs(post)}
        >
          Apple or Outlook (.ics)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

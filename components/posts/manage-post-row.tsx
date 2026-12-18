"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { format } from "date-fns";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpToLine,
  Edit,
  ExternalLink,
  GripVertical,
  MoreHorizontal,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Collapse } from "@/components/ui/collapse";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { isUpcomingPost } from "@/lib/post-date";
import { cn } from "@/lib/utils";
import type { ManagedPost, PostChange } from "@/types";
import { PostCoverImage } from "./post-cover-image";
import { PostDateLabel } from "./post-date-label";
import { PostTypeBadge } from "./post-type-badge";

const CHANGE_VERBS: Record<PostChange["action"], string> = {
  edited: "Edited",
  moved: "Moved",
  restored: "Restored",
};

const MENU_ITEM = "min-h-[2.75rem] cursor-pointer gap-2 sm:min-h-0";

interface ManagePostRowProps {
  post: ManagedPost;
  /** Place in the whole list, counted from 1, whatever is filtered out. */
  position: number;
  /** False at the ends of the visible list. */
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove: (to: "top" | "up" | "down") => void;
  onEdit: (() => void) | null;
  onDelete: (() => void) | null;
  /** True while a new order is being saved. */
  isDragDisabled: boolean;
  /** Just deleted: the row folds shut before it leaves the list. */
  isRemoving: boolean;
  /** Just restored: the row folds open as it arrives. */
  isEntering: boolean;
}

/** One post in the manager: drag to reorder, tap to edit, and the rest in a menu. */
export function ManagePostRow({
  post,
  position,
  canMoveUp,
  canMoveDown,
  onMove,
  onEdit,
  onDelete,
  isDragDisabled,
  isRemoving,
  isEntering,
}: ManagePostRowProps) {
  const { lastChange } = post;
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: post._id, disabled: isDragDisabled });
  const [hasEntered, setHasEntered] = useState(!isEntering);
  const isOpen = hasEntered && !isRemoving;

  // A restored row is painted closed once, so there is something to open from.
  useEffect(() => {
    if (hasEntered) return;
    const timer = setTimeout(() => setHasEntered(true), 20);
    return () => clearTimeout(timer);
  }, [hasEntered]);

  // Rows only travel up and down. The one being carried sits a little larger.
  const move = transform ? CSS.Translate.toString({ ...transform, x: 0 }) : "";

  return (
    <li
      ref={setNodeRef}
      style={{
        transform: isDragging ? `${move} scale(1.02)` : move || undefined,
        transition,
      }}
      className={cn("relative", isDragging && "z-20")}
    >
      {isDragging ? (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 inset-y-1 rounded-xl shadow-2xl shadow-black/70"
        />
      ) : null}
      <Collapse open={isOpen}>
        <div
          className={cn(
            "py-1 transition-opacity duration-300 motion-reduce:transition-none",
            !isOpen && "opacity-0"
          )}
        >
          <div
            className={cn(
              // On phones the handle, title and menu form a header, and the image and
              // details take the full width under it. The first two columns add up to
              // the image's width there.
              "relative grid grid-cols-[2rem_1.5rem_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-3 rounded-xl border border-border/70 bg-background p-3 transition-colors motion-reduce:transition-none sm:grid-cols-[auto_auto_minmax(0,1fr)_auto] sm:gap-x-3 sm:gap-y-1",
              isDragging ? "border-primary/80" : "hover:border-primary/35"
            )}
          >
            <button
              type="button"
              ref={setActivatorNodeRef}
              {...attributes}
              {...listeners}
              aria-label={`Reorder ${post.title}`}
              className={cn(
                "group/handle relative z-10 col-start-1 row-start-1 -my-3 -ml-3.5 flex h-11 w-11 shrink-0 touch-none items-center justify-center self-start focus:outline-none sm:row-span-2 sm:my-0 sm:ml-0 sm:w-7 sm:self-center",
                isDragging ? "cursor-grabbing" : "cursor-grab"
              )}
            >
              {/* The highlight is smaller than the press area, so it stays clear of the title. */}
              <span className="flex h-8 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors group-hover/handle:bg-muted group-hover/handle:text-foreground group-focus-visible/handle:ring-2 group-focus-visible/handle:ring-ring">
                <GripVertical className="h-4 w-4" aria-hidden="true" />
              </span>
            </button>
            <div className="relative col-span-2 col-start-1 row-start-2 hidden h-12 w-16 self-start overflow-hidden rounded-md bg-muted min-[375px]:block sm:col-span-1 sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:self-center">
              <PostCoverImage imageUrl={post.imageUrl} alt="" sizes="64px" />
            </div>

            <h3 className="col-span-2 col-start-2 row-start-1 min-w-0 self-start break-words text-sm font-semibold leading-snug sm:col-span-1 sm:col-start-3 sm:self-end sm:text-base">
              {onEdit ? (
                // Stretched over the card, so a tap anywhere else on it edits.
                <button
                  type="button"
                  onClick={onEdit}
                  className="line-clamp-2 !min-h-0 !min-w-0 text-left after:absolute after:inset-0 after:rounded-xl focus:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring sm:line-clamp-1"
                >
                  {post.title}
                </button>
              ) : (
                <span className="line-clamp-2 sm:line-clamp-1">{post.title}</span>
              )}
            </h3>
            <div className="col-span-4 col-start-1 row-start-2 min-w-0 self-start min-[375px]:col-span-2 min-[375px]:col-start-3 sm:col-span-1 sm:col-start-3">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                <span className="tabular-nums">#{position}</span>
                <PostTypeBadge type={post.type} />
                {isUpcomingPost(post) ? (
                  <span className="rounded-md border border-primary/50 px-1.5 font-medium text-primary">
                    Upcoming
                  </span>
                ) : null}
                <PostDateLabel post={post} />
                <span className="truncate">by {post.author || "Unknown"}</span>
              </div>
              {lastChange ? (
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {CHANGE_VERBS[lastChange.action]} by {lastChange.name} on{" "}
                  {format(new Date(lastChange.at), "MMM d, yyyy")}
                </p>
              ) : null}
            </div>

            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="relative z-10 col-start-4 row-start-1 -my-3 h-11 w-11 shrink-0 touch-manipulation self-start sm:row-span-2 sm:my-0 sm:h-9 sm:w-9 sm:self-center"
                  aria-label={`Actions for ${post.title}`}
                >
                  <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="z-[100] min-w-[11rem]">
                {onEdit ? (
                  <DropdownMenuItem className={MENU_ITEM} onSelect={onEdit}>
                    <Edit className="h-4 w-4" aria-hidden="true" />
                    Edit
                  </DropdownMenuItem>
                ) : null}
                {post.link ? (
                  <DropdownMenuItem asChild className={MENU_ITEM}>
                    <a href={post.link} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      Open link
                    </a>
                  </DropdownMenuItem>
                ) : null}
                {onEdit || post.link ? <DropdownMenuSeparator /> : null}
                <DropdownMenuItem
                  className={MENU_ITEM}
                  disabled={position === 1 || isDragDisabled}
                  onSelect={() => onMove("top")}
                >
                  <ArrowUpToLine className="h-4 w-4" aria-hidden="true" />
                  Move to top
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={MENU_ITEM}
                  disabled={!canMoveUp || isDragDisabled}
                  onSelect={() => onMove("up")}
                >
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  Move up
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={MENU_ITEM}
                  disabled={!canMoveDown || isDragDisabled}
                  onSelect={() => onMove("down")}
                >
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  Move down
                </DropdownMenuItem>
                {onDelete ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className={cn(MENU_ITEM, "text-red-400 focus:bg-red-500/15 focus:text-red-300")}
                      onSelect={onDelete}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      Delete
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </Collapse>
    </li>
  );
}

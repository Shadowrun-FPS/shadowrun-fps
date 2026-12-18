"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { ToastAction } from "@/components/ui/toast";
import { DeletedPosts } from "./deleted-posts";
import { ManagePostRow } from "./manage-post-row";
import { FileText, Loader2, RefreshCw, Search, X } from "lucide-react";
import { PostDialog } from "./post-dialog";
import { POST_TYPE_META } from "@/lib/post-display";
import { movePost } from "@/lib/post-order";
import type { ManagedPost } from "@/types";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

/** How long a deleted row takes to fold shut; matches `Collapse`. */
const COLLAPSE_MS = 300;

interface PostManagerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Show the Edit and Delete buttons. */
  canManagePosts?: boolean;
}

export function PostManager({
  open,
  onOpenChange,
  canManagePosts = true,
}: PostManagerProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [posts, setPosts] = useState<ManagedPost[]>([]);
  // The list is only replaced by a spinner before the first load, so later
  // reloads keep the reader's place.
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [editPost, setEditPost] = useState<ManagedPost | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [restoredId, setRestoredId] = useState<string | null>(null);
  const removeTimer = useRef<ReturnType<typeof setTimeout>>();
  const [trashVersion, setTrashVersion] = useState(0);
  const [isReordering, setIsReordering] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [isDragging, setIsDragging] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const fetchPosts = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const response = await fetch("/api/posts/manage", { cache: "no-store" });
      if (!response.ok) {
        throw new Error("Failed to fetch posts");
      }
      setPosts(await response.json());
    } catch (error) {
      if (process.env.NODE_ENV === "development") {
        console.error("Error fetching posts:", error);
      }
      toast({
        title: "Error",
        description: "Failed to load posts",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [toast]);

  // Load when the window opens, and again after the edit window closes.
  useEffect(() => {
    if (open && !editPost) void fetchPosts();
  }, [open, editPost, fetchPosts]);

  const restorePost = useCallback(
    async (postId: string) => {
      try {
        const response = await fetch(`/api/posts/${postId}`, { method: "POST" });
        if (!response.ok) throw new Error("Failed to restore post");
        // Undo can arrive while the row is still folding shut; it just reopens.
        clearTimeout(removeTimer.current);
        setRemovingId(null);
        setRestoredId(postId);
        toast({ title: "Post restored", description: "It is back on the events page." });
        router.refresh();
        setTrashVersion((current) => current + 1);
        await fetchPosts();
      } catch {
        toast({
          title: "Error",
          description: "Failed to restore post",
          variant: "destructive",
        });
      }
    },
    [fetchPosts, router, toast]
  );

  /** Folds the row shut, then takes it out of the list. */
  const removeRow = (postId: string) => {
    const drop = () => setPosts((current) => current.filter((post) => post._id !== postId));
    clearTimeout(removeTimer.current);
    setRestoredId(null);
    setRemovingId(postId);
    removeTimer.current = setTimeout(() => {
      drop();
      setRemovingId(null);
    }, COLLAPSE_MS);
  };

  // No question first: Undo and Recently deleted put it back.
  const handleDelete = async ({ _id: deletedId, title }: ManagedPost) => {
    try {
      const response = await fetch(`/api/posts/${deletedId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete post");
      }

      toast({
        title: "Post deleted",
        description: `"${title}" is in Recently deleted.`,
        duration: 10000,
        action: (
          <ToastAction altText="Undo deleting the post" onClick={() => void restorePost(deletedId)}>
            Undo
          </ToastAction>
        ),
      });
      setTrashVersion((current) => current + 1);

      router.refresh();
      removeRow(deletedId);
    } catch (error) {
      if (process.env.NODE_ENV === "development") {
        console.error("Error deleting post:", error);
      }
      toast({
        title: "Error",
        description: "Failed to delete post",
        variant: "destructive",
      });
    }
  };

  /** Saves a new order. The list changes at once and goes back if saving fails. */
  const saveOrder = async (ordered: ManagedPost[], movedId: string) => {
    setIsReordering(true);
    const reordered = ordered.map((post, index) => ({ ...post, order: index }));
    setPosts(reordered);

    try {
      const response = await fetch("/api/posts/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movedId,
          posts: reordered.map(({ _id, order }) => ({ _id, order })),
        }),
      });
      if (!response.ok) {
        throw new Error("Failed to reorder posts");
      }

      toast({ title: "Order saved" });
      // Reload the server-rendered public list with the new order
      router.refresh();
    } catch (error) {
      if (process.env.NODE_ENV === "development") {
        console.error("Error reordering posts:", error);
      }
      toast({
        title: "Error",
        description: "Failed to reorder posts",
        variant: "destructive",
      });
    } finally {
      // Either way, show what is stored.
      await fetchPosts();
      setIsReordering(false);
    }
  };

  /** Moves a post to where another one is. */
  const moveTo = (postId: string, targetId: string) => {
    if (isReordering) return;
    const ordered = movePost(posts, postId, targetId);
    if (ordered !== posts) void saveOrder(ordered, postId);
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setIsDragging(false);
    if (over) moveTo(String(active.id), String(over.id));
  };

  // Spoken to screen reader users while they carry a row with the keyboard.
  const titleOf = (id: string | number) => posts.find((post) => post._id === id)?.title ?? "post";
  const placeOf = (id: string | number) => posts.findIndex((post) => post._id === id) + 1;
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${titleOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${titleOf(active.id)} is over position ${placeOf(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `${titleOf(active.id)} dropped at position ${placeOf(over.id)}.`
        : `${titleOf(active.id)} dropped.`,
    onDragCancel: ({ active }) => `${titleOf(active.id)} was not moved.`,
  };

  const query = searchQuery.trim().toLowerCase();
  // `posts` is kept in display order; filtering only hides some of them.
  const visiblePosts = posts.filter(
    (post) =>
      (filterType === "all" || post.type === filterType) &&
      (!query ||
        [post.title, post.description, post.author].some((text) =>
          text?.toLowerCase().includes(query)
        ))
  );
  const postTypes = Array.from(new Set(posts.map((post) => post.type))).sort();

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          // Escape puts a carried row back instead of closing the window.
          onEscapeKeyDown={(event) => isDragging && event.preventDefault()}
          className="max-h-[min(100dvh-1rem,calc(100vh-2rem))] w-[calc(100vw-1rem)] max-w-[min(100vw-1rem,900px)] overflow-y-auto overflow-x-hidden rounded-2xl border-border/60 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] shadow-xl sm:max-h-[85vh] sm:max-w-[900px] sm:p-4 md:p-6">
          <DialogHeader className="border-b border-border/40 pb-3 pr-12 text-left sm:pr-16">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <DialogTitle className="text-lg font-bold md:text-xl">Manage Posts</DialogTitle>
                <DialogDescription className="mt-1 text-xs sm:text-sm">
                  Drag a handle to reorder. Tap a post to edit it.
                </DialogDescription>
              </div>
              <Button
                variant="outline"
                size="icon"
                onClick={() => void fetchPosts()}
                disabled={isRefreshing}
                className="h-11 w-11 shrink-0 touch-manipulation sm:h-9 sm:w-9"
                aria-label="Refresh posts"
                title="Refresh posts"
              >
                <RefreshCw
                  className={cn("h-4 w-4", isRefreshing && "animate-spin")}
                  aria-hidden="true"
                />
              </Button>
            </div>
          </DialogHeader>

          {posts.length > 0 && (
            <div className="flex flex-col gap-2 pt-3 sm:flex-row">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  type="text"
                  placeholder="Search posts"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-11 rounded-xl pl-9 pr-10 sm:h-10"
                  aria-label="Search posts by title, description or author"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label="Clear search"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
              <Select value={filterType} onValueChange={setFilterType}>
                <SelectTrigger
                  aria-label="Post type"
                  className="h-11 rounded-xl sm:h-10 sm:w-44"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" className="z-[100]">
                  <SelectItem value="all">All types ({posts.length})</SelectItem>
                  {postTypes.map((type) => (
                    <SelectItem key={type} value={type}>
                      {POST_TYPE_META[type].pluralLabel} (
                      {posts.filter((post) => post.type === type).length})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="mt-3">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-12" role="status">
                <Loader2 className="mb-3 h-8 w-8 animate-spin text-muted-foreground" />
                <p className="text-sm text-muted-foreground">Loading posts...</p>
              </div>
            ) : visiblePosts.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/60 bg-muted/5 px-4 py-12 text-center">
                <FileText className="mb-3 h-8 w-8 text-muted-foreground" aria-hidden="true" />
                <h3 className="mb-1 font-semibold">No posts found</h3>
                <p className="max-w-sm text-sm text-muted-foreground">
                  {posts.length > 0
                    ? "Try adjusting your search or filter."
                    : "Create your first post to share events and news with the community."}
                </p>
              </div>
            ) : (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                accessibility={{ announcements }}
                onDragStart={() => setIsDragging(true)}
                onDragCancel={() => setIsDragging(false)}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={visiblePosts.map((post) => post._id)}
                  strategy={verticalListSortingStrategy}
                >
                  <ul aria-busy={isReordering}>
                    {visiblePosts.map((post, index) => (
                      <ManagePostRow
                        key={post._id}
                        post={post}
                        position={posts.indexOf(post) + 1}
                        canMoveUp={index > 0}
                        canMoveDown={index < visiblePosts.length - 1}
                        onMove={(to) => {
                          // Up and down go past the neighbor on screen, which may be
                          // several places away in the full list.
                          const target =
                            to === "top"
                              ? posts[0]
                              : visiblePosts[to === "up" ? index - 1 : index + 1];
                          if (target) moveTo(post._id, target._id);
                        }}
                        onEdit={canManagePosts ? () => setEditPost(post) : null}
                        onDelete={canManagePosts ? () => void handleDelete(post) : null}
                        isDragDisabled={isReordering}
                        isRemoving={removingId === post._id}
                        isEntering={restoredId === post._id}
                      />
                    ))}
                  </ul>
                </SortableContext>
              </DndContext>
            )}
            {canManagePosts ? (
              <DeletedPosts version={trashVersion} onRestore={restorePost} />
            ) : null}
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Post Dialog */}
      {editPost && (
        <PostDialog
          open={!!editPost}
          onOpenChange={(open) => {
            if (!open) setEditPost(null);
          }}
          initialData={editPost}
        />
      )}
    </>
  );
}

"use client";

import { RecentlyDeleted } from "@/components/ui/recently-deleted";

interface DeletedPostsProps {
  /** Changes whenever a post is deleted or restored, so the list reloads. */
  version: number;
  onRestore: (postId: string) => Promise<void>;
}

const postUrl = (id: string) => `/api/posts/${id}`;

export function DeletedPosts(props: DeletedPostsProps) {
  return (
    <RecentlyDeleted
      {...props}
      listUrl="/api/posts/deleted"
      itemUrl={postUrl}
      noun="post"
      consequence="and its uploaded cover, if no other post uses it, will be removed."
    />
  );
}

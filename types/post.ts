export const POST_TYPES = ["EVENT", "NEWS"] as const;

/** Retired type. Stored posts and old links using it are treated as `NEWS`. */
export const LEGACY_ARTICLE_TYPE = "ARTICLE";

export type PostType = (typeof POST_TYPES)[number];

/** Archive filter: every post type or one of them. */
export type PostTypeFilter = "all" | PostType;

/** A post exactly as the API stores and serves it (plain, JSON-safe values). */
export interface Post {
  _id: string;
  title: string;
  description: string;
  imageUrl: string;
  type: PostType;
  /** Optional external page the card opens. Empty when the post is read in the sheet. */
  link: string;
  author: string;
  authorId: string;
  /** ISO timestamp of the stored date. */
  date: string;
  /** Calendar day (`YYYY-MM-DD`) readers see. Legacy posts hold a full ISO timestamp. */
  datePublished: string;
  /** Exact start of an event (ISO instant). Absent when the post only has a day. */
  startsAt?: string;
  published: boolean;
  order: number;
  updatedAt?: string;
}

/** The last thing an admin did to a post. */
export interface PostChange {
  action: "edited" | "moved" | "restored";
  name: string;
  /** ISO timestamp. */
  at: string;
}

/** A post as the manager sees it. Who changed it is not sent to visitors. */
export interface ManagedPost extends Post {
  lastChange?: PostChange;
}

/** A post in the trash. It stays stored until someone removes it for good. */
export interface DeletedPost extends Post {
  /** ISO timestamp of the deletion. */
  deletedAt: string;
  /** Empty for posts deleted before names were recorded. */
  deletedByName: string;
}

/** Values the composer submits when creating or editing a post. */
export interface PostFormValues {
  title: string;
  description: string;
  imageUrl: string;
  type: PostType;
  link: string;
  author: string;
  /** Event start as `HH:mm` in the editor's time zone. Empty for no set time. */
  startTime: string;
}

/** An image already in the media bucket that a post can reuse. */
export interface PostMediaLibraryImage {
  url: string;
  /** ISO timestamp of the upload. */
  uploadedAt: string;
}

export interface PostMediaUploadResult {
  url: string;
}

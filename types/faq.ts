/** The release a fix applies to: the main list, or only the original GFWL one. */
export type FaqVersion = "main" | "gfwl";

/** FAQ document as stored and served for the troubleshoot page. */
export interface FAQ {
  _id: string;
  title: string;
  content: string;
  list: string[];
  href: string;
  link: string;
  category: string;
  order: number;
  /** Which release it is for. Older entries have none and are sorted by their words. */
  version?: FaqVersion;
  /** Steps are numbered rather than bulleted. */
  numbered?: boolean;
  /** Who last changed the text. Sent to editors only. */
  editedAt?: string;
  editedByName?: string;
}

/** Values the FAQ editor submits when creating or editing. */
export interface FAQFormValues {
  _id?: string;
  title: string;
  content: string;
  list: string[];
  href: string;
  link: string;
  category: string;
  version?: FaqVersion;
  numbered?: boolean;
  editedAt?: string;
}

/** An entry in the trash. */
export interface DeletedFaq extends FAQ {
  deletedAt: string;
  deletedByName?: string;
}

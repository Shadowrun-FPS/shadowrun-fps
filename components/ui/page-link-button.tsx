"use client";

import { CopyLinkButton } from "@/components/ui/copy-link-button";

/** Copies the address of a page on this site, on whichever host is serving it. */
export function PageLinkButton({ path, className }: { path: string; className?: string }) {
  return (
    <CopyLinkButton className={className} getUrl={() => `${window.location.origin}${path}`} />
  );
}

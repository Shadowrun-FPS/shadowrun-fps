"use client";

import { format } from "date-fns";
import { ExternalLink } from "lucide-react";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { CommandText } from "@/components/docs/command-text";
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Collapse } from "@/components/ui/collapse";
import { CopyLinkButton } from "@/components/ui/copy-link-button";
import { isWebAddress } from "@/lib/faq-input";
import { cn } from "@/lib/utils";
import type { FAQ } from "@/types";

export interface FaqRowProps {
  faq: FAQ;
  /** Editors' drag handle and actions, on either side of the title. */
  handle?: ReactNode;
  menu?: ReactNode;
  /** Set by the drag and drop wrapper. */
  rowRef?: (node: HTMLElement | null) => void;
  style?: CSSProperties;
  isDragging?: boolean;
  /** Just deleted: the row folds shut before it leaves the list. */
  isRemoving?: boolean;
  /** Just restored: the row folds open as it arrives. */
  isEntering?: boolean;
}

/** One fix: its title, which opens the answer. */
export function FaqRow({
  faq,
  handle,
  menu,
  rowRef,
  style,
  isDragging,
  isRemoving,
  isEntering,
}: FaqRowProps) {
  const [hasEntered, setHasEntered] = useState(!isEntering);
  const isShown = hasEntered && !isRemoving;

  // A restored row is painted closed once, so there is something to open from.
  useEffect(() => {
    if (hasEntered) return;
    const timer = setTimeout(() => setHasEntered(true), 20);
    return () => clearTimeout(timer);
  }, [hasEntered]);

  return (
    <li
      id={`faq-${faq._id}`}
      ref={rowRef}
      style={style}
      className={cn("relative max-md:scroll-mt-16", isDragging && "z-20")}
    >
      {isDragging ? (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 inset-y-1.5 rounded-xl shadow-2xl shadow-black/70"
        />
      ) : null}
      <Collapse open={isShown}>
        <div
          className={cn(
            "py-1.5 transition-opacity duration-300 motion-reduce:transition-none",
            !isShown && "opacity-0"
          )}
        >
          <div
            className={cn(
              "relative w-full min-w-0 rounded-xl border shadow-sm transition-colors duration-200",
              isDragging
                ? "border-primary/80 bg-background"
                : "border-border/60 bg-card/50 hover:border-border/80 hover:bg-card/80"
            )}
          >
            <AccordionItem
              value={`item-${faq._id}`}
              className="mb-0 w-full min-w-0 overflow-hidden rounded-xl border-0 bg-transparent data-[state=open]:bg-transparent data-[state=open]:shadow-none"
            >
              <div className="flex w-full min-w-0 items-stretch">
                {handle}
                <AccordionTrigger
                  className={cn(
                    "min-h-[44px] min-w-0 flex-1 touch-manipulation rounded-none bg-transparent px-3 py-3 text-base font-semibold hover:bg-transparent hover:text-foreground hover:no-underline active:bg-transparent group-data-[state=open]:bg-transparent group-data-[state=open]:text-primary sm:px-5 sm:py-4 sm:text-lg",
                    handle ? "pl-1 sm:pl-2" : null,
                    menu ? "pr-2 sm:pr-3" : null
                  )}
                >
                  {faq.title}
                </AccordionTrigger>
                {menu}
              </div>
              <AccordionContent className="p-0">
                <div className="space-y-4 px-4 pb-5 pt-1 sm:px-5 sm:pb-6 sm:pt-2">
                  {faq.content ? (
                    <p className="text-sm leading-relaxed text-foreground/90 sm:text-base">
                      <CommandText text={faq.content} />
                    </p>
                  ) : null}
                  {faq.list && faq.list.length > 0 ? (
                    <ul
                      className={cn(
                        "mb-1 space-y-2.5 pl-5 sm:pl-6",
                        faq.numbered ? "list-decimal" : "list-disc"
                      )}
                    >
                      {faq.list.map((item, i) => (
                        <li key={i} className="text-sm leading-relaxed text-foreground/90 sm:text-base">
                          <CommandText text={item} />
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {isWebAddress(faq.href) ? (
                    <Button
                      asChild
                      variant="outline"
                      className="border-primary/20 text-primary hover:border-primary/40 hover:bg-primary/10 hover:text-primary/90"
                    >
                      <a
                        href={faq.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${faq.link || "Download fix"} (opens in new window)`}
                      >
                        {faq.link || "Download fix"}
                        <ExternalLink aria-hidden />
                      </a>
                    </Button>
                  ) : null}
                  <div>
                    <CopyLinkButton
                      getUrl={() => `${window.location.origin}/troubleshoot#faq-${faq._id}`}
                      className="min-h-[2.75rem] sm:min-h-0"
                    />
                  </div>
                  {faq.editedByName && faq.editedAt ? (
                    <p className="text-xs text-muted-foreground">
                      Last edited by {faq.editedByName} on {format(new Date(faq.editedAt), "MMM d, yyyy")}
                    </p>
                  ) : null}
                </div>
              </AccordionContent>
            </AccordionItem>
          </div>
        </div>
      </Collapse>
    </li>
  );
}

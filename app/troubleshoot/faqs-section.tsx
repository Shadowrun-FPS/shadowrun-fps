"use client";

import { useState, useEffect, useMemo, useRef, useCallback, Fragment } from "react";
import { useSession } from "next-auth/react";
import { safeLog } from "@/lib/security";
import { Accordion } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PlusCircle, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { FaqRow, type FaqRowProps } from "./faq-row";
import { faqVersion } from "@/lib/faq-text";
import { moveWithinGroup } from "@/lib/faq-order";
import { useToast } from "@/components/ui/use-toast";
import { ToastAction } from "@/components/ui/toast";
import type { FAQ } from "@/types";

const FAQS_CACHE_KEY = "/api/faqs?category=errors";

/** How long a deleted row takes to fold shut; matches `Collapse`. */
const COLLAPSE_MS = 300;

interface UserPermissions {
  canManageContent?: boolean;
}

interface FAQsSectionProps {
  initialFaqs?: FAQ[];
}

export function FAQsSection({ initialFaqs = [] }: FAQsSectionProps) {
  const { data: session } = useSession();
  const [faqs, setFaqs] = useState<FAQ[]>(initialFaqs);
  const [loading, setLoading] = useState(initialFaqs.length === 0);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingFaq, setEditingFaq] = useState<FAQ | null>(null);
  const [userPermissions, setUserPermissions] =
    useState<UserPermissions | null>(null);
  const [openItem, setOpenItem] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  // The menus, drag and drop and trash, downloaded only for editors.
  const [editor, setEditor] = useState<typeof import("./faq-editor") | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [removingIds, setRemovingIds] = useState<string[]>([]);
  const [restoredId, setRestoredId] = useState<string | null>(null);
  const [trashVersion, setTrashVersion] = useState(0);
  const removeTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const { toast } = useToast();

  useEffect(() => {
    if (!session?.user) {
      setUserPermissions(null);
      return;
    }

    const fetchPermissions = async () => {
      try {
        const { deduplicatedFetch } = await import(
          "@/lib/request-deduplication"
        );
        const userData = await deduplicatedFetch<{
          permissions: {
            canManageContent: boolean;
          };
        }>("/api/user/data", {
          ttl: 60000,
        });
        setUserPermissions(userData.permissions);
      } catch (error) {
        safeLog.error("Error fetching permissions:", error);
        setUserPermissions(null);
      }
    };

    void fetchPermissions();
  }, [session]);

  const canManageContent = userPermissions?.canManageContent ?? false;

  useEffect(() => {
    // Prefer SSR data so FAQ answers are in the initial HTML for search/AI crawlers.
    if (initialFaqs.length > 0) {
      setLoading(false);
      return;
    }

    const fetchFAQs = async () => {
      try {
        const { deduplicatedFetch } = await import(
          "@/lib/request-deduplication"
        );
        const data = await deduplicatedFetch<FAQ[]>(FAQS_CACHE_KEY, {
          ttl: 300000,
        });
        setFaqs(data);
      } catch (error) {
        safeLog.error("Error fetching FAQs:", error);
      } finally {
        setLoading(false);
      }
    };

    void fetchFAQs();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only; SSR payload seeds state
  }, []);

  /** Editors read straight from the database, past every cache. */
  const refreshFaqs = useCallback(async () => {
    try {
      const response = await fetch("/api/faqs/manage", { cache: "no-store" });
      if (!response.ok) throw new Error("Failed to fetch FAQs");
      setFaqs(await response.json());
    } catch (error) {
      safeLog.error("Error refreshing FAQs:", error);
    }
  }, []);

  useEffect(() => {
    if (!canManageContent) {
      setEditor(null);
      return;
    }
    // The controls wait for the stored entries, so nobody edits an old copy.
    void Promise.all([import("./faq-editor"), refreshFaqs()]).then(([module]) =>
      setEditor(module)
    );
  }, [canManageContent, refreshFaqs]);

  // Current fixes first, then the ones for the original GFWL release.
  const query = searchQuery.trim().toLowerCase();
  const groups = useMemo(() => {
    const matches = faqs.filter(
      (faq) =>
        !query ||
        [faq.title, faq.content, ...(faq.list ?? []), faq.link]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(query)
    );
    return [
      { id: "current", heading: null, faqs: matches.filter((faq) => faqVersion(faq) === "main") },
      { id: "gfwl", heading: "Original GFWL version", faqs: matches.filter((faq) => faqVersion(faq) === "gfwl") },
    ].filter((group) => group.faqs.length > 0);
  }, [faqs, query]);

  // A shared link such as /troubleshoot#faq-123 opens that fix.
  const isEditing = editor !== null;
  useEffect(() => {
    if (loading) return;
    let timer: number | undefined;
    const openLinked = () => {
      const id = window.location.hash.match(/^#faq-([\w-]+)$/)?.[1];
      if (!id) return;
      setSearchQuery("");
      setOpenItem(`item-${id}`);
      window.clearTimeout(timer);
      timer = window.setTimeout(
        () => document.getElementById(`faq-${id}`)?.scrollIntoView(),
        100
      );
    };

    openLinked();
    window.addEventListener("hashchange", openLinked);
    return () => {
      window.removeEventListener("hashchange", openLinked);
      window.clearTimeout(timer);
    };
    // Editors' buttons load late and push the list down, so aim again when they do.
  }, [loading, isEditing]);

  /** Saves a new order. The list changes at once and goes back if saving fails. */
  const saveOrder = async (ordered: FAQ[]) => {
    setIsSaving(true);
    const reordered = ordered.map((faq, order) => ({ ...faq, order }));
    setFaqs(reordered);
    try {
      const response = await fetch("/api/faqs/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          faqs: reordered.map(({ _id, order }) => ({ _id, order })),
        }),
      });
      if (!response.ok) throw new Error("Failed to update FAQ order");
      toast({ title: "Order saved" });
    } catch (error) {
      safeLog.error("Error updating FAQ order:", error);
      toast({
        title: "Error",
        description: "Failed to update FAQ order. Please try again.",
        variant: "destructive",
      });
    } finally {
      // Either way, show what is stored.
      await refreshFaqs();
      setIsSaving(false);
    }
  };

  const restoreFaq = async (id: string) => {
    try {
      const response = await fetch(`/api/faqs/${id}`, { method: "POST" });
      if (!response.ok) throw new Error("Failed to restore FAQ");
      // Undo can arrive while the row is still folding shut; it just reopens.
      clearTimeout(removeTimers.current.get(id));
      setRemovingIds((current) => current.filter((entry) => entry !== id));
      setRestoredId(id);
      toast({ title: "Fix restored" });
      setTrashVersion((current) => current + 1);
      await refreshFaqs();
    } catch {
      toast({ title: "Error", description: "Failed to restore the fix", variant: "destructive" });
    }
  };

  // No question first: Undo and Recently deleted put it back.
  const handleDelete = async ({ _id: id, title }: FAQ) => {
    try {
      const response = await fetch(`/api/faqs/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Failed to delete FAQ");

      toast({
        title: "Fix deleted",
        description: `"${title}" is in Recently deleted.`,
        duration: 10000,
        action: (
          <ToastAction altText="Undo deleting the fix" onClick={() => void restoreFaq(id)}>
            Undo
          </ToastAction>
        ),
      });
      setTrashVersion((current) => current + 1);
      setRestoredId(null);
      setRemovingIds((current) => [...current, id]);
      removeTimers.current.set(
        id,
        setTimeout(() => {
          setFaqs((current) => current.filter((faq) => faq._id !== id));
          setRemovingIds((current) => current.filter((entry) => entry !== id));
        }, COLLAPSE_MS)
      );
    } catch (error) {
      safeLog.error("Error deleting FAQ:", error);
      toast({ title: "Error", description: "Failed to delete the fix", variant: "destructive" });
    }
  };

  const switchVersion = async (faq: FAQ) => {
    const version = faqVersion(faq) === "gfwl" ? "main" : "gfwl";
    try {
      const response = await fetch(`/api/faqs/${faq._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version }),
      });
      if (!response.ok) throw new Error("Failed to move FAQ");
      toast({ title: version === "gfwl" ? "Moved to Original GFWL" : "Moved to the main list" });
      await refreshFaqs();
    } catch (error) {
      safeLog.error("Error moving FAQ:", error);
      toast({ title: "Error", description: "Failed to move the fix", variant: "destructive" });
    }
  };

  const openDialog = (faq: FAQ | null) => {
    setEditingFaq(faq);
    setIsDialogOpen(true);
  };

  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-20 bg-muted animate-pulse rounded-xl" />
        ))}
      </div>
    );
  }

  const renderRow = (faq: FAQ, parts: Partial<FaqRowProps> = {}) => (
    <FaqRow
      key={faq._id}
      faq={faq}
      isRemoving={removingIds.includes(faq._id)}
      isEntering={restoredId === faq._id}
      {...parts}
    />
  );

  return (
    <>
      <div className="space-y-4 sm:space-y-5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search errors or fixes…"
            aria-label="Search FAQs"
            className={cn(
              "h-11 rounded-xl border-2 pl-9 text-base touch-manipulation sm:h-10 sm:text-sm",
              query ? "pr-10" : "pr-3"
            )}
          />
          {query ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          ) : null}
        </div>

        {canManageContent && editor ? (
          <div className="flex justify-end">
            <Button
              onClick={() => openDialog(null)}
              className="h-11 w-full gap-2 px-4 touch-manipulation sm:w-auto md:h-10"
            >
              <PlusCircle className="h-4 w-4" />
              Add FAQ
            </Button>
          </div>
        ) : null}

        {groups.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/60 bg-muted/5 px-4 py-8 text-center">
            <p className="text-sm font-medium text-foreground sm:text-base">
              No matching fixes
            </p>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
              Try a different error code or keyword.
            </p>
          </div>
        ) : (
          <Accordion
            type="single"
            collapsible
            value={openItem}
            onValueChange={setOpenItem}
            className="w-full"
          >
            {groups.map((group) => {
              const ids = group.faqs.map((faq) => faq._id);
              return (
                <Fragment key={group.id}>
                  {group.heading ? (
                    <h3 className="pb-1.5 pt-5 text-base font-semibold text-foreground sm:text-lg">
                      {group.heading}
                    </h3>
                  ) : null}
                  {editor ? (
                    <editor.EditableFaqGroup
                      faqs={group.faqs}
                      canReorder={!query}
                      isSaving={isSaving}
                      onMove={(id, targetId) => {
                        if (isSaving) return;
                        const ordered = moveWithinGroup(faqs, ids, id, targetId);
                        if (ordered !== faqs) void saveOrder(ordered);
                      }}
                      onEdit={openDialog}
                      onDelete={(faq) => void handleDelete(faq)}
                      onSwitchVersion={(faq) => void switchVersion(faq)}
                      renderRow={renderRow}
                    />
                  ) : (
                    <ul>{group.faqs.map((faq) => renderRow(faq))}</ul>
                  )}
                </Fragment>
              );
            })}
          </Accordion>
        )}

        {editor ? <editor.DeletedFaqs version={trashVersion} onRestore={restoreFaq} /> : null}
      </div>

      {isDialogOpen && editor ? (
        <editor.FAQDialog
          onClose={() => setIsDialogOpen(false)}
          initialData={editingFaq}
          onSaved={() => void refreshFaqs()}
          onStale={() => void refreshFaqs()}
        />
      ) : null}
    </>
  );
}

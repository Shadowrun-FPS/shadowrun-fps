"use client";

import { format } from "date-fns";
import { ChevronDown, Loader2, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { HoldButton } from "@/components/ui/hold-button";
import { useToast } from "@/components/ui/use-toast";
import { cn } from "@/lib/utils";

export interface DeletedEntry {
  _id: string;
  title: string;
  deletedAt: string;
  deletedByName?: string;
}

interface RecentlyDeletedProps {
  /** Returns the deleted entries, newest first. */
  listUrl: string;
  /** The address of one entry, which takes `DELETE ?permanent=1`. */
  itemUrl: (id: string) => string;
  /** What one entry is called, such as "post". */
  noun: string;
  /** Finishes the sentence that starts with the title when asking to delete for good. */
  consequence: string;
  /** Changes whenever an entry is deleted or restored, so the list reloads. */
  version: number;
  onRestore: (id: string) => Promise<void>;
}

/** The trash: deleted entries that can still be brought back. */
export function RecentlyDeleted({
  listUrl,
  itemUrl,
  noun,
  consequence,
  version,
  onRestore,
}: RecentlyDeletedProps) {
  const { toast } = useToast();
  const [entries, setEntries] = useState<DeletedEntry[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmEntry, setConfirmEntry] = useState<DeletedEntry | null>(null);

  useEffect(() => {
    let isCancelled = false;
    fetch(listUrl, { cache: "no-store" })
      .then((response) => (response.ok ? (response.json() as Promise<DeletedEntry[]>) : []))
      .then((data) => {
        if (!isCancelled) setEntries(data);
      })
      .catch(() => {
        if (!isCancelled) setEntries([]);
      });
    return () => {
      isCancelled = true;
    };
  }, [listUrl, version]);

  if (entries.length === 0) return null;

  const restore = async (id: string) => {
    setBusyId(id);
    await onRestore(id);
    setBusyId(null);
  };

  const removeForever = async ({ _id }: DeletedEntry) => {
    setBusyId(_id);
    try {
      const response = await fetch(`${itemUrl(_id)}?permanent=1`, { method: "DELETE" });
      if (!response.ok) throw new Error("Failed to delete");
      setEntries((current) => current.filter((entry) => entry._id !== _id));
    } catch {
      toast({
        title: "Error",
        description: `The ${noun} could not be deleted for good`,
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="mt-6 border-t border-border/40 pt-3">
      <Button
        type="button"
        variant="ghost"
        onClick={() => setIsOpen((current) => !current)}
        aria-expanded={isOpen}
        className="min-h-[2.75rem] w-full justify-between px-2"
      >
        <span>Recently deleted ({entries.length})</span>
        <ChevronDown
          className={cn("h-4 w-4 transition-transform motion-reduce:transition-none", isOpen && "rotate-180")}
          aria-hidden="true"
        />
      </Button>

      {isOpen ? (
        <ul className="mt-2 space-y-2">
          {entries.map((entry) => (
            <li
              key={entry._id}
              className="flex flex-wrap items-center gap-2 rounded-lg border border-border/60 px-3 py-2"
            >
              <span className="min-w-0 flex-1 basis-40">
                <span className="block truncate text-sm font-medium">{entry.title}</span>
                <span className="block text-xs text-muted-foreground">
                  Deleted {format(new Date(entry.deletedAt), "MMM d, yyyy")}
                  {entry.deletedByName ? ` by ${entry.deletedByName}` : ""}
                </span>
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busyId !== null}
                onClick={() => void restore(entry._id)}
                className="min-h-[2.75rem] sm:min-h-0"
              >
                {busyId === entry._id ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                )}
                Restore
              </Button>
              <HoldButton
                variant="ghost"
                size="sm"
                disabled={busyId !== null}
                onConfirm={() => void removeForever(entry)}
                onFallback={() => setConfirmEntry(entry)}
                className="min-h-[2.75rem] text-red-400 hover:bg-red-500/15 hover:text-red-300 sm:min-h-0"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Hold to delete forever
              </HoldButton>
            </li>
          ))}
        </ul>
      ) : null}

      <AlertDialog
        open={confirmEntry !== null}
        onOpenChange={(open) => !open && setConfirmEntry(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete forever?</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{confirmEntry?.title}&rdquo; {consequence} This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col gap-2 sm:flex-row sm:gap-0">
            <AlertDialogCancel className="min-h-[44px] w-full sm:min-h-0 sm:w-auto">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => confirmEntry && void removeForever(confirmEntry)}
              className="min-h-[44px] w-full bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:hover:bg-destructive sm:min-h-0 sm:w-auto"
            >
              Delete forever
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

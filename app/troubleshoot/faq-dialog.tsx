"use client";

import { AlertCircle, Loader2 } from "lucide-react";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import { FAQ_LIMITS, isWebAddress } from "@/lib/faq-input";
import { faqVersion, splitCommands } from "@/lib/faq-text";
import { safeLog } from "@/lib/security";
import { cn } from "@/lib/utils";
import type { FAQ, FaqVersion } from "@/types";
import { StepsField, newStep, type Step } from "./steps-field";

const FIELD =
  "min-h-[44px] w-full border-2 text-base touch-manipulation transition-colors focus:border-primary/50 sm:min-h-[40px] sm:text-sm";

const VERSIONS: { value: FaqVersion; label: string }[] = [
  { value: "main", label: "Main list" },
  { value: "gfwl", label: "Original GFWL" },
];

/** Shown once a field is nearly full. */
function Remaining({ value, limit }: { value: string; limit: number }) {
  if (value.length < limit * 0.8) return null;
  return (
    <p className="text-right text-xs tabular-nums text-muted-foreground">
      {value.length} / {limit}
    </p>
  );
}

interface FAQDialogProps {
  onClose: () => void;
  /** The entry being edited, or null for a new one. */
  initialData: FAQ | null;
  onSaved: () => void;
  /** Someone else saved first, so the list behind is out of date. */
  onStale: () => void;
}

export function FAQDialog({ onClose, initialData, onSaved, onStale }: FAQDialogProps) {
  const { toast } = useToast();
  const [title, setTitle] = useState(initialData?.title ?? "");
  const [content, setContent] = useState(initialData?.content ?? "");
  const [steps, setSteps] = useState<Step[]>(() =>
    initialData?.list.length ? initialData.list.map(newStep) : [newStep()]
  );
  const [href, setHref] = useState(initialData?.href ?? "");
  const [link, setLink] = useState(initialData?.link ?? "");
  const [numbered, setNumbered] = useState(initialData?.numbered ?? false);
  // Null means nobody has chosen, and the wording decides.
  const [chosenVersion, setVersion] = useState<FaqVersion | null>(initialData?.version ?? null);

  const [problem, setProblem] = useState<string | null>(null);
  /** Set when someone else saved this entry after it was opened. */
  const [theirEdit, setTheirEdit] = useState<{ editedAt: string | null } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false);

  const list = steps.map((step) => step.text.trim()).filter(Boolean);
  const version = chosenVersion ?? faqVersion({ title, content, list });
  const commands = Array.from(
    new Set(
      [content, ...list].flatMap((text) =>
        splitCommands(text).filter((part) => part.isCommand).map((part) => part.text)
      )
    )
  );

  const draft = JSON.stringify([title, content, list, href, link, numbered, chosenVersion]);
  const [savedDraft] = useState(draft);
  const isDirty = draft !== savedDraft;

  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  const requestClose = () => {
    if (isSaving) return;
    if (isDirty) setIsConfirmingDiscard(true);
    else onClose();
  };

  const findProblem = () => {
    if (!title.trim()) return "Give the fix a title.";
    if (Boolean(href.trim()) !== Boolean(link.trim())) {
      return "Fill in both the link URL and link text, or leave both empty.";
    }
    if (href.trim() && !isWebAddress(href.trim())) {
      return "The link URL must start with http:// or https://.";
    }
    return null;
  };

  const save = async () => {
    const found = findProblem();
    setProblem(found);
    if (found) return;

    setIsSaving(true);
    try {
      const response = await fetch(initialData ? `/api/faqs/${initialData._id}` : "/api/faqs", {
        method: initialData ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          content,
          list,
          href: href.trim(),
          link: link.trim(),
          category: initialData?.category || "errors",
          version,
          numbered,
          ...(initialData
            ? { expectedEditedAt: theirEdit ? theirEdit.editedAt : initialData.editedAt ?? null }
            : {}),
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        if (response.status === 409) {
          setTheirEdit({ editedAt: data.editedAt ?? null });
          onStale();
        }
        setProblem(data.error || "Could not save. Please try again.");
        return;
      }

      toast({ title: initialData ? "Fix updated" : "Fix added" });
      onSaved();
      onClose();
    } catch (error) {
      safeLog.error("Error saving FAQ:", error);
      setProblem("Could not reach the site. Your text is still here; try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && requestClose()}>
      <DialogContent
        onEscapeKeyDown={(event) => isDragging && event.preventDefault()}
        className="flex max-h-[min(100dvh-1rem,calc(100vh-2rem))] w-[calc(100vw-1rem)] flex-col gap-0 overflow-hidden p-0 sm:max-h-[85vh] sm:max-w-[600px] sm:rounded-lg"
      >
        <DialogHeader className="shrink-0 border-b border-border/40 px-4 pb-3 pr-12 pt-4 text-left sm:px-6 sm:pb-4 sm:pr-14 sm:pt-6">
          <DialogTitle className="text-base font-bold leading-tight sm:text-lg md:text-xl">
            {initialData ? "Edit fix" : "Add a fix"}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground sm:text-sm">
            Shown in the Common errors list.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          <div className="space-y-2">
            <Label htmlFor="title">Title (required)</Label>
            <Input
              id="title"
              value={title}
              maxLength={FAQ_LIMITS.title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Error code or what goes wrong"
              className={FIELD}
            />
            <Remaining value={title} limit={FAQ_LIMITS.title} />
          </div>

          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium">Shown in</legend>
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-border/60 p-1">
              {VERSIONS.map(({ value, label }) => (
                <label key={value} className="cursor-pointer">
                  <input
                    type="radio"
                    name="version"
                    value={value}
                    checked={version === value}
                    onChange={() => setVersion(value)}
                    className="peer sr-only"
                  />
                  <span className="flex min-h-[2.75rem] items-center justify-center rounded-md text-sm font-medium text-muted-foreground transition-colors peer-checked:bg-primary/15 peer-checked:text-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring sm:min-h-[2.25rem]">
                    {label}
                  </span>
                </label>
              ))}
            </div>
            {chosenVersion === null ? (
              <p className="text-xs text-muted-foreground">
                Picked from the wording. Choose one to keep it there.
              </p>
            ) : null}
          </fieldset>

          <div className="space-y-2">
            <Label htmlFor="content">Introduction</Label>
            <Textarea
              id="content"
              value={content}
              maxLength={FAQ_LIMITS.content}
              onChange={(event) => setContent(event.target.value)}
              placeholder="What causes it, or what to try"
              rows={4}
              className="min-h-[100px] w-full border-2 text-base touch-manipulation transition-colors focus:border-primary/50 sm:text-sm"
            />
            <Remaining value={content} limit={FAQ_LIMITS.content} />
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">Steps</p>
            <p className="text-xs text-muted-foreground">
              Press Enter for the next step, or paste a list to split it.
            </p>
            <StepsField
              steps={steps}
              onChange={setSteps}
              onDraggingChange={setIsDragging}
              onOverflow={() => setProblem("Some pasted steps did not fit and were left out.")}
            />
            <label className="flex min-h-[2.75rem] cursor-pointer items-center gap-2 text-sm sm:min-h-0">
              <input
                type="checkbox"
                checked={numbered}
                onChange={(event) => setNumbered(event.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              Number the steps
            </label>
          </div>

          <div className="rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            <p>
              Commands and paths get a copy button. Wrap any other one in `backticks`.
            </p>
            {commands.length > 0 ? (
              <p className="mt-1 break-all">
                Copy buttons here:{" "}
                {commands.map((command) => (
                  <code key={command} className="mr-1.5 rounded bg-muted px-1 font-mono text-foreground">
                    {command}
                  </code>
                ))}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="href">Link URL</Label>
            <Input
              id="href"
              type="url"
              value={href}
              maxLength={FAQ_LIMITS.href}
              onChange={(event) => setHref(event.target.value)}
              placeholder="https://example.com"
              className={FIELD}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="link">Link text</Label>
            <Input
              id="link"
              value={link}
              maxLength={FAQ_LIMITS.link}
              onChange={(event) => setLink(event.target.value)}
              placeholder="Download fix"
              className={FIELD}
            />
          </div>
        </div>

        <div className="shrink-0 border-t border-border/40 bg-background">
          {problem ? (
            <p
              role="alert"
              className="flex items-start gap-2 px-4 pt-3 text-sm text-red-400 sm:px-6"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {problem}
                {theirEdit ? " Saving again replaces their version." : null}
              </span>
            </p>
          ) : null}
          <DialogFooter className="flex-col-reverse gap-2 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] sm:flex-row sm:justify-end sm:gap-2 sm:space-x-0 sm:px-6 sm:py-4">
            <Button
              type="button"
              variant="outline"
              onClick={requestClose}
              className="h-11 w-full touch-manipulation sm:h-10 sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => void save()}
              disabled={isSaving}
              className={cn("h-11 w-full touch-manipulation sm:h-10 sm:w-auto")}
            >
              {isSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : theirEdit ? (
                "Replace their version"
              ) : initialData ? (
                "Save changes"
              ) : (
                "Add fix"
              )}
            </Button>
          </DialogFooter>
        </div>

        <AlertDialog open={isConfirmingDiscard} onOpenChange={setIsConfirmingDiscard}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Discard your changes?</AlertDialogTitle>
              <AlertDialogDescription>What you typed has not been saved.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="flex-col gap-2 sm:flex-row sm:gap-0">
              <AlertDialogCancel className="min-h-[44px] w-full sm:min-h-0 sm:w-auto">
                Keep editing
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={onClose}
                className="min-h-[44px] w-full bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:hover:bg-destructive sm:min-h-0 sm:w-auto"
              >
                Discard
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}

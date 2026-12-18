"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { IconSwap } from "@/components/ui/icon-swap";
import { useToast } from "@/components/ui/use-toast";
import { splitCommands } from "@/lib/faq-text";

const COPIED_MS = 1600;

/** A command or path that copies itself when tapped. */
function CopyCommand({ value }: { value: string }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), COPIED_MS);
    } catch {
      toast({ title: "Could not copy", variant: "destructive" });
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void copy()}
        aria-label={`Copy ${value}`}
        title="Copy"
        className="inline-flex !min-h-0 !min-w-0 max-w-full items-center gap-1.5 rounded bg-muted px-1.5 py-1 text-left align-middle text-foreground transition-colors hover:bg-muted/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <code className="min-w-0 break-all font-mono text-[0.85em]">{value}</code>
        <IconSwap
          size={14}
          swapped={copied}
          icon={<Copy className="h-3.5 w-3.5 text-muted-foreground" />}
          swappedIcon={<Check className="h-3.5 w-3.5 text-primary" />}
        />
      </button>
      <span className="sr-only" role="status">
        {copied ? "Copied" : ""}
      </span>
    </>
  );
}

/** Text with any commands or paths in it made copyable. */
export function CommandText({ text }: { text: string }) {
  return (
    <>
      {splitCommands(text).map((part, index) =>
        part.isCommand ? <CopyCommand key={index} value={part.text} /> : part.text
      )}
    </>
  );
}

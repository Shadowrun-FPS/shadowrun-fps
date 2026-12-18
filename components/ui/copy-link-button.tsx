"use client";

import * as React from "react";
import { Check, Link2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { IconSwap } from "@/components/ui/icon-swap";
import { useToast } from "@/components/ui/use-toast";

const COPIED_MS = 1600;

interface CopyLinkButtonProps {
  /** Called at click time so the URL reflects the current filters. */
  getUrl: () => string;
  className?: string;
}

/** Copies a link, morphing the icon into a check and the label into "Copied". */
export function CopyLinkButton({ getUrl, className }: CopyLinkButtonProps) {
  const { toast } = useToast();
  const [copied, setCopied] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  React.useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(getUrl());
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), COPIED_MS);
    } catch {
      toast({ title: "Could not copy the link", variant: "destructive" });
    }
  };

  return (
    <Button type="button" size="sm" variant="outline" onClick={() => void copy()} className={className}>
      <IconSwap
        size={14}
        swapped={copied}
        icon={<Link2 size={14} style={{ width: 14, height: 14 }} />}
        swappedIcon={<Check size={14} style={{ width: 14, height: 14 }} className="text-primary" />}
      />
      {/* Both labels share one grid cell so the button never changes width. */}
      <span className="inline-grid">
        <span className={copied ? "invisible col-start-1 row-start-1" : "col-start-1 row-start-1"}>
          Copy link
        </span>
        <span className={copied ? "col-start-1 row-start-1" : "invisible col-start-1 row-start-1"}>
          Copied
        </span>
      </span>
      <span className="sr-only" role="status">
        {copied ? "Link copied" : ""}
      </span>
    </Button>
  );
}

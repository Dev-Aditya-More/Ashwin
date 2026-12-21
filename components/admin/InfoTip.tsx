"use client";

import * as React from "react";
import { Popover } from "radix-ui";
import { Info } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Term } from "@/lib/glossary";

/**
 * A small (i) icon that explains a term in plain words.
 * Opens on hover with a mouse, and on tap/click everywhere (so it works on phones).
 */
export function InfoTip({ term, className }: { term: Term; className?: string }) {
  const [open, setOpen] = React.useState(false);
  const closeTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };
  const hoverOpen = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    cancelClose();
    setOpen(true);
  };
  const hoverClose = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    cancelClose();
    closeTimer.current = setTimeout(() => setOpen(false), 120);
  };

  React.useEffect(() => cancelClose, []);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={`What is ${term.title}?`}
          onPointerEnter={hoverOpen}
          onPointerLeave={hoverClose}
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "inline-flex items-center justify-center shrink-0 rounded-full align-middle opacity-60 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 transition-opacity",
            className
          )}
        >
          <Info className="size-3.5" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="center"
          sideOffset={6}
          collisionPadding={12}
          onPointerEnter={hoverOpen}
          onPointerLeave={hoverClose}
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="z-50 max-w-[17rem] rounded-lg border border-[var(--border)] bg-white p-3 text-left shadow-lg text-[var(--text-primary)]"
        >
          <p className="text-xs font-semibold mb-1">{term.title}</p>
          <p className="text-xs leading-relaxed text-[var(--text-secondary,var(--text-muted))] font-normal normal-case tracking-normal whitespace-normal">
            {term.body}
          </p>
          <Popover.Arrow className="fill-white" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

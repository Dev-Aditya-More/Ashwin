"use client";

import Link from "next/link";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

/** A name in a list: opens the record, with a pencil beside it to edit the details right there. */
export function EditableName({ href, name, onEdit }: { href: string; name: string; onEdit: () => void }) {
  return (
    <span className="flex items-center gap-1">
      <Link href={href} className="min-w-0 truncate font-medium hover:underline">
        {name}
      </Link>
      <Button type="button" variant="ghost" size="icon-sm" className="shrink-0 text-[var(--text-muted)]" title={`Edit ${name}`} aria-label={`Edit ${name}`} onClick={onEdit}>
        <Pencil className="size-3.5" />
      </Button>
    </span>
  );
}

/** Shown in place of a missing detail: one tap opens the form to fill it in. */
export function AddValue({ what, onClick }: { what: string; onClick: () => void }) {
  return (
    <button
      type="button"
      title={`Add ${what}`}
      aria-label={`Add ${what}`}
      onClick={onClick}
      className="inline-flex items-center gap-0.5 font-sans text-xs text-[var(--text-muted)] hover:text-[var(--brand-2)] hover:underline"
    >
      <Plus className="size-3" /> Add
    </button>
  );
}

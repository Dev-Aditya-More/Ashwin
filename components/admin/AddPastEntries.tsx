"use client";

import { useState, useTransition } from "react";
import { Link2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { addEntriesToProject, listLooseEntries, type LinkKind, type LooseEntry } from "@/lib/actions/projects";
import { formatDate, formatMoney } from "@/lib/format";

const GROUPS: { title: string; kinds: LinkKind[] }[] = [
  { title: "Client bills and payments", kinds: ["work", "payment"] },
  { title: "Labour work", kinds: ["labour"] },
  { title: "Vendor bills", kinds: ["bill"] },
  { title: "Other expenses", kinds: ["expense"] },
];
const keyOf = (e: LooseEntry) => `${e.kind}:${e.id}`;

/** Ticks entries saved earlier without a project and puts them in this one. */
export function AddPastEntries({ projectId, projectName }: { projectId: string; projectName: string }) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<LooseEntry[] | null>(null);
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [find, setFind] = useState("");
  const [pending, startTransition] = useTransition();

  function show() {
    setEntries(null);
    setTicked(new Set());
    setFind("");
    setOpen(true);
    listLooseEntries(projectId)
      .then(setEntries)
      .catch(() => {
        setOpen(false);
        toast.error("Could not load the entries. Please try again.");
      });
  }

  function toggle(list: LooseEntry[], on: boolean) {
    setTicked((old) => {
      const next = new Set(old);
      for (const e of list) {
        if (on) next.add(keyOf(e));
        else next.delete(keyOf(e));
      }
      return next;
    });
  }

  const chosen = (entries ?? []).filter((e) => ticked.has(keyOf(e)));

  function save() {
    startTransition(async () => {
      try {
        const res = await addEntriesToProject(projectId, chosen.map(({ kind, id }) => ({ kind, id })));
        if (res.error) return void toast.error(res.error);
        toast.success(`${chosen.length} ${chosen.length === 1 ? "entry" : "entries"} added to ${projectName}.`);
        setOpen(false);
      } catch {
        toast.error("Could not add the entries. Please try again.");
      }
    });
  }

  const needle = find.trim().toLowerCase();
  const shown = (entries ?? []).filter((e) => !needle || `${e.name} ${e.details} ${e.amount}`.toLowerCase().includes(needle));

  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={show}>
        <Link2 className="size-4" /> Add Past Entries
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add past entries to {projectName}</DialogTitle>
            <DialogDescription>These entries are not in any project yet. Tick the ones that belong here. Ledgers and balances do not change.</DialogDescription>
          </DialogHeader>
          <Input placeholder="Search name, details, amount…" aria-label="Search entries" value={find} onChange={(e) => setFind(e.target.value)} />
          <div className="max-h-[50vh] space-y-4 overflow-y-auto">
            {!entries && <p className="flex items-center gap-2 py-6 text-sm text-[var(--text-muted)]"><Loader2 className="size-4 animate-spin" /> Loading entries…</p>}
            {entries && shown.length === 0 && <p className="py-6 text-sm text-[var(--text-muted)]">{entries.length ? "Nothing matches your search." : "Every entry is already in a project."}</p>}
            {GROUPS.map((g) => {
              const list = shown.filter((e) => g.kinds.includes(e.kind));
              if (!list.length) return null;
              const all = list.every((e) => ticked.has(keyOf(e)));
              return (
                <div key={g.title}>
                  <label className="flex items-center gap-2 border-b border-[var(--border)] pb-1.5 text-sm font-semibold">
                    <input type="checkbox" checked={all} onChange={() => toggle(list, !all)} aria-label={`Tick all: ${g.title}`} /> {g.title}
                  </label>
                  {list.map((e) => (
                    <label key={keyOf(e)} className="flex cursor-pointer items-center gap-2 border-b border-[var(--border)] py-1.5 text-sm hover:bg-[var(--bg-2)]">
                      <input type="checkbox" checked={ticked.has(keyOf(e))} onChange={(x) => toggle([e], x.target.checked)} />
                      <span className="w-24 shrink-0 text-xs text-[var(--text-muted)]">{formatDate(e.date)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{e.name}</span>
                        {e.details && <span className="block truncate text-xs text-[var(--text-muted)]">{e.details}</span>}
                      </span>
                      <span className="shrink-0 font-medium tabular-nums">{formatMoney(e.amount)}</span>
                    </label>
                  ))}
                </div>
              );
            })}
          </div>
          <DialogFooter>
            <Button type="button" onClick={save} disabled={pending || !chosen.length}>
              {pending && <Loader2 className="size-4 animate-spin" />} {chosen.length ? `Add ${chosen.length} to project` : "Tick entries to add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

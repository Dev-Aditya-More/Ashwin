"use client";

import { useEffect, useState, useTransition } from "react";
import { HardHat, Loader2, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { selectCls } from "@/components/admin/docs/shared";
import { createLabourerRecord } from "@/lib/actions/labour";
import { getLabourPlan, listAssignableSheets, saveLabourPlan } from "@/lib/actions/labour-assign";
import { productKeyOf, round2, type AssignableSheet, type AssignedWork, type LabourPlan, type WorkGroup } from "@/lib/labour-assign";
import { formatDate, formatMoney } from "@/lib/format";

type Row = {
  uid: string;
  /** The entry as it stands in the ledger, for rows that were assigned before. */
  saved?: AssignedWork;
  /** Group key, or null for work typed in by hand. */
  workItem: string | null;
  description: string;
  labourerId: string;
  qty: string;
  rate: string;
  /** The rate was filled in from past work, so picking another labourer may replace it. */
  autoRate?: boolean;
};

const NEW = "__new__";
let nextUid = 0;
const uid = () => `r${nextUid++}`;
const num = (s: string) => round2(Number(s) || 0);
const isUnchanged = (r: Row) =>
  !!r.saved && r.saved.labourerId === r.labourerId && r.saved.description === r.description.trim() && r.saved.quantity === num(r.qty) && r.saved.rate === num(r.rate);
/** An entry nobody touched keeps its ledger amount, which may have been corrected there. */
const amountOf = (r: Row) => (isUnchanged(r) ? r.saved!.amount : round2(num(r.qty) * num(r.rate)));

const blankRow = (g: WorkGroup | null, qty: number): Row => ({
  uid: uid(),
  workItem: g?.key ?? null,
  description: g ? `${[g.name, g.details].filter(Boolean).join(" · ")} (${g.unit})` : "",
  labourerId: "",
  qty: qty > 0 ? String(qty) : "",
  rate: "",
});

const givenOut = (rows: Row[], key: string) => round2(rows.filter((r) => r.workItem === key && r.labourerId).reduce((s, r) => s + num(r.qty), 0));

function startingRows(plan: LabourPlan): Row[] {
  const keys = new Set(plan.groups.map((g) => g.key));
  const rows: Row[] = plan.assigned.map((a) => ({
    uid: uid(),
    saved: a,
    // Work that is no longer on the Detail Sheet shows under Other work.
    workItem: a.workItem && keys.has(a.workItem) ? a.workItem : null,
    description: a.description,
    labourerId: a.labourerId,
    qty: String(a.quantity),
    rate: String(a.rate),
  }));
  for (const g of plan.groups) if (!rows.some((r) => r.workItem === g.key)) rows.push(blankRow(g, g.qty));
  return rows;
}

/**
 * Who does what on one Detail Sheet. The work is listed by kind (same product, material, glass and shade together);
 * each kind can go to one labourer or be split between several, each with their own quantity and rate.
 */
export function AssignLabourDialog({ estimateId, justMade = false, onClose }: { estimateId: string; justMade?: boolean; onClose: () => void }) {
  const [plan, setPlan] = useState<LabourPlan | null>(null);
  const [error, setError] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [everyone, setEveryone] = useState("");
  /** Where a new labourer's name is being typed: a row's uid, or "all" for the one-person shortcut. */
  const [adding, setAdding] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [dirty, setDirty] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let live = true;
    getLabourPlan(estimateId)
      .then((res) => {
        if (!live) return;
        if ("error" in res) setError(res.error);
        else {
          setPlan(res.plan);
          setRows(startingRows(res.plan));
        }
      })
      .catch(() => live && setError("Could not load this Detail Sheet. Check your internet and try again."));
    return () => {
      live = false;
    };
  }, [estimateId]);

  const change = (next: (rows: Row[]) => Row[]) => {
    setDirty(true);
    setRows(next);
  };
  const patch = (id: string, p: Partial<Row>) => change((rs) => rs.map((r) => (r.uid === id ? { ...r, ...p } : r)));

  /** The last rate this labourer got for this work (else for this product in another finish), else the last rate anyone got. */
  const pastRate = (labourerId: string, workItem: string | null) => {
    if (!workItem || !plan) return undefined;
    const product = plan.rates.filter((r) => r.rate > 0 && productKeyOf(r.workItem) === productKeyOf(workItem));
    const same = product.filter((r) => r.workItem === workItem);
    const mine = (r: { labourerId: string }) => r.labourerId === labourerId;
    return (same.find(mine) ?? product.find(mine) ?? same[0] ?? product[0])?.rate;
  };
  const withLabourer = (r: Row, labourerId: string): Row => {
    if (!labourerId || (r.rate && !r.autoRate)) return { ...r, labourerId };
    const rate = pastRate(labourerId, r.workItem);
    return { ...r, labourerId, rate: rate ? String(rate) : "", autoRate: !!rate };
  };

  function pick(target: string, labourerId: string) {
    if (labourerId === NEW) {
      setAdding(target);
      setNewName("");
    } else if (target === "all") setEveryone(labourerId);
    else change((rs) => rs.map((r) => (r.uid === target ? withLabourer(r, labourerId) : r)));
  }

  function addLabourer() {
    const name = newName.trim();
    const target = adding;
    if (!name || !target || !plan) return;
    const same = plan.labourers.find((l) => l.name.trim().toLowerCase() === name.toLowerCase());
    if (same) {
      toast.info(`${same.name} is already in your labour list, so they are selected.`);
      pick(target, same.id);
      setAdding(null);
      return;
    }
    startTransition(async () => {
      const fd = new FormData();
      fd.set("name", name);
      const { id } = await createLabourerRecord(fd);
      if (!id) {
        toast.error("Could not add this labourer. Please try again.");
        return;
      }
      setPlan((p) => p && { ...p, labourers: [...p.labourers, { id, name }].sort((a, b) => a.name.localeCompare(b.name)) });
      pick(target, id);
      setAdding(null);
    });
  }

  /** Gives one person everything that nobody has yet. */
  function giveRest() {
    if (!plan || !everyone) return;
    change((rs) => {
      const next = [...rs];
      for (const g of plan.groups) {
        const left = round2(g.qty - givenOut(next, g.key));
        if (left <= 0) continue;
        const at = next.findIndex((r) => r.workItem === g.key && !r.labourerId);
        if (at >= 0) next[at] = withLabourer({ ...next[at], qty: String(left) }, everyone);
        else next.push(withLabourer(blankRow(g, left), everyone));
      }
      return next;
    });
  }

  function removeRow(r: Row) {
    if (r.saved) setRemoved((ids) => [...ids, r.saved!.id]);
    change((rs) => rs.filter((x) => x.uid !== r.uid));
  }

  function close() {
    if (pending) return;
    if (dirty && !window.confirm("Close without saving the labour work?")) return;
    onClose();
  }

  function save() {
    // Rows nobody was picked for (and with no rate typed) are simply not assigned yet.
    const used = rows.filter((r) => r.saved || r.labourerId || r.rate || (!r.workItem && r.description.trim()));
    for (const r of used) {
      const what = r.description.trim() || "Other work";
      if (!r.description.trim()) return void toast.error("Write what the other work is.");
      if (!r.labourerId) return void toast.error(`${what}: pick a labourer.`);
      if (!(num(r.qty) > 0)) return void toast.error(`${what}: enter the quantity.`);
      if (!(num(r.rate) > 0)) return void toast.error(`${what}: enter the rate.`);
    }
    startTransition(async () => {
      try {
        const res = await saveLabourPlan(
          estimateId,
          used.map((r) => ({ id: r.saved?.id, labourerId: r.labourerId, workItem: r.workItem, description: r.description, quantity: num(r.qty), rate: num(r.rate) })),
          removed
        );
        if (!res.ok) return void toast.error(res.error);
        toast.success(res.message ?? "Saved.");
        onClose();
      } catch {
        toast.error("Could not save. Check your internet and try again.");
      }
    });
  }

  const picked = rows.filter((r) => r.labourerId);
  const total = round2(picked.reduce((s, r) => s + amountOf(r), 0));
  const people = (plan?.labourers ?? [])
    .map((l) => ({ ...l, amount: round2(picked.filter((r) => r.labourerId === l.id).reduce((s, r) => s + amountOf(r), 0)) }))
    .filter((l) => picked.some((r) => r.labourerId === l.id));

  const labourSelect = (target: string, value: string, label: string) =>
    adding === target ? (
      <div className="flex gap-1">
        <Input
          autoFocus
          aria-label="New labourer name"
          placeholder="New labourer name"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addLabourer();
            }
          }}
        />
        <Button type="button" size="sm" className="h-9" disabled={pending || !newName.trim()} onClick={addLabourer}>Add</Button>
        <Button type="button" size="icon-sm" variant="ghost" className="h-9" title="Cancel" aria-label="Cancel new labourer" onClick={() => setAdding(null)}>
          <X className="size-4" />
        </Button>
      </div>
    ) : (
      <select aria-label={label} className={selectCls} value={value} onChange={(e) => pick(target, e.target.value)}>
        <option value="">Select labourer</option>
        <option value={NEW}>+ Add new labourer</option>
        {plan?.labourers.map((l) => (
          <option key={l.id} value={l.id}>{l.name}</option>
        ))}
      </select>
    );

  const rowFields = (r: Row, unit: string) => (
    <div key={r.uid} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2 border-t border-[var(--border)] pt-2 sm:grid-cols-[minmax(0,1.6fr)_6.5rem_6.5rem_6.5rem_auto]">
      <div className="col-span-3 space-y-2 sm:col-span-1">
        {!r.workItem && (
          <Input aria-label="Other work" placeholder="What work? e.g. Loading, Scaffolding" value={r.description} onChange={(e) => patch(r.uid, { description: e.target.value })} />
        )}
        {labourSelect(r.uid, r.labourerId, `Labourer for ${r.description || "other work"}`)}
      </div>
      <label className="text-xs text-[var(--text-muted)]">
        Qty{unit ? ` (${unit})` : ""}
        <Input type="number" min="0" step="0.01" inputMode="decimal" value={r.qty} onChange={(e) => patch(r.uid, { qty: e.target.value })} />
      </label>
      <label className="text-xs text-[var(--text-muted)]">
        Rate ₹
        <Input type="number" min="0" step="0.01" inputMode="decimal" value={r.rate} onChange={(e) => patch(r.uid, { rate: e.target.value, autoRate: false })} />
      </label>
      <p className="col-span-2 pb-2 text-right font-medium tabular-nums sm:col-span-1">{formatMoney(amountOf(r))}</p>
      <Button type="button" variant="ghost" size="icon-sm" className="mb-1" title="Remove" aria-label={`Remove ${r.description || "other work"}`} onClick={() => removeRow(r)}>
        <X className="size-4" />
      </Button>
    </div>
  );

  const other = rows.filter((r) => !r.workItem);

  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[92dvh] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Assign Labour</DialogTitle>
          <DialogDescription>
            {plan ? [justMade ? "Detail Sheet made" : "Detail Sheet", plan.no, plan.client, plan.site].filter(Boolean).join(" · ") : "Pick who does each work and their rate."}
          </DialogDescription>
        </DialogHeader>

        <div className="-mx-4 space-y-3 overflow-y-auto px-4">
          {error ? (
            <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-800">{error}</p>
          ) : !plan ? (
            <p className="flex items-center justify-center gap-2 py-10 text-[var(--text-muted)]"><Loader2 className="size-4 animate-spin" /> Loading the work…</p>
          ) : (
            <>
              <div className="flex flex-wrap items-end gap-2 rounded-lg bg-[var(--bg-2)] p-3">
                <div className="min-w-[14rem] flex-1 space-y-1">
                  <p className="text-xs text-[var(--text-muted)]">Same person for everything? Pick them once.</p>
                  {labourSelect("all", everyone, "Labourer for all remaining work")}
                </div>
                <Button type="button" variant="outline" className="h-9" disabled={!everyone} onClick={giveRest}>Give all remaining work</Button>
              </div>

              {plan.groups.map((g) => {
                const left = round2(g.qty - givenOut(rows, g.key));
                return (
                  <section key={g.key} className="space-y-2 rounded-lg border border-[var(--border)] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p>
                        <span className="font-semibold">{g.name}</span>{" "}
                        <span className="text-[var(--text-muted)]">{g.qty} {g.unit} · {g.items} {g.items === 1 ? "item" : "items"}</span>
                        {g.details && <span className="block text-xs text-[var(--text-muted)]">{g.details}</span>}
                      </p>
                      <span className={`rounded-full border px-2 py-0.5 text-xs ${left === 0 ? "border-emerald-200 bg-emerald-50 text-emerald-700" : left < 0 ? "border-red-200 bg-red-50 text-red-700" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
                        {left === 0 ? "All given" : left < 0 ? `${-left} ${g.unit} too much` : `${left} ${g.unit} left`}
                      </span>
                    </div>
                    {rows.filter((r) => r.workItem === g.key).map((r) => rowFields(r, g.unit))}
                    <Button type="button" variant="ghost" size="sm" onClick={() => change((rs) => [...rs, blankRow(g, left)])}>
                      <Plus className="size-4" /> Add labourer
                    </Button>
                  </section>
                );
              })}

              <section className="space-y-2 rounded-lg border border-dashed border-[var(--border)] p-3">
                <p className="font-semibold">Other work</p>
                {other.map((r) => rowFields(r, ""))}
                <Button type="button" variant="ghost" size="sm" onClick={() => change((rs) => [...rs, blankRow(null, 1)])}>
                  <Plus className="size-4" /> Add other work
                </Button>
              </section>
            </>
          )}
        </div>

        <DialogFooter className="sm:items-center sm:justify-between">
          <div className="min-w-0 text-sm">
            {plan && (
              <>
                <p className="font-semibold">
                  Labour total {formatMoney(total)}
                  <span className="font-normal text-[var(--text-muted)]"> of {formatMoney(plan.taxable)} work</span>
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  {people.length ? people.map((p) => `${p.name} ${formatMoney(p.amount)}`).join(" · ") : "Saving adds each part to that labourer's ledger."}
                </p>
              </>
            )}
          </div>
          <div className="flex shrink-0 justify-end gap-2">
            <Button type="button" variant="outline" disabled={pending} onClick={close}>{justMade ? "Skip for now" : "Close"}</Button>
            <Button type="button" disabled={pending || !plan || !dirty} onClick={save}>
              {pending && <Loader2 className="size-4 animate-spin" />} Save Labour
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Labour page shortcut: choose a Detail Sheet, then assign its work. */
export function AssignLabourButton() {
  const [open, setOpen] = useState(false);
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [sheets, setSheets] = useState<AssignableSheet[] | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  async function start() {
    setOpen(true);
    setSheets(null);
    setError("");
    setSearch("");
    try {
      const res = await listAssignableSheets();
      if ("error" in res) setError(res.error);
      else setSheets(res.sheets);
    } catch {
      setError("Could not load the Detail Sheets. Check your internet and try again.");
    }
  }

  const term = search.trim().toLowerCase();
  const shown = (sheets ?? []).filter((s) => `${s.no} ${s.client} ${s.site}`.toLowerCase().includes(term));

  return (
    <>
      <Button type="button" variant="outline" onClick={() => void start()}>
        <HardHat className="size-4" /> Assign Work
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] grid-rows-[auto_auto_minmax(0,1fr)] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Assign Work</DialogTitle>
            <DialogDescription>Pick a Detail Sheet to give its work to labour.</DialogDescription>
          </DialogHeader>
          <Input aria-label="Search Detail Sheets" placeholder="Search client, site or number" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="space-y-2 overflow-y-auto">
            {error ? (
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-800">{error}</p>
            ) : !sheets ? (
              <p className="flex items-center justify-center gap-2 py-8 text-[var(--text-muted)]"><Loader2 className="size-4 animate-spin" /> Loading…</p>
            ) : !shown.length ? (
              <p className="py-8 text-center text-[var(--text-muted)]">{sheets.length ? "Nothing matches." : "No Detail Sheets yet."}</p>
            ) : (
              shown.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="flex w-full items-center justify-between gap-3 rounded-lg border border-[var(--border)] p-3 text-left hover:bg-[var(--bg-2)]"
                  onClick={() => {
                    setOpen(false);
                    setSheetId(s.id);
                  }}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{[s.client, s.site].filter(Boolean).join(" · ")}</span>
                    <span className="text-xs text-[var(--text-muted)]">{s.no} · {formatDate(s.date)}</span>
                  </span>
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs ${s.assigned ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
                    {s.assigned ? "Labour assigned" : "Not assigned"}
                  </span>
                </button>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
      {sheetId && <AssignLabourDialog estimateId={sheetId} onClose={() => setSheetId(null)} />}
    </>
  );
}

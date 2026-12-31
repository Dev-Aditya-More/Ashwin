"use client";

import { todayIST } from "@/lib/today";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Download, HardHat, IndianRupee, Loader2, Pencil, TriangleAlert, Truck, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addClientPayment, addClientWork, createClientRecord } from "@/lib/actions/clients";
import { addLabourPayment, addLabourWork, createLabourerRecord } from "@/lib/actions/labour";
import { addVendorBill, addVendorPayment, createVendorRecord } from "@/lib/actions/vendors";
import { getPayAgainstOptions } from "@/lib/actions/pay-against";
import { AddableSelect, BillOptions } from "@/components/admin/dialogs/shared";
import { addExpense } from "@/lib/actions/expenses";
import { quickAddProject } from "@/lib/actions/projects";
import { EXPENSE_TYPES } from "@/lib/money-sheet";
import { soleProject } from "@/lib/project-status";
import type { BillOption } from "@/lib/pay-against";
import { ScanBillButton } from "@/components/admin/ScanBillButton";
import type { ScannedBill } from "@/lib/scan-bill";
import { FormDialog } from "@/components/admin/FormDialog";
import { renameParty, updateClientGstin } from "@/lib/actions/month-view";
import { GSTIN_RE } from "@/lib/doc-calc";
import { endOfCurrentMonth } from "@/lib/date-limits";
import { formatMoney } from "@/lib/format";

type PartyType = "Client" | "Labour" | "Vendor";
/** An expense (petrol, tea, rent …) belongs to no party. */
type EntryType = PartyType | "Expense";
type Kind = "due" | "received" | "against_bill" | "paid" | "refund";
export type QuickParty = { id: string; name: string; gstin?: string | null };
export type QuickProject = { id: string; name: string; client_id: string | null; client_name?: string | null; status: string };

const NO_PARTIES: QuickParty[] = [];

const ENTRY_TYPES: { value: EntryType; label: string; hint: string; icon: typeof Users }[] = [
  { value: "Client", label: "Client", hint: "Work done or money received", icon: Users },
  { value: "Labour", label: "Labour", hint: "Work done or wages paid", icon: HardHat },
  { value: "Vendor", label: "Vendor", hint: "Material bill or payment", icon: Truck },
  { value: "Expense", label: "Expense", hint: "Petrol, tea, rent and more", icon: IndianRupee },
];

const MODES = ["Cash", "PhonePe", "GPay", "NEFT", "RTGS", "Cheque", "Other"];
const selectCls = "h-9 w-full rounded-md border border-[var(--border)] bg-background px-2 text-sm";
const today = () => todayIST();
const words = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2);

/** The vendor whose name shares the most words with the scanned supplier name (null when none is close). */
function matchVendor(vendors: QuickParty[], scanned: string) {
  const a = words(scanned);
  let best: QuickParty | null = null;
  let top = 0;
  for (const v of vendors) {
    const score = words(v.name).filter((w) => a.includes(w)).length;
    if (score > top) {
      top = score;
      best = v;
    }
  }
  return best;
}

const KINDS: Record<EntryType, { value: Kind; label: string }[]> = {
  Client: [
    { value: "due", label: "Due / payable added" },
    { value: "received", label: "Payment received (client)" },
    { value: "against_bill", label: "Payment against estimate / bill" },
    { value: "refund", label: "Refund / Refund Issued" },
  ],
  Labour: [
    { value: "due", label: "Due / payable added" },
    { value: "paid", label: "Payment paid (labour/vendor)" },
    { value: "refund", label: "Refund / Refund Issued" },
  ],
  Vendor: [
    { value: "due", label: "Due / payable added" },
    { value: "paid", label: "Payment paid (labour/vendor)" },
    { value: "refund", label: "Refund / Refund Issued" },
  ],
  Expense: [],
};

/**
 * Dashboard "Quick Add Transaction": one form for dues, payments and refunds of any party type, and for other
 * expenses. On a project's page `project` is given: everything added there goes to that project.
 */
export function QuickAddTransaction({
  clients,
  labourers,
  vendors,
  projects,
  project,
}: {
  clients: QuickParty[];
  labourers: QuickParty[];
  vendors: QuickParty[];
  projects: QuickProject[];
  project?: QuickProject;
}) {
  const homeClient = (project && clients.find((c) => c.id === project.client_id)) || undefined;
  const [type, setType] = useState<EntryType>("Client");
  // Party is typed (with saved names suggested); a name that isn't saved yet is added as a new party on save.
  const [partyName, setPartyName] = useState(homeClient?.name ?? "");
  const [customParty, setCustomParty] = useState(false);
  /** Parties added from this form, so a retried save reuses them instead of adding the same name twice. */
  const created = useRef(new Map<string, string>());
  const [amount, setAmount] = useState("");
  const [kind, setKind] = useState<Kind>("due");
  const [date, setDate] = useState(today());
  const [mode, setMode] = useState("Cash");
  const [note, setNote] = useState("");
  const [gstin, setGstin] = useState("");
  const [billNo, setBillNo] = useState("");
  const [taxable, setTaxable] = useState("");
  const [gstAmt, setGstAmt] = useState("");
  const [category, setCategory] = useState("");
  /** The project picked by hand, for the party it was picked for; until then a client's only project is used. */
  const [picked, setPicked] = useState<{ scope: string; id: string } | null>(null);
  /** Changes after each save, which empties the project picker. */
  const [round, setRound] = useState(0);
  const [scanNotes, setScanNotes] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  const isExpense = type === "Expense";
  const parties = type === "Client" ? clients : type === "Labour" ? labourers : type === "Vendor" ? vendors : NO_PARTIES;
  const norm = (t: string) => t.trim().replace(/\s+/g, " ").toLowerCase();
  const party = useMemo(() => parties.find((p) => norm(p.name) === norm(partyName)), [parties, partyName]);
  const partyId = party?.id ?? "";
  // A project's page only takes entries that can belong to a project: labour and vendor payments cannot, their
  // work and bills already carry the cost.
  const kinds = KINDS[type].filter((k) => !project || type === "Client" || k.value === "due");
  const hasProject = type === "Client" || isExpense || kind === "due";
  const projectChoices = projects.filter((p) => type !== "Client" || !p.client_id || p.client_id === partyId);
  const scope = `${type}:${partyId}:${round}`;
  const autoProject = type === "Client" && partyId ? soleProject(projects.filter((p) => p.client_id === partyId)) : "";
  const projectId = !hasProject ? "" : project ? project.id : picked?.scope === scope ? picked.id : autoProject;
  /** The chosen party's estimates / bills, tagged with the party they belong to. */
  const [options, setOptions] = useState<{ party: string; list: BillOption[] }>({ party: "", list: [] });
  const [against, setAgainst] = useState("");
  const canLink = kind !== "due" && type !== "Labour" && !isExpense && !!partyId;
  const linkable = canLink && options.party === partyId ? options.list : [];
  const loadingOptions = canLink && options.party !== partyId;
  const chosen = linkable.some((o) => o.id === against) ? against : "";
  useEffect(() => {
    if (!canLink) return;
    let live = true;
    getPayAgainstOptions(type as "Client" | "Vendor", partyId)
      .then((list) => live && setOptions({ party: partyId, list }))
      .catch(() => {
        if (!live) return;
        setOptions({ party: partyId, list: [] });
        toast.error("Could not load estimates or bills for this party.");
      });
    return () => {
      live = false;
    };
  }, [canLink, type, partyId, round]);
  const isNewParty = !party && partyName.trim() !== "";
  /** A vendor bill carries the supplier's GST details; every other kind of entry doesn't. */
  const vendorBill = type === "Vendor" && kind === "due";

  /** Scan Bill reads a supplier's purchase bill, so it always lands as a Vendor "Due / payable added". */
  function applyScan(b: ScannedBill, notes: string[]) {
    const out = [...notes];
    setType("Vendor");
    setKind("due");
    setAgainst("");
    setGstin(b.vendorGstin);
    setBillNo(b.billNo);
    setTaxable(b.taxable != null ? String(b.taxable) : "");
    setGstAmt(b.gst != null ? String(b.gst) : "");
    if (b.total != null) setAmount(String(b.total));
    if (b.billDate) setDate(b.billDate);
    setNote(b.description);
    const v = b.vendorName ? matchVendor(vendors, b.vendorName) : null;
    setPartyName(v?.name ?? b.vendorName ?? "");
    setCustomParty(!v);
    if (v) out.unshift(`Vendor matched: ${v.name}. You can change the name if it's wrong.`);
    else if (b.vendorName) out.unshift(`"${b.vendorName}" isn't a saved vendor yet. It will be added as a new vendor when you save (edit the name first if needed).`);
    else out.unshift("Please type or choose the vendor.");
    out.unshift("Bill scanned. Please check the filled-in details before saving.");
    setScanNotes(out);
  }

  function changeType(t: EntryType) {
    if (t === type) return;
    setType(t);
    setPartyName(t === "Client" ? homeClient?.name ?? "" : "");
    setCustomParty(false);
    setAgainst("");
    setGstin("");
    setScanNotes([]);
    if (project || !KINDS[t].some((k) => k.value === kind)) setKind("due");
  }

  function changeParty(name: string) {
    setPartyName(name);
    setAgainst("");
    const match = parties.find((p) => norm(p.name) === norm(name));
    if (match) setCustomParty(false);
    if (type === "Client" && match) setGstin(match.gstin ?? "");
  }

  /** The chosen party's id, adding the party first when the typed name isn't saved yet. */
  async function ensureParty(): Promise<string> {
    if (partyId) return partyId;
    const key = `${type}:${norm(partyName)}`;
    const known = created.current.get(key);
    if (known) return known;
    const fd = new FormData();
    fd.set("name", partyName.trim().replace(/\s+/g, " "));
    if (type === "Client" && gstin.trim()) fd.set("gstin", gstin.trim().toUpperCase());
    const res = type === "Client" ? await createClientRecord(fd) : type === "Labour" ? await createLabourerRecord(fd) : await createVendorRecord(fd);
    if (res.id) created.current.set(key, res.id);
    return res.id ?? "";
  }

  async function send(confirm: boolean, partyId: string) {
    const fd = new FormData();
    fd.set("amount", amount);
    fd.set("note", note.trim());
    if (confirm) fd.set("confirm", "1");
    if (projectId) fd.set("project_id", projectId);

    if (isExpense) {
      fd.set("category", category);
      fd.set("payment_date", date);
      fd.set("payment_mode", mode);
      return addExpense(fd);
    }

    if (kind === "due") {
      const desc = note.trim() || "Due added";
      fd.set("description", desc);
      fd.set("bill_date", date);
      fd.set("work_date", date);
      if (vendorBill) {
        fd.set("bill_no", billNo.trim());
        fd.set("vendor_gstin", gstin.trim().toUpperCase());
        fd.set("taxable_amount", taxable);
        fd.set("gst_amount", gstAmt);
      }
      if (type === "Labour") {
        fd.set("quantity", "1");
        fd.set("rate", amount);
      }
      return type === "Client"
        ? addClientWork(partyId, fd)
        : type === "Labour"
        ? addLabourWork(partyId, fd)
        : addVendorBill(partyId, fd);
    }
    fd.set("payment_date", date);
    fd.set("payment_mode", mode);
    if (kind === "refund") fd.set("is_refund", "1");
    if (chosen) fd.set("against", chosen);
    return type === "Client"
      ? addClientPayment(partyId, fd)
      : type === "Labour"
      ? addLabourPayment(partyId, fd)
      : addVendorPayment(partyId, fd);
  }

  function save() {
    const amt = Number(amount);
    if (isExpense ? !category.trim() || !(amt > 0) : !partyName.trim() || !(amt > 0)) {
      toast.error(isExpense ? "Choose what the expense was for and enter an amount greater than zero." : "Enter a party name and an amount greater than zero.");
      return;
    }
    if (!isExpense && kind === "against_bill" && !chosen) {
      toast.error("Choose an estimate or bill for this payment.");
      return;
    }
    const g = gstin.trim().toUpperCase();
    if ((type === "Client" || vendorBill) && g && !GSTIN_RE.test(g)) {
      toast.error("GSTIN must contain exactly 15 letters/numbers.");
      return;
    }
    startTransition(async () => {
      const id = isExpense ? "" : await ensureParty();
      if (!isExpense && !id) {
        toast.error(`Couldn't add "${partyName.trim()}" as a new ${type.toLowerCase()}. Please try again.`);
        return;
      }
      if (isNewParty) toast.success(`Added new ${type.toLowerCase()}: ${partyName.trim()}`);
      let res = await send(false, id);
      if (res && "warning" in res && res.warning) {
        if (!window.confirm(`${res.warning}\n\nAdd anyway?`)) return;
        res = await send(true, id);
        if (res && "warning" in res && res.warning) {
          toast.error(res.warning);
          return;
        }
      }
      if (res && "error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      if (type === "Client" && g && !isNewParty && g !== (party?.gstin ?? "")) await updateClientGstin(id, g);
      const discount = res && "discountAmount" in res ? Number(res.discountAmount) || 0 : 0;
      toast.success(discount > 0
        ? `Payment saved. The last ${formatMoney(discount)} was saved as discount, so this account is settled.`
        : isExpense
        ? `${formatMoney(amt)} expense saved.`
        : "Transaction saved. Please verify the party balance.");
      setCategory("");
      setRound((n) => n + 1);
      setAmount("");
      setNote("");
      setPartyName(type === "Client" ? homeClient?.name ?? "" : "");
      setCustomParty(false);
      setAgainst("");
      setGstin("");
      setBillNo("");
      setTaxable("");
      setGstAmt("");
      setScanNotes([]);
    });
  }

  return (
    <div className="rounded-xl border border-[var(--border)] bg-white overflow-hidden">
      <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-2)] flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-sm">{project ? `Add to ${project.name}` : "Quick Add Transaction"}</p>
        {!project && <Button asChild variant="outline" size="sm">
          <Link href="/admin/transactions/export" prefetch={false}>
            <Download className="size-4" /> Export Transactions CSV
          </Link>
        </Button>}
      </div>
      <div className="p-4 space-y-4">
        <div role="radiogroup" aria-label="What do you want to add?" className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {ENTRY_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={type === t.value}
              disabled={pending}
              onClick={() => changeType(t.value)}
              className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors ${type === t.value ? "border-[var(--brand-2)] bg-[var(--brand-2)]/5 ring-1 ring-[var(--brand-2)]" : "border-[var(--border)] hover:bg-[var(--bg-2)]"}`}
            >
              <t.icon className="size-4 shrink-0" />
              <span className="min-w-0">
                <span className="block text-sm font-medium">{t.label}</span>
                <span className="block text-xs text-[var(--text-muted)]">{t.hint}</span>
              </span>
            </button>
          ))}
        </div>
        {!isExpense && <ScanBillButton onScanned={applyScan} />}
        {isExpense && (
          <div className="space-y-2">
            <Label htmlFor="quick-expense">What was it for?</Label>
            <div className="flex flex-wrap gap-1.5">
              {EXPENSE_TYPES.filter((t) => t !== "Other").map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={category === t}
                  onClick={() => setCategory(t)}
                  className={`rounded-full border px-3 py-1 text-xs ${category === t ? "border-[var(--brand-2)] bg-[var(--brand-2)] text-white" : "border-[var(--border)] hover:bg-[var(--bg-2)]"}`}
                >
                  {t}
                </button>
              ))}
            </div>
            <Input id="quick-expense" className="sm:max-w-sm" placeholder="Pick one above or type your own" value={category} onChange={(e) => setCategory(e.target.value)} />
          </div>
        )}
        {scanNotes.length > 0 && (
          <ul className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
            {scanNotes.map((n, i) => (
              <li key={i} className="flex gap-1.5">
                <TriangleAlert className="size-3.5 shrink-0 mt-px" /> {n}
              </li>
            ))}
          </ul>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {type !== "Expense" && <div className="space-y-1.5">
            <Label>{type} Name</Label>
            <div className="flex gap-2">
            <select
              className={`${selectCls} min-w-0 flex-1`}
              value={customParty ? "__new__" : partyId}
              onChange={(e) => {
                if (e.target.value === "__new__") {
                  setCustomParty(true);
                  setPartyName("");
                  setGstin("");
                } else {
                  setCustomParty(false);
                  const selected = parties.find((p) => p.id === e.target.value);
                  changeParty(selected?.name ?? "");
                }
              }}
            >
              <option value="">Select {type.toLowerCase()}</option>
              {parties.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
              <option value="__new__">+ Add new {type.toLowerCase()}…</option>
            </select>
            {party && (
              <FormDialog
                key={party.id}
                title={`Edit ${type} Name`}
                action={async (fd) => {
                  const res = await renameParty(type, party.id, fd);
                  // The form finds the party by name, so it follows the new one.
                  if (!res?.error) setPartyName(String(fd.get("name") ?? ""));
                  return res;
                }}
                trigger={
                  <Button type="button" variant="outline" size="icon" className="shrink-0" title={`Edit name of ${party.name}`} aria-label={`Edit name of ${party.name}`}>
                    <Pencil className="size-4" />
                  </Button>
                }
              >
                <div className="space-y-1.5">
                  <Label htmlFor="rename-party">Name</Label>
                  <Input id="rename-party" name="name" defaultValue={party.name} required />
                </div>
              </FormDialog>
            )}
            </div>
            {customParty && (
              <Input
                autoFocus
                placeholder={`Enter ${type.toLowerCase()} name`}
                value={partyName}
                onChange={(e) => changeParty(e.target.value)}
              />
            )}
            {isNewParty && (
              <p className="text-xs text-emerald-700">New {type.toLowerCase()} - will be added when you save.</p>
            )}
          </div>}
          <div className="space-y-1.5">
            <Label>Amount (₹)</Label>
            <Input type="number" min="0.01" step="0.01" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          {!isExpense && <div className="space-y-1.5">
            <Label>Transaction</Label>
            <select className={selectCls} value={kind} onChange={(e) => { setKind(e.target.value as Kind); setAgainst(""); }}>
              {kinds.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>
          </div>}
          {!project && hasProject && (
            <div className="space-y-1.5">
              <Label>Project / Site</Label>
              <AddableSelect
                key={scope}
                name="quick_project"
                options={projectChoices}
                defaultValue={autoProject}
                none="No project"
                what="project"
                onAdd={(name) => quickAddProject(name, type === "Client" ? partyId : undefined)}
                onValueChange={(id) => setPicked({ scope, id })}
              />
            </div>
          )}
          {(linkable.length > 0 || (kind === "against_bill" && !!partyId)) && (
            <div className="space-y-1.5">
              <Label>{type === "Vendor" ? "Against Bill" : kind === "against_bill" ? "Select Estimate / Bill" : "Against Estimate / Bill"}</Label>
              <select className={selectCls} value={chosen} onChange={(e) => setAgainst(e.target.value)} disabled={linkable.length === 0}>
                <option value="">{kind === "against_bill" ? "Choose an estimate or bill" : "Not linked (general payment / advance)"}</option>
                <BillOptions bills={linkable} />
              </select>
              {kind === "against_bill" && linkable.length === 0 && (
                <p className="text-xs text-[var(--text-muted)]">
                  {loadingOptions ? "Loading estimates and bills…" : "No estimates or bills are available for this party."}
                </p>
              )}
            </div>
          )}
          <div className="space-y-1.5">
            <Label>Date</Label>
            <Input type="date" className="min-w-0 max-w-full" value={date} max={endOfCurrentMonth()} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Payment Mode</Label>
            <select className={selectCls} value={mode} onChange={(e) => setMode(e.target.value)}>
              {MODES.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            {!isExpense && kind === "due" && (
              <p className="text-xs text-[var(--text-muted)]">Saved with payments. For a due / bill, pick &quot;Payment paid&quot; under Transaction to record how it was paid.</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>{isExpense ? "Note" : "Bill / Site / Note"}</Label>
            <Input placeholder={isExpense ? "Optional" : "Site, bill number, details"} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          {(type === "Client" || vendorBill) && <div className="space-y-1.5">
            <Label>{vendorBill ? "Vendor GSTIN" : "Client GSTIN (auto-filled)"}</Label>
            <Input
              placeholder={vendorBill ? "Vendor GSTIN (optional)" : "Client GSTIN"}
              maxLength={15}
              value={gstin}
              onChange={(e) => setGstin(e.target.value.toUpperCase())}
            />
          </div>}
          {vendorBill && (
            <>
              <div className="space-y-1.5">
                <Label>Bill No.</Label>
                <Input placeholder="Supplier bill number" value={billNo} onChange={(e) => setBillNo(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Taxable (₹)</Label>
                <Input type="number" min="0" step="0.01" placeholder="Optional" value={taxable} onChange={(e) => setTaxable(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>GST (₹)</Label>
                <Input type="number" min="0" step="0.01" placeholder="CGST+SGST / IGST" value={gstAmt} onChange={(e) => setGstAmt(e.target.value)} />
              </div>
            </>
          )}
        </div>
        <Button onClick={save} disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" />} {isExpense ? "Save Expense" : "Save Transaction"}
        </Button>
        {!isExpense && <p className="text-xs text-[var(--text-muted)]">
          Refund: record money returned to a party. A refund adds back to the party&apos;s balance (client refunds
          increase what they owe; vendor/labour refunds increase what you owe them).
        </p>}
      </div>
    </div>
  );
}

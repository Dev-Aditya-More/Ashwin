"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Check, ChevronDown, Download, Loader2, Plus, TriangleAlert, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { addClientPayment, addClientWork, createClientRecord } from "@/lib/actions/clients";
import { addLabourPayment, addLabourWork, createLabourerRecord } from "@/lib/actions/labour";
import { addVendorBill, addVendorPayment, createVendorRecord } from "@/lib/actions/vendors";
import { getPayAgainstOptions } from "@/lib/actions/pay-against";
import { AddableSelect, BillOptions, DiscountInput } from "@/components/admin/dialogs/shared";
import { addExpense, addOtherIncome } from "@/lib/actions/expenses";
import { quickAddProject } from "@/lib/actions/projects";
import { EXPENSE_TYPES, INCOME_TYPES } from "@/lib/money-sheet";
import { soleProject } from "@/lib/project-status";
import type { BillOption } from "@/lib/pay-against";
import { chosenDiscount } from "@/lib/payment-discount";
import { ScanBillButton } from "@/components/admin/ScanBillButton";
import type { ScannedBill } from "@/lib/scan-bill";
import { GSTIN_RE } from "@/lib/doc-calc";
import { endOfCurrentMonth } from "@/lib/date-limits";
import { formatMoney } from "@/lib/format";
import { todayIST } from "@/lib/today";

type Flow = "income" | "expense";
/** Who the money is from or for. "Other" belongs to no ledger: scrap sale, petrol, tea, rent … */
type Who = "Client" | "Vendor" | "Labour" | "Other";
export type QuickParty = { id: string; name: string; balance?: number };
export type QuickProject = { id: string; name: string; client_id: string | null; status: string };

type FormProps = {
  clients: QuickParty[];
  labourers: QuickParty[];
  vendors: QuickParty[];
  projects: QuickProject[];
  /** On a project's page: everything added goes to this project. */
  project?: QuickProject;
};

const MODES = ["Cash", "PhonePe", "GPay", "NEFT", "RTGS", "Cheque", "Other"];
const selectCls = "h-10 w-full rounded-md border border-[var(--border)] bg-background px-2 text-sm sm:h-9";
const words = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2);
const norm = (t: string) => t.trim().replace(/\s+/g, " ").toLowerCase();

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

/** A row of small buttons where one is chosen; quicker to tap than a dropdown. */
function Chips<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T | ""; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-9 rounded-full border px-3.5 text-sm transition-colors sm:min-h-8 sm:text-xs ${value === o.value ? "border-[var(--brand-2)] bg-[var(--brand-2)] font-medium text-white" : "border-[var(--border)] bg-white hover:bg-[var(--bg-2)]"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
const same = (list: string[]) => list.map((v) => ({ value: v, label: v }));

/** Type a few letters and tap the name. A name that is not saved yet is added on save. */
function PartyPicker({ who, parties, name, onChange }: { who: Exclude<Who, "Other">; parties: QuickParty[]; name: string; onChange: (name: string) => void }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const chosen = parties.find((p) => norm(p.name) === norm(name));
  const shown = (chosen ? parties : parties.filter((p) => norm(p.name).includes(norm(name)))).slice(0, 40);
  const pick = (value: string) => {
    onChange(value);
    setOpen(false);
  };
  return (
    <div className="relative">
      <Input
        id={id}
        aria-label={`${who} name`}
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        autoComplete="off"
        className="h-10 pr-9 sm:h-9"
        placeholder={`${who} name`}
        value={name}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && open && name.trim() && shown.length) {
            e.preventDefault();
            pick(shown[0].name);
          } else if (e.key === "Escape" && open) {
            e.stopPropagation();
            setOpen(false);
          }
        }}
      />
      {name && (
        <button type="button" aria-label="Clear name" className="absolute right-0 top-0 flex h-10 w-9 items-center justify-center text-[var(--text-muted)] sm:h-9" onClick={() => onChange("")}>
          <X className="size-4" />
        </button>
      )}
      {open && (shown.length > 0 || name.trim()) && (
        // preventDefault keeps the box focused, so the tap lands before the list closes.
        <ul
          id={`${id}-list`}
          role="listbox"
          onMouseDown={(e) => e.preventDefault()}
          className="mt-1 max-h-52 overflow-y-auto rounded-lg border border-[var(--border)] bg-white py-1 shadow-lg sm:absolute sm:inset-x-0 sm:top-full sm:z-30"
        >
          {shown.map((p) => (
            <li key={p.id} role="option" aria-selected={p.id === chosen?.id}>
              <button type="button" tabIndex={-1} onClick={() => pick(p.name)} className="flex min-h-10 w-full items-center justify-between gap-3 px-3 text-left text-sm hover:bg-[var(--bg-2)] sm:min-h-8">
                <span className="truncate">{p.name}</span>
                {!!p.balance && <span className="shrink-0 text-xs text-[var(--text-muted)]">{formatMoney(Math.abs(p.balance))} {p.balance > 0 ? "due" : "advance"}</span>}
              </button>
            </li>
          ))}
          {name.trim() && !chosen && (
            <li role="option" aria-selected={false}>
              <button type="button" tabIndex={-1} onClick={() => pick(name.trim())} className="flex min-h-10 w-full items-center gap-1.5 px-3 text-left text-sm font-medium text-emerald-700 hover:bg-[var(--bg-2)] sm:min-h-8">
                <Plus className="size-4 shrink-0" /> <span className="truncate">Add &quot;{name.trim()}&quot;</span>
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

/** Income or expense, how much, and who. Everything else has a sensible default or sits under "More". */
function EntryForm({ clients, labourers, vendors, projects, project, start = "income", autoFocus, onSaved }: FormProps & { start?: Flow; autoFocus?: boolean; onSaved?: () => void }) {
  const homeClient = (project && clients.find((c) => c.id === project.client_id)?.name) ?? "";
  const [flow, setFlow] = useState<Flow>(start);
  const [who, setWho] = useState<Who>(start === "income" ? "Client" : "Vendor");
  const [name, setName] = useState(start === "income" ? homeClient : "");
  const [amount, setAmount] = useState("");
  const [typedDiscount, setTypedDiscount] = useState("");
  const [later, setLater] = useState(false);
  const [category, setCategory] = useState("");
  const [date, setDate] = useState(todayIST);
  const [mode, setMode] = useState("Cash");
  const [note, setNote] = useState("");
  const [more, setMore] = useState(false);
  const [bill, setBill] = useState({ no: "", gstin: "", taxable: "", gst: "" });
  /** The project picked by hand, for the party it was picked for; until then a client's only project is used. */
  const [picked, setPicked] = useState<{ scope: string; id: string } | null>(null);
  /** Changes after each save, which empties the project picker and reloads the bills. */
  const [round, setRound] = useState(0);
  const [scanNotes, setScanNotes] = useState<string[]>([]);
  const [options, setOptions] = useState<{ party: string; list: BillOption[] }>({ party: "", list: [] });
  const [against, setAgainst] = useState("");
  const [pending, startTransition] = useTransition();
  /** Parties added from this form, so a retried save reuses them instead of adding the same name twice. */
  const created = useRef(new Map<string, string>());

  const isOther = who === "Other";
  const parties = who === "Client" ? clients : who === "Vendor" ? vendors : who === "Labour" ? labourers : [];
  const party = parties.find((p) => norm(p.name) === norm(name));
  const partyId = party?.id ?? "";
  // A project's cost is the labour work and the vendor bill, not the payment for it, so only those are added there.
  const costOnly = !!project && (who === "Vendor" || who === "Labour");
  /** Saved as work or a bill, with no money moved yet. */
  const due = !isOther && (later || costOnly);
  const vendorBill = who === "Vendor" && due;
  const hasProject = who === "Client" || (isOther && flow === "expense") || due;
  const scope = `${who}:${partyId}:${round}`;
  const autoProject = who === "Client" && partyId ? soleProject(projects.filter((p) => p.client_id === partyId)) : "";
  const projectId = !hasProject ? "" : project ? project.id : picked?.scope === scope ? picked.id : autoProject;
  const projectName = project ? "" : projects.find((p) => p.id === projectId)?.name;

  const canLink = !due && (who === "Client" || who === "Vendor") && !!partyId;
  const linkable = canLink && options.party === partyId ? options.list : [];
  const chosen = linkable.some((o) => o.id === against) ? against : "";
  useEffect(() => {
    if (!canLink) return;
    let live = true;
    getPayAgainstOptions(who as "Client" | "Vendor", partyId)
      .then((list) => live && setOptions({ party: partyId, list }))
      .catch(() => live && toast.error("Could not load this account's bills. You can still save the payment."));
    return () => {
      live = false;
    };
  }, [canLink, who, partyId, round]);

  const amt = Number(amount) || 0;
  const balance = party?.balance ?? 0;
  const discount = due || isOther ? 0 : chosenDiscount(typedDiscount, balance, amt, who === "Client");
  const left = !due && amt > 0 ? Math.round((balance - amt - discount) * 100) / 100 : 0;
  /** With several running sites the client's money needs one picked, so the picker is not hidden under "More". */
  const askProject = !project && who === "Client" && !autoProject && projects.filter((p) => p.client_id === partyId && p.status === "ongoing").length > 1;

  function changeWho(next: Who) {
    if (next === who) return;
    setTypedDiscount("");
    setWho(next);
    setName(next === "Client" ? homeClient : "");
    setCategory("");
    setAgainst("");
    setScanNotes([]);
  }
  function changeFlow(next: Flow) {
    if (next === flow) return;
    setTypedDiscount("");
    setFlow(next);
    setLater(false);
    setWho(next === "income" ? "Client" : "Vendor");
    setName(next === "income" ? homeClient : "");
    setCategory("");
    setAgainst("");
    setScanNotes([]);
  }

  /** Scan Bill reads a supplier's purchase bill, so it always lands as a vendor bill to pay. */
  function applyScan(b: ScannedBill, notes: string[]) {
    const out = [...notes];
    setLater(true);
    setMore(true);
    setAgainst("");
    setBill({ no: b.billNo, gstin: b.vendorGstin, taxable: b.taxable != null ? String(b.taxable) : "", gst: b.gst != null ? String(b.gst) : "" });
    if (b.total != null) setAmount(String(b.total));
    if (b.billDate) setDate(b.billDate);
    setNote(b.description);
    const v = b.vendorName ? matchVendor(vendors, b.vendorName) : null;
    setName(v?.name ?? b.vendorName ?? "");
    if (v) out.unshift(`Vendor matched: ${v.name}. You can change the name if it's wrong.`);
    else if (!b.vendorName) out.unshift("Please type or choose the vendor.");
    out.unshift("Bill scanned. Please check the details before saving.");
    setScanNotes(out);
  }

  /** The chosen party's id, adding the party first when the typed name isn't saved yet. */
  async function ensureParty(): Promise<string> {
    if (partyId) return partyId;
    const key = `${who}:${norm(name)}`;
    const known = created.current.get(key);
    if (known) return known;
    const fd = new FormData();
    fd.set("name", name.trim().replace(/\s+/g, " "));
    const res = who === "Client" ? await createClientRecord(fd) : who === "Labour" ? await createLabourerRecord(fd) : await createVendorRecord(fd);
    if (res.id) {
      created.current.set(key, res.id);
      toast.success(`Added new ${who.toLowerCase()}: ${name.trim()}`);
    }
    return res.id ?? "";
  }

  async function send(confirm: boolean, id: string) {
    const fd = new FormData();
    fd.set("amount", amount);
    fd.set("note", note.trim());
    if (confirm) fd.set("confirm", "1");
    if (projectId) fd.set("project_id", projectId);
    if (due) {
      fd.set("description", note.trim() || (who === "Client" ? "Work billed" : who === "Labour" ? "Work done" : "Material bill"));
      fd.set("bill_date", date);
      fd.set("work_date", date);
      if (who === "Client") return addClientWork(id, fd);
      if (who === "Labour") {
        fd.set("quantity", "1");
        fd.set("rate", amount);
        return addLabourWork(id, fd);
      }
      fd.set("bill_no", bill.no.trim());
      fd.set("vendor_gstin", bill.gstin.trim().toUpperCase());
      fd.set("taxable_amount", bill.taxable);
      fd.set("gst_amount", bill.gst);
      return addVendorBill(id, fd);
    }
    fd.set("payment_date", date);
    fd.set("payment_mode", mode);
    if (isOther) {
      fd.set("category", category);
      return flow === "income" ? addOtherIncome(fd) : addExpense(fd);
    }
    if (chosen) fd.set("against", chosen);
    fd.set("discount", typedDiscount);
    return who === "Client" ? addClientPayment(id, fd) : who === "Labour" ? addLabourPayment(id, fd) : addVendorPayment(id, fd);
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!(amt > 0)) return void toast.error("Enter an amount greater than zero.");
    if (isOther && !category.trim()) return void toast.error(flow === "income" ? "Choose where the money came from." : "Choose what the expense was for.");
    if (!isOther && !name.trim()) return void toast.error(`Choose a ${who.toLowerCase()}.`);
    if (vendorBill && bill.gstin.trim() && !GSTIN_RE.test(bill.gstin.trim().toUpperCase())) {
      setMore(true);
      return void toast.error("GSTIN must contain exactly 15 letters/numbers.");
    }
    startTransition(async () => {
      try {
        const id = isOther ? "" : await ensureParty();
        if (!isOther && !id) return void toast.error(`Couldn't add "${name.trim()}". Please try again.`);
        let res = await send(false, id);
        if (res && "warning" in res && res.warning) {
          if (!window.confirm(res.warning)) return;
          res = await send(true, id);
          if (res && "warning" in res && res.warning) return void toast.error(res.warning);
        }
        if (res && "error" in res && res.error) return void toast.error(res.error);
        const given = res && "discountAmount" in res ? Number(res.discountAmount) || 0 : 0;
        toast.success(`${formatMoney(amt)} saved.${given > 0 ? ` The last ${formatMoney(given)} was saved as discount.` : ""}`);
        setAmount("");
        setTypedDiscount("");
        setNote("");
        setCategory("");
        setName(who === "Client" ? homeClient : "");
        setAgainst("");
        setLater(false);
        setMore(false);
        setBill({ no: "", gstin: "", taxable: "", gst: "" });
        setScanNotes([]);
        setRound((n) => n + 1);
        onSaved?.();
      } catch {
        toast.error("Could not save. Please check your connection and try again.");
      }
    });
  }

  const income = flow === "income";
  const projectPicker = (
    <div className="space-y-1.5">
      <Label>Project</Label>
      <AddableSelect
        key={scope}
        name="quick_project"
        options={projects.filter((p) => who !== "Client" || !p.client_id || p.client_id === partyId)}
        defaultValue={projectId}
        none="No project"
        what="project"
        onAdd={(n) => quickAddProject(n, who === "Client" ? partyId : undefined)}
        onValueChange={(id) => setPicked({ scope, id })}
      />
    </div>
  );
  const whoOptions: { value: Who; label: string }[] = income
    ? [{ value: "Client", label: "Client" }, ...(project ? [] : [{ value: "Other" as const, label: "Other" }])]
    : [{ value: "Vendor", label: "Vendor" }, { value: "Labour", label: "Labour" }, { value: "Other", label: "Other" }];

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="radiogroup" aria-label="Income or expense" className="grid grid-cols-2 gap-1 rounded-lg bg-[var(--bg-2)] p-1 sm:w-72">
          {(["income", "expense"] as const).map((f) => (
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={flow === f}
              disabled={pending}
              onClick={() => changeFlow(f)}
              className={`flex min-h-10 items-center justify-center gap-1.5 rounded-md text-sm font-medium transition-colors sm:min-h-8 ${flow === f ? (f === "income" ? "bg-emerald-600 text-white" : "bg-rose-600 text-white") : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"}`}
            >
              {f === "income" ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}
              {f === "income" ? "Income" : "Expense"}
            </button>
          ))}
        </div>
        {whoOptions.length > 1 && <Chips label={income ? "Received from" : "Paid to"} options={whoOptions} value={who} onChange={changeWho} />}
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_10rem]">
        <div className="relative self-start">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-2xl font-semibold text-[var(--text-muted)] sm:text-sm">₹</span>
          <Input
            aria-label="Amount in rupees"
            autoFocus={autoFocus}
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            placeholder="0"
            className={`h-14 pl-9 text-3xl font-semibold sm:h-9 sm:pl-7 sm:text-sm md:text-sm ${income ? "text-emerald-700" : "text-rose-700"}`}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        {isOther ? (
          <div className="space-y-2">
            <Input aria-label={income ? "Where the money came from" : "What it was for"} className="h-10 sm:h-9" placeholder={income ? "Where it came from" : "What it was for"} value={category} onChange={(e) => setCategory(e.target.value)} />
            <Chips label="Common types" options={same((income ? INCOME_TYPES : EXPENSE_TYPES).filter((t) => t !== "Other"))} value={category} onChange={setCategory} />
          </div>
        ) : (
          <div className="space-y-1">
            <PartyPicker key={who} who={who} parties={parties} name={name} onChange={(n) => { setName(n); setAgainst(""); }} />
            {party && balance !== 0 && (
              <p className="text-xs text-[var(--text-muted)]">
                {balance > 0 ? `${formatMoney(balance)} ${who === "Client" ? "to receive" : "to pay"}` : `${formatMoney(-balance)} advance`}
                {balance > 0 && amt > 0 && !due && left >= 0 && (left > 0 ? `, ${formatMoney(left)} left after this` : ", settled after this")}
              </p>
            )}
            {!party && name.trim() && <p className="text-xs text-emerald-700">New {who.toLowerCase()}, added when you save.</p>}
          </div>
        )}
        <Input aria-label="Date" type="date" required className="h-10 min-w-0 max-w-full sm:h-9" value={date} max={endOfCurrentMonth()} onChange={(e) => setDate(e.target.value)} />
      </div>

      {((!due && !isOther) || askProject) && (
        <div className="grid gap-3 sm:grid-cols-3">
          {!due && <DiscountInput value={typedDiscount} onChange={setTypedDiscount} due={balance} amount={amt} receiving={who === "Client"} className="h-10 sm:h-9" />}
          {askProject && projectPicker}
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

      {!due && <Chips label="Payment mode" options={same(MODES)} value={mode} onChange={setMode} />}
      {costOnly && <p className="text-xs text-[var(--text-muted)]">Saved as a cost of this project. Write the payment in the {who.toLowerCase()} ledger or on the dashboard.</p>}
      {!isOther && !costOnly && (
        <label className="flex w-fit items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-[var(--brand-2)]" checked={later} onChange={(e) => setLater(e.target.checked)} />
          {income ? "Not received yet (bill for work)" : who === "Vendor" ? "Not paid yet (bill to pay)" : "Not paid yet (work done)"}
        </label>
      )}

      {more && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label>Note</Label>
            <Input aria-label="Note" className="h-10 sm:h-9" placeholder="Optional" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          {!project && hasProject && !askProject && projectPicker}
          {linkable.length > 0 && (
            <div className="space-y-1.5">
              <Label>For which bill</Label>
              <select aria-label="For which bill" className={selectCls} value={chosen} onChange={(e) => setAgainst(e.target.value)}>
                <option value="">General payment</option>
                <BillOptions bills={linkable} />
              </select>
            </div>
          )}
          {vendorBill &&
            ([
              ["no", "Bill No.", "text"],
              ["gstin", "Vendor GSTIN", "text"],
              ["taxable", "Taxable (₹)", "number"],
              ["gst", "GST (₹)", "number"],
            ] as const).map(([key, label, type]) => (
              <div key={key} className="space-y-1.5">
                <Label>{label}</Label>
                <Input
                  aria-label={label}
                  className="h-10 sm:h-9"
                  type={type}
                  placeholder="Optional"
                  {...(type === "number" ? { min: "0", step: "0.01", inputMode: "decimal" as const } : key === "gstin" ? { maxLength: 15 } : {})}
                  value={bill[key]}
                  onChange={(e) => setBill((b) => ({ ...b, [key]: key === "gstin" ? e.target.value.toUpperCase() : e.target.value }))}
                />
              </div>
            ))}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2 sm:order-last">
          <Button type="button" size="sm" variant="ghost" aria-expanded={more} onClick={() => setMore(!more)}>
            <ChevronDown className={`size-4 transition-transform ${more ? "rotate-180" : ""}`} /> {more ? "Less" : "More"}
          </Button>
          {!more && projectName && <span className="truncate text-xs text-[var(--text-muted)]">Project: {projectName}</span>}
          {who === "Vendor" && <ScanBillButton compact onScanned={applyScan} />}
        </div>
        <Button type="submit" disabled={pending} className={`h-12 w-full text-base text-white sm:h-9 sm:w-auto sm:text-sm ${income ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"}`}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Save {income ? "Income" : "Expense"}
        </Button>
      </div>
    </form>
  );
}

/**
 * Adding money, everywhere in the admin. On a computer the form sits on the page. On a phone two buttons stay at the
 * bottom of the screen and open it as a sheet, so there is no long form to scroll through.
 */
export function QuickAddTransaction(props: FormProps) {
  const [sheet, setSheet] = useState<{ open: boolean; flow: Flow }>({ open: false, flow: "income" });
  const title = props.project ? `Add to ${props.project.name}` : "Quick Add";
  return (
    <>
      <section className="hidden rounded-xl border border-[var(--border)] bg-white sm:block">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3">
          <h2 className="text-sm font-semibold">{title}</h2>
          {!props.project && (
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/transactions/export" prefetch={false}>
                <Download className="size-4" /> Export CSV
              </Link>
            </Button>
          )}
        </div>
        <div className="p-4">
          <EntryForm {...props} />
        </div>
      </section>

      {/* Keeps the end of the page clear of the fixed buttons. */}
      <style>{`@media (max-width:639px){.admin-main{padding-bottom:calc(6rem + env(safe-area-inset-bottom))}}`}</style>
      <div className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 gap-2 border-t border-[var(--border)] bg-white p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:hidden">
        <Button type="button" className="h-12 bg-emerald-600 text-base text-white hover:bg-emerald-700" onClick={() => setSheet({ open: true, flow: "income" })}>
          <ArrowDownLeft className="size-5" /> Income
        </Button>
        <Button type="button" className="h-12 bg-rose-600 text-base text-white hover:bg-rose-700" onClick={() => setSheet({ open: true, flow: "expense" })}>
          <ArrowUpRight className="size-5" /> Expense
        </Button>
      </div>
      <Sheet open={sheet.open} onOpenChange={(open) => setSheet((s) => ({ ...s, open }))}>
        <SheetContent side="bottom" className="max-h-[92dvh] gap-3 overflow-y-auto rounded-t-2xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription className="sr-only">Enter the amount and who it is from or for.</SheetDescription>
          <EntryForm key={sheet.flow} {...props} start={sheet.flow} autoFocus onSaved={() => setSheet((s) => ({ ...s, open: false }))} />
        </SheetContent>
      </Sheet>
    </>
  );
}

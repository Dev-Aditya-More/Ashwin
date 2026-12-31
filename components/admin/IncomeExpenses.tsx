"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HardHat, IndianRupee, Loader2, Pencil, Trash2, TrendingUp, Truck, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { DeleteRowButton } from "@/components/admin/dialogs/DeleteRowButton";
import { AddableSelect, BillOptions, MODES, ProjectSelect } from "@/components/admin/dialogs/shared";
import { Field, selectCls } from "@/components/admin/docs/shared";
import { FormDialog } from "@/components/admin/FormDialog";
import { StatCard } from "@/components/admin/StatCard";
import { addClientPayment, createClientRecord } from "@/lib/actions/clients";
import { addExpense, deleteExpense, updateExpense } from "@/lib/actions/expenses";
import { addLabourPayment, createLabourerRecord } from "@/lib/actions/labour";
import { getPayAgainstOptions } from "@/lib/actions/pay-against";
import { addVendorPayment, createVendorRecord } from "@/lib/actions/vendors";
import { endOfCurrentMonth } from "@/lib/date-limits";
import { formatDate, formatMoney } from "@/lib/format";
import { EXPENSE_TYPES, type Expense, type MoneyRow, type MoneySheet } from "@/lib/money-sheet";
import type { BillOption } from "@/lib/pay-against";
import { paymentDiscount } from "@/lib/payment-discount";
import { soleProject } from "@/lib/project-status";
import { todayIST } from "@/lib/today";

type Party = { id: string; name: string; balance: number };
type ProjectOption = { id: string; name: string; client_id: string | null; status: string };
type Kind = "client" | "labour" | "vendor" | "other";

const KINDS: { id: Kind; label: string; hint: string }[] = [
  { id: "client", label: "Received from client", hint: "Goes to the client's ledger." },
  { id: "labour", label: "Paid to labour", hint: "Goes to the labourer's ledger." },
  { id: "vendor", label: "Paid to vendor", hint: "Goes to the vendor's ledger." },
  { id: "other", label: "Other expense", hint: "Petrol, tea, rent and other daily spending." },
];
const WHO = { client: "client", labour: "labourer", vendor: "vendor" } as const;

const monthName = (month: string) =>
  new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));

function ExpenseTypeInput({ defaultValue }: { defaultValue?: string }) {
  return (
    <>
      <Input name="category" list="expense-types" required autoComplete="off" aria-label="Expense type" placeholder="Pick or type, e.g. Petrol" defaultValue={defaultValue} />
      <datalist id="expense-types">
        {EXPENSE_TYPES.map((t) => <option key={t} value={t} />)}
      </datalist>
    </>
  );
}

function ModeSelect({ defaultValue = "Cash" }: { defaultValue?: string }) {
  return (
    <select name="payment_mode" aria-label="Payment mode" className={selectCls} defaultValue={defaultValue}>
      <option value="">Not set</option>
      {MODES.map((m) => <option key={m}>{m}</option>)}
    </select>
  );
}

/** One form for the day's money: a client's payment, a payment to labour or a vendor, or any other expense. */
export function EntryForm({ clients, labourers, vendors, projects, month }: { projects: ProjectOption[]; clients: Party[]; labourers: Party[]; vendors: Party[]; month: string }) {
  const router = useRouter();
  const [kind, setKind] = useState<Kind>("client");
  const [partyId, setPartyId] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayIST);
  /** Changes after each save, which empties the form's own fields. */
  const [round, setRound] = useState(0);
  const [options, setOptions] = useState<{ party: string; list: BillOption[] }>({ party: "", list: [] });
  const [pending, startTransition] = useTransition();

  const parties = kind === "client" ? clients : kind === "labour" ? labourers : vendors;
  const party = kind === "other" ? undefined : parties.find((p) => p.id === partyId);
  const bills = partyId && options.party === partyId ? options.list : [];

  useEffect(() => {
    if (!partyId || (kind !== "client" && kind !== "vendor")) return;
    let live = true;
    getPayAgainstOptions(kind === "client" ? "Client" : "Vendor", partyId)
      .then((list) => live && setOptions({ party: partyId, list }))
      .catch(() => live && toast.error("Could not load this account's bills. You can still save the payment."));
    return () => {
      live = false;
    };
  }, [kind, partyId, round]);

  function reset() {
    setPartyId("");
    setAmount("");
    setOptions({ party: "", list: [] });
    setRound((n) => n + 1);
  }

  async function addParty(name: string): Promise<{ id: string } | { error: string }> {
    const same = parties.find((p) => p.name.trim().toLowerCase() === name.toLowerCase());
    if (same) return { error: `${same.name} is already in the list. Please select it.` };
    const fd = new FormData();
    fd.set("name", name);
    const res = kind === "client" ? await createClientRecord(fd) : kind === "labour" ? await createLabourerRecord(fd) : await createVendorRecord(fd);
    return res.id ? { id: res.id } : { error: "Could not add this name. Please try again." };
  }

  const send = (fd: FormData) =>
    kind === "client" ? addClientPayment(partyId, fd) : kind === "labour" ? addLabourPayment(partyId, fd) : kind === "vendor" ? addVendorPayment(partyId, fd) : addExpense(fd);

  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (kind !== "other" && !partyId) return void toast.error(`Select a ${WHO[kind]}.`);
    if (!(Number(amount) > 0)) return void toast.error("Enter an amount greater than zero.");
    startTransition(async () => {
      try {
        let res = await send(fd);
        if (res && "warning" in res && res.warning) {
          // A date in a future month is refused again below; a repeated entry is saved once confirmed.
          if (!window.confirm(res.warning)) return;
          fd.set("confirm", "1");
          res = await send(fd);
          if (res && "warning" in res && res.warning) return void toast.error(res.warning);
        }
        if (res && "error" in res && res.error) return void toast.error(res.error);
        const discount = res && "discountAmount" in res ? Number(res.discountAmount) || 0 : 0;
        const where = date.slice(0, 7) === month ? "" : ` It is on the ${monthName(date.slice(0, 7))} sheet.`;
        toast.success(`${formatMoney(Number(amount))} saved.${discount > 0 ? ` ${formatMoney(discount)} given as discount.` : ""}${where}`);
        reset();
        router.refresh();
      } catch {
        toast.error("Could not save. Please try again.");
      }
    });
  }

  // What a client's payment leaves: a small rest is saved as discount, a bigger one stays on the balance.
  const left = kind === "client" && party && Number(amount) > 0 ? Math.round((party.balance - Number(amount)) * 100) / 100 : 0;

  return (
    <form key={`${kind}${round}`} onSubmit={save} className="space-y-4 rounded-xl border border-[var(--border)] bg-white p-4">
      <div role="radiogroup" aria-label="Type of entry" className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            role="radio"
            aria-checked={kind === k.id}
            disabled={pending}
            onClick={() => {
              setKind(k.id);
              reset();
            }}
            className={`rounded-lg border px-3 py-2 text-left transition-colors ${kind === k.id ? "border-[var(--brand-2)] bg-[var(--brand-2)]/5 ring-1 ring-[var(--brand-2)]" : "border-[var(--border)] hover:bg-[var(--bg-2)]"}`}
          >
            <span className="block text-sm font-medium">{k.label}</span>
            <span className="block text-xs text-[var(--text-muted)]">{k.hint}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {kind === "other" ? (
          <Field label="Expense Type"><ExpenseTypeInput /></Field>
        ) : (
          <Field label={kind === "client" ? "Client" : kind === "labour" ? "Labourer" : "Vendor"}>
            <AddableSelect name="party" options={parties} none={`Select ${WHO[kind]}`} what={WHO[kind]} onAdd={addParty} onValueChange={setPartyId} />
            {party && (
              <p className="text-xs text-[var(--text-muted)]">
                {party.balance > 0
                  ? `${kind === "client" ? "Balance to receive" : "Balance to pay"}: ${formatMoney(party.balance)}`
                  : party.balance < 0
                  ? `Advance: ${formatMoney(-party.balance)}`
                  : "No balance"}
              </p>
            )}
          </Field>
        )}
        <Field label="Amount (₹)">
          <Input name="amount" type="number" min="0.01" step="0.01" inputMode="decimal" required placeholder="0" aria-label="Amount in rupees" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Date">
          <Input name="payment_date" type="date" required aria-label="Date" max={endOfCurrentMonth()} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        {bills.length > 0 && (
          <Field label={kind === "vendor" ? "Against Bill" : "Against Estimate / Bill"}>
            <select name="against" aria-label="Against bill" className={selectCls} defaultValue="">
              <option value="">Not linked (general payment / advance)</option>
              <BillOptions bills={bills} />
            </select>
          </Field>
        )}
        {(kind === "other" || (kind === "client" && partyId)) && (
          <ProjectSelect
            key={partyId}
            projects={kind === "client" ? projects.filter((p) => !p.client_id || p.client_id === partyId) : projects}
            clientId={kind === "client" ? partyId : undefined}
            defaultValue={kind === "client" ? soleProject(projects.filter((p) => p.client_id === partyId)) : ""}
          />
        )}
        <Field label="Payment Mode"><ModeSelect /></Field>
        <Field label="Note"><Input name="note" aria-label="Note" placeholder="Optional" /></Field>
      </div>

      {left > 0 && (
        <p className="rounded-md border-l-4 border-amber-400 bg-amber-50 px-3 py-2 text-sm">
          {paymentDiscount(party!.balance, Number(amount)) > 0
            ? `The last ${formatMoney(left)} will be saved as discount and this account will be settled.`
            : `${formatMoney(left)} will still be left to receive from this client.`}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending && <Loader2 className="size-4 animate-spin" />} Save
      </Button>
    </form>
  );
}

const TONE: Record<MoneyRow["type"], string> = {
  Client: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Labour: "bg-amber-50 text-amber-700 border-amber-200",
  Vendor: "bg-rose-50 text-rose-700 border-rose-200",
  "Other expense": "bg-blue-50 text-blue-700 border-blue-200",
};
const muted = "text-[var(--text-muted)]";

const COLUMNS: Column<MoneyRow>[] = [
  { id: "date", header: "Date", value: (r) => r.date, cell: (r) => formatDate(r.date), filter: "date", className: `${muted} whitespace-nowrap` },
  { id: "type", header: "Type", value: (r) => r.type, cell: (r) => <span className={`rounded-full border px-2 py-0.5 text-xs ${TONE[r.type]}`}>{r.type}</span> },
  { id: "name", header: "Name", value: (r) => r.name, cell: (r) => (r.href ? <Link href={r.href} className="hover:underline">{r.name}</Link> : r.name), className: "font-medium" },
  { id: "details", header: "Details", value: (r) => r.details, cell: (r) => r.details || "-", filter: "text", className: muted },
  { id: "in", header: "Money In", value: (r) => r.moneyIn, cell: (r) => (r.moneyIn ? formatMoney(r.moneyIn) : ""), filter: "range", align: "right", className: "text-emerald-600" },
  { id: "out", header: "Money Out", value: (r) => r.moneyOut, cell: (r) => (r.moneyOut ? formatMoney(r.moneyOut) : ""), filter: "range", align: "right", className: "text-rose-600" },
];

/** The month on one sheet: totals, other expenses by type, and every entry day by day. */
export function MonthSheet({ month, sheet, projects }: { projects: ProjectOption[]; month: string; sheet: MoneySheet }) {
  const router = useRouter();
  const [loading, startLoading] = useTransition();
  const [active, setActive] = useState<{ what: "edit" | "delete"; expense: Expense } | null>(null);
  const { totals } = sheet;
  const close = (open: boolean) => !open && setActive(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">{monthName(month)} sheet</h2>
        <div className="flex items-center gap-2">
          {loading && <Loader2 className="size-4 animate-spin" />}
          <Input
            type="month"
            aria-label="Month"
            className="w-44"
            defaultValue={month}
            onChange={(e) => {
              const next = e.target.value;
              if (/^\d{4}-\d{2}$/.test(next)) startLoading(() => router.push(`/admin/expenses?month=${next}`, { scroll: false }));
            }}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-5">
        <StatCard icon={TrendingUp} label="Received" value={totals.received} sublabel="From clients" tone="green" />
        <StatCard icon={HardHat} label="Paid to Labour" value={totals.labour} tone="amber" />
        <StatCard icon={Truck} label="Paid to Vendors" value={totals.vendor} tone="red" />
        <StatCard icon={IndianRupee} label="Other Expenses" value={totals.other} />
        <StatCard icon={Wallet} label="Money Left" value={totals.balance} sublabel="Received minus all paid" tone="blue" />
      </div>

      {sheet.categories.length > 0 && (
        <div className="rounded-xl border border-[var(--border)] bg-white p-4">
          <p className="mb-2 text-sm font-semibold">Other expenses by type</p>
          <ul className="grid grid-cols-1 gap-x-8 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {sheet.categories.map((c) => (
              <li key={c.name} className="flex justify-between gap-3 border-b border-[var(--border)] py-1.5">
                <span className="truncate">{c.name}</span>
                <span className="font-medium tabular-nums">{formatMoney(c.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <DataTable
        title="Day by day"
        rows={sheet.rows}
        columns={COLUMNS}
        rowKey={(r) => r.key}
        empty="No money entries in this month yet."
        searchPlaceholder="Search name, details…"
        actions={(r) =>
          r.expense
            ? [
                { label: "Edit", icon: Pencil, onSelect: () => setActive({ what: "edit", expense: r.expense! }) },
                { label: "Delete", icon: Trash2, destructive: true, onSelect: () => setActive({ what: "delete", expense: r.expense! }) },
              ]
            : [{ label: "Open ledger", onSelect: () => router.push(r.href!) }]
        }
        footer={(shown) => (
          <tr className="border-t bg-[var(--bg-2)] font-semibold">
            <td className="p-2" colSpan={4}>Total ({shown.length})</td>
            <td className="p-2 text-right text-emerald-600">{formatMoney(shown.reduce((s, r) => s + r.moneyIn, 0))}</td>
            <td className="p-2 text-right text-rose-600">{formatMoney(shown.reduce((s, r) => s + r.moneyOut, 0))}</td>
            <td />
          </tr>
        )}
      />

      {active?.what === "edit" && (
        <FormDialog open onOpenChange={close} title="Edit Expense" action={(fd) => updateExpense(active.expense.id, fd)}>
          <Field label="Expense Type"><ExpenseTypeInput defaultValue={active.expense.category} /></Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Amount (₹)">
              <Input name="amount" type="number" min="0.01" step="0.01" required aria-label="Amount in rupees" defaultValue={active.expense.amount} />
            </Field>
            <Field label="Date">
              <Input name="payment_date" type="date" required aria-label="Date" max={endOfCurrentMonth()} defaultValue={active.expense.expense_date} />
            </Field>
          </div>
          <ProjectSelect projects={projects} defaultValue={active.expense.project_id ?? ""} />
          <Field label="Payment Mode"><ModeSelect defaultValue={active.expense.payment_mode ?? ""} /></Field>
          <Field label="Note"><Input name="note" aria-label="Note" defaultValue={active.expense.note ?? ""} /></Field>
        </FormDialog>
      )}
      {active?.what === "delete" && <DeleteRowButton open onOpenChange={close} what="expense" action={() => deleteExpense(active.expense.id)} />}
    </div>
  );
}

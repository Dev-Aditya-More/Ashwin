"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HardHat, IndianRupee, Loader2, Pencil, Trash2, TrendingUp, Truck, Wallet } from "lucide-react";
import { Input } from "@/components/ui/input";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { DeleteRowButton } from "@/components/admin/dialogs/DeleteRowButton";
import { MODES, ProjectSelect } from "@/components/admin/dialogs/shared";
import { Field, selectCls } from "@/components/admin/docs/shared";
import { FormDialog } from "@/components/admin/FormDialog";
import { StatCard } from "@/components/admin/StatCard";
import { EntryDate } from "@/components/admin/EntryDate";
import { deleteLooseEntry, updateExpense, updateOtherIncome } from "@/lib/actions/expenses";
import { endOfCurrentMonth } from "@/lib/date-limits";
import { formatMoney } from "@/lib/format";
import { EXPENSE_TYPES, INCOME_TYPES, type Expense, type MoneyRow, type MoneySheet } from "@/lib/money-sheet";

type ProjectOption = { id: string; name: string };

const monthName = (month: string) =>
  new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));

function TypeInput({ income, defaultValue }: { income: boolean; defaultValue?: string }) {
  return (
    <>
      <Input name="category" list="entry-types" required autoComplete="off" aria-label="Type" placeholder="Pick or type" defaultValue={defaultValue} />
      <datalist id="entry-types">
        {(income ? INCOME_TYPES : EXPENSE_TYPES).map((t) => <option key={t} value={t} />)}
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

const TONE: Record<MoneyRow["type"], string> = {
  Client: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Labour: "bg-amber-50 text-amber-700 border-amber-200",
  Vendor: "bg-rose-50 text-rose-700 border-rose-200",
  "Other expense": "bg-blue-50 text-blue-700 border-blue-200",
  "Other income": "bg-teal-50 text-teal-700 border-teal-200",
};
const muted = "text-[var(--text-muted)]";

const COLUMNS: Column<MoneyRow>[] = [
  { id: "date", card: "sub", header: "Date", value: (r) => r.date, cell: (r) => <EntryDate date={r.date} at={r.at} />, filter: "date", className: `${muted} whitespace-nowrap` },
  { id: "type", card: "sub", header: "Type", value: (r) => r.type, cell: (r) => <span className={`rounded-full border px-2 py-0.5 text-xs ${TONE[r.type]}`}>{r.type}</span> },
  { id: "name", card: "title", header: "Name", value: (r) => r.name, cell: (r) => (r.href ? <Link href={r.href} className="hover:underline">{r.name}</Link> : r.name), className: "font-medium" },
  { id: "details", header: "Details", value: (r) => r.details, cell: (r) => r.details || "-", filter: "text", className: muted },
  { id: "in", card: "end", header: "Money In", value: (r) => r.moneyIn, cell: (r) => (r.moneyIn ? formatMoney(r.moneyIn) : ""), filter: "range", align: "right", className: "text-emerald-600" },
  { id: "out", card: "end", header: "Money Out", value: (r) => r.moneyOut, cell: (r) => (r.moneyOut ? formatMoney(r.moneyOut) : ""), filter: "range", align: "right", className: "text-rose-600" },
];

/** The month on one sheet: totals, other expenses by type, and every entry day by day. */
export function MonthSheet({ month, sheet, projects }: { projects: ProjectOption[]; month: string; sheet: MoneySheet }) {
  const router = useRouter();
  const [loading, startLoading] = useTransition();
  const [active, setActive] = useState<{ what: "edit" | "delete"; entry: Expense; income: boolean } | null>(null);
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
        <StatCard icon={TrendingUp} label="Received" value={totals.received} sublabel="Clients and other income" tone="green" />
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
          r.entry
            ? [
                { label: "Edit", icon: Pencil, onSelect: () => setActive({ what: "edit", entry: r.entry!, income: r.type === "Other income" }) },
                { label: "Delete", icon: Trash2, destructive: true, onSelect: () => setActive({ what: "delete", entry: r.entry!, income: r.type === "Other income" }) },
              ]
            : [{ label: "Open ledger", onSelect: () => router.push(r.href!) }]
        }
        totals={(shown) => [["Money in", formatMoney(shown.reduce((s, r) => s + r.moneyIn, 0))], ["Money out", formatMoney(shown.reduce((s, r) => s + r.moneyOut, 0))]]}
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
        <FormDialog open onOpenChange={close} title={active.income ? "Edit Income" : "Edit Expense"} action={(fd) => (active.income ? updateOtherIncome : updateExpense)(active.entry.id, fd)}>
          <Field label={active.income ? "Received For" : "Expense Type"}><TypeInput income={active.income} defaultValue={active.entry.category} /></Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Amount (₹)">
              <Input name="amount" type="number" min="0.01" step="0.01" required aria-label="Amount in rupees" defaultValue={active.entry.amount} />
            </Field>
            <Field label="Date">
              <Input name="payment_date" type="date" required aria-label="Date" max={endOfCurrentMonth()} defaultValue={active.entry.expense_date} />
            </Field>
          </div>
          {!active.income && <ProjectSelect projects={projects} defaultValue={active.entry.project_id ?? ""} />}
          <Field label="Payment Mode"><ModeSelect defaultValue={active.entry.payment_mode ?? ""} /></Field>
          <Field label="Note"><Input name="note" aria-label="Note" defaultValue={active.entry.note ?? ""} /></Field>
        </FormDialog>
      )}
      {active?.what === "delete" && <DeleteRowButton open onOpenChange={close} what={active.income ? "income" : "expense"} action={() => deleteLooseEntry(active.income ? "income" : "expense", active.entry.id)} />}
    </div>
  );
}

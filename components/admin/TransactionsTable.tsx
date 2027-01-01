"use client";

import { EntryDate } from "@/components/admin/EntryDate";
import { formatMoney, shortName } from "@/lib/format";
import type { TransactionRow } from "@/lib/actions/transactions";
import { ClientName } from "@/components/admin/docs/shared";
import { DataTable, type Column } from "@/components/admin/DataTable";

const KIND_LABEL: Record<string, string> = {
  client_work: "Work Billed",
  client_payment: "Payment Received",
  labour_work: "Work Entry",
  labour_payment: "Payment Made",
  vendor_bill: "Bill Added",
  vendor_payment: "Payment Made",
};

const CATEGORY_TONE: Record<string, string> = {
  Client: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Labour: "bg-amber-50 text-amber-700 border-amber-200",
  Vendor: "bg-rose-50 text-rose-700 border-rose-200",
};

const signed = (t: TransactionRow) => (t.direction === "in" ? t.amount : t.direction === "out" ? -t.amount : 0);
const typeOf = (t: TransactionRow) => (t.isRefund ? "Refund" : KIND_LABEL[t.kind] ?? t.kind);
const muted = "text-[var(--text-muted)]";

const COLUMNS: Column<TransactionRow>[] = [
  { id: "date", card: "sub", header: "Date", value: (t) => t.date, cell: (t) => <EntryDate date={t.date} at={t.createdAt} />, filter: "date", className: `${muted} whitespace-nowrap` },
  {
    id: "category",
    card: "sub",
    header: "Category",
    value: (t) => t.category,
    cell: (t) => <span className={`rounded-full border px-2 py-0.5 text-xs ${CATEGORY_TONE[t.category]}`}>{t.category}</span>,
  },
  { id: "name", card: "title", header: "Name", value: (t) => t.name, cell: (t) => (t.category === "Client" ? <ClientName id={t.entityId} name={t.name} /> : t.name), className: "font-medium" },
  { id: "type", card: "sub", header: "Type", value: typeOf, className: muted },
  { id: "mode", header: "Mode", value: (t) => t.mode ?? "", cell: (t) => t.mode || "-", className: muted },
  { id: "description", header: "Description", value: (t) => t.description, filter: "text", className: muted },
  { id: "by", header: "Added By", value: (t) => (t.addedBy ? shortName(t.addedBy) : ""), cell: (t) => (t.addedBy ? shortName(t.addedBy) : "-"), className: muted },
  {
    id: "amount",
    card: "end",
    header: "Amount",
    value: (t) => t.amount,
    filter: "range",
    align: "right",
    cell: (t) => (
      <span className={`font-medium ${t.direction === "in" ? "text-emerald-600" : t.direction === "out" ? "text-rose-600" : ""}`}>
        {t.direction === "in" ? "+ " : t.direction === "out" ? "- " : ""}
        {formatMoney(t.amount)}
      </span>
    ),
  },
];

export function TransactionsTable({ rows, capped }: { rows: TransactionRow[]; capped: boolean }) {
  return (
    <DataTable
      rows={rows}
      columns={COLUMNS}
      rowKey={(t) => t.id}
      empty="No transactions yet."
      searchPlaceholder="Search name, description…"
      totals={(shown) => {
        const net = shown.reduce((s, t) => s + signed(t), 0);
        return [[`Net cash flow (${shown.length})`, `${net > 0 ? "+ " : net < 0 ? "- " : ""}${formatMoney(Math.abs(net))}`]];
      }}
      footer={(shown) => {
        const net = shown.reduce((s, t) => s + signed(t), 0);
        return (
          <tr className="border-t bg-[var(--bg-2)] font-semibold">
            <td className="p-2" colSpan={COLUMNS.length - 1}>
              Net Cash Flow ({shown.length}){capped ? " - most recent 200" : ""}
            </td>
            <td className={`p-2 text-right ${net > 0 ? "text-emerald-600" : net < 0 ? "text-rose-600" : ""}`}>
              {net > 0 ? "+ " : net < 0 ? "- " : ""}
              {formatMoney(Math.abs(net))}
            </td>
          </tr>
        );
      }}
    />
  );
}

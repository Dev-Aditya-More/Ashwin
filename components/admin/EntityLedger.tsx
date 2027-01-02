"use client";

import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { formatMoney } from "@/lib/format";
import { EntryDate } from "@/components/admin/EntryDate";
import type { ClientWork, ClientPayment, VendorBill, VendorPayment, LabourPayment } from "@/lib/types";
import type { LabourWorkWithSite } from "@/lib/actions/labour";
import { deleteClientWork, deleteClientPayment } from "@/lib/actions/clients";
import { deleteVendorBill, deleteVendorPayment } from "@/lib/actions/vendors";
import { deleteLabourWork, deleteLabourPayment } from "@/lib/actions/labour";
import { DeleteRowButton } from "@/components/admin/dialogs/DeleteRowButton";
import { EditClientWorkDialog, EditClientPaymentDialog, EditClientDiscountDialog } from "@/components/admin/dialogs/ClientDialogs";
import { EditVendorBillDialog, EditVendorPaymentDialog } from "@/components/admin/dialogs/VendorDialogs";
import { EditLabourWorkDialog, EditLabourPaymentDialog } from "@/components/admin/dialogs/LabourDialogs";
import { clientPaymentLabel, discountOf, isOnlyDiscount } from "@/lib/ledger-rows";
import { againstText, type BillOption } from "@/lib/pay-against";
import { DataTable, type Column, type RowAction } from "@/components/admin/DataTable";

type ProjectOption = { id: string; name: string };

/** What every ledger row carries besides its own columns: how to edit / delete it from the ⋮ menu. */
type Base = {
  key: string;
  sortKey: string;
  date: string;
  /** When it was saved. */
  at?: string;
  /** Work, Payment, Refund, Bill… - filterable. */
  type: string;
  balance: number;
  edit?: (open: boolean, onOpenChange: (o: boolean) => void) => React.ReactNode;
  del?: { what: string; note?: string; action: () => Promise<void> };
};

const againstNote = (p: Parameters<typeof againstText>[0], options: BillOption[]) => {
  const t = againstText(p, options);
  return t ? `Against ${t}` : undefined;
};
/** "Project: Patil Residence" for an entry that is in a project. */
const projectNote = (id: string | null | undefined, projects: ProjectOption[]) => {
  const p = id ? projects.find((x) => x.id === id) : undefined;
  return p ? `Project: ${p.name}` : undefined;
};
const notes = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(" · ") || undefined;
const money = (n: number) => (n ? formatMoney(n) : "");
const balanceCell = (v: number) => (
  <span className={`font-medium ${v > 0 ? "text-amber-600" : "text-emerald-600"}`}>
    {v > 0 ? formatMoney(v) : v < 0 ? `${formatMoney(-v)} advance` : "Settled"}
  </span>
);
/** Money in or out stands apart from work and bills at a glance. */
const typeTone = (t: string) =>
  /^refund/i.test(t)
    ? "bg-rose-50 text-rose-700 border-rose-200"
    : /^discount/i.test(t)
    ? "bg-blue-50 text-blue-700 border-blue-200"
    : /^(payment|advance)/i.test(t)
    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
    : "bg-amber-50 text-amber-700 border-amber-200";
const dateCol = <R extends Base>(): Column<R> => ({
  id: "date",
  header: "Date",
  value: (r) => r.date,
  cell: (r) => <EntryDate date={r.date} at={r.at} />,
  filter: "date",
  className: "whitespace-nowrap",
  card: "sub",
});
const typeCol = <R extends Base>(): Column<R> => ({ id: "type", card: "sub", header: "Type", value: (r) => r.type, cell: (r) => <span className={`rounded-full border px-2 py-0.5 text-xs ${typeTone(r.type)}`}>{r.type}</span> });
const balanceCol = <R extends Base>(): Column<R> => ({
  id: "balance",
  header: "Balance",
  value: (r) => r.balance,
  cell: (r) => balanceCell(r.balance),
  filter: "none",
  align: "right",
});

/** Only there once a discount was given, so the ledger has no empty column. */
const discountCol = <R extends Base & { discount: number }>(rows: R[]): Column<R>[] =>
  rows.some((r) => r.discount)
    ? [{ id: "discount", header: "Discount", value: (r) => r.discount, cell: (r) => money(r.discount), filter: "range", align: "right", className: "text-blue-700" }]
    : [];

/** Running balance over the whole ledger first, so a filtered row still shows its true balance. */
function withRunning<R extends Omit<Base, "balance">>(rows: R[], delta: (r: R) => number): (R & { balance: number })[] {
  let run = 0;
  return [...rows]
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .map((r) => {
      run = Math.round((run + delta(r)) * 100) / 100;
      return { ...r, balance: run };
    });
}

/** Right side of a phone card: the entry's amount, and what is left after it. */
const ledgerEnd = (owed: number, paid: number, discount: number, balance: number, struck = false) => (
  <>
    {owed ? <div className={`font-semibold ${struck ? "line-through" : ""}`}>{formatMoney(owed)}</div> : null}
    {paid ? <div className={`font-semibold ${paid < 0 ? "text-rose-600" : "text-emerald-600"}`}>{paid < 0 ? "- " : "+ "}{formatMoney(Math.abs(paid))}</div> : null}
    {discount ? <div className="text-xs text-blue-700">{formatMoney(discount)} discount</div> : null}
    {!struck && <div className="text-[11px]">{balance > 0 && <span className="text-[var(--text-muted)]">Left </span>}{balanceCell(balance)}</div>}
  </>
);

/** The table plus the one edit / delete dialog that is open at a time. */
function LedgerShell<R extends Base>({ rows, columns, title, footer, cardEnd, totals }: { rows: R[]; columns: Column<R>[]; title: string; footer?: (shown: R[]) => React.ReactNode; cardEnd?: (r: R) => React.ReactNode; totals?: (shown: R[]) => [string, React.ReactNode][] }) {
  const [open, setOpen] = useState<{ key: string; what: "edit" | "delete" } | null>(null);
  const active = open ? rows.find((r) => r.key === open.key) : undefined;
  const close = (o: boolean) => !o && setOpen(null);
  const actions = (r: R): RowAction[] => [
    ...(r.edit ? [{ label: "Edit", icon: Pencil, onSelect: () => setOpen({ key: r.key, what: "edit" }) }] : []),
    ...(r.del ? [{ label: "Delete", icon: Trash2, destructive: true, onSelect: () => setOpen({ key: r.key, what: "delete" }) }] : []),
  ];
  return (
    <>
      <DataTable
        title={title}
        rows={rows}
        columns={columns}
        rowKey={(r) => r.key}
        actions={actions}
        rowClassName={(r) => ((r as R & { struck?: boolean }).struck ? "opacity-60" : "")}
        footer={footer}
        cardEnd={cardEnd}
        totals={totals}
        empty="No ledger entries yet."
        searchPlaceholder="Search ledger…"
      />
      {active?.edit && open?.what === "edit" && active.edit(true, close)}
      {active?.del && open?.what === "delete" && <DeleteRowButton open onOpenChange={close} what={active.del.what} note={active.del.note} action={active.del.action} />}
    </>
  );
}

export function ClientLedgerTable({
  work,
  payments,
  clientId,
  projects,
  balance = 0,
  bills = [],
  billOptions = [],
}: {
  work: ClientWork[];
  payments: ClientPayment[];
  clientId: string;
  projects: ProjectOption[];
  /** What the client owes now. */
  balance?: number;
  /** Estimates and bills with what is due on each: the "Against" picker, and the paid / due note on each entry. */
  billOptions?: BillOption[];
  /** Bills already issued for this client: a Detail Sheet that was billed is struck off and the bill shown instead. */
  bills?: { no: string; doc_date: string; estimate_no: string | null; invoice_type: string; total: number }[];
}) {
  type Row = Base & { billNo: string; particulars: string; mode: string; billed: number; received: number; discount: number; struck?: boolean; note?: string };
  // A bill stands in for its Detail Sheet with the same amount, so this ledger always ends at the client's balance.
  const sheetOf = new Map(work.filter((w) => w.bill_no).map((w) => [w.bill_no as string, Number(w.amount)]));
  const billedFor = new Map(bills.filter((b) => b.estimate_no).map((b) => [b.estimate_no as string, b]));

  const rows = withRunning<Omit<Row, "balance">>(
    [
      ...work.map((w) => ({
        key: `w${w.id}`,
        sortKey: `${w.work_date}T${w.created_at}`,
        date: w.work_date,
        at: w.created_at,
        type: "Work billed",
        billNo: w.bill_no ?? "",
        particulars: w.bill_no && w.description === `Estimate / Detail Sheet ${w.bill_no}` ? `Estimate ${w.bill_no}` : w.description,
        mode: "",
        billed: Number(w.amount),
        received: 0,
        discount: 0,
        struck: !!(w.bill_no && billedFor.has(w.bill_no)),
        // Bills with payments recorded against them show what was received and what is still due.
        note: notes(projectNote(w.project_id, projects), (() => {
          const b = billOptions.find((o) => o.id === `w:${w.id}`) ?? billOptions.find((o) => o.workId === w.id);
          if (!b || (!b.paid && !b.discount)) return undefined;
          const details = [
            b.paid ? `Received ${formatMoney(b.paid)}` : "",
            b.discount ? `Discount ${formatMoney(b.discount)}` : "",
            b.due > 0 ? `Due ${formatMoney(b.due)}` : "",
          ].filter(Boolean);
          return b.due > 0 ? details.join(" · ") : `✓ Settled${details.length ? ` · ${details.join(" · ")}` : ""}`;
        })()),
        edit: (open: boolean, onOpenChange: (o: boolean) => void) => (
          <EditClientWorkDialog work={w} clientId={clientId} projects={projects} open={open} onOpenChange={onOpenChange} />
        ),
        del: {
          ...(w.description.startsWith("Estimate / Detail Sheet")
            ? { what: "Detail Sheet entry", note: "Labour work assigned from this Detail Sheet will also be removed from the labour ledgers. Its project is removed too, unless it has other work or costs in it. The estimate and payments stay." }
            : { what: "work entry" }),
          action: deleteClientWork.bind(null, w.id),
        },
      })),
      ...payments.map((p) => ({
        key: `p${p.id}`,
        sortKey: `${p.payment_date}T${p.created_at}`,
        date: p.payment_date,
        at: p.created_at,
        type: p.is_refund ? "Refund" : isOnlyDiscount(p) ? "Discount" : "Payment",
        billNo: "",
        particulars: clientPaymentLabel(p),
        note: notes(againstNote(p, billOptions), projectNote(p.project_id, projects)),
        mode: p.payment_mode ?? "",
        // A refund is taken off the money received, so the totals match the cards above the ledger.
        billed: 0,
        received: (p.is_refund ? -1 : 1) * Number(p.amount),
        discount: p.is_refund ? 0 : Number(p.discount_amount) || 0,
        edit: (open: boolean, onOpenChange: (o: boolean) => void) =>
          isOnlyDiscount(p) ? (
            <EditClientDiscountDialog payment={p} clientId={clientId} projects={projects} balance={balance} bills={billOptions} open={open} onOpenChange={onOpenChange} />
          ) : (
            <EditClientPaymentDialog payment={p} clientId={clientId} projects={projects} bills={billOptions} open={open} onOpenChange={onOpenChange} />
          ),
        del: { what: isOnlyDiscount(p) ? "discount" : "payment", action: deleteClientPayment.bind(null, p.id, clientId) },
      })),
      ...bills
        .filter((b) => b.estimate_no && sheetOf.has(b.estimate_no))
        .map((b) => ({
          key: `b${b.no}`,
          sortKey: `${b.doc_date}T~${b.no}`,
          date: b.doc_date,
          type: b.invoice_type === "GST" ? "Tax Invoice" : "Bill of Supply",
          billNo: b.no,
          particulars: `${b.invoice_type === "GST" ? "Tax Invoice" : "Bill of Supply"} (Estimate ${b.estimate_no})`,
          mode: "",
          billed: sheetOf.get(b.estimate_no as string) ?? 0,
          note: sheetOf.get(b.estimate_no as string) !== Number(b.total) ? `The bill itself is for ${formatMoney(Number(b.total))}` : undefined,
          received: 0,
          discount: 0,
        })),
    ],
    (r) => (r.struck ? 0 : r.billed) - r.received - r.discount
  );

  const strike = (r: Row, v: React.ReactNode) => (r.struck ? <span className="line-through">{v}</span> : v);
  const columns: Column<Row>[] = [
    { ...dateCol<Row>(), cell: (r) => strike(r, <EntryDate date={r.date} at={r.at} />) },
    typeCol<Row>(),
    { id: "billNo", header: "Bill No.", value: (r) => r.billNo, cell: (r) => strike(r, r.billNo || "-"), filter: "text", className: "text-[var(--text-muted)]" },
    {
      id: "particulars",
      card: "title",
      header: "Details",
      value: (r) => r.particulars,
      filter: "text",
      cell: (r) => (
        <>
          {strike(r, r.particulars)}
          {r.struck && <span className="ml-2 text-[11px] text-emerald-700">✓ Billed as {billedFor.get(r.billNo)?.no}</span>}
          {r.note && <span className="block text-[11px] text-[var(--text-muted)]">{r.note}</span>}
        </>
      ),
    },
    { id: "mode", header: "Payment Mode", value: (r) => r.mode, cell: (r) => r.mode || "-", className: "text-[var(--text-muted)]" },
    { id: "billed", header: "Billed", value: (r) => r.billed, cell: (r) => strike(r, money(r.billed)), filter: "range", align: "right" },
    {
      id: "received",
      header: "Received",
      value: (r) => r.received,
      cell: (r) => <span className={`font-medium ${r.received < 0 ? "text-rose-600" : "text-emerald-600"}`}>{money(r.received)}</span>,
      filter: "range",
      align: "right",
    },
    { id: "discount", header: "Discount", value: (r) => r.discount, cell: (r) => money(r.discount), filter: "range", align: "right", className: "text-blue-700" },
    { ...balanceCol<Row>(), header: "Left To Receive" },
  ];
  const total = (list: Row[], pick: (r: Row) => number) => formatMoney(list.reduce((s, r) => s + pick(r), 0));
  return (
    <LedgerShell
      title="Ledger"
      rows={rows as Row[]}
      columns={columns}
      cardEnd={(r) => ledgerEnd(r.billed, r.received, r.discount, r.balance, r.struck)}
      totals={(shown) => [
        ["Billed", total(shown, (r) => (r.struck ? 0 : r.billed))],
        ["Received", total(shown, (r) => r.received)],
        ...(shown.some((r) => r.discount) ? [["Discount", total(shown, (r) => r.discount)] as [string, React.ReactNode]] : []),
        ...(shown.length === rows.length ? [["Left to receive", balanceCell(rows[rows.length - 1].balance)] as [string, React.ReactNode]] : []),
      ]}
      footer={(shown) => (
        <tr className="border-t bg-[var(--bg-2)] font-semibold">
          <td className="p-2" colSpan={5}>Total</td>
          <td className="p-2 text-right">{total(shown, (r) => (r.struck ? 0 : r.billed))}</td>
          <td className="p-2 text-right text-emerald-600">{total(shown, (r) => r.received)}</td>
          <td className="p-2 text-right text-blue-700">{total(shown, (r) => r.discount)}</td>
          {/* The balance only makes sense over the whole ledger, not over a filtered part of it. */}
          <td className="p-2 text-right">{shown.length === rows.length ? balanceCell(rows[rows.length - 1].balance) : ""}</td>
          <td />
        </tr>
      )}
    />
  );
}

export function VendorLedgerTable({
  bills,
  payments,
  vendorId,
  vendorName,
  projects,
  billOptions = [],
}: {
  bills: VendorBill[];
  payments: VendorPayment[];
  vendorId: string;
  vendorName?: string;
  projects: ProjectOption[];
  /** The vendor's bills with what is still to be paid on each. */
  billOptions?: BillOption[];
}) {
  type Row = Base & { billNo: string; item: string; mode: string; billAmount: number; payment: number; discount: number; note?: string };
  const rows = withRunning<Omit<Row, "balance">>(
    [
      ...bills.map((b) => ({
        key: `b${b.id}`,
        sortKey: `${b.bill_date}T${b.created_at}`,
        date: b.bill_date,
        at: b.created_at,
        type: "Bill",
        billNo: b.bill_no ?? "",
        item: b.description,
        note: notes(projectNote(b.project_id, projects), (() => {
          const o = billOptions.find((x) => x.id === `v:${b.id}`);
          if (!o || (!o.paid && !o.discount)) return undefined;
          return o.due > 0 ? [`Paid ${formatMoney(o.paid)}`, o.discount ? `Discount ${formatMoney(o.discount)}` : "", `Due ${formatMoney(o.due)}`].filter(Boolean).join(" · ") : "✓ Fully paid";
        })()),
        mode: "",
        billAmount: Number(b.amount),
        payment: 0,
        discount: 0,
        edit: (open: boolean, onOpenChange: (o: boolean) => void) => (
          <EditVendorBillDialog bill={b} vendorId={vendorId} vendorName={vendorName} projects={projects} open={open} onOpenChange={onOpenChange} />
        ),
        del: { what: "bill", action: deleteVendorBill.bind(null, b.id, vendorId) },
      })),
      ...payments.map((p) => ({
        key: `p${p.id}`,
        sortKey: `${p.payment_date}T${p.created_at}`,
        date: p.payment_date,
        at: p.created_at,
        type: p.is_refund ? "Refund" : "Payment",
        billNo: "",
        item: p.note ?? (p.is_refund ? "Refund" : "Payment made"),
        note: againstNote(p, billOptions),
        mode: p.payment_mode ?? "",
        billAmount: p.is_refund ? Number(p.amount) : 0,
        payment: p.is_refund ? 0 : Number(p.amount),
        discount: discountOf(p),
        edit: (open: boolean, onOpenChange: (o: boolean) => void) => (
          <EditVendorPaymentDialog payment={p} vendorId={vendorId} bills={billOptions} open={open} onOpenChange={onOpenChange} />
        ),
        del: { what: "payment", action: deleteVendorPayment.bind(null, p.id, vendorId) },
      })),
    ],
    (r) => r.billAmount - r.payment - r.discount
  );
  const columns: Column<Row>[] = [
    dateCol<Row>(),
    { id: "billNo", header: "Bill No.", value: (r) => r.billNo, cell: (r) => r.billNo || "-", filter: "text", className: "text-[var(--text-muted)]" },
    {
      id: "item",
      card: "title",
      header: "Item / Material",
      value: (r) => r.item,
      filter: "text",
      cell: (r) => (
        <>
          {r.item}
          {r.note && <span className="block text-[11px] text-[var(--text-muted)]">{r.note}</span>}
        </>
      ),
    },
    typeCol<Row>(),
    { id: "bill", header: "Bill Amount", value: (r) => r.billAmount, cell: (r) => money(r.billAmount), filter: "range", align: "right" },
    { id: "payment", header: "Payment", value: (r) => r.payment, cell: (r) => money(r.payment), filter: "range", align: "right", className: "text-emerald-600" },
    ...discountCol(rows as Row[]),
    { id: "mode", header: "Payment Mode", value: (r) => r.mode, cell: (r) => r.mode || "-", className: "text-[var(--text-muted)]" },
    balanceCol<Row>(),
  ];
  return <LedgerShell title="Ledger" rows={rows as Row[]} columns={columns} cardEnd={(r) => ledgerEnd(r.billAmount, r.payment, r.discount, r.balance)} />;
}

export function LabourLedgerTable({
  work,
  payments,
  labourerId,
  projects,
}: {
  work: LabourWorkWithSite[];
  payments: LabourPayment[];
  labourerId: string;
  projects: ProjectOption[];
}) {
  type Row = Base & {
    site: string;
    client: string;
    details: string;
    qty: number | null;
    rate: number | null;
    workAmount: number;
    paid: number;
    discount: number;
    mode: string;
  };
  const rows = withRunning<Omit<Row, "balance">>(
    [
      ...work.map((w) => ({
        key: `w${w.id}`,
        sortKey: `${w.work_date}T${w.created_at}`,
        date: w.work_date,
        at: w.created_at,
        type: "Work",
        site: w.site_location ?? "",
        client: w.client_name ?? "",
        details: [w.description, projectNote(w.project_id, projects)].filter(Boolean).join(" · "),
        qty: Number(w.quantity),
        rate: Number(w.rate),
        workAmount: Number(w.amount),
        paid: 0,
        discount: 0,
        mode: "",
        edit: (open: boolean, onOpenChange: (o: boolean) => void) => (
          <EditLabourWorkDialog work={w} labourerId={labourerId} projects={projects} open={open} onOpenChange={onOpenChange} />
        ),
        del: { what: "work entry", action: deleteLabourWork.bind(null, w.id, labourerId) },
      })),
      ...payments.map((p) => ({
        key: `p${p.id}`,
        sortKey: `${p.payment_date}T${p.created_at}`,
        date: p.payment_date,
        at: p.created_at,
        type: p.is_refund ? "Refund" : (p.entry_type ?? "Payment"),
        site: "",
        client: "",
        details: p.note ?? (p.is_refund ? "Refund" : ""),
        qty: null,
        rate: null,
        workAmount: p.is_refund ? Number(p.amount) : 0,
        paid: p.is_refund ? 0 : Number(p.amount),
        discount: discountOf(p),
        mode: p.payment_mode ?? "",
        edit: (open: boolean, onOpenChange: (o: boolean) => void) => (
          <EditLabourPaymentDialog payment={p} labourerId={labourerId} open={open} onOpenChange={onOpenChange} />
        ),
        del: { what: "payment", action: deleteLabourPayment.bind(null, p.id, labourerId) },
      })),
    ],
    (r) => r.workAmount - r.paid - r.discount
  );
  const muted = "text-[var(--text-muted)]";
  const columns: Column<Row>[] = [
    dateCol<Row>(),
    { id: "site", header: "Site / Location", value: (r) => r.site, cell: (r) => r.site || "-", className: muted },
    { id: "client", header: "Client Name", value: (r) => r.client, cell: (r) => r.client || "-", className: muted },
    { id: "details", card: "title", header: "Work Details", value: (r) => r.details, cell: (r) => r.details || r.type, filter: "text" },
    { id: "qty", header: "Sq.Ft. / R.Ft.", value: (r) => r.qty, cell: (r) => r.qty ?? "", filter: "none", align: "right" },
    { id: "rate", header: "Rate", value: (r) => r.rate, cell: (r) => (r.rate ? formatMoney(r.rate) : ""), filter: "none", align: "right" },
    { id: "work", header: "Work Amount", value: (r) => r.workAmount, cell: (r) => money(r.workAmount), filter: "range", align: "right" },
    { id: "paid", header: "Amount Paid", value: (r) => r.paid, cell: (r) => money(r.paid), filter: "range", align: "right", className: "text-emerald-600" },
    ...discountCol(rows as Row[]),
    { ...typeCol<Row>(), header: "Entry Type" },
    { id: "mode", header: "Payment Mode", value: (r) => r.mode, cell: (r) => r.mode || "-", className: muted },
    balanceCol<Row>(),
  ];
  return <LedgerShell title="Ledger" rows={rows as Row[]} columns={columns} cardEnd={(r) => ledgerEnd(r.workAmount, r.paid, r.discount, r.balance)} />;
}

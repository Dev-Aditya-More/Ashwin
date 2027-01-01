"use client";

import { useState } from "react";
import { formatMoney } from "@/lib/format";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { AddValue, EditableName } from "@/components/admin/EditableCell";
import { EditClientDialog } from "@/components/admin/dialogs/ClientDialogs";
import { EditVendorDialog } from "@/components/admin/dialogs/VendorDialogs";
import { EditLabourerDialog } from "@/components/admin/dialogs/LabourDialogs";
import { QuickContactActions } from "@/components/admin/QuickContactActions";
import type { ContactContext } from "@/lib/actions/whatsapp";

/**
 * Clients, Vendors and Labour lists. One colour rule everywhere: amber = money still pending (they owe us /
 * we owe them), blue = advance sitting with the other side, grey = settled.
 */
type Party = { id: string; name: string; phone: string | null; notes: string | null; billed: number; paid: number; balance: number };

/** The row whose Edit dialog is open. The row is kept while the dialog closes, so it never unmounts half open. */
function useEditing<T>() {
  const [row, setRow] = useState<T | null>(null);
  const [open, setOpen] = useState(false);
  return { row, open, setOpen, edit: (r: T) => { setRow(r); setOpen(true); } };
}

const statusOf = (b: number) => (b > 0 ? "Pending" : b < 0 ? "Advance" : "Settled");
function BalanceBadge({ value }: { value: number }) {
  if (value > 0) return <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">{formatMoney(value)}</span>;
  if (value < 0) return <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">Advance {formatMoney(-value)}</span>;
  return <span className="rounded-full bg-[var(--bg-2)] px-2 py-0.5 text-xs text-[var(--text-muted)]">Settled</span>;
}

const amt = (n: number) => (n ? formatMoney(n) : "-");

function PartyTable<P extends Party>({
  rows,
  extra,
  href,
  labels,
  category,
  ctx,
  initialSearch,
  empty,
  onEdit,
}: {
  rows: P[];
  extra: Column<P>[];
  href: string;
  labels: { billed: string; paid: string };
  category: "Client" | "Vendor" | "Labour";
  ctx: ContactContext;
  initialSearch?: string;
  empty: string;
  onEdit: (row: P) => void;
}) {
  const columns: Column<P>[] = [
    {
      id: "name",
      header: "Name",
      card: "title",
      value: (r) => r.name,
      filter: "text",
      cell: (r) => <EditableName href={`${href}/${r.id}`} name={r.name} onEdit={() => onEdit(r)} />,
    },
    { id: "phone", header: "Phone", card: "sub", showEmpty: true, value: (r) => r.phone ?? "", cell: (r) => r.phone || <AddValue what="phone" onClick={() => onEdit(r)} />, filter: "text", className: "text-[var(--text-muted)]" },
    ...extra,
    { id: "billed", header: labels.billed, value: (r) => r.billed, cell: (r) => amt(r.billed), filter: "range", align: "right", className: "text-[var(--text-muted)]" },
    { id: "paid", header: labels.paid, value: (r) => r.paid, cell: (r) => amt(r.paid), filter: "range", align: "right", className: "text-[var(--text-muted)]" },
    { id: "status", header: "Status", value: (r) => statusOf(r.balance), cell: (r) => statusOf(r.balance), className: "text-[var(--text-muted)]" },
    { id: "balance", card: "end", showEmpty: true, header: "Balance", value: (r) => r.balance, cell: (r) => <BalanceBadge value={r.balance} />, filter: "range", align: "right" },
    {
      id: "contact",
      header: "Contact",
      showEmpty: true,
      value: () => "",
      filter: "none",
      cell: (r) => (
        <QuickContactActions
          id={r.id}
          name={r.name}
          phone={r.phone}
          balance={r.balance}
          category={category}
          lastTxn={ctx.last[r.id]}
          brand={ctx.brand[r.id]}
        />
      ),
    },
  ];
  const sum = (xs: P[], k: "billed" | "paid" | "balance") => xs.reduce((s, r) => s + (Number(r[k]) || 0), 0);
  return (
    <DataTable
      rows={rows}
      columns={columns}
      rowKey={(r) => r.id}
      initialSearch={initialSearch}
      empty={empty}
      searchPlaceholder="Search name, phone…"
      totals={(shown) => {
        const bal = sum(shown, "balance");
        return [
          [labels.billed, formatMoney(sum(shown, "billed"))],
          [labels.paid, formatMoney(sum(shown, "paid"))],
          [`Balance (${shown.length})`, `${formatMoney(Math.abs(bal))}${bal < 0 ? " advance" : ""}`],
        ];
      }}
      footer={(shown) => {
        const bal = sum(shown, "balance");
        return (
          <tr className="border-t bg-[var(--bg-2)] font-semibold">
            <td className="p-2" colSpan={2 + extra.length}>
              Total ({shown.length})
            </td>
            <td className="p-2 text-right">{formatMoney(sum(shown, "billed"))}</td>
            <td className="p-2 text-right">{formatMoney(sum(shown, "paid"))}</td>
            <td />
            <td className="p-2 text-right">
              {formatMoney(Math.abs(bal))}
              {bal < 0 ? " advance" : ""}
            </td>
            <td />
          </tr>
        );
      }}
    />
  );
}

type ClientRow = Party & { gstin: string | null; address: string | null; workStatus: string | null; discount: number };
export function ClientsTable({ rows, ctx, initialSearch }: { rows: ClientRow[]; ctx: ContactContext; initialSearch?: string }) {
  const muted = "text-[var(--text-muted)]";
  const { row, open, setOpen, edit } = useEditing<ClientRow>();
  return (
    <>
    <PartyTable
      onEdit={edit}
      rows={rows}
      href="/admin/clients"
      category="Client"
      ctx={ctx}
      initialSearch={initialSearch}
      labels={{ billed: "Total Billed", paid: "Total Received" }}
      empty="No clients yet. A client appears here once their Estimate is converted to a Detail Sheet."
      extra={[
        { id: "gstin", showEmpty: true, header: "GSTIN", value: (r) => r.gstin ?? "", cell: (r) => r.gstin || <AddValue what="GSTIN" onClick={() => edit(r)} />, filter: "text", className: `${muted} font-mono text-xs` },
        { id: "address", showEmpty: true, header: "Address", value: (r) => r.address ?? "", cell: (r) => r.address || <AddValue what="address" onClick={() => edit(r)} />, filter: "text", className: muted },
        { id: "work", showEmpty: true, header: "Work", value: (r) => r.workStatus ?? "", cell: (r) => r.workStatus || <AddValue what="work status" onClick={() => edit(r)} />, className: muted },
        { id: "discount", header: "Discount", value: (r) => r.discount, cell: (r) => amt(r.discount), filter: "range", align: "right", className: "text-[var(--text-muted)]" },
      ]}
    />
    {row && <EditClientDialog client={{ ...row, work_status: row.workStatus }} open={open} onOpenChange={setOpen} />}
    </>
  );
}

type SettledRow = Omit<ClientRow, "balance">;
/** Reports: clients with a Detail Sheet and nothing left to pay. The columns hold functions, so they must be defined in a client file. */
export function SettledClientsTable({ rows }: { rows: SettledRow[] }) {
  const { row, open, setOpen, edit } = useEditing<SettledRow>();
  const columns: Column<SettledRow>[] = [
    { id: "name", card: "title", header: "Client", value: (r) => r.name, filter: "text", cell: (r) => <EditableName href={`/admin/clients/${r.id}`} name={r.name} onEdit={() => edit(r)} /> },
    { id: "phone", card: "sub", showEmpty: true, header: "Phone", value: (r) => r.phone ?? "", filter: "text", cell: (r) => r.phone || <AddValue what="phone" onClick={() => edit(r)} /> },
    { id: "billed", header: "Total billed", value: (r) => r.billed, filter: "range", align: "right", cell: (r) => formatMoney(r.billed) },
    { id: "received", card: "end", header: "Total received", value: (r) => r.paid, filter: "range", align: "right", cell: (r) => formatMoney(r.paid) },
    { id: "discount", header: "Discount", value: (r) => r.discount, filter: "range", align: "right", cell: (r) => formatMoney(r.discount) },
  ];
  return (
    <>
    <DataTable
      title={`Settled Clients (${rows.length})`}
      rows={rows}
      columns={columns}
      rowKey={(r) => r.id}
      empty="No settled clients with a Detail Sheet yet."
      searchPlaceholder="Search settled clients…"
    />
    {row && <EditClientDialog client={{ ...row, work_status: row.workStatus }} open={open} onOpenChange={setOpen} />}
    </>
  );
}

type VendorRow = Party & { category: string | null };
export function VendorsTable({ rows, ctx, initialSearch }: { rows: VendorRow[]; ctx: ContactContext; initialSearch?: string }) {
  const { row, open, setOpen, edit } = useEditing<VendorRow>();
  return (
    <>
    <PartyTable
      onEdit={edit}
      rows={rows}
      href="/admin/vendors"
      category="Vendor"
      ctx={ctx}
      initialSearch={initialSearch}
      labels={{ billed: "Total Billed", paid: "Total Paid" }}
      empty="No vendors yet."
      extra={[{ id: "category", showEmpty: true, header: "Category", value: (r) => r.category ?? "", cell: (r) => r.category || <AddValue what="category" onClick={() => edit(r)} />, className: "text-[var(--text-muted)]" }]}
    />
    {row && <EditVendorDialog vendor={row} open={open} onOpenChange={setOpen} />}
    </>
  );
}

type LabourRow = Party & { rate: number | null };
export function LabourTable({ rows, ctx, initialSearch }: { rows: LabourRow[]; ctx: ContactContext; initialSearch?: string }) {
  const { row, open, setOpen, edit } = useEditing<LabourRow>();
  return (
    <>
    <PartyTable
      onEdit={edit}
      rows={rows}
      href="/admin/labour"
      category="Labour"
      ctx={ctx}
      initialSearch={initialSearch}
      labels={{ billed: "Total Work", paid: "Total Paid" }}
      empty="No workers yet."
      extra={[
        { id: "rate", showEmpty: true, header: "Default Rate", value: (r) => r.rate ?? 0, cell: (r) => (r.rate ? formatMoney(r.rate) : <AddValue what="rate" onClick={() => edit(r)} />), filter: "range", className: "text-[var(--text-muted)]" },
      ]}
    />
    {row && <EditLabourerDialog labourer={{ ...row, default_rate: row.rate }} open={open} onOpenChange={setOpen} />}
    </>
  );
}

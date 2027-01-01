"use client";

import { todayIST } from "@/lib/today";

import { useState, useTransition } from "react";
import { Loader2, Pencil, Plus, Printer, Share2, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DeleteRowButton } from "@/components/admin/dialogs/DeleteRowButton";
import { ClientName, EditDocClientButton, Field, SetupNotice, selectCls } from "@/components/admin/docs/shared";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { deleteDocument, getNextDocNo, saveInvoice, updateInvoice } from "@/lib/actions/documents";
import type { EstimateOption, GstInvoice } from "@/lib/doc-types";
import { printInvoiceDocument, type Brand } from "@/lib/print/documents";
import { money } from "@/lib/print/frame";
import { formatDate } from "@/lib/format";
import { sharePdf } from "@/components/admin/docs/SharePdfButton";

const today = () => todayIST();

const BRANDS: { id: Brand; name: string; tag: string; logo: string }[] = [
  { id: "enterprises", name: "Ashwin Enterprises", tag: "GST · AE", logo: "/ashwin-print-logo.png" },
  { id: "ashwin", name: "Ashwin Creations", tag: "Non-GST", logo: "/ashwin-civil-logo.png" },
  { id: "arnav", name: "Arnav", tag: "Non-GST · AGS", logo: "/arnav-logo.png" },
];

const KIND = { enterprises: "invoice", arnav: "invoice-nongst", ashwin: "invoice-ashwin" } as const;

/** AE/2026/27-003 (Ashwin Enterprises, GST) · AGS/2026/27-003 (Arnav) · 2026/27-003 (Ashwin): one running serial, only the prefix changes. */
function withPrefix(no: string, brand: Brand) {
  const base = no.replace(/^(AE|AGS)\//i, "");
  return brand === "enterprises" ? `AE/${base}` : brand === "arnav" ? `AGS/${base}` : base;
}

/** Which of the three issuers a saved bill belongs to (derived from type + number prefix, so no extra column is needed). */
export function invoiceBrand(inv: GstInvoice): Brand {
  if (inv.invoice_type === "GST") return "enterprises";
  return /^AGS\//i.test(inv.no) ? "arnav" : "ashwin";
}

export function invoiceIssuer(inv: GstInvoice) {
  const b = BRANDS.find((x) => x.id === invoiceBrand(inv))!;
  return `${b.name} (${inv.invoice_type})`;
}

export function printInvoice(inv: GstInvoice) {
  printInvoiceDocument(
    {
      no: inv.no,
      type: inv.invoice_type,
      brand: invoiceBrand(inv),
      siteName: inv.site_name,
      workType: inv.work_type,
      date: inv.doc_date,
      client: inv.client?.name ?? "",
      clientMobile: inv.client_mobile,
      clientAddress: inv.client_address,
      clientGstin: inv.client_gstin,
      subtotal: Number(inv.subtotal),
      discount: Number(inv.discount),
      transport: Number(inv.transport),
      hamali: Number(inv.hamali),
      taxable: Number(inv.taxable),
      gstRate: Number(inv.gst_rate),
      tax: Number(inv.tax),
      total: Number(inv.total),
      received: Number(inv.received),
      paidDiscount: Number(inv.paid_discount) || 0,
    },
    inv.lines,
    { name: inv.client?.name ?? "", phone: inv.client?.phone, address: inv.client?.address, gstin: inv.client?.gstin }
  );
}

const balanceOf = (inv: GstInvoice) => Math.max(0, Math.round((Number(inv.total) - Number(inv.received || 0) - Number(inv.paid_discount || 0)) * 100) / 100);
const statusOf = (inv: GstInvoice) => (balanceOf(inv) <= 0 ? "Paid" : Number(inv.received) > 0 ? "Partly paid" : "Unpaid");
const STATUS_CLS: Record<string, string> = { Paid: "text-emerald-600", "Partly paid": "text-amber-600", Unpaid: "text-rose-600" };

const INVOICE_COLUMNS: Column<GstInvoice>[] = [
  { id: "date", card: "sub", header: "Date", value: (r) => r.doc_date, cell: (r) => formatDate(r.doc_date), filter: "date", className: "whitespace-nowrap text-[var(--text-muted)]" },
  { id: "no", card: "sub", header: "No.", value: (r) => r.no, filter: "text", className: "font-medium whitespace-nowrap" },
  { id: "client", card: "title", header: "Client", value: (r) => r.client?.name ?? "", cell: (r) => <ClientName id={r.client_id} name={r.client?.name ?? ""} /> },
  { id: "issuer", header: "Issued By", value: (r) => invoiceIssuer(r), className: "text-[var(--text-muted)]" },
  { id: "site", header: "Site", value: (r) => r.site_name ?? "", cell: (r) => r.site_name || "-", className: "text-[var(--text-muted)]" },
  { id: "total", card: "end", header: "Total", value: (r) => Number(r.total), cell: (r) => money(r.total), filter: "range", align: "right" },
  { id: "received", header: "Received", value: (r) => Number(r.received || 0), cell: (r) => money(r.received), filter: "range", align: "right" },
  { id: "balance", header: "Balance", value: (r) => balanceOf(r), cell: (r) => money(balanceOf(r)), filter: "range", align: "right", className: "font-medium" },
  { id: "status", card: "end", header: "Status", value: (r) => statusOf(r), cell: (r) => <span className={STATUS_CLS[statusOf(r)]}>{statusOf(r)}</span> },
];

export function InvoiceManager({
  initialNo,
  estimates,
  rows,
  setup,
}: {
  initialNo: string;
  estimates: EstimateOption[];
  rows: GstInvoice[];
  setup: boolean;
}) {
  const [estimateId, setEstimateId] = useState("");
  const [no, setNo] = useState(initialNo);
  const [date, setDate] = useState(today());
  const [brand, setBrand] = useState<Brand>("enterprises");
  const type: "GST" | "Non-GST" = brand === "enterprises" ? "GST" : "Non-GST";
  const [gst, setGst] = useState(18);
  const [received, setReceived] = useState(0);
  const [pending, startTransition] = useTransition();
  const [noLoading, setNoLoading] = useState(false);
  const [editing, setEditing] = useState<GstInvoice | null>(null);
  // The create / edit form stays folded away until it's needed, so the page opens on the list.
  const [showForm, setShowForm] = useState(false);
  const [deleting, setDeleting] = useState<GstInvoice | null>(null);

  const est = editing
    ? ({ id: editing.estimate_id ?? "", no: editing.estimate_no ?? "", client: rows.find((r) => r.id === editing.id)?.client ?? editing.client, taxable: editing.taxable, subtotal: editing.subtotal, total: editing.total, site_name: editing.site_name } as unknown as EstimateOption)
    : estimates.find((e) => e.id === estimateId);

  function startEdit(inv: GstInvoice) {
    setEditing(inv);
    setBrand(invoiceBrand(inv));
    setNo(inv.no);
    setDate(inv.doc_date);
    setGst(Number(inv.gst_rate) || 18);
    setReceived(Number(inv.typed_received) || 0);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function cancelEdit() {
    setEditing(null);
    setShowForm(false);
    setEstimateId("");
    setReceived(0);
    setDate(today());
    setNo(await getNextDocNo(KIND[brand]));
  }
  const shownNo = no;
  const taxable = Number(est?.taxable ?? est?.subtotal ?? 0);
  const rate = type === "GST" ? gst : 0;
  const tax = (taxable * rate) / 100;
  const invoiceTotal = type === "GST" ? Math.round(taxable + tax) : Math.round(taxable * 100) / 100;

  // GST bills are AE/…, Non-GST bills AGS/…, sharing one running serial. Switching the type only swaps
  // the prefix (no server round trip), so the number on screen can never lag behind the chosen type.
  // Each issuer has its own serial, so switching asks the server for that issuer's next number.
  async function changeBrand(next: Brand) {
    setBrand(next);
    setNo(withPrefix(no, next));
    setNoLoading(true);
    try {
      setNo(await getNextDocNo(KIND[next]));
    } finally {
      setNoLoading(false);
    }
  }

  // An estimate can be billed once - as GST or Non-GST, not both.
  const invoicedBy = new Map(rows.filter((r) => r.estimate_id).map((r) => [r.estimate_id!, r.no]));

  function save() {
    startTransition(async () => {
      const res = editing
        ? await updateInvoice(editing.id, { no, date, type, brand, gstRate: gst, received })
        : await saveInvoice({ estimateId, no, date, type, brand, gstRate: gst, received });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      if (editing) {
        toast.success("Invoice updated.");
        setEditing(null);
        setShowForm(false);
        setReceived(0);
        setDate(today());
        setNo(await getNextDocNo(KIND[brand]));
        return;
      }
      toast.success(
        type === "GST"
          ? "Invoice saved. GST statutory reporting must be verified with your accountant."
          : "Bill of Supply saved."
      );
      setEstimateId("");
      setReceived(0);
      setShowForm(false);
      setNo(await getNextDocNo(KIND[brand]));
    });
  }

  return (
    <div className="space-y-6">
      {setup && <SetupNotice />}

      {showForm && (
      <div className="rounded-xl border border-[var(--border)] bg-white p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold text-sm">{editing ? `Edit Invoice ${editing.no}` : "Create Invoice from Detail Sheet"}</h2>
          <Button type="button" variant="ghost" size="icon-sm" title="Close" onClick={cancelEdit}>
            <X className="size-4" />
          </Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Field label="Detail Sheet">
            <select className={selectCls} value={editing ? "" : estimateId} disabled={!!editing} onChange={(e) => setEstimateId(e.target.value)}>
              <option value="">{editing ? `${editing.estimate_no ?? "Detail Sheet"} (billed)` : estimates.length ? "Select Detail Sheet" : "No Detail Sheets yet"}</option>
              {estimates.map((e) => {
                const billed = invoicedBy.get(e.id);
                return (
                  <option key={e.id} value={e.id} disabled={!!billed}>
                    {e.no} - {e.client?.name}
                    {e.site_name ? ` - ${e.site_name}` : ""} - {money(e.total)}
                    {billed ? ` (already billed: ${billed})` : ""}
                  </option>
                );
              })}
            </select>
          </Field>
          <Field label="Invoice Number">
            <div className="relative">
              <Input value={shownNo} disabled={noLoading} onChange={(e) => setNo(e.target.value)} />
              {noLoading && <Loader2 className="absolute right-2 top-1/2 -translate-y-1/2 size-4 animate-spin text-[var(--text-muted)]" />}
            </div>
          </Field>
          <Field label="Invoice Date">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          {type === "GST" && (
            <Field label="GST %">
              <select className={selectCls} value={gst} onChange={(e) => setGst(Number(e.target.value))}>
                {[0, 5, 12, 18, 28].map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Advance (₹)">
            <Input type="number" min="0" step="0.01" placeholder="0" value={received || ""} onChange={(e) => setReceived(Number(e.target.value))} />
          </Field>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Issued by">
          {BRANDS.map((b) => (
            <button
              key={b.id}
              type="button"
              role="radio"
              aria-checked={brand === b.id}
              onClick={() => changeBrand(b.id)}
              className={`flex sm:flex-col items-center gap-3 sm:gap-1.5 rounded-lg border p-3 text-left sm:text-center transition-colors ${
                brand === b.id ? "border-[var(--brand-2)] bg-[var(--brand-2)]/5 ring-1 ring-[var(--brand-2)]" : "border-[var(--border)] hover:bg-[var(--bg-2)]"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={b.logo} alt="" className="h-10 w-24 object-contain" />
              <span>
                <span className="block text-sm font-medium leading-tight">{b.name}</span>
                <span className="block text-xs text-[var(--text-muted)]">{b.tag}</span>
              </span>
            </button>
          ))}
        </div>

        <p className="rounded-md border-l-4 border-amber-400 bg-amber-50 px-3 py-2 text-sm">
          {est ? (
            <>
              {est.client && <span className="float-right ml-2"><EditDocClientButton client={est.client} /></span>}
              Client: <b>{est.client?.name}</b> · GSTIN: {est.client?.gstin || "Not entered"} · Detail Sheet: {est.no}
              <br />
              Taxable value: {money(taxable)} · GST {rate}%: {money(tax)} ·{" "}
              <b>{type === "GST" ? "Invoice total" : "Bill total (no GST)"}: {money(invoiceTotal)}</b>
              <br />
              {type === "GST" ? "Tax Invoice with UPI QR." : "Bill of Supply (no GST, no QR)."}
            </>
          ) : (
            "The bill amount will appear after you select a Detail Sheet. Only Detail Sheets can be billed - convert an Estimate to a Detail Sheet first."
          )}
        </p>

        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={save} disabled={pending}>
            {pending && <Loader2 className="size-4 animate-spin" />} {editing ? "Update Invoice" : "Save Invoice"}
          </Button>
          <Button type="button" variant="outline" onClick={cancelEdit} disabled={pending}>
            Cancel
          </Button>
        </div>
      </div>
      )}

      <DataTable
        title="Saved Invoices"
        rows={rows}
        columns={INVOICE_COLUMNS}
        rowKey={(inv) => inv.id}
        empty="No saved invoices yet."
        searchPlaceholder="Search invoices…"
        toolbar={
          !showForm && (
            <Button type="button" size="sm" onClick={() => { setEditing(null); setShowForm(true); }}>
              <Plus className="size-4" /> New Invoice
            </Button>
          )
        }
        actions={(inv) => [
          { label: "View / Print", icon: Printer, onSelect: () => printInvoice(inv) },
          { label: "Share PDF", icon: Share2, onSelect: () => void sharePdf(() => printInvoice(inv), `${inv.client?.name ?? ""} ${inv.no}`) },
          { label: "Edit", icon: Pencil, onSelect: () => startEdit(inv) },
          { label: "Delete", icon: Trash2, destructive: true, onSelect: () => setDeleting(inv) },
        ]}
        totals={(shown) => [["Total", money(shown.reduce((s, r) => s + Number(r.total || 0), 0))], ["Received", money(shown.reduce((s, r) => s + Number(r.received || 0), 0))], ["Balance", money(shown.reduce((s, r) => s + balanceOf(r), 0))]]}
        footer={(shown) => (
          <tr className="border-t bg-[var(--bg-2)] font-semibold">
            <td className="p-2" colSpan={5}>Total ({shown.length})</td>
            <td className="p-2 text-right">{money(shown.reduce((s, r) => s + Number(r.total || 0), 0))}</td>
            <td className="p-2 text-right">{money(shown.reduce((s, r) => s + Number(r.received || 0), 0))}</td>
            <td className="p-2 text-right">{money(shown.reduce((s, r) => s + balanceOf(r), 0))}</td>
            <td colSpan={2} />
          </tr>
        )}
      />
      {deleting && (
        <DeleteRowButton
          open
          onOpenChange={(o) => !o && setDeleting(null)}
          what="invoice"
          action={async () => {
            const r = await deleteDocument("invoice", deleting.id);
            if (!r.ok) throw new Error(r.error);
          }}
        />
      )}
    </div>
  );
}

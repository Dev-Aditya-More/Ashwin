"use client";

import { todayIST } from "@/lib/today";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus, Printer, Share2, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DeleteRowButton } from "@/components/admin/dialogs/DeleteRowButton";
import { ClientName, ClientPicker, useDocClients, Field, SetupNotice, WORK_TYPES, selectCls } from "@/components/admin/docs/shared";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { deleteDocument, getNextDocNo, saveQuotation, updateQuotation } from "@/lib/actions/documents";
import { DEFAULT_QUOTE_TERMS, UNITS, type QuoteLine } from "@/lib/doc-calc";
import type { DocClient, Quotation } from "@/lib/doc-types";
import { printQuotationOrEstimate } from "@/lib/print/documents";
import { formatDate } from "@/lib/format";
import { sharePdf } from "@/components/admin/docs/SharePdfButton";

const blank = (): QuoteLine => ({ name: "", unit: "Sq.Ft.", rate: 0 });
const today = () => todayIST();

export function printQuotation(q: Quotation) {
  printQuotationOrEstimate(
    "quotation",
    {
      no: q.no,
      date: q.doc_date,
      client: q.client?.name ?? "",
      clientMobile: q.client?.phone,
      clientAddress: q.client?.address,
      siteName: q.site_name,
      workType: q.work_type,
      terms: q.terms,
    },
    q.lines,
    { name: q.client?.name ?? "", phone: q.client?.phone, address: q.client?.address }
  );
}

function quoteColumns(converted: Record<string, string>): Column<Quotation>[] {
  const strike = (q: Quotation, v: React.ReactNode) => (converted[q.id] ? <span className="line-through">{v}</span> : v);
  return [
    { id: "date", card: "sub", header: "Date", value: (q) => q.doc_date, cell: (q) => strike(q, formatDate(q.doc_date)), filter: "date", className: "whitespace-nowrap text-[var(--text-muted)]" },
    { id: "no", card: "sub", header: "No.", value: (q) => q.no, cell: (q) => strike(q, q.no), filter: "text", className: "font-medium" },
    { id: "client", card: "title", header: "Client", value: (q) => q.client?.name ?? "", cell: (q) => <ClientName id={q.client_id} name={q.client?.name ?? ""}>{strike(q, q.client?.name)}</ClientName> },
    { id: "site", header: "Site", value: (q) => q.site_name ?? "", cell: (q) => strike(q, q.site_name || "-"), filter: "text", className: "text-[var(--text-muted)]" },
    { id: "work", header: "Work Type", value: (q) => q.work_type ?? "", className: "text-[var(--text-muted)]" },
    {
      id: "status",
      card: "end",
      header: "Status",
      value: (q) => (converted[q.id] ? "Converted" : "Open"),
      cell: (q) =>
        converted[q.id] ? <span className="text-emerald-700">✓ Detail Sheet {converted[q.id]}</span> : <span className="text-[var(--text-muted)]">Open</span>,
    },
  ];
}

export function QuotationManager({
  initialClients,
  initialNo,
  rows,
  setup,
  converted = {},
  editing = null,
}: {
  initialClients: DocClient[];
  initialNo: string;
  rows: Quotation[];
  setup: boolean;
  /** Quotation id → number of the Detail Sheet it became (a Detail Sheet exists; the row is hidden from the list). */
  converted?: Record<string, string>;
  /** Opened from a client's page with ?edit=<id>: start with that quotation loaded. */
  editing?: Quotation | null;
}) {
  const router = useRouter();
  const { clients, addClient, removeClient } = useDocClients(initialClients);
  const e = editing;
  const [no, setNo] = useState(e?.no ?? initialNo);
  const [date, setDate] = useState(e?.doc_date ?? today());
  const [clientId, setClientId] = useState(e?.client_id ?? "");
  const [site, setSite] = useState(e?.site_name ?? "");
  const [workType, setWorkType] = useState(e?.work_type ?? WORK_TYPES[0]);
  const [note, setNote] = useState(e?.note ?? "");
  const [terms, setTerms] = useState(e?.terms?.trim() ? e.terms : DEFAULT_QUOTE_TERMS);
  const [lines, setLines] = useState<QuoteLine[]>(e?.lines?.length ? e.lines.map((l) => ({ ...l })) : [blank()]);
  const [editingId, setEditingId] = useState<string | null>(e?.id ?? null);
  const [pending, startTransition] = useTransition();
  // The form stays folded away until New / Edit, so the page opens on the saved list.
  const [showForm, setShowForm] = useState(!!e);
  const [deleting, setDeleting] = useState<Quotation | null>(null);

  const patch = (i: number, p: Partial<QuoteLine>) =>
    setLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, ...p } : l)));

  /** Clear the form for a brand-new quotation (also leaves edit mode). */
  async function startNew() {
    if (editing) router.replace("/admin/quotations");
    setEditingId(null);
    setLines([blank()]);
    setSite("");
    setNote("");
    setTerms(DEFAULT_QUOTE_TERMS);
    setNo(await getNextDocNo("quotation"));
  }

  async function closeForm() {
    setShowForm(false);
    await startNew();
  }

  /** Load a saved quotation into the form to change it. */
  function loadForEdit(q: Quotation) {
    setEditingId(q.id);
    setNo(q.no);
    setDate(q.doc_date);
    setClientId(q.client_id);
    setSite(q.site_name ?? "");
    setWorkType(q.work_type ?? WORK_TYPES[0]);
    setNote(q.note ?? "");
    setTerms(q.terms?.trim() ? q.terms : DEFAULT_QUOTE_TERMS);
    setLines(q.lines?.length ? q.lines.map((l) => ({ ...l })) : [blank()]);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function save() {
    startTransition(async () => {
      const header = { no, date, clientId, siteName: site, workType, note, terms };
      const res = editingId ? await updateQuotation(editingId, header, lines) : await saveQuotation(header, lines);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(editingId ? "Quotation updated." : "Quotation saved.");
      setShowForm(false);
      await startNew();
    });
  }

  return (
    <div className="space-y-6">
      {setup && <SetupNotice />}

      {showForm && (
      <div className="rounded-xl border border-[var(--border)] bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-sm">{editingId ? `Edit Quotation ${no}` : "Create Quotation"}</h2>
          <Button type="button" variant="ghost" size="icon-sm" title="Close" onClick={closeForm}>
            <X className="size-4" />
          </Button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <Field label="Client" className="sm:col-span-2">
            <ClientPicker
              clients={clients}
              value={clientId}
              onChange={setClientId}
              onCreated={addClient}
              onDeleted={removeClient}
            />
          </Field>
          <Field label="Document Number">
            <Input value={no} onChange={(e) => setNo(e.target.value)} />
          </Field>
          <Field label="Date">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Site Name">
            <Input value={site} placeholder="Site / Project Name" onChange={(e) => setSite(e.target.value)} />
          </Field>
          <Field label="Work Type">
            <select className={selectCls} value={workType} onChange={(e) => setWorkType(e.target.value)}>
              {WORK_TYPES.map((w) => (
                <option key={w}>{w}</option>
              ))}
            </select>
          </Field>
          <Field label="Note (for your reference)" className="sm:col-span-2 lg:col-span-3">
            <Input value={note} placeholder="Optional note" onChange={(e) => setNote(e.target.value)} />
          </Field>
          <Field label="Terms & Conditions (one per line)" className="sm:col-span-2 lg:col-span-3">
            <Textarea rows={7} value={terms} onChange={(e) => setTerms(e.target.value)} />
            <button
              type="button"
              className="mt-1 text-xs text-[var(--brand-2)] hover:underline disabled:opacity-40 disabled:no-underline"
              disabled={terms.trim() === DEFAULT_QUOTE_TERMS}
              onClick={() => setTerms(DEFAULT_QUOTE_TERMS)}
            >
              Reset to default terms
            </button>
          </Field>
        </div>

        <p className="rounded-md border-l-4 border-amber-400 bg-amber-50 px-3 py-2 text-sm">
          A Quotation only needs Description, Unit and Rate. Dimensions, Qty, Amount and GST are available in
          Estimate.
        </p>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Description</TableHead>
                <TableHead className="w-36">Unit</TableHead>
                <TableHead className="w-36">Rate ₹</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {lines.map((l, i) => (
                <TableRow key={i}>
                  <TableCell>
                    <Input value={l.name} placeholder="Description / Work" onChange={(e) => patch(i, { name: e.target.value })} />
                  </TableCell>
                  <TableCell>
                    <select className={selectCls} value={l.unit} onChange={(e) => patch(i, { unit: e.target.value })}>
                      {UNITS.map((u) => (
                        <option key={u}>{u}</option>
                      ))}
                    </select>
                  </TableCell>
                  <TableCell>
                    <Input type="number" min="0" step="0.01" placeholder="0" value={l.rate || ""} onChange={(e) => patch(i, { rate: Number(e.target.value) })} />
                  </TableCell>
                  <TableCell>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={lines.length === 1}
                      onClick={() => setLines((ls) => ls.filter((_, idx) => idx !== i))}
                    >
                      <X className="size-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => setLines((ls) => [...ls, blank()])}>
            <Plus className="size-4" /> Add Description
          </Button>
          <Button type="button" onClick={save} disabled={pending}>
            {pending && <Loader2 className="size-4 animate-spin" />} {editingId ? "Update Quotation" : "Save Quotation"}
          </Button>
          <Button type="button" variant="ghost" onClick={closeForm} disabled={pending}>
            Cancel
          </Button>
        </div>
      </div>
      )}

      <DataTable
        title="Saved Quotations"
        rows={rows}
        columns={quoteColumns(converted)}
        rowKey={(q) => q.id}
        rowClassName={(q) => (converted[q.id] ? "opacity-60" : "")}
        empty="No saved quotations yet."
        searchPlaceholder="Search quotations…"
        toolbar={
          !showForm && (
            <Button type="button" size="sm" onClick={async () => { await startNew(); setShowForm(true); }}>
              <Plus className="size-4" /> New Quotation
            </Button>
          )
        }
        actions={(q) => [
          { label: "View / Print", icon: Printer, onSelect: () => printQuotation(q) },
          { label: "Share PDF", icon: Share2, onSelect: () => void sharePdf(() => printQuotation(q), `${q.client?.name ?? ""} Q-${q.no}`) },
          { label: "Edit", icon: Pencil, onSelect: () => loadForEdit(q) },
          { label: "Delete", icon: Trash2, destructive: true, onSelect: () => setDeleting(q) },
        ]}
      />
      {deleting && (
        <DeleteRowButton
          open
          onOpenChange={(o) => !o && setDeleting(null)}
          what="quotation"
          action={async () => {
            const r = await deleteDocument("quotation", deleting.id);
            if (!r.ok) throw new Error(r.error);
          }}
        />
      )}
    </div>
  );
}

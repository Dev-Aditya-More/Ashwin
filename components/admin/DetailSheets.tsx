"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, HardHat, Pencil, Printer, Share2 } from "lucide-react";
import { sharePdf } from "@/components/admin/docs/SharePdfButton";
import { AssignLabourDialog } from "@/components/admin/AssignLabour";
import { openDetailSheet, printEstimate } from "@/components/admin/docs/EstimateManager";
import { printQuotation } from "@/components/admin/docs/QuotationManager";
import { DataTable, type RowAction } from "@/components/admin/DataTable";
import type { Estimate, Quotation } from "@/lib/doc-types";
import { formatDate, formatMoney } from "@/lib/format";

type Doc =
  | { kind: "quote"; id: string; date: string; no: string; site: string; status: string; amount: number | null; q: Quotation }
  | { kind: "estimate"; id: string; date: string; no: string; site: string; status: string; amount: number | null; e: Estimate };

const TONE: Record<string, string> = {
  Quotation: "bg-amber-50 text-amber-800 border-amber-200",
  "Detail Sheet": "bg-emerald-50 text-emerald-700 border-emerald-200",
  Estimate: "bg-[var(--bg-2)] text-[var(--text-muted)] border-[var(--border)]",
};

/**
 * Every quotation and estimate for this client. A confirmed estimate is also its Detail Sheet, so both
 * documents are offered; editing either updates the Detail Sheet, the ledger due and any bill.
 */
export function DetailSheets({
  estimates,
  quotations = [],
  converted = {},
}: {
  estimates: Estimate[];
  quotations?: Quotation[];
  /** Quotation id → estimate no. it was converted into. */
  converted?: Record<string, string>;
}) {
  const router = useRouter();
  const [assigning, setAssigning] = useState<string | null>(null);
  const rows: Doc[] = [
    ...quotations.map((q) => ({ kind: "quote" as const, id: q.id, date: q.doc_date, no: q.no, site: q.site_name ?? "", status: "Quotation", amount: null, q })),
    ...estimates.map((e) => ({
      kind: "estimate" as const,
      id: e.id,
      date: e.doc_date,
      no: e.no,
      site: e.site_name ?? "",
      status: e.confirmed_at ? "Detail Sheet" : "Estimate",
      amount: Number(e.total),
      e,
    })),
  ];
  const actions = (d: Doc): RowAction[] => {
    if (d.kind === "quote")
      return [
        { label: "View Quotation", icon: Printer, onSelect: () => printQuotation(d.q) },
        { label: "Share Quotation", icon: Share2, onSelect: () => void sharePdf(() => printQuotation(d.q), `${d.q.client?.name ?? ""} Q-${d.no}`) },
        { label: "Edit Quotation", icon: Pencil, onSelect: () => router.push(`/admin/quotations?edit=${d.q.id}`) },
      ];
    const e = d.e;
    const name = e.client?.name ?? "";
    return [
      ...(e.confirmed_at
        ? [
            { label: "View Detail Sheet", icon: FileText, onSelect: () => openDetailSheet(e) },
            { label: "Share Detail Sheet", icon: Share2, onSelect: () => void sharePdf(() => openDetailSheet(e), `${name} D-${e.no}`) },
            { label: "Assign Labour", icon: HardHat, onSelect: () => setAssigning(e.id) },
          ]
        : []),
      { label: "View Estimate", icon: Printer, onSelect: () => printEstimate(e) },
      { label: "Share Estimate", icon: Share2, onSelect: () => void sharePdf(() => printEstimate(e), `${name} E-${e.no}`) },
      { label: "Edit", icon: Pencil, onSelect: () => router.push(`/admin/estimates?edit=${e.id}`) },
    ];
  };
  return (
    <>
    <DataTable
      title="Quotations, Estimates & Detail Sheets"
      rows={rows}
      rowKey={(d) => d.kind + d.id}
      empty="No Detail Sheets yet. A quotation and estimate appear here once the Estimate is converted to a Detail Sheet."
      searchPlaceholder="Search documents…"
      columns={[
        { id: "date", card: "sub", header: "Date", value: (d) => d.date, cell: (d) => formatDate(d.date), filter: "date", className: "whitespace-nowrap" },
        {
          id: "no",
          card: "title",
          header: "Document No.",
          value: (d) => d.no,
          filter: "text",
          className: "font-medium",
          cell: (d) => <span className={d.kind === "quote" && converted[d.id] ? "line-through opacity-60" : ""}>{d.no}</span>,
        },
        { id: "site", header: "Site", value: (d) => d.site, cell: (d) => d.site || "-", filter: "text", className: "text-[var(--text-muted)]" },
        {
          id: "status",
          card: "sub",
          header: "Type",
          value: (d) => d.status,
          cell: (d) => (
            <span className={`rounded-full border px-2 py-0.5 text-xs ${TONE[d.status]}`}>
              {d.kind === "quote" && converted[d.id] ? `Quotation → ${converted[d.id]}` : d.status}
            </span>
          ),
        },
        { id: "amount", card: "end", header: "Amount", value: (d) => d.amount ?? 0, cell: (d) => (d.amount == null ? "-" : formatMoney(d.amount)), filter: "range", align: "right" },
      ]}
      actions={actions}
    />
    {assigning && <AssignLabourDialog estimateId={assigning} onClose={() => setAssigning(null)} />}
    </>
  );
}

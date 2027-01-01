"use client";

import { Printer, Share2 } from "lucide-react";
import { invoiceIssuer, printInvoice } from "@/components/admin/docs/InvoiceManager";
import { sharePdf } from "@/components/admin/docs/SharePdfButton";
import { DataTable } from "@/components/admin/DataTable";
import type { GstInvoice } from "@/lib/doc-types";
import { formatDate, formatMoney } from "@/lib/format";

/** Every bill for a client, from all three issuers. In the ledger a bill takes its Detail Sheet's place, so nothing is counted twice. */
export function ClientBills({ bills }: { bills: GstInvoice[] }) {
  return (
    <DataTable
      title={
        <div>
          <p>Client Bills</p>
          <p className="text-xs font-normal text-[var(--text-muted)] mt-0.5">A bill replaces its Detail Sheet in the ledger - the balance is not doubled.</p>
        </div>
      }
      rows={bills}
      rowKey={(b) => b.id}
      empty="No bills for this client yet."
      searchPlaceholder="Search bills…"
      columns={[
        { id: "date", card: "sub", header: "Date", value: (b) => b.doc_date, cell: (b) => formatDate(b.doc_date), filter: "date", className: "whitespace-nowrap" },
        { id: "no", card: "title", header: "Bill No.", value: (b) => b.no, filter: "text", className: "font-medium" },
        { id: "issuer", header: "Issued By", value: (b) => invoiceIssuer(b), className: "text-[var(--text-muted)]" },
        { id: "total", card: "end", header: "Amount", value: (b) => Number(b.total), cell: (b) => formatMoney(Number(b.total)), filter: "range", align: "right" },
      ]}
      actions={(b) => [
        { label: "View / Print", icon: Printer, onSelect: () => printInvoice(b) },
        { label: "Share PDF", icon: Share2, onSelect: () => void sharePdf(() => printInvoice(b), `${b.client?.name ?? ""} ${b.no}`) },
      ]}
    />
  );
}

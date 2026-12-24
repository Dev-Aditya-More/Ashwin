import dynamic from "next/dynamic";
import { listClients } from "@/lib/actions/clients";
import { listLabourers } from "@/lib/actions/labour";
import { listVendors } from "@/lib/actions/vendors";
import { getMonthlyPerformance } from "@/lib/actions/dashboard";
import { DocumentRegister } from "@/components/admin/DocumentRegister";
import { GLOSSARY } from "@/lib/glossary";
import { SummaryTile, QuickAccess, MonthlyPerformance, LedgerTable } from "@/components/admin/LedgerBlocks";
import { DataTable, type Column } from "@/components/admin/DataTable";
import Link from "next/link";
import { formatMoney } from "@/lib/format";

// recharts is one of the heaviest client bundles in the app - split it
// into its own chunk so it doesn't delay the rest of the page.
const MonthlyChart = dynamic(
  () => import("@/components/admin/MonthlyChart").then((m) => m.MonthlyChart),
  { loading: () => <div className="h-72 rounded-lg bg-[var(--bg-2)] animate-pulse" /> }
);

export default async function ReportsPage() {
  const [clients, labourers, vendors, monthly] = await Promise.all([
    listClients(),
    listLabourers(),
    listVendors(),
    getMonthlyPerformance(),
  ]);

  const totalReceivable = clients.reduce((a, c) => a + Math.max(c.balance, 0), 0);
  const totalLabourDue = labourers.reduce((a, l) => a + Math.max(l.balance, 0), 0);
  const totalVendorDue = vendors.reduce((a, v) => a + Math.max(v.balance, 0), 0);
  const totalRevenue = monthly.reduce((a, m) => a + m.revenue, 0);
  const totalLabourCost = monthly.reduce((a, m) => a + m.labour, 0);
  const totalVendorCost = monthly.reduce((a, m) => a + m.vendor, 0);
  const settledClients = clients.filter((c) => Math.abs(c.balance) < 0.005);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Reports</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Who owes you, and who you owe - calculated live from work, bills and payments.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
        <SummaryTile label="Client Receivable" value={totalReceivable} tone="emerald" info={GLOSSARY.clientReceivableGross} />
        <SummaryTile label="Vendor Payable" value={totalVendorDue} tone="rose" info={GLOSSARY.vendorPayableGross} />
        <SummaryTile label="Labour Due" value={totalLabourDue} tone="amber" info={GLOSSARY.labourDueGross} />
      </div>
      {/* Lines up under the row above: Vendor Cost under Vendor Payable,
          Labour Cost under Labour Due. */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
        <SummaryTile label="Total FY Received" value={totalRevenue} tone="blue" info={GLOSSARY.totalFyReceived} />
        <SummaryTile label="Total Vendor Paid" value={totalVendorCost} tone="blue" info={GLOSSARY.totalVendorPaid} />
        <SummaryTile label="Total Labour Paid" value={totalLabourCost} tone="blue" info={GLOSSARY.totalLabourPaid} />
      </div>

      <QuickAccess />

      <div className="rounded-xl border border-[var(--border)] bg-white p-4">
        <p className="font-semibold text-sm mb-2">Monthly Overview</p>
        <MonthlyChart data={monthly} />
      </div>

      <MonthlyPerformance rows={monthly} />

      <DocumentRegister />

      <LedgerTable
        title="Client Ledger"
        category="Client"
        rows={clients.filter((c) => c.balance > 0)}
        tone="emerald"
      />
      <DataTable
        title={`Settled Clients (${settledClients.length})`}
        rows={settledClients}
        rowKey={(c) => c.id}
        empty="No settled clients yet."
        searchPlaceholder="Search settled clients…"
        columns={[
          { id: "name", header: "Client", value: (c) => c.name, filter: "text", cell: (c) => <Link className="font-medium hover:underline" href={`/admin/clients/${c.id}`}>{c.name}</Link> },
          { id: "phone", header: "Phone", value: (c) => c.phone ?? "", filter: "text", cell: (c) => c.phone ?? "–" },
          { id: "billed", header: "Total billed", value: (c) => c.totalWork, align: "right", cell: (c) => formatMoney(c.totalWork) },
          { id: "received", header: "Total received", value: (c) => c.totalPaid, align: "right", cell: (c) => formatMoney(c.totalPaid) },
          { id: "discount", header: "Discount", value: (c) => c.totalDiscount, align: "right", cell: (c) => formatMoney(c.totalDiscount) },
        ] satisfies Column<(typeof clients)[number]>[]}
      />
      <LedgerTable
        title="Labour Ledger"
        category="Labour"
        rows={labourers.filter((l) => l.balance > 0)}
        tone="amber"
      />
      <LedgerTable
        title="Vendor Ledger"
        category="Vendor"
        rows={vendors.filter((v) => v.balance > 0)}
        tone="rose"
      />
    </div>
  );
}

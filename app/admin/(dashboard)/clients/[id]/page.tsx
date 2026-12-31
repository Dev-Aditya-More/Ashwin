import Link from "next/link";
import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { getClient, deleteClientRecord } from "@/lib/actions/clients";
import {
  EditClientDialog,
  AddClientWorkDialog,
  AddClientPaymentDialog,
  AddClientDiscountDialog,
} from "@/components/admin/dialogs/ClientDialogs";
import { DeleteRowButton } from "@/components/admin/dialogs/DeleteRowButton";
import { AddRefundDialog } from "@/components/admin/dialogs/RefundDialog";
import { PrintLedgerButton } from "@/components/admin/PrintLedgerButton";
import { DetailSheets } from "@/components/admin/DetailSheets";
import { ClientBills } from "@/components/admin/ClientBills";
import { getQuoteConversions, listClientEstimates, listInvoices, listQuotations } from "@/lib/actions/documents";
import { clientLedgerRows, clientSinceSettlement } from "@/lib/ledger-rows";
import { clientBillOptions } from "@/lib/pay-against";
import { TrackVisit } from "@/components/admin/TrackVisit";
import { BackButton } from "@/components/admin/BackButton";
import { ClientLedgerTable } from "@/components/admin/EntityLedger";
import { ProjectCard } from "@/components/admin/ProjectCard";
import { getProjectMoney } from "@/lib/actions/projects";
import { formatMoney } from "@/lib/format";
import { Button } from "@/components/ui/button";

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let data;
  try {
    data = await getClient(id);
  } catch {
    notFound();
  }
  const { client, balance, projects } = data;
  if (!client) notFound();
  // Once the account was settled (balance back to ₹0) and new entries started, only the current account shows.
  const current = clientSinceSettlement(data.work, data.payments);
  const { work, payments } = current;
  const [clientEstimates, { rows: allBills }, { rows: allQuotes }, converted, projectMoney] = await Promise.all([
    listClientEstimates(id),
    listInvoices(),
    listQuotations(),
    getQuoteConversions(true),
    getProjectMoney(projects.map((p) => p.id)),
  ]);
  // Quotations and estimates only join the client's ledger once their Detail Sheet is made: a confirmed estimate,
  // and the quotation it came from (struck through). Pending ones stay in the Quotations / Estimates pages.
  const sheets = clientEstimates.filter((e) => e.confirmed_at);
  const quotes = allQuotes.filter((q) => q.client_id === id && converted[q.id]);
  const bills = allBills.filter((b) => b.client_id === id);
  const ledgerBills = current.cutoff ? bills.filter((b) => String(b.doc_date) > current.cutoff!.slice(0, 10)) : bills;
  // Estimates and bills a payment can be recorded against (all payments count toward what is still due on each).
  const billOptions = clientBillOptions(work, data.payments, clientEstimates, bills, data.linksReady);

  return (
    <div className="space-y-6">
      <TrackVisit id={id} name={client.name} category="Client" href={`/admin/clients/${id}`} />
      <div className="flex items-center gap-2">
        <BackButton fallbackHref="/admin/clients" />
        <h1 className="text-xl font-semibold flex-1 min-w-0 truncate">{client.name}</h1>
        <Button asChild variant="outline" size="sm">
          <Link href={`/admin/clients/${id}/statement`}>Statement</Link>
        </Button>
        <PrintLedgerButton
          party={{ name: client.name, phone: client.phone, address: client.address }}
          rows={clientLedgerRows(work, payments, billOptions)}
        />
        <EditClientDialog client={client} />
        <DeleteRowButton
          what="client - this also removes all their work entries and payments"
          action={deleteClientRecord.bind(null, id)}
          trigger={
            <Button variant="destructive" size="sm">
              <Trash2 className="size-4" />
            </Button>
          }
        />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
        <SummaryCard label="Total Billed" value={current.cutoff ? current.totalWork : balance.total_work} />
        <SummaryCard label="Payments Received" value={current.cutoff ? current.totalPaid : balance.total_paid} />
        <SummaryCard label="Discount Given" value={current.cutoff ? current.totalDiscount : balance.total_discount ?? 0} />
        <SummaryCard
          label={balance.balance < 0 ? "Advance From Client" : "Left To Receive"}
          value={Math.abs(balance.balance)}
          tone={balance.balance > 0 ? "amber" : "green"}
        />
      </div>

      {current.hidden > 0 && (
        <p className="text-xs text-[var(--text-muted)]">
          Account was settled earlier - {current.hidden} older {current.hidden === 1 ? "entry is" : "entries are"} hidden. Showing the current account only.
        </p>
      )}

      <div className="text-sm text-[var(--text-muted)] flex flex-wrap gap-4">
        {client.phone && <span>📞 {client.phone}</span>}
        {client.address && <span>📍 {client.address}</span>}
        {client.gstin && <span>GSTIN: <span className="font-mono">{client.gstin}</span></span>}
        {client.work_status && <span>Status: {client.work_status}</span>}
      </div>

      {projects.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold">Projects</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {projects.map((p) => <ProjectCard key={p.id} project={p} money={projectMoney[p.id]} />)}
          </div>
        </section>
      )}

      {/* One place for everything: add entries here, then edit / delete any row from its ⋮ menu in the ledger. */}
      <div className="flex flex-wrap items-center gap-2">
        <AddClientWorkDialog clientId={id} projects={projects} />
        <AddClientPaymentDialog clientId={id} projects={projects} balance={Number(balance.balance) || 0} bills={billOptions} />
        <AddClientDiscountDialog clientId={id} projects={projects} balance={Number(balance.balance) || 0} bills={billOptions} />
        <AddRefundDialog kind="client" id={id} bills={billOptions} />
      </div>

      <div className="space-y-4">
        <ClientLedgerTable work={work} payments={payments} clientId={id} projects={projects} balance={Number(balance.balance) || 0} bills={ledgerBills} billOptions={billOptions} />
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
          <DetailSheets estimates={sheets} quotations={quotes} converted={converted} />
          <ClientBills bills={bills} />
        </div>
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: number;
  tone?: "neutral" | "amber" | "green";
}) {
  const toneClass =
    tone === "amber" ? "text-amber-600" : tone === "green" ? "text-emerald-600" : "text-[var(--text-primary)]";
  return (
    <div className="rounded-xl border border-[var(--border)] bg-white p-4">
      <p className="text-xs text-[var(--text-muted)]">{label}</p>
      <p className={`text-xl font-semibold mt-1 ${toneClass}`}>{formatMoney(value)}</p>
    </div>
  );
}


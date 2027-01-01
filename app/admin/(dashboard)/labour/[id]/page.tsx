import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { getLabourer, deleteLabourerRecord } from "@/lib/actions/labour";
import { listProjects } from "@/lib/actions/projects";
import {
  EditLabourerDialog,
  AddLabourWorkDialog,
  AddLabourPaymentDialog,
} from "@/components/admin/dialogs/LabourDialogs";
import { DeleteRowButton } from "@/components/admin/dialogs/DeleteRowButton";
import { AddRefundDialog } from "@/components/admin/dialogs/RefundDialog";
import { PrintLedgerButton } from "@/components/admin/PrintLedgerButton";
import { labourLedgerRows, labourSinceSettlement } from "@/lib/ledger-rows";
import { TrackVisit } from "@/components/admin/TrackVisit";
import { BackButton } from "@/components/admin/BackButton";
import { LabourLedgerTable } from "@/components/admin/EntityLedger";
import { formatMoney } from "@/lib/format";
import { Button } from "@/components/ui/button";

export default async function LabourDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getLabourer(id);
  // Checked before anything else: a failed read throws and shows "Try again", it is not a missing labourer.
  if (!data.labourer) notFound();
  const { labourer, balance } = data;
  // Once the account was settled (balance back to ₹0) and new entries started, only the current account shows.
  const current = labourSinceSettlement(data.work, data.payments);
  const { work, payments } = current;
  const projects = await listProjects();
  const discount = Number(current.cutoff ? current.totalDiscount : balance.total_discount) || 0;

  return (
    <div className="space-y-6">
      <TrackVisit id={id} name={labourer.name} category="Labour" href={`/admin/labour/${id}`} />
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-w-0 basis-full items-center gap-2 sm:flex-1 sm:basis-0">
        <BackButton fallbackHref="/admin/labour" />
        <h1 className="text-xl font-semibold min-w-0 break-words sm:truncate">{labourer.name}</h1>
        </div>
        <PrintLedgerButton party={{ name: labourer.name, phone: labourer.phone }} rows={labourLedgerRows(work, payments)} />
        <EditLabourerDialog labourer={labourer} />
        <DeleteRowButton
          what="labourer - this also removes all their work entries and payments"
          action={deleteLabourerRecord.bind(null, id)}
          trigger={
            <Button variant="destructive" size="sm">
              <Trash2 className="size-4" />
            </Button>
          }
        />
      </div>

      <div className={`grid grid-cols-2 gap-2 sm:gap-3 ${discount > 0 ? "sm:grid-cols-4" : "sm:grid-cols-3"}`}>
        <SummaryCard label="Total Work" value={current.cutoff ? current.totalWork : balance.total_work} />
        <SummaryCard label="Total Payment Made" value={current.cutoff ? current.totalPaid : balance.total_paid} />
        {discount > 0 && <SummaryCard label="Discount Received" value={discount} />}
        <SummaryCard label="Remaining to Pay" value={balance.balance} tone="amber" />
      </div>

      {current.hidden > 0 && (
        <p className="text-xs text-[var(--text-muted)]">
          Account was settled earlier - {current.hidden} older {current.hidden === 1 ? "entry is" : "entries are"} hidden. Showing the current account only.
        </p>
      )}

      {labourer.phone && <p className="text-sm text-[var(--text-muted)]">📞 {labourer.phone}</p>}

      {/* One place for everything: add entries here, then edit / delete any row from its ⋮ menu in the ledger. */}
      <div className="flex flex-wrap items-center gap-2">
        <AddLabourWorkDialog labourerId={id} projects={projects} defaultRate={labourer.default_rate} />
        <AddLabourPaymentDialog labourerId={id} balance={Number(balance.balance) || 0} />
        <AddRefundDialog kind="labour" id={id} />
      </div>

      <LabourLedgerTable work={work} payments={payments} labourerId={id} projects={projects} />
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
  tone?: "neutral" | "amber";
}) {
  const toneClass = tone === "amber" ? "text-amber-600" : "text-[var(--text-primary)]";
  return (
    <div className="rounded-xl border border-[var(--border)] bg-white p-4">
      <p className="text-xs text-[var(--text-muted)]">{label}</p>
      <p className={`text-xl font-semibold mt-1 ${toneClass}`}>{formatMoney(value)}</p>
    </div>
  );
}


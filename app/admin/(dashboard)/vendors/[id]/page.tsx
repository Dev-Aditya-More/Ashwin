import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { getVendor, deleteVendorRecord } from "@/lib/actions/vendors";
import { listProjects } from "@/lib/actions/projects";
import {
  EditVendorDialog,
  AddVendorBillDialog,
  AddVendorPaymentDialog,
} from "@/components/admin/dialogs/VendorDialogs";
import { DeleteRowButton } from "@/components/admin/dialogs/DeleteRowButton";
import { AddRefundDialog } from "@/components/admin/dialogs/RefundDialog";
import { PrintLedgerButton } from "@/components/admin/PrintLedgerButton";
import { vendorLedgerRows, vendorSinceSettlement } from "@/lib/ledger-rows";
import { vendorBillOptions } from "@/lib/pay-against";
import { TrackVisit } from "@/components/admin/TrackVisit";
import { BackButton } from "@/components/admin/BackButton";
import { VendorLedgerTable } from "@/components/admin/EntityLedger";
import { formatMoney } from "@/lib/format";
import { Button } from "@/components/ui/button";

export default async function VendorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getVendor(id);
  // Checked before anything else: a failed read throws and shows "Try again", it is not a missing vendor.
  if (!data.vendor) notFound();
  const { vendor, balance } = data;
  // Once the account was settled (balance back to ₹0) and new entries started, only the current account shows.
  const current = vendorSinceSettlement(data.bills, data.payments);
  const { work: bills, payments } = current;
  // Bills a payment can be recorded against, with what is still to be paid on each.
  const billOptions = data.linksReady ? vendorBillOptions(bills, data.payments) : [];
  const projects = await listProjects();
  const discount = Number(current.cutoff ? current.totalDiscount : balance.total_discount) || 0;

  return (
    <div className="space-y-6">
      <TrackVisit id={id} name={vendor.name} category="Vendor" href={`/admin/vendors/${id}`} />
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-w-0 basis-full items-center gap-2 sm:flex-1 sm:basis-0">
        <BackButton fallbackHref="/admin/vendors" />
        <h1 className="text-xl font-semibold min-w-0 break-words sm:truncate">{vendor.name}</h1>
        </div>
        <PrintLedgerButton party={{ name: vendor.name, phone: vendor.phone }} rows={vendorLedgerRows(bills, payments, billOptions)} />
        <EditVendorDialog vendor={vendor} />
        <DeleteRowButton
          what="vendor - this also removes all their bills and payments"
          action={deleteVendorRecord.bind(null, id)}
          trigger={
            <Button variant="destructive" size="sm">
              <Trash2 className="size-4" />
            </Button>
          }
        />
      </div>

      <div className={`grid grid-cols-2 gap-2 sm:gap-3 ${discount > 0 ? "sm:grid-cols-4" : "sm:grid-cols-3"}`}>
        <SummaryCard label="Total Billed" value={current.cutoff ? current.totalBilled : balance.total_billed} />
        <SummaryCard label="Total Payment Made" value={current.cutoff ? current.totalPaid : balance.total_paid} />
        {discount > 0 && <SummaryCard label="Discount Received" value={discount} />}
        <SummaryCard label="Remaining to Pay" value={balance.balance} tone="rose" />
      </div>

      {current.hidden > 0 && (
        <p className="text-xs text-[var(--text-muted)]">
          Account was settled earlier - {current.hidden} older {current.hidden === 1 ? "entry is" : "entries are"} hidden. Showing the current account only.
        </p>
      )}

      <div className="text-sm text-[var(--text-muted)] flex flex-wrap gap-4">
        {vendor.phone && <span>📞 {vendor.phone}</span>}
        {vendor.category && <span>🏷️ {vendor.category}</span>}
      </div>

      {/* One place for everything: add entries here, then edit / delete any row from its ⋮ menu in the ledger. */}
      <div className="flex flex-wrap items-center gap-2">
        <AddVendorBillDialog vendorId={id} vendorName={vendor.name} projects={projects} />
        <AddVendorPaymentDialog vendorId={id} balance={Number(balance.balance) || 0} bills={billOptions} />
        <AddRefundDialog kind="vendor" id={id} bills={billOptions} />
      </div>

      <VendorLedgerTable bills={bills} payments={payments} vendorId={id} vendorName={vendor.name} projects={projects} billOptions={billOptions} />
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
  tone?: "neutral" | "rose";
}) {
  const toneClass = tone === "rose" ? "text-rose-600" : "text-[var(--text-primary)]";
  return (
    <div className="rounded-xl border border-[var(--border)] bg-white p-4">
      <p className="text-xs text-[var(--text-muted)]">{label}</p>
      <p className={`text-xl font-semibold mt-1 ${toneClass}`}>{formatMoney(value)}</p>
    </div>
  );
}


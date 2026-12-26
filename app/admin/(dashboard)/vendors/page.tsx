import { listVendors } from "@/lib/actions/vendors";
import { AddVendorDialog } from "@/components/admin/dialogs/VendorDialogs";
import { VendorsTable } from "@/components/admin/PartyTables";
import { getContactContext } from "@/lib/actions/whatsapp";

export default async function VendorsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const [allVendors, ctx] = await Promise.all([listVendors(), getContactContext()]);
  const vendors = allVendors;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Vendors</h1>
          <p className="text-sm text-[var(--text-muted)]">
            {vendors.length} vendor{vendors.length === 1 ? "" : "s"}
          </p>
        </div>
        <AddVendorDialog />
      </div>

      <VendorsTable rows={vendors.map((v) => ({ id: v.id, name: v.name, phone: v.phone, notes: v.notes, category: v.category, billed: v.totalBilled, paid: v.totalPaid, balance: v.balance }))} ctx={ctx} initialSearch={q} />
    </div>
  );
}

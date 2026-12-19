import { listClients } from "@/lib/actions/clients";
import { getClientDocCounts } from "@/lib/actions/documents";
import { AddClientDialog } from "@/components/admin/dialogs/ClientDialogs";
import { ClientsTable } from "@/components/admin/PartyTables";
import { getContactContext } from "@/lib/actions/whatsapp";

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const [allClients, ctx, docs] = await Promise.all([listClients(), getContactContext(), getClientDocCounts()]);
  // A client appears here once a Detail Sheet exists for them. Anyone who already has bills or ledger money
  // stays visible too, so existing records never disappear.
  const isActive = (c: (typeof allClients)[number]) => {
    const d = docs[c.id];
    return !!(d?.detailSheets || d?.bills || c.totalWork || c.totalPaid);
  };
  const visible = allClients.filter(isActive);
  const clients = visible;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Clients</h1>
          <p className="text-sm text-[var(--text-muted)]">
            {clients.length} client{clients.length === 1 ? "" : "s"}
          </p>
        </div>
        <AddClientDialog />
      </div>

      <ClientsTable rows={clients.map((c) => ({ id: c.id, name: c.name, phone: c.phone, gstin: c.gstin ?? null, address: c.address, workStatus: c.work_status ?? null, billed: c.totalWork, paid: c.totalPaid, balance: c.balance }))} ctx={ctx} initialSearch={q} />
    </div>
  );
}

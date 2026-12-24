import { listClients } from "@/lib/actions/clients";
import { getClientDocCounts } from "@/lib/actions/documents";
import { AddClientDialog } from "@/components/admin/dialogs/ClientDialogs";
import { ClientsTable } from "@/components/admin/PartyTables";
import { getContactContext } from "@/lib/actions/whatsapp";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; all?: string }>;
}) {
  const { q = "", all } = await searchParams;
  const [allClients, ctx, docs] = await Promise.all([listClients(), getContactContext(), getClientDocCounts()]);
  // A client appears here once a Detail Sheet exists for them. Anyone who already has bills or ledger money
  // stays visible too, so existing records never disappear.
  const isActive = (c: (typeof allClients)[number]) => {
    const d = docs[c.id];
    return !!(d?.detailSheets || d?.bills || c.totalWork || c.totalPaid);
  };
  const active = allClients.filter((c) => isActive(c) && Math.abs(c.balance) >= 0.005);
  const clients = all === "1" ? allClients : active;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Clients</h1>
          <p className="text-sm text-[var(--text-muted)]">
            {clients.length} client{clients.length === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline">
            <Link href={all === "1" ? "/admin/clients" : "/admin/clients?all=1"}>
              {all === "1" ? "Hide settled" : `Show all (${allClients.length})`}
            </Link>
          </Button>
          <AddClientDialog />
        </div>
      </div>

      {all !== "1" && <p className="text-xs text-[var(--text-muted)]">Settled clients are listed in Reports. Use Show all to view them here.</p>}
      <ClientsTable rows={clients.map((c) => ({ id: c.id, name: c.name, phone: c.phone, gstin: c.gstin ?? null, address: c.address, workStatus: c.work_status ?? null, billed: c.totalWork, paid: c.totalPaid, discount: c.totalDiscount, balance: c.balance }))} ctx={ctx} initialSearch={q} />
    </div>
  );
}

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
  // Only clients with a Detail Sheet are listed, and settled ones stay hidden until "Show all" (or a search
  // from the top bar, which must be able to find them).
  const withSheet = allClients.filter((c) => docs[c.id]?.detailSheets);
  const showAll = all === "1" || !!q;
  const clients = showAll ? withSheet : withSheet.filter((c) => Math.abs(c.balance) >= 0.005);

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
            <Link href={showAll ? "/admin/clients" : "/admin/clients?all=1"}>
              {showAll ? "Hide settled" : `Show all (${withSheet.length})`}
            </Link>
          </Button>
          <AddClientDialog />
        </div>
      </div>

      <p className="text-xs text-[var(--text-muted)]">
        Only clients with a Detail Sheet are listed here.{showAll ? "" : " Settled clients are hidden. Use Show all to see them."}
      </p>
      <ClientsTable rows={clients.map((c) => ({ id: c.id, name: c.name, phone: c.phone, notes: c.notes, gstin: c.gstin ?? null, address: c.address, workStatus: c.work_status ?? null, billed: c.totalWork, paid: c.totalPaid, discount: c.totalDiscount, balance: c.balance }))} ctx={ctx} initialSearch={q} />
    </div>
  );
}

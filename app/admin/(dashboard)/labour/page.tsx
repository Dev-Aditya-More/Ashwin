import Link from "next/link";
import { Banknote } from "lucide-react";
import { listLabourers } from "@/lib/actions/labour";
import { AddLabourerDialog } from "@/components/admin/dialogs/LabourDialogs";
import { AssignLabourButton } from "@/components/admin/AssignLabour";
import { LabourTable } from "@/components/admin/PartyTables";
import { getContactContext } from "@/lib/actions/whatsapp";
import { Button } from "@/components/ui/button";

export default async function LabourPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const [allLabourers, ctx] = await Promise.all([listLabourers(), getContactContext()]);
  const labourers = allLabourers;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Labour</h1>
          <p className="text-sm text-[var(--text-muted)]">
            {labourers.length} worker{labourers.length === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <AssignLabourButton />
          <Button asChild variant="outline">
            <Link href="/admin/labour/bulk-pay">
              <Banknote className="size-4" /> Bulk Pay
            </Link>
          </Button>
          <AddLabourerDialog />
        </div>
      </div>

      <LabourTable rows={labourers.map((l) => ({ id: l.id, name: l.name, phone: l.phone, notes: l.notes, rate: l.default_rate ?? null, billed: l.totalWork, paid: l.totalPaid, balance: l.balance }))} ctx={ctx} initialSearch={q} />
    </div>
  );
}

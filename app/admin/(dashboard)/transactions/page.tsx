import Link from "next/link";
import { Download, X } from "lucide-react";
import { listTransactions } from "@/lib/actions/transactions";
import { Badge } from "@/components/ui/badge";
import { DocumentRegister } from "@/components/admin/DocumentRegister";
import { Button } from "@/components/ui/button";
import { TransactionsTable } from "@/components/admin/TransactionsTable";

const MONTH_LABEL: Record<string, string> = {
  "01": "January", "02": "February", "03": "March", "04": "April",
  "05": "May", "06": "June", "07": "July", "08": "August",
  "09": "September", "10": "October", "11": "November", "12": "December",
};

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const { month } = await searchParams;
  const transactions = await listTransactions(200, undefined, month);
  const monthLabel = month ? `${MONTH_LABEL[month.slice(5, 7)] ?? ""} ${month.slice(0, 4)}` : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Transactions</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Every money-moving event, newest first - the single source of truth behind every balance.
          </p>
        </div>
        <Button asChild variant="outline">
          <a href={`/admin/transactions/export${month ? `?month=${month}` : ""}`}>
            <Download className="size-4" /> Export CSV
          </a>
        </Button>
      </div>

      {monthLabel && (
        <div className="flex items-center gap-2">
          <Badge className="bg-blue-50 text-blue-700 border-blue-200 gap-1.5">
            Filtered: {monthLabel}
          </Badge>
          <Link
            href="/admin/transactions"
            className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center gap-1"
          >
            <X className="size-3" /> Clear
          </Link>
        </div>
      )}

      <TransactionsTable rows={transactions} capped={transactions.length >= 200} />

      <DocumentRegister />
    </div>
  );
}

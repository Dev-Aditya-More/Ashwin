import { EditClientButton } from "@/components/admin/docs/shared";
import { Suspense, cache } from "react";
import { Users, Truck, HardHat, IndianRupee, Wallet, TrendingUp, UserSquare2, Hourglass, ArrowRight, FolderKanban } from "lucide-react";
import Link from "next/link";
import { getDashboardData, getDailyPerformance } from "@/lib/actions/dashboard";
import { listPartyOptions } from "@/lib/actions/month-view";
import { listTransactions } from "@/lib/actions/transactions";
import { getReceivables } from "@/lib/actions/receivables";
import { getProjectMoney, listProjects, listClientsForSelect } from "@/lib/actions/projects";
import { AddProjectDialog } from "@/components/admin/dialogs/ProjectDialogs";
import { ProjectCard } from "@/components/admin/ProjectCard";
import { listExpenses } from "@/lib/actions/expenses";
import { BUCKETS } from "@/lib/ageing";
import { QuickAddTransaction } from "@/components/admin/QuickAddTransaction";
import { formatDate, formatMoney } from "@/lib/format";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/admin/StatCard";
import { StatCardsSkeleton, TableSkeleton } from "@/components/admin/Skeleton";
// LedgerTable is unused now that the three ledgers are commented out.
import { /* QuickAccess, */ MonthlyPerformance /*, LedgerTable */ } from "@/components/admin/LedgerBlocks";
import { AddEntityDropdown } from "@/components/admin/AddEntityDropdown";
import { Button } from "@/components/ui/button";
import { getGreeting } from "@/lib/format";
import { GLOSSARY } from "@/lib/glossary";
import { InfoTip } from "@/components/admin/InfoTip";
import { formatAge } from "@/lib/format";

// One query batch shared by every section below (React dedupes it within the request).
const dashboardData = cache(getDashboardData);
const dashboardProjects = cache(listProjects);

/**
 * Each section streams in on its own: the greeting and skeletons appear immediately,
 * and the numbers fill in as soon as their own data arrives instead of the whole
 * page waiting for the slowest query.
 */
export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { from, to } = await searchParams;
  const validRange =
    !!from && !!to && /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) && from <= to;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{getGreeting()}</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Here&apos;s what&apos;s happening with your business.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <AddEntityDropdown />
          <Button asChild variant="outline">
            <Link href="/admin/transactions">View Transactions</Link>
          </Button>
        </div>
      </div>

      <Suspense
        fallback={
          <div className="space-y-3 animate-pulse">
            <StatCardsSkeleton />
            <StatCardsSkeleton />
          </div>
        }
      >
        <Stats />
      </Suspense>

      <Suspense fallback={<div className="animate-pulse"><TableSkeleton columns={3} rows={2} /></div>}>
        <ProjectsAtAGlance />
      </Suspense>

      {/* Quick Access hidden for now - uncomment (and the import above) to bring it back.
      <QuickAccess />
      */}

      <Suspense fallback={<div className="animate-pulse"><TableSkeleton columns={4} rows={5} /></div>}>
        <Operations />
      </Suspense>

      {/* Two columns on wide screens instead of one long stack. */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        <Suspense fallback={<div className="animate-pulse"><TableSkeleton columns={6} rows={8} /></div>}>
          <RecentTransactions />
        </Suspense>
        <Suspense fallback={<div className="animate-pulse"><TableSkeleton columns={6} rows={8} /></div>}>
          <Monthly from={validRange ? from : undefined} to={validRange ? to : undefined} />
        </Suspense>
      </div>
    </div>
  );
}

async function Stats() {
  const data = await dashboardData();
  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
        <StatCard icon={Users} label="Client Receivable" value={data.clientReceivable} sublabel="From clients" tone="green" info={GLOSSARY.clientReceivableNet} />
        <StatCard icon={Truck} label="Vendor Payable" value={data.vendorPayable} sublabel="Materials & bills" tone="red" info={GLOSSARY.vendorPayableNet} />
        <StatCard icon={HardHat} label="Labour Due" value={data.labourDue} sublabel="Owed to workers" tone="amber" info={GLOSSARY.labourDueNet} />
        <StatCard icon={Wallet} label="Net Position" value={data.netPosition} sublabel="Overall balance" tone="blue" info={GLOSSARY.netPosition} />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2 sm:gap-3">
        <StatCard icon={TrendingUp} label="Total FY Received" value={data.totalRevenue} sublabel="Payments from clients" info={GLOSSARY.totalFyReceived} />
        <StatCard icon={Truck} label="Total Vendor Paid" value={data.totalVendorCost} sublabel="Payments to vendors" info={GLOSSARY.totalVendorPaid} />
        <StatCard icon={HardHat} label="Total Labour Paid" value={data.totalLabourCost} sublabel="Payments to workers" info={GLOSSARY.totalLabourPaid} />
        <StatCard icon={IndianRupee} label="Other Expenses" value={data.totalExpenses} sublabel="Petrol, tea, rent and more" info={GLOSSARY.otherExpenses} />
        <StatCard
          icon={UserSquare2}
          label="Active Accounts"
          value={data.activeAccounts}
          sublabel="Clients, workers, vendors"
          isMoney={false}
          info={GLOSSARY.activeAccounts}
        />
      </div>
    </>
  );
}

async function Operations() {
  const [parties, projects] = await Promise.all([listPartyOptions(), dashboardProjects()]);

  return (
    <div className="space-y-6">
      <QuickAddTransaction clients={parties.clients} labourers={parties.labourers} vendors={parties.vendors} projects={projects} />

      <Suspense fallback={<div className="animate-pulse"><TableSkeleton columns={4} rows={3} /></div>}>
        <ReceivablesQuickAccess />
      </Suspense>

    </div>
  );
}

const BUCKET_TONE = ["text-emerald-700", "text-amber-700", "text-orange-700", "text-rose-700"];

/** Who owes what and for how long; the full list lives at /admin/receivables. */
async function ReceivablesQuickAccess() {
  const all = await getReceivables();
  const totals = BUCKETS.map((b) => ({ ...b, amount: all.reduce((s, r) => s + r.buckets[b.key], 0) }));
  const grand = totals.reduce((s, t) => s + t.amount, 0);
  const top = all.slice(0, 5);
  return (
    <div className="rounded-xl border border-[var(--border)] bg-white overflow-hidden">
      <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-2)] flex items-center justify-between gap-3">
        <p className="font-semibold text-sm flex items-center gap-2">
          <Hourglass className="size-4" /> Receivables <InfoTip term={GLOSSARY.receivables} />
        </p>
        <Link href="/admin/receivables" className="text-xs font-medium text-[var(--brand-2)] inline-flex items-center gap-1 hover:underline">
          View all <ArrowRight className="size-3.5" />
        </Link>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 p-4">
        <div className="col-span-2 lg:col-span-1">
          <p className="text-xs text-[var(--text-muted)] flex items-center gap-1">To collect <InfoTip term={GLOSSARY.toCollect} /></p>
          <p className="text-lg font-semibold">{formatMoney(grand)}</p>
          <p className="text-xs text-[var(--text-muted)]">{all.length} client{all.length === 1 ? "" : "s"}</p>
        </div>
        {totals.map((t, i) => (
          <div key={t.key}>
            <p className="text-xs text-[var(--text-muted)] flex items-center gap-1">
              {t.label} <InfoTip term={GLOSSARY[t.key]} />
            </p>
            <Link href={i === 0 ? "/admin/receivables" : `/admin/receivables?age=${[0, 30, 60, 90][i]}`}>
              <p className={`text-lg font-semibold hover:underline ${BUCKET_TONE[i]}`}>{formatMoney(t.amount)}</p>
            </Link>
          </div>
        ))}
      </div>
      {top.length > 0 && (
        <ul className="border-t border-[var(--border)] divide-y divide-[var(--border)]">
          {top.map((r) => (
            <li key={r.id} className="flex items-center pr-2 hover:bg-[var(--bg-2)]">
              <Link href={`/admin/clients/${r.id}`} className="min-w-0 flex-1 flex items-center justify-between gap-3 pl-4 pr-2 py-2 text-sm">
                <span className="truncate font-medium">{r.name}</span>
                <span className="shrink-0 text-xs text-[var(--text-muted)]" title="Age of the oldest unpaid bill">{formatAge(r.oldestDays)}</span>
                <span className="shrink-0 font-medium">{formatMoney(r.outstanding)}</span>
              </Link>
              <EditClientButton id={r.id} name={r.name} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Running sites and their money at a glance; the full list lives at /admin/projects. */
async function ProjectsAtAGlance() {
  const [projects, clients, money] = await Promise.all([dashboardProjects(), listClientsForSelect(), getProjectMoney()]);
  const count = (status: string) => projects.filter((p) => p.status === status).length;
  // Ongoing first, then on hold; the ones with the newest entries come first within each.
  const newest = (p: (typeof projects)[number]) => money[p.id]?.last || p.created_at.slice(0, 10);
  const active = projects
    .filter((p) => p.status !== "completed")
    .sort((a, b) => Number(a.status !== "ongoing") - Number(b.status !== "ongoing") || newest(b).localeCompare(newest(a)))
    .slice(0, 3);
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold flex items-center gap-2">
            <FolderKanban className="size-4" /> Projects
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            {count("ongoing")} ongoing · {count("on_hold")} on hold · {count("completed")} completed
          </p>
        </div>
        <div className="flex items-center gap-3">
          <AddProjectDialog clients={clients} small />
          <Link href="/admin/projects" className="text-xs font-medium text-[var(--brand-2)] inline-flex items-center gap-1 hover:underline">
            View all <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </div>
      {active.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {active.map((p) => <ProjectCard key={p.id} project={p} money={money[p.id]} />)}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-[var(--border)] bg-white p-4 text-sm text-[var(--text-muted)]">
          No running projects. Add one for each site to see what you billed, received and spent on it.
        </p>
      )}
    </section>
  );
}

async function RecentTransactions() {
  const [transactions, expenses] = await Promise.all([listTransactions(12), listExpenses(12)]);
  const recent = [
    ...transactions.map((t) => ({
      id: t.id,
      date: t.date,
      at: t.createdAt,
      name: t.name,
      category: t.category as string,
      what: t.isRefund ? "Refund" : t.kind === "client_payment" ? "Payment Received" : t.kind.endsWith("_payment") ? "Payment Paid" : "Due / Payable Added",
      amount: t.amount,
      mode: t.mode,
    })),
    ...expenses.map((e) => ({ id: e.id, date: e.expense_date, at: e.created_at ?? "", name: e.category, category: "Expense", what: e.project_name ?? "Other expense", amount: e.amount, mode: e.payment_mode })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at))
    .slice(0, 12);
  return (
    <div className="rounded-xl border border-[var(--border)] bg-white overflow-hidden">
      <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-2)]">
        <p className="font-semibold text-sm">Recent Transactions</p>
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Party</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Transaction</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Mode</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {recent.map((t) => (
              <TableRow key={t.id}>
                <TableCell className="whitespace-nowrap">{formatDate(t.date)}</TableCell>
                <TableCell className="font-medium">{t.name}</TableCell>
                <TableCell className="text-[var(--text-muted)]">{t.category}</TableCell>
                <TableCell className="text-[var(--text-muted)]">
                  {t.what}
                </TableCell>
                <TableCell className="text-right">{formatMoney(t.amount)}</TableCell>
                <TableCell className="text-[var(--text-muted)]">{t.mode ?? ""}</TableCell>
              </TableRow>
            ))}
            {recent.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-[var(--text-muted)] py-8">
                  No transactions saved yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

async function Monthly({ from, to }: { from?: string; to?: string }) {
  const [data, dailyRows] = await Promise.all([
    dashboardData(),
    from && to ? getDailyPerformance(from, to) : Promise.resolve(undefined),
  ]);
  return <MonthlyPerformance rows={data.monthly} dailyRows={dailyRows} from={from} to={to} />;
}

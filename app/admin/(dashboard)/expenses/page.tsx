import { MonthSheet } from "@/components/admin/IncomeExpenses";
import { QuickAddTransaction } from "@/components/admin/QuickAddTransaction";
import { getMoneySheet } from "@/lib/actions/expenses";
import { listPartyOptions } from "@/lib/actions/month-view";
import { listProjects } from "@/lib/actions/projects";
import { thisMonthIST } from "@/lib/today";

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { month: asked } = await searchParams;
  const month = typeof asked === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : thisMonthIST();
  const [sheet, parties, projects] = await Promise.all([getMoneySheet(month), listPartyOptions(), listProjects()]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Income &amp; Expenses</h1>
        <p className="text-sm text-[var(--text-muted)]">Write down daily money here. Client, labour and vendor payments also go to their own ledger.</p>
      </div>
      {sheet.setup && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          Other expenses need a one-time database setup. Open the Supabase SQL editor, run{" "}
          <code className="font-mono text-xs">supabase/migrations/0022_expenses.sql</code>, then refresh this page.
        </p>
      )}
      <QuickAddTransaction {...parties} projects={projects} />
      <MonthSheet month={month} sheet={sheet} projects={projects} />
    </div>
  );
}

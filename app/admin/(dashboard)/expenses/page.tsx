import { EntryForm, MonthSheet } from "@/components/admin/IncomeExpenses";
import { listClients } from "@/lib/actions/clients";
import { getMoneySheet } from "@/lib/actions/expenses";
import { listLabourers } from "@/lib/actions/labour";
import { listVendors } from "@/lib/actions/vendors";
import { listProjects } from "@/lib/actions/projects";
import { thisMonthIST } from "@/lib/today";

const pick = (list: { id: string; name: string; balance: number }[]) =>
  list.map((p) => ({ id: p.id, name: p.name, balance: Number(p.balance) || 0 }));

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { month: asked } = await searchParams;
  const month = typeof asked === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : thisMonthIST();
  const [sheet, clients, labourers, vendors, projects] = await Promise.all([getMoneySheet(month), listClients(), listLabourers(), listVendors(), listProjects()]);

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
      <EntryForm clients={pick(clients)} labourers={pick(labourers)} vendors={pick(vendors)} projects={projects} month={month} />
      <MonthSheet month={month} sheet={sheet} projects={projects} />
    </div>
  );
}

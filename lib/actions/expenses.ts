"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { currentUserEmail } from "@/lib/actions/audit-helper";
import { duplicateWarning, hasRecentDuplicate } from "@/lib/actions/duplicate-check";
import { FUTURE_MONTH_WARNING, isAfterCurrentMonth } from "@/lib/date-limits";
import { buildMoneySheet, monthDays, type EntryKind, type Expense, type MoneySheet } from "@/lib/money-sheet";
import { loadCashFlows } from "@/lib/revenue";
import { todayIST } from "@/lib/today";

const SETUP =
  "One-time database setup needed: open the Supabase SQL editor, run supabase/migrations/0022_expenses.sql, then try again.";
const PROJECT_SETUP =
  "To put expenses in a project, open the Supabase SQL editor, run supabase/migrations/0024_project_expenses_and_discounts.sql, then try again.";
const INCOME_SETUP =
  "To save income that is not from a client, open the Supabase SQL editor, run supabase/migrations/0025_project_end_date_and_other_income.sql, then try again.";
/** The project column is not there yet (migration 0024 pending). */
const noProjectColumn = (error: { code?: string }) => ["42703", "PGRST204", "PGRST200"].includes(error.code ?? "");
const isMissing = (error: { code?: string }) => ["42P01", "PGRST205"].includes(error.code ?? "");

type Result = { error?: string; warning?: string } | void;

/** The month's money in and out. `setup` is set while the expenses table does not exist yet. */
export async function getMoneySheet(month: string): Promise<MoneySheet & { setup: boolean }> {
  const supabase = await createClient();
  const { from, to } = monthDays(month);
  const read = (columns: string) =>
    supabase.from("expenses").select(columns).gte("expense_date", from).lte("expense_date", to).order("created_at", { ascending: false });
  const [flows, first, income] = await Promise.all([
    loadCashFlows(supabase, { from, to }),
    read(WITH_PROJECT),
    supabase.from("other_income").select(INCOME_COLUMNS).gte("income_date", from).lte("income_date", to),
  ]);
  if (income.error && !isMissing(income.error)) throw income.error;
  const res = first.error && noProjectColumn(first.error) ? await read(COLUMNS) : first;
  if (res.error && !isMissing(res.error)) throw res.error;
  return { ...buildMoneySheet(flows, toExpenses(res.data), toExpenses(income.data)), setup: !!res.error };
}

const COLUMNS = "id, expense_date, category, amount, payment_mode, note, created_at";
const INCOME_COLUMNS = COLUMNS.replace("expense_date", "expense_date:income_date");
const WITH_PROJECT = `${COLUMNS}, project_id, projects(name)`;

function toExpenses(data: unknown): Expense[] {
  return ((data ?? []) as (Expense & { projects?: { name: string } | null })[]).map(({ projects, ...e }) => ({
    ...e,
    amount: Number(e.amount),
    project_name: projects?.name ?? null,
  }));
}

/** The newest expenses, of one project when given. Empty while the expenses setup is pending. */
export async function listExpenses(limit: number, projectId?: string): Promise<Expense[]> {
  const supabase = await createClient();
  const read = (columns: string) => {
    let q = supabase.from("expenses").select(columns);
    if (projectId) q = q.eq("project_id", projectId);
    return q.order("expense_date", { ascending: false }).order("created_at", { ascending: false }).limit(limit);
  };
  let res = await read(WITH_PROJECT);
  if (res.error && noProjectColumn(res.error) && !projectId) res = await read(COLUMNS);
  return res.error ? [] : toExpenses(res.data);
}

/** The newest income that is not from a client. Empty while its setup is pending. */
export async function listOtherIncome(limit: number): Promise<Expense[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("other_income")
    .select(INCOME_COLUMNS)
    .order("income_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  return error ? [] : toExpenses(data);
}

function readForm(formData: FormData) {
  const row = {
    category: String(formData.get("category") ?? "").trim().replace(/\s+/g, " "),
    amount: Math.round((Number(formData.get("amount")) || 0) * 100) / 100,
    expense_date: String(formData.get("payment_date") ?? "") || todayIST(),
    payment_mode: String(formData.get("payment_mode") ?? "").trim() || null,
    note: String(formData.get("note") ?? "").trim() || null,
  };
  const error = !row.category
    ? "Write what it was for."
    : !(row.amount > 0)
    ? "Enter an amount greater than zero."
    : isAfterCurrentMonth(row.expense_date)
    ? FUTURE_MONTH_WARNING
    : undefined;
  const project_id = String(formData.get("project_id") ?? "") || null;
  return { row, error, project_id };
}

export async function addExpense(formData: FormData): Promise<Result> {
  const { row, error: bad, project_id } = readForm(formData);
  if (bad) return { error: bad };
  const supabase = await createClient();
  if (formData.get("confirm") !== "1") {
    const twice = await hasRecentDuplicate(supabase, "expenses", "category", row.category, row.amount, "expense_date", row.expense_date);
    if (twice) return { warning: duplicateWarning(row.amount, row.expense_date) };
  }
  const actor = await currentUserEmail(supabase);
  const { error } = await supabase.from("expenses").insert({ ...row, ...(project_id ? { project_id } : {}), ...(actor ? { created_by: actor } : {}) });
  if (error) return { error: isMissing(error) ? SETUP : noProjectColumn(error) ? PROJECT_SETUP : "Could not save the expense. Please try again." };
  revalidatePath("/admin", "layout");
}

export async function updateExpense(id: string, formData: FormData): Promise<Result> {
  const { row, error: bad, project_id } = readForm(formData);
  if (bad) return { error: bad };
  const supabase = await createClient();
  const save = (values: Record<string, unknown>) => supabase.from("expenses").update(values).eq("id", id).select("id");
  let { data, error } = await save(formData.has("project_id") ? { ...row, project_id } : row);
  if (error && noProjectColumn(error)) {
    if (project_id) return { error: PROJECT_SETUP };
    ({ data, error } = await save(row));
  }
  if (error || !data?.length) return { error: "Could not save the expense. Please try again." };
  revalidatePath("/admin", "layout");
}

/** `income_date` in place of `expense_date`: the only column that differs between the two tables. */
const incomeRow = ({ expense_date, ...row }: ReturnType<typeof readForm>["row"]) => ({ ...row, income_date: expense_date });

/** Saves income that is not from a client. */
export async function addOtherIncome(formData: FormData): Promise<Result> {
  const { row, error: bad } = readForm(formData);
  if (bad) return { error: bad };
  const supabase = await createClient();
  if (formData.get("confirm") !== "1") {
    const twice = await hasRecentDuplicate(supabase, "other_income", "category", row.category, row.amount, "income_date", row.expense_date);
    if (twice) return { warning: duplicateWarning(row.amount, row.expense_date) };
  }
  const actor = await currentUserEmail(supabase);
  const { error } = await supabase.from("other_income").insert({ ...incomeRow(row), ...(actor ? { created_by: actor } : {}) });
  if (error) return { error: isMissing(error) ? INCOME_SETUP : "Could not save the income. Please try again." };
  revalidatePath("/admin", "layout");
}

export async function updateOtherIncome(id: string, formData: FormData): Promise<Result> {
  const { row, error: bad } = readForm(formData);
  if (bad) return { error: bad };
  const supabase = await createClient();
  const { data, error } = await supabase.from("other_income").update(incomeRow(row)).eq("id", id).select("id");
  if (error || !data?.length) return { error: "Could not save the income. Please try again." };
  revalidatePath("/admin", "layout");
}

export async function deleteLooseEntry(kind: EntryKind, id: string): Promise<void> {
  const supabase = await createClient();
  const { data, error } = await supabase.from(kind === "income" ? "other_income" : "expenses").delete().eq("id", id).select("id");
  if (error || !data?.length) throw new Error(error?.message || "The entry could not be deleted.");
  revalidatePath("/admin", "layout");
}

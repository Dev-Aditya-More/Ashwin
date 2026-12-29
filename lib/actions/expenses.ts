"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { currentUserEmail } from "@/lib/actions/audit-helper";
import { duplicateWarning, hasRecentDuplicate } from "@/lib/actions/duplicate-check";
import { FUTURE_MONTH_WARNING, isAfterCurrentMonth } from "@/lib/date-limits";
import { buildMoneySheet, monthDays, type Expense, type MoneySheet } from "@/lib/money-sheet";
import { loadCashFlows } from "@/lib/revenue";
import { todayIST } from "@/lib/today";

const SETUP =
  "One-time database setup needed: open the Supabase SQL editor, run supabase/migrations/0022_expenses.sql, then try again.";
const isMissing = (error: { code?: string }) => ["42P01", "PGRST205"].includes(error.code ?? "");

type Result = { error?: string; warning?: string } | void;

/** The month's money in and out. `setup` is set while the expenses table does not exist yet. */
export async function getMoneySheet(month: string): Promise<MoneySheet & { setup: boolean }> {
  const supabase = await createClient();
  const { from, to } = monthDays(month);
  const [flows, res] = await Promise.all([
    loadCashFlows(supabase, { from, to }),
    supabase
      .from("expenses")
      .select("id, expense_date, category, amount, payment_mode, note")
      .gte("expense_date", from)
      .lte("expense_date", to)
      .order("created_at", { ascending: false }),
  ]);
  if (res.error && !isMissing(res.error)) throw res.error;
  const expenses = ((res.data ?? []) as Expense[]).map((e) => ({ ...e, amount: Number(e.amount) }));
  return { ...buildMoneySheet(flows, expenses), setup: !!res.error };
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
    ? "Write what the expense was for."
    : !(row.amount > 0)
    ? "Enter an amount greater than zero."
    : isAfterCurrentMonth(row.expense_date)
    ? FUTURE_MONTH_WARNING
    : undefined;
  return { row, error };
}

export async function addExpense(formData: FormData): Promise<Result> {
  const { row, error: bad } = readForm(formData);
  if (bad) return { error: bad };
  const supabase = await createClient();
  if (formData.get("confirm") !== "1") {
    const twice = await hasRecentDuplicate(supabase, "expenses", "category", row.category, row.amount, "expense_date", row.expense_date);
    if (twice) return { warning: duplicateWarning(row.amount, row.expense_date) };
  }
  const actor = await currentUserEmail(supabase);
  const { error } = await supabase.from("expenses").insert({ ...row, ...(actor ? { created_by: actor } : {}) });
  if (error) return { error: isMissing(error) ? SETUP : "Could not save the expense. Please try again." };
  revalidatePath("/admin/expenses");
}

export async function updateExpense(id: string, formData: FormData): Promise<Result> {
  const { row, error: bad } = readForm(formData);
  if (bad) return { error: bad };
  const supabase = await createClient();
  const { data, error } = await supabase.from("expenses").update(row).eq("id", id).select("id");
  if (error || !data?.length) return { error: "Could not save the expense. Please try again." };
  revalidatePath("/admin/expenses");
}

export async function deleteExpense(id: string): Promise<void> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("expenses").delete().eq("id", id).select("id");
  if (error || !data?.length) throw new Error(error?.message || "The expense could not be deleted.");
  revalidatePath("/admin/expenses");
}

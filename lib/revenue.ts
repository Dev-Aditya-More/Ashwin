import type { SupabaseClient } from "@supabase/supabase-js";

export type FlowRow = {
  date: string;
  /** Positive = money moved the normal way; a refund is negative so it cancels a payment. */
  amount: number;
  entity: string;
  name: string | null;
  description: string;
  /** When it was saved. */
  at?: string | null;
  /** Income that is not from a client: `entity` is its type, not a client id. */
  other?: boolean;
};

export type CashFlows = { revenue: FlowRow[]; labour: FlowRow[]; vendor: FlowRow[] };

/**
 * The performance figures follow actual money movements - the same transactions as the
 * Transactions page - like the workbook's day-wise "Total Credit":
 *  - Revenue = payments received from clients (refunds to clients subtract)
 *  - Labour  = payments made to labour (refunds from labour subtract)
 *  - Vendor  = payments made to vendors (refunds from vendors subtract)
 * Documents (quotations, estimates, Detail Sheet dues, invoices) are never counted: they say what
 * is owed, not what was paid, and counting them would double up with the payment that settles them.
 */
export async function loadCashFlows(
  supabase: SupabaseClient,
  range?: { from: string; to: string }
): Promise<CashFlows> {
  const sel = "amount, payment_date, created_at, note, payment_mode, is_refund";
  let c = supabase.from("client_payments").select(`client_id, ${sel}, clients(name)`).gt("amount", 0); // amount 0 = only a discount
  let l = supabase.from("labour_payments").select(`labourer_id, ${sel}, labourers(name)`);
  let v = supabase.from("vendor_payments").select(`vendor_id, ${sel}, vendors(name)`);
  if (range) {
    c = c.gte("payment_date", range.from).lte("payment_date", range.to);
    l = l.gte("payment_date", range.from).lte("payment_date", range.to);
    v = v.gte("payment_date", range.from).lte("payment_date", range.to);
  }
  const [cr, lr, vr] = await Promise.all([c, l, v]);

  type P = {
    amount: number; payment_date: string; created_at?: string; note: string | null; payment_mode: string | null; is_refund?: boolean;
    client_id?: string; labourer_id?: string; vendor_id?: string;
    clients?: { name: string } | null; labourers?: { name: string } | null; vendors?: { name: string } | null;
  };
  const map = (rows: unknown, entityKey: "client_id" | "labourer_id" | "vendor_id", rel: "clients" | "labourers" | "vendors", word: string) =>
    ((rows ?? []) as P[]).map((r) => ({
      date: r.payment_date,
      at: r.created_at,
      amount: r.is_refund ? -Number(r.amount) : Number(r.amount),
      entity: r[entityKey] ?? "",
      name: r[rel]?.name ?? null,
      description:
        [r.is_refund ? "Refund" : word, r.payment_mode, r.note].filter(Boolean).join(" · "),
    }));

  return {
    revenue: map(cr.data, "client_id", "clients", "Payment received"),
    labour: map(lr.data, "labourer_id", "labourers", "Payment made"),
    vendor: map(vr.data, "vendor_id", "vendors", "Payment made"),
  };
}

/**
 * Entries that belong to no party; `entity` is the type in small letters, so "Petrol" and "petrol" are one group.
 * Empty while the table does not exist yet (migrations 0022 and 0025).
 */
async function loadTypedFlows(supabase: SupabaseClient, table: "expenses" | "other_income", dateCol: string, range?: { from: string; to: string }): Promise<FlowRow[]> {
  const out: FlowRow[] = [];
  // In pages: Supabase returns at most 1000 rows per request.
  for (let at = 0; ; at += 1000) {
    let q = supabase.from(table).select(`amount, date:${dateCol}, category, payment_mode, note`);
    if (range) q = q.gte(dateCol, range.from).lte(dateCol, range.to);
    const { data, error } = await q.order("id").range(at, at + 999);
    if (error) {
      if (["42P01", "PGRST205"].includes(error.code)) return [];
      throw error;
    }
    for (const e of data as unknown as { amount: number; date: string; category: string; payment_mode: string | null; note: string | null }[]) {
      const name = String(e.category).trim();
      out.push({
        date: e.date,
        amount: Number(e.amount),
        entity: name.toLowerCase(),
        name,
        description: [e.payment_mode, e.note].filter(Boolean).join(" · ") || name,
        ...(table === "other_income" ? { other: true } : {}),
      });
    }
    if (data.length < 1000) return out;
  }
}

/** Other expenses (petrol, tea, rent …) as money paid out. */
export const loadExpenseFlows = (supabase: SupabaseClient, range?: { from: string; to: string }) =>
  loadTypedFlows(supabase, "expenses", "expense_date", range);

/** Income that is not from a client (scrap sale, commission, interest …). Counted in Revenue. */
export const loadOtherIncome = (supabase: SupabaseClient, range?: { from: string; to: string }) =>
  loadTypedFlows(supabase, "other_income", "income_date", range);

/** All money in and out for the performance figures: client payments and other income together are the revenue. */
export async function loadAllFlows(
  supabase: SupabaseClient,
  range?: { from: string; to: string }
): Promise<CashFlows & { expenses: FlowRow[] }> {
  const [flows, income, expenses] = await Promise.all([
    loadCashFlows(supabase, range),
    loadOtherIncome(supabase, range),
    loadExpenseFlows(supabase, range),
  ]);
  return { ...flows, revenue: [...flows.revenue, ...income], expenses };
}

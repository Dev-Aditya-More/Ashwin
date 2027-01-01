import type { SupabaseClient } from "@supabase/supabase-js";
import { formatMoney } from "@/lib/format";

const SETUP =
  "To save a discount here, open the Supabase SQL editor, run supabase/migrations/0026_paid_discounts_and_project_start.sql, then try again.";

const TABLES = {
  vendor: { view: "vendor_balances", payments: "vendor_payments", id: "vendor_id" },
  labour: { view: "labour_balances", payments: "labour_payments", id: "labourer_id" },
} as const;

/**
 * The discount typed with a payment to a vendor or worker, as the column to save. Nothing to save when the form has
 * no discount field or it did not change. It can only take off what is still to be paid.
 */
export async function paidDiscount(
  supabase: SupabaseClient,
  party: keyof typeof TABLES,
  partyId: string,
  formData: FormData,
  amount: number,
  paymentId?: string
): Promise<{ error: string } | { fields: { discount_amount?: number } }> {
  const typed = formData.get("discount");
  if (typed === null || formData.get("is_refund") === "1") return { fields: {} };
  const t = TABLES[party];
  const wanted = Math.round((Number(typed) || 0) * 100) / 100;
  if (wanted < 0) return { error: "Discount cannot be less than zero." };

  let before = { amount: 0, discount: 0 };
  if (paymentId) {
    const { data, error } = await supabase.from(t.payments).select("*").eq("id", paymentId).eq(t.id, partyId).single();
    if (error) throw error;
    if (data.is_refund) return { fields: {} };
    before = { amount: Number(data.amount) || 0, discount: Number(data.discount_amount) || 0 };
  }
  if (!wanted && !before.discount) return { fields: {} };
  if (wanted === before.discount && amount === before.amount) return { fields: {} };
  if (wanted) {
    const { data, error } = await supabase.from(t.view).select("*").eq(t.id, partyId).single();
    if (error) throw error;
    // Without this column the balance would not take the discount off.
    if (data.total_discount === undefined) return { error: SETUP };
    const due = Math.round((Number(data.balance) + before.amount + before.discount - amount) * 100) / 100;
    if (wanted > due + 0.005)
      return {
        error: due > 0
          ? `Only ${formatMoney(due)} is left to pay after this payment, so the discount cannot be more than that.`
          : "Nothing is left to pay after this payment, so no discount can be added.",
      };
  }
  return { fields: { discount_amount: wanted } };
}

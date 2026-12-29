import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Deletes the labour work that was assigned from these Detail Sheets, so the amounts leave the labourers' ledgers
 * together with the sheet. Payments already made to them stay. Does nothing before migration 0021 (no links yet).
 */
export async function deleteSheetLabour(supabase: SupabaseClient, estimateIds: string[]) {
  const { error } = await supabase.from("labour_work").delete().in("estimate_id", estimateIds);
  if (error && !["42703", "PGRST204"].includes(error.code)) throw error;
}

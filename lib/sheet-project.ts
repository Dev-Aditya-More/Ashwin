import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Removes the project of a deleted Detail Sheet, unless it still holds other billed work or costs. Payments of the
 * client do not keep it: they stay in the client's ledger. When that cannot be checked, the project stays.
 */
export async function removeSheetProject(supabase: SupabaseClient, projectId: string) {
  const left = await Promise.all(
    ["client_work", "labour_work", "vendor_bills", "expenses"].map(async (table) => {
      const { data, error } = await supabase.from(table).select("id").eq("project_id", projectId).limit(1);
      // Expenses have no project until migration 0024 is run (no table at all before 0022).
      if (error) return !(table === "expenses" && ["42P01", "42703", "PGRST204", "PGRST205"].includes(error.code));
      return !!data?.length;
    })
  );
  if (left.some(Boolean)) return;
  const { error } = await supabase.from("projects").delete().eq("id", projectId);
  if (error) throw error;
}

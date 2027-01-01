import type { SupabaseClient } from "@supabase/supabase-js";

export async function currentUserEmail(supabase: SupabaseClient): Promise<string | null> {
  // getClaims verifies the JWT signature locally (no network round trip) when the project uses signing keys.
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims?.email;
  return typeof email === "string" ? email : null;
}

/** A newer optional column is not in the database yet (its migration was not run). */
const columnMissing = (error: { code?: string }) => ["42703", "PGRST204"].includes(error.code ?? "");

/**
 * Inserts row(s), tagging them with who added them and merging any newer optional columns (payment_mode, bill_no,
 * entry_type ...). Only when one of those columns does not exist yet is the plain row saved instead. Any other
 * failure is reported: trying again could save an entry twice or without its details. A refund is never saved
 * without its refund mark, as it would then count as a payment.
 */
export async function insertWithActor(
  supabase: SupabaseClient,
  table: string,
  rows: Record<string, unknown> | Record<string, unknown>[],
  actorEmail: string | null,
  extra?: Record<string, unknown>
): Promise<{ data: { id: string }[] | null }> {
  const withExtra = (row: Record<string, unknown>) => ({
    ...row,
    ...(extra ?? {}),
    ...(actorEmail ? { created_by: actorEmail } : {}),
  });

  const tagged = Array.isArray(rows) ? rows.map(withExtra) : withExtra(rows);
  const { data, error } = await supabase.from(table).insert(tagged).select("id");
  if (!error) return { data };
  if (!columnMissing(error) || extra?.is_refund) throw error;

  const { data: fallbackData, error: fallbackError } = await supabase.from(table).insert(rows).select("id");
  if (fallbackError) throw fallbackError;
  return { data: fallbackData };
}

/** Same rule for editing a row: the newer optional columns are left out only when they do not exist yet. */
export async function updateSafely(
  supabase: SupabaseClient,
  table: string,
  id: string,
  row: Record<string, unknown>,
  extra?: Record<string, unknown>
) {
  const first = await supabase.from(table).update({ ...row, ...extra }).eq("id", id).select("id");
  let { data, error } = first;
  if (error && extra && columnMissing(error)) ({ data, error } = await supabase.from(table).update(row).eq("id", id).select("id"));
  if (error) throw error;
  if (!data?.length) throw new Error("The entry could not be saved.");
}

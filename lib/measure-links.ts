// Server-side helper (no "use server": it is not an action) that records which Measurement Book rows an
// estimate uses. Called after an estimate is saved; the estimate's own lines hold the measurement snapshot.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { SiteRef } from "@/lib/doc-calc";

/**
 * Makes measurement_estimate_links match the estimate's lines: rows still on the estimate keep their link (and
 * its date), rows taken off lose it, newly imported rows gain one. Quietly does nothing before migration 0016,
 * and skips a row that was deleted from the Measurement Book in the meantime.
 */
export async function syncMeasurementLinks(supabase: SupabaseClient, estimateId: string, lines: { site?: SiteRef }[]) {
  if (!estimateId) return;
  const ids = [...new Set(lines.map((l) => l.site?.itemId).filter((v): v is string => !!v))];
  const { data: existing, error } = await supabase
    .from("measurement_estimate_links")
    .select("id, measurement_item_id")
    .eq("estimate_id", estimateId);
  if (error) return;
  const have = (existing ?? []) as { id: string; measurement_item_id: string }[];
  const drop = have.filter((l) => !ids.includes(l.measurement_item_id)).map((l) => l.id);
  if (drop.length) await supabase.from("measurement_estimate_links").delete().in("id", drop);
  const known = new Set(have.map((l) => l.measurement_item_id));
  for (const id of ids.filter((i) => !known.has(i))) {
    await supabase.from("measurement_estimate_links").insert({ measurement_item_id: id, estimate_id: estimateId });
  }
}

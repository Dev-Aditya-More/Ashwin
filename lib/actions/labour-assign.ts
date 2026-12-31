"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { currentUserEmail } from "@/lib/actions/audit-helper";
import { todayIST } from "@/lib/today";
import type { ActionResult } from "@/lib/doc-types";
import type { EstimateLine } from "@/lib/doc-calc";
import { groupWork, round2, type AssignableSheet, type AssignInput, type LabourPlan } from "@/lib/labour-assign";

const SETUP =
  "One-time database setup needed: open the Supabase SQL editor, run supabase/migrations/0021_labour_assignment.sql, then try again.";

function reason(error: { code?: string; message?: string }) {
  const missing = ["42P01", "42703", "PGRST204", "PGRST205"].includes(error.code ?? "") || /does not exist|schema cache/i.test(error.message ?? "");
  return missing ? SETUP : error.message || "Something went wrong. Please try again.";
}

type Named = { name: string } | null;

/** Everything the Assign Labour window needs for one Detail Sheet. */
export async function getLabourPlan(estimateId: string): Promise<{ plan: LabourPlan } | { error: string }> {
  const supabase = await createClient();
  const [est, work, labourers, past] = await Promise.all([
    supabase.from("estimates").select("no, site_name, taxable, lines, client_id, clients(name)").eq("id", estimateId).maybeSingle(),
    supabase
      .from("labour_work")
      .select("id, labourer_id, work_item, description, quantity, rate, amount")
      .eq("estimate_id", estimateId)
      .order("created_at"),
    supabase.from("labourers").select("id, name").order("name"),
    supabase
      .from("labour_work")
      .select("labourer_id, work_item, rate")
      .not("work_item", "is", null)
      .order("created_at", { ascending: false })
      .limit(500),
  ]);
  const error = est.error ?? work.error ?? labourers.error ?? past.error;
  if (error) return { error: reason(error) };
  if (!est.data) return { error: "Detail Sheet not found." };
  const e = est.data as unknown as { no: string; site_name: string | null; taxable: number; lines: EstimateLine[]; clients: Named };
  return {
    plan: {
      no: e.no,
      client: e.clients?.name ?? "",
      site: e.site_name ?? "",
      taxable: Number(e.taxable) || 0,
      groups: groupWork(e.lines, (work.data ?? []).map((w) => w.work_item)),
      assigned: (work.data ?? []).map((w) => ({
        id: w.id,
        labourerId: w.labourer_id,
        workItem: w.work_item,
        description: w.description,
        quantity: Number(w.quantity),
        rate: Number(w.rate),
        amount: Number(w.amount),
      })),
      labourers: (labourers.data ?? []).map((l) => ({ id: l.id, name: l.name })),
      rates: (past.data ?? []).map((r) => ({ labourerId: r.labourer_id, workItem: r.work_item, rate: Number(r.rate) })),
    },
  };
}

/** Detail Sheets, newest first, with how many labour entries each already has. */
export async function listAssignableSheets(): Promise<{ sheets: AssignableSheet[] } | { error: string }> {
  const supabase = await createClient();
  const [est, work] = await Promise.all([
    supabase
      .from("estimates")
      .select("id, no, doc_date, site_name, client_id, clients(name)")
      .not("confirmed_at", "is", null)
      .order("doc_date", { ascending: false })
      .limit(200),
    supabase.from("labour_work").select("estimate_id").not("estimate_id", "is", null).order("created_at", { ascending: false }).limit(1000),
  ]);
  const error = est.error ?? work.error;
  if (error) return { error: reason(error) };
  const count = new Map<string, number>();
  for (const w of work.data ?? []) count.set(w.estimate_id, (count.get(w.estimate_id) ?? 0) + 1);
  type E = { id: string; no: string; doc_date: string; site_name: string | null; clients: Named };
  return {
    sheets: ((est.data ?? []) as unknown as E[]).map((e) => ({
      id: e.id, no: e.no, date: e.doc_date, client: e.clients?.name ?? "", site: e.site_name ?? "", assigned: count.get(e.id) ?? 0,
    })),
  };
}

/**
 * Saves who does what on a Detail Sheet. Each row is a work entry in that labourer's ledger. Rows left as they were
 * are not touched, so an amount corrected in the ledger stays. New rows go in last and in one insert: if any step
 * fails, saving again cannot add them twice.
 */
export async function saveLabourPlan(estimateId: string, rows: AssignInput[], removedIds: string[]): Promise<ActionResult> {
  for (const r of rows) {
    if (!r.labourerId) return { ok: false, error: "Pick a labourer for every row." };
    if (!r.description.trim()) return { ok: false, error: "Write what the other work is." };
    if (!(Number.isFinite(r.quantity) && r.quantity > 0 && Number.isFinite(r.rate) && r.rate > 0)) {
      return { ok: false, error: "Enter a quantity and a rate for every labourer." };
    }
  }
  const supabase = await createClient();
  const [est, current] = await Promise.all([
    supabase.from("estimates").select("site_name, confirmed_at, client_id, clients(name), client_work(project_id)").eq("id", estimateId).maybeSingle(),
    supabase.from("labour_work").select("id, labourer_id, description, quantity, rate").eq("estimate_id", estimateId),
  ]);
  const readError = est.error ?? current.error;
  if (readError) return { ok: false, error: reason(readError) };
  const e = est.data as unknown as { site_name: string | null; confirmed_at: string | null; clients: Named; client_work: { project_id: string | null } | null } | null;
  if (!e) return { ok: false, error: "Detail Sheet not found." };
  if (!e.confirmed_at) return { ok: false, error: "Make the Detail Sheet first, then assign labour." };

  const saved = new Map((current.data ?? []).map((w) => [w.id as string, w]));
  const values = (r: AssignInput) => ({
    labourer_id: r.labourerId,
    description: r.description.trim(),
    quantity: r.quantity,
    rate: r.rate,
    amount: round2(r.quantity * r.rate),
  });
  const changed = rows.filter((r) => {
    const w = r.id ? saved.get(r.id) : undefined;
    return w && (w.labourer_id !== r.labourerId || w.description !== r.description.trim() || Number(w.quantity) !== r.quantity || Number(w.rate) !== r.rate);
  });
  const fresh = rows.filter((r) => !r.id);

  const updates = await Promise.all(
    changed.map((r) => supabase.from("labour_work").update(values(r)).eq("id", r.id!).eq("estimate_id", estimateId))
  );
  const updateError = updates.find((u) => u.error)?.error;
  if (updateError) return { ok: false, error: reason(updateError) };

  const gone = removedIds.filter((id) => saved.has(id));
  if (gone.length) {
    const { error } = await supabase.from("labour_work").delete().eq("estimate_id", estimateId).in("id", gone);
    if (error) return { ok: false, error: reason(error) };
  }

  if (fresh.length) {
    const [fy, actor] = await Promise.all([
      supabase.from("financial_years").select("id").eq("is_active", true).maybeSingle(),
      currentUserEmail(supabase),
    ]);
    const { error } = await supabase.from("labour_work").insert(
      fresh.map((r) => ({
        ...values(r),
        estimate_id: estimateId,
        work_item: r.workItem,
        work_date: todayIST(),
        financial_year_id: fy.data?.id ?? null,
        site_location: e.site_name,
        // Labour on a Detail Sheet belongs to the same project as the sheet.
        project_id: e.client_work?.project_id ?? null,
        client_name: e.clients?.name ?? null,
        ...(actor ? { created_by: actor } : {}),
      }))
    );
    if (error) return { ok: false, error: reason(error) };
  }
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Labour work saved in each labourer's ledger." };
}

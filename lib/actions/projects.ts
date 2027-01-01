"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { projectMoney, type ProjectMoney } from "@/lib/project-money";
import { projectDates, type DatePayment, type DateWork } from "@/lib/project-dates";
import { hasEnded } from "@/lib/project-status";
import { one, readAll, removeRow } from "@/lib/supabase-rows";
import { todayIST } from "@/lib/today";
import type { Project } from "@/lib/types";

export async function listProjects(): Promise<
  (Project & { client_name: string | null })[]
> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .select("*, clients(name)")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((p) => ({
    ...p,
    client_name: (p as unknown as { clients: { name: string } | null }).clients?.name ?? null,
  }));
}

export async function getProject(id: string) {
  const supabase = await createClient();
  return one(await supabase
    .from("projects")
    .select("*, clients(id, name)")
    .eq("id", id)
    .single());
}

export async function listClientsForSelect() {
  const supabase = await createClient();
  const { data } = await supabase.from("clients").select("id, name").order("name");
  return data ?? [];
}

/** Projects with their client's address and the dates worked out from the ledger, for the project lists. */
export async function listProjectRows(clientId?: string) {
  const supabase = await createClient();
  const read = <T,>(table: string, columns: string) =>
    readAll<T>((a, b) => {
      const q = supabase.from(table).select(columns);
      return (clientId ? q.eq("client_id", clientId) : q).order("id").range(a, b);
    });
  const [projects, work, payments, estimates, bills] = await Promise.all([
    read<Project & { clients: { name: string; address: string | null } | null }>("projects", "*, clients(name, address)"),
    read<DateWork>("client_work", "*"),
    read<DatePayment>("client_payments", "*"),
    read<{ id: string; client_work_id: string | null; confirmed_at: string | null; site_name: string | null }>("estimates", "id, client_work_id, confirmed_at, site_name"),
    read<{ estimate_id: string | null; doc_date: string }>("gst_invoices", "id, estimate_id, doc_date"),
  ]);
  const dates = projectDates(projects, work, payments, estimates, bills);
  return projects
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(({ clients, ...p }) => ({
      ...p,
      client_name: clients?.name ?? null,
      ...dates[p.id],
      // A site is at the client's address; until that is saved, whatever was already written for the project or its estimate.
      address: clients?.address || p.site_address || dates[p.id].site || null,
    }));
}

/** One project with the same details, or null when it does not exist. */
export async function getProjectRow(id: string) {
  const project = await getProject(id);
  if (!project) return null;
  return (await listProjectRows(project.client_id ?? undefined)).find((p) => p.id === id) ?? null;
}

/** A date column is not there yet (migration 0025 or 0026 pending). */
const noDateColumn = (error: { code?: string } | null) => ["42703", "PGRST204"].includes(error?.code ?? "");
const DATES_SETUP =
  "To save project dates, open the Supabase SQL editor, run supabase/migrations/0026_paid_discounts_and_project_start.sql, then try again.";
/**
 * Start and billed date from the form. A date left as it was shown is not written, so it keeps following the entries
 * and bills. A project marked completed without a billed date gets today's.
 */
function projectDatesFrom(formData: FormData, status: string): { dates: { started_on?: string | null; ended_on?: string | null } } | { error: string } {
  const get = (k: string) => String(formData.get(k) ?? "");
  const start = get("started_on");
  const billed = get("ended_on") || (hasEnded(status) ? todayIST() : "");
  const dates = {
    ...(start !== get("started_was") ? { started_on: start || null } : {}),
    ...(billed !== get("ended_was") ? { ended_on: billed || null } : {}),
  };
  if (Object.keys(dates).length && start && billed && billed < start) return { error: "The billed date cannot be before the start date." };
  return { dates };
}

export async function createProject(formData: FormData): Promise<{ error?: string } | void> {
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Enter a project name." };
  const client_id = String(formData.get("client_id") ?? "") || null;
  const status = String(formData.get("status") ?? "ongoing");

  const supabase = await createClient();
  const fy = await supabase.from("financial_years").select("id").eq("is_active", true).maybeSingle();
  const checked = projectDatesFrom(formData, status);
  if ("error" in checked) return checked;
  const { error } = await supabase.from("projects").insert({
    name,
    client_id,
    status,
    financial_year_id: fy.data?.id ?? null,
    ...checked.dates,
  });
  if (error) return { error: noDateColumn(error) ? DATES_SETUP : "Could not add the project. Please try again." };
  revalidatePath("/admin", "layout");
}

/** What every project billed, received and spent, by project id. Pass ids to read only those. */
export async function getProjectMoney(ids?: string[]): Promise<Record<string, ProjectMoney>> {
  if (ids && !ids.length) return {};
  const supabase = await createClient();
  // In pages: Supabase returns at most 1000 rows per request.
  const all = async (table: string, dateCol: string, extra = "") => {
    const out: Record<string, unknown>[] = [];
    for (let from = 0; ; from += 1000) {
      let q = supabase.from(table).select(`id, project_id, amount, date:${dateCol}${extra}`).not("project_id", "is", null);
      if (ids) q = q.in("project_id", ids);
      const { data, error } = await q.order("id").range(from, from + 999);
      if (error) {
        // Expenses have no project until migration 0024 is run.
        if (table === "expenses") return [];
        throw error;
      }
      out.push(...(data as unknown as Record<string, unknown>[]));
      if (data.length < 1000) return out;
    }
  };
  const [work, payments, labour, bills, expenses] = await Promise.all([
    all("client_work", "work_date"),
    all("client_payments", "payment_date", ", discount_amount, is_refund"),
    all("labour_work", "work_date"),
    all("vendor_bills", "bill_date"),
    all("expenses", "expense_date"),
  ]);
  return projectMoney({ work, payments, labour, bills, expenses } as unknown as Parameters<typeof projectMoney>[0]);
}

const LINK_TABLES = { work: "client_work", payment: "client_payments", labour: "labour_work", bill: "vendor_bills", expense: "expenses" } as const;
export type LinkKind = keyof typeof LINK_TABLES;
export type LooseEntry = { kind: LinkKind; id: string; date: string; name: string; details: string; amount: number };

/** Newest entries that are in no project yet, to add to this one: its client's own, and labour, bills and expenses. */
export async function listLooseEntries(projectId: string): Promise<LooseEntry[]> {
  const supabase = await createClient();
  const { data: project, error } = await supabase.from("projects").select("client_id").eq("id", projectId).single();
  if (error) throw error;
  const clientId = project.client_id as string | null;
  const loose = (table: string, columns: string, dateCol: string) =>
    supabase.from(table).select(columns).is("project_id", null).order(dateCol, { ascending: false }).limit(100);
  const none = Promise.resolve({ data: [], error: null });
  const [work, payments, labour, bills, expenses] = await Promise.all([
    clientId ? loose("client_work", "id, work_date, description, bill_no, amount, client_id", "work_date").eq("client_id", clientId) : none,
    clientId ? loose("client_payments", "id, payment_date, note, amount, discount_amount, is_refund", "payment_date").eq("client_id", clientId) : none,
    loose("labour_work", "id, work_date, description, amount, client_name, site_location, labourers(name)", "work_date"),
    loose("vendor_bills", "id, bill_date, description, bill_no, amount, vendors(name)", "bill_date"),
    loose("expenses", "id, expense_date, category, note, amount", "expense_date"),
  ]);
  const failed = work.error ?? payments.error ?? labour.error ?? bills.error;
  if (failed) throw failed;
  // One row shape for all five tables; each only fills its own columns.
  type R = {
    id: string; amount: number; description?: string; note?: string | null; bill_no?: string | null; category?: string;
    work_date: string; payment_date: string; bill_date: string; expense_date: string;
    discount_amount?: number; is_refund?: boolean; client_name?: string | null; site_location?: string | null;
    labourers?: { name: string } | null; vendors?: { name: string } | null;
  };
  const rows = (res: { data: unknown }) => (res.data ?? []) as R[];
  const text = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" · ");
  return [
    ...rows(work).map((r): LooseEntry => ({ kind: "work", id: r.id, date: r.work_date, name: "Work billed", details: text(r.bill_no, r.description), amount: Number(r.amount) })),
    ...rows(payments).map((r): LooseEntry => {
      const onlyDiscount = !Number(r.amount);
      return {
        kind: "payment", id: r.id, date: r.payment_date,
        name: r.is_refund ? "Refund given" : onlyDiscount ? "Discount given" : "Payment received",
        details: r.note ?? "", amount: Number(onlyDiscount ? r.discount_amount : r.amount),
      };
    }),
    ...rows(labour).map((r): LooseEntry => ({ kind: "labour", id: r.id, date: r.work_date, name: r.labourers?.name ?? "Labour", details: text(r.client_name, r.site_location, r.description), amount: Number(r.amount) })),
    ...rows(bills).map((r): LooseEntry => ({ kind: "bill", id: r.id, date: r.bill_date, name: r.vendors?.name ?? "Vendor", details: text(r.bill_no, r.description), amount: Number(r.amount) })),
    ...rows(expenses).map((r): LooseEntry => ({ kind: "expense", id: r.id, date: r.expense_date, name: r.category ?? "Expense", details: r.note ?? "", amount: Number(r.amount) })),
  ];
}

/** Puts the chosen entries in a project. Entries that joined another project meanwhile are left alone. */
export async function addEntriesToProject(projectId: string, picked: { kind: LinkKind; id: string }[]): Promise<{ error?: string }> {
  const supabase = await createClient();
  const results = await Promise.all(
    (Object.keys(LINK_TABLES) as LinkKind[]).map((kind) => {
      const ids = picked.filter((p) => p.kind === kind).map((p) => p.id);
      return ids.length ? supabase.from(LINK_TABLES[kind]).update({ project_id: projectId }).in("id", ids).is("project_id", null) : { error: null };
    })
  );
  revalidatePath("/admin", "layout");
  return results.some((r) => r.error) ? { error: "Some entries could not be added. Please check the list and try again." } : {};
}

/** Adds a project from a dropdown's "+ Add new" and returns it, ready to be selected. */
export async function quickAddProject(name: string, clientId?: string): Promise<{ id: string } | { error: string }> {
  const n = name.trim();
  if (!n) return { error: "Enter a name first." };
  const supabase = await createClient();
  const fy = await supabase.from("financial_years").select("id").eq("is_active", true).maybeSingle();
  const { data, error } = await supabase
    .from("projects")
    .insert({ name: n, client_id: clientId || null, status: "ongoing", financial_year_id: fy.data?.id ?? null })
    .select("id")
    .single();
  if (error || !data) return { error: "Could not add the project." };
  revalidatePath("/admin", "layout");
  return { id: data.id };
}

export async function updateProject(id: string, formData: FormData): Promise<{ error?: string } | void> {
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Enter a project name." };
  const client_id = String(formData.get("client_id") ?? "") || null;
  const status = String(formData.get("status") ?? "ongoing");

  const supabase = await createClient();
  const checked = projectDatesFrom(formData, status);
  if ("error" in checked) return checked;
  const row = { name, client_id, status };
  const { error } = await supabase.from("projects").update({ ...row, ...checked.dates }).eq("id", id);
  if (error && noDateColumn(error)) return { error: DATES_SETUP };
  if (error) return { error: "Could not save the project. Please try again." };
  revalidatePath("/admin", "layout");
}

export async function deleteProject(id: string) {
  const supabase = await createClient();
  await removeRow(supabase, "projects", id);
  revalidatePath("/admin", "layout");
  redirect("/admin/projects");
}

"use server";

import { todayIST } from "@/lib/today";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { hasRecentDuplicate, duplicateWarning } from "@/lib/actions/duplicate-check";
import { currentUserEmail, insertWithActor, updateSafely } from "@/lib/actions/audit-helper";
import { applyOpeningBalance } from "@/lib/actions/import";
import { isAfterCurrentMonth, FUTURE_MONTH_WARNING } from "@/lib/date-limits";
import { KEEP_LINK } from "@/lib/pay-against";
import { DISCOUNT_LIMIT, paymentDiscount } from "@/lib/payment-discount";
import { deleteSheetLabour } from "@/lib/sheet-labour";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Client, ClientBalance, ClientWork, ClientPayment } from "@/lib/types";

/** Trimmed, upper-cased GSTIN; null when blank; false when malformed (must be 15 letters/digits). */
function normaliseGstin(raw: FormDataEntryValue | null): string | null | false {
  const v = String(raw ?? "").trim().toUpperCase();
  if (!v) return null;
  return /^[0-9A-Z]{15}$/.test(v) ? v : false;
}

/** Whether payments can be linked to estimates yet (migration 0017). */
async function estimateLinksReady(supabase: SupabaseClient) {
  const { error } = await supabase.from("client_payments").select("estimate_id").limit(1);
  return !error;
}

/**
 * Columns for the form's "Against" choice (see lib/pay-against.ts). A payment against a bill also remembers the
 * estimate the bill came from. Nothing is returned when the form has no such choice, so a saved link stays.
 */
async function againstFields(supabase: SupabaseClient, clientId: string, formData: FormData): Promise<Record<string, string | null>> {
  const raw = formData.get("against");
  if (raw === null || raw === KEEP_LINK) return {};
  const [kind, id] = String(raw).split(":");
  const ready = await estimateLinksReady(supabase);
  if (!id) return { client_work_id: null, ...(ready ? { estimate_id: null } : {}) };
  if (kind === "e") {
    const { data } = await supabase.from("estimates").select("id").eq("id", id).eq("client_id", clientId).maybeSingle();
    if (!ready || !data) throw new Error("This estimate cannot be linked.");
    return { client_work_id: null, estimate_id: id };
  }
  const { data: work } = await supabase.from("client_work").select("id").eq("id", id).eq("client_id", clientId).maybeSingle();
  if (!work) throw new Error("This bill cannot be linked.");
  if (!ready) return { client_work_id: id };
  const { data: est } = await supabase.from("estimates").select("id").eq("client_work_id", id).limit(1).maybeSingle();
  return { client_work_id: id, estimate_id: est?.id ?? null };
}

export type ClientWithTotals = Client & { balance: number; totalWork: number; totalPaid: number; totalDiscount: number };

export async function listClients(): Promise<ClientWithTotals[]> {
  const supabase = await createClient();
  const [{ data: clients }, { data: balances }] = await Promise.all([
    supabase.from("clients").select("*").order("name"),
    supabase.from("client_balances").select("*"),
  ]);

  const balanceMap = new Map<string, ClientBalance>(
    (balances ?? []).map((b: ClientBalance) => [b.client_id, b])
  );

  return (clients ?? []).map((c) => {
    const b = balanceMap.get(c.id);
    return { ...c, balance: b?.balance ?? 0, totalWork: b?.total_work ?? 0, totalPaid: b?.total_paid ?? 0, totalDiscount: b?.total_discount ?? 0 };
  });
}

export async function getClient(id: string) {
  const supabase = await createClient();
  const [{ data: client }, { data: balance }, { data: work }, { data: payments }, { data: projects }, linksReady] =
    await Promise.all([
      supabase.from("clients").select("*").eq("id", id).single(),
      supabase.from("client_balances").select("*").eq("client_id", id).maybeSingle(),
      supabase
        .from("client_work")
        .select("*")
        .eq("client_id", id)
        .order("work_date", { ascending: false }),
      supabase
        .from("client_payments")
        .select("*")
        .eq("client_id", id)
        .order("payment_date", { ascending: false }),
      supabase.from("projects").select("id, name").eq("client_id", id),
      estimateLinksReady(supabase),
    ]);

  return {
    client: client as Client,
    balance: (balance as ClientBalance | null) ?? {
      client_id: id,
      name: client?.name ?? "",
      total_work: 0,
      total_paid: 0,
      total_discount: 0,
      balance: 0,
    },
    work: (work ?? []) as ClientWork[],
    payments: (payments ?? []) as ClientPayment[],
    projects: projects ?? [],
    linksReady,
  };
}

export async function createClientRecord(formData: FormData): Promise<{ id?: string; error?: string }> {
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return {};
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const address = String(formData.get("address") ?? "").trim() || null;
  const opening_balance = Number(formData.get("opening_balance") ?? 0) || 0;
  const gstin = normaliseGstin(formData.get("gstin"));
  const work_status = String(formData.get("work_status") ?? "").trim() || null;
  if (gstin === false) return { error: "GSTIN must contain exactly 15 letters/numbers." };

  const supabase = await createClient();
  let { data, error } = await supabase
    .from("clients")
    .insert({ name, phone, address, gstin, work_status })
    .select("id")
    .single();
  if (error || !data) {
    // gstin/work_status columns missing (migration 0007 pending) - save the base row.
    ({ data, error } = await supabase.from("clients").insert({ name, phone, address }).select("id").single());
  }
  if (error || !data) return { error: "Could not save the client. Please try again." };

  if (opening_balance) {
    const [fy, actorEmail] = await Promise.all([
      supabase.from("financial_years").select("id").eq("is_active", true).maybeSingle(),
      currentUserEmail(supabase),
    ]);
    await applyOpeningBalance(supabase, "clients", data.id, opening_balance, fy.data?.id ?? null, actorEmail);
  }

  revalidatePath("/admin/clients");
  revalidatePath("/admin");
  return { id: data.id };
}

export async function updateClientRecord(id: string, formData: FormData): Promise<{ error?: string } | void> {
  const name = String(formData.get("name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const address = String(formData.get("address") ?? "").trim() || null;
  const notes = String(formData.get("notes") ?? "").trim() || null;
  const gstin = normaliseGstin(formData.get("gstin"));
  const work_status = String(formData.get("work_status") ?? "").trim() || null;
  if (!name) return { error: "Client name is required." };
  if (gstin === false) return { error: "GSTIN must contain exactly 15 letters/numbers." };

  const supabase = await createClient();
  await updateSafely(supabase, "clients", id, { name, phone, address, notes }, { gstin, work_status });
  // The name shows on every screen (quotations, estimates, invoices, reports), so all of them reload.
  revalidatePath("/admin", "layout");
}

export async function deleteClientRecord(id: string) {
  const supabase = await createClient();
  // Ask for the deleted row back: a delete blocked by the database (permissions, a linked record) returns no
  // row, and the client must not look deleted when it is still in every client dropdown.
  const { data, error } = await supabase.from("clients").delete().eq("id", id).select("id");
  if (error || !data?.length) throw new Error(error?.message || "The client could not be deleted.");
  // Every screen that lists clients (quotations, estimates, invoices, quick add …) reloads its list.
  revalidatePath("/admin", "layout");
  redirect("/admin/clients");
}

export async function addClientWork(
  clientId: string,
  formData: FormData
): Promise<{ warning?: string; id?: string } | void> {
  const description = String(formData.get("description") ?? "").trim();
  const amount = Number(formData.get("amount") ?? 0);
  const work_date = String(formData.get("work_date") ?? "") || todayIST();
  const project_id = String(formData.get("project_id") ?? "") || null;
  const bill_no = String(formData.get("bill_no") ?? "").trim() || null;
  const confirmed = formData.get("confirm") === "1";
  if (!description || !amount) return;
  if (isAfterCurrentMonth(work_date)) return { warning: FUTURE_MONTH_WARNING };

  const supabase = await createClient();

  if (!confirmed) {
    const isDuplicate = await hasRecentDuplicate(
      supabase,
      "client_work",
      "client_id",
      clientId,
      amount,
      "work_date",
      work_date
    );
    if (isDuplicate) return { warning: duplicateWarning(amount, work_date) };
  }

  const [fy, actorEmail] = await Promise.all([
    supabase.from("financial_years").select("id").eq("is_active", true).maybeSingle(),
    currentUserEmail(supabase),
  ]);
  const { data } = await insertWithActor(
    supabase,
    "client_work",
    {
      client_id: clientId,
      project_id,
      description,
      amount,
      work_date,
      financial_year_id: fy.data?.id ?? null,
    },
    actorEmail,
    { bill_no }
  );
  revalidatePath(`/admin/clients/${clientId}`);
  revalidatePath("/admin");
  return { id: data?.[0]?.id };
}

export async function updateClientWork(id: string, clientId: string, formData: FormData) {
  const description = String(formData.get("description") ?? "").trim();
  const amount = Number(formData.get("amount") ?? 0);
  const work_date = String(formData.get("work_date") ?? "") || todayIST();
  const project_id = String(formData.get("project_id") ?? "") || null;
  const bill_no = String(formData.get("bill_no") ?? "").trim() || null;
  if (!description || !amount) return;

  const supabase = await createClient();
  await updateSafely(
    supabase,
    "client_work",
    id,
    { description, amount, work_date, project_id },
    { bill_no }
  );
  revalidatePath(`/admin/clients/${clientId}`);
  revalidatePath("/admin");
}

export async function updateClientPayment(id: string, clientId: string, formData: FormData) {
  const amount = Number(formData.get("amount") ?? 0);
  const payment_date =
    String(formData.get("payment_date") ?? "") || todayIST();
  const note = String(formData.get("note") ?? "").trim() || null;
  const payment_mode = String(formData.get("payment_mode") ?? "").trim() || null;
  const project_id = String(formData.get("project_id") ?? "") || null;
  if (!amount) return;

  const supabase = await createClient();
  const [{ data: previous, error: previousError }, { data: balance, error: balanceError }] = await Promise.all([
    supabase.from("client_payments").select("amount, discount_amount, is_refund").eq("id", id).eq("client_id", clientId).single(),
    supabase.from("client_balances").select("balance").eq("client_id", clientId).single(),
  ]);
  if (previousError) throw previousError;
  if (balanceError) throw balanceError;
  const dueBeforePayment = Number(balance.balance) +
    (previous.is_refund ? -Number(previous.amount) : Number(previous.amount)) +
    Number(previous.discount_amount ?? 0);
  const oldDiscount = Number(previous.discount_amount ?? 0);
  // Changing only the note, date or mode keeps the discount: the balance may have moved on since this payment.
  const keepDiscount = amount === Number(previous.amount) && oldDiscount < DISCOUNT_LIMIT;
  const discount_amount = previous.is_refund ? 0 : keepDiscount ? oldDiscount : paymentDiscount(dueBeforePayment, amount);
  const against = await againstFields(supabase, clientId, formData);
  await updateSafely(
    supabase,
    "client_payments",
    id,
    { amount, discount_amount, payment_date, note, project_id },
    { payment_mode, ...against }
  );
  revalidatePath("/admin/estimates");
  revalidatePath("/admin/invoices");
  revalidatePath(`/admin/clients/${clientId}`);
  revalidatePath("/admin");
}

export async function addClientPayment(
  clientId: string,
  formData: FormData
): Promise<{ warning?: string; id?: string; discountAmount?: number } | void> {
  const amount = Number(formData.get("amount") ?? 0);
  const payment_date =
    String(formData.get("payment_date") ?? "") || todayIST();
  const note = String(formData.get("note") ?? "").trim() || null;
  const payment_mode = String(formData.get("payment_mode") ?? "").trim() || null;
  const project_id = String(formData.get("project_id") ?? "") || null;
  const is_refund = formData.get("is_refund") === "1";
  const confirmed = formData.get("confirm") === "1";
  if (!amount) return;
  if (isAfterCurrentMonth(payment_date)) return { warning: FUTURE_MONTH_WARNING };

  const supabase = await createClient();

  if (!confirmed) {
    const isDuplicate = await hasRecentDuplicate(
      supabase,
      "client_payments",
      "client_id",
      clientId,
      amount,
      "payment_date",
      payment_date
    );
    if (isDuplicate) return { warning: duplicateWarning(amount, payment_date) };
  }

  const [fy, actorEmail, against, balance] = await Promise.all([
    supabase.from("financial_years").select("id").eq("is_active", true).maybeSingle(),
    currentUserEmail(supabase),
    againstFields(supabase, clientId, formData),
    supabase.from("client_balances").select("balance").eq("client_id", clientId).single(),
  ]);
  if (balance.error) throw balance.error;
  const discount_amount = is_refund ? 0 : paymentDiscount(Number(balance.data.balance), amount);
  const { data, error } = await supabase
    .from("client_payments")
    .insert({
      client_id: clientId,
      project_id,
      amount,
      discount_amount,
      payment_date,
      note,
      financial_year_id: fy.data?.id ?? null,
      ...(actorEmail ? { created_by: actorEmail } : {}),
      payment_mode,
      ...(is_refund ? { is_refund: true } : {}),
      ...against,
    })
    .select("id")
    .single();
  if (error) {
    if (error.message.includes("discount_amount")) {
      throw new Error("Run supabase/migrations/0019_client_payment_discounts.sql in the Supabase SQL editor before recording client payments.");
    }
    throw error;
  }
  revalidatePath("/admin/estimates");
  revalidatePath("/admin/invoices");
  revalidatePath(`/admin/clients/${clientId}`);
  revalidatePath("/admin");
  return { id: data.id, discountAmount: discount_amount };
}

export async function deleteClientWork(id: string) {
  const supabase = await createClient();
  // If this was an Estimate's Detail Sheet due, the labour work assigned from that sheet goes with it, and the
  // estimate is put back to unconfirmed so it can be converted again (skipped if there is no estimates table yet).
  const { data: sheets, error: readError } = await supabase.from("estimates").select("id").eq("client_work_id", id);
  if (readError && !["42P01", "42703", "PGRST204", "PGRST205"].includes(readError.code)) throw readError;
  const ids = ((sheets ?? []) as { id: string }[]).map((e) => e.id);
  if (ids.length) {
    await deleteSheetLabour(supabase, ids);
    const { error } = await supabase.from("estimates").update({ confirmed_at: null, client_work_id: null }).in("id", ids);
    if (error) throw error;
  }
  const { error } = await supabase.from("client_work").delete().eq("id", id);
  if (error) throw error;
  // The labour ledgers, balances and dashboard change too.
  revalidatePath("/admin", "layout");
}

export async function deleteClientPayment(id: string, clientId: string) {
  const supabase = await createClient();
  await supabase.from("client_payments").delete().eq("id", id);
  revalidatePath("/admin/estimates");
  revalidatePath("/admin/invoices");
  revalidatePath(`/admin/clients/${clientId}`);
  revalidatePath("/admin");
}

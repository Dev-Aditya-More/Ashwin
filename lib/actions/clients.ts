"use server";

import { todayIST } from "@/lib/today";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { hasRecentDuplicate, duplicateWarning } from "@/lib/actions/duplicate-check";
import { currentUserEmail, insertWithActor, updateSafely } from "@/lib/actions/audit-helper";
import { applyOpeningBalance } from "@/lib/actions/import";
import { isAfterCurrentMonth, FUTURE_MONTH_WARNING } from "@/lib/date-limits";
import { formatMoney } from "@/lib/format";
import { KEEP_LINK } from "@/lib/pay-against";
import { DISCOUNT_LIMIT, chosenDiscount, paymentDiscount } from "@/lib/payment-discount";
import { must, one, readAll, removeRow } from "@/lib/supabase-rows";
import { deleteSheetLabour } from "@/lib/sheet-labour";
import { removeSheetProject } from "@/lib/sheet-project";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Client, ClientBalance, ClientWork, ClientPayment } from "@/lib/types";

/** Trimmed, upper-cased GSTIN; null when blank; false when malformed (must be 15 letters/digits). */
function normaliseGstin(raw: FormDataEntryValue | null): string | null | false {
  const v = String(raw ?? "").trim().toUpperCase();
  if (!v) return null;
  return /^[0-9A-Z]{15}$/.test(v) ? v : false;
}

const NO_AMOUNT = "Enter the details and an amount greater than zero.";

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
  const [clients, balances] = await Promise.all([
    readAll<Client>((a, b) => supabase.from("clients").select("*").order("name").order("id").range(a, b)),
    readAll<ClientBalance>((a, b) => supabase.from("client_balances").select("*").order("client_id").range(a, b)),
  ]);

  const balanceMap = new Map<string, ClientBalance>(
    balances.map((b) => [b.client_id, b])
  );

  return clients.map((c) => {
    const b = balanceMap.get(c.id);
    return { ...c, balance: b?.balance ?? 0, totalWork: b?.total_work ?? 0, totalPaid: b?.total_paid ?? 0, totalDiscount: b?.total_discount ?? 0 };
  });
}

export async function getClient(id: string) {
  const supabase = await createClient();
  const [clientRes, balanceRes, workRes, paymentsRes, projectsRes, billsRes, linksReady] =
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
      supabase.from("projects").select("*").eq("client_id", id).order("created_at", { ascending: false }),
      supabase.from("gst_invoices").select("no, estimate_no").eq("client_id", id),
      estimateLinksReady(supabase),
    ]);
  const client = one(clientRes);
  const balance = one(balanceRes);
  const work = client ? must(workRes) : [];
  const payments = client ? must(paymentsRes) : [];
  const projects = client ? must(projectsRes) : [];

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
    /** The bill made from each estimate. Only names entries on the ledger, so a failure here changes no amount. */
    billNos: (billsRes.data ?? []) as { no: string; estimate_no: string | null }[],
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
): Promise<{ warning?: string; error?: string; id?: string } | void> {
  const description = String(formData.get("description") ?? "").trim();
  const amount = Number(formData.get("amount") ?? 0);
  const work_date = String(formData.get("work_date") ?? "") || todayIST();
  const project_id = String(formData.get("project_id") ?? "") || null;
  const bill_no = String(formData.get("bill_no") ?? "").trim() || null;
  const confirmed = formData.get("confirm") === "1";
  if (!description || !(amount > 0)) return { error: NO_AMOUNT };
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
  if (!description || !(amount > 0)) return { error: NO_AMOUNT };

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

export async function updateClientPayment(id: string, clientId: string, formData: FormData): Promise<{ error?: string } | void> {
  const amount = Number(formData.get("amount") ?? 0);
  const payment_date =
    String(formData.get("payment_date") ?? "") || todayIST();
  const note = String(formData.get("note") ?? "").trim() || null;
  const payment_mode = String(formData.get("payment_mode") ?? "").trim() || null;
  const project_id = String(formData.get("project_id") ?? "") || null;
  if (!(amount > 0)) return { error: NO_AMOUNT };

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
  let discount_amount = previous.is_refund ? 0 : keepDiscount ? oldDiscount : paymentDiscount(dueBeforePayment, amount);
  // A discount changed by hand wins over the automatic one.
  const typed = formData.get("discount");
  if (typed !== null && !previous.is_refund) {
    const wanted = money2(typed);
    if (wanted !== oldDiscount) {
      const bad = discountError(wanted, dueBeforePayment - amount);
      if (bad) return { error: bad };
      discount_amount = wanted;
    }
  }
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
): Promise<{ warning?: string; error?: string; id?: string; discountAmount?: number } | void> {
  const amount = Number(formData.get("amount") ?? 0);
  const payment_date =
    String(formData.get("payment_date") ?? "") || todayIST();
  const note = String(formData.get("note") ?? "").trim() || null;
  const payment_mode = String(formData.get("payment_mode") ?? "").trim() || null;
  const project_id = String(formData.get("project_id") ?? "") || null;
  const is_refund = formData.get("is_refund") === "1";
  const confirmed = formData.get("confirm") === "1";
  if (!(amount > 0)) return { error: NO_AMOUNT };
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
  const due = Number(balance.data.balance);
  const typed = String(formData.get("discount") ?? "").trim();
  if (typed && !is_refund) {
    const bad = discountError(money2(typed), Math.round((due - amount) * 100) / 100);
    if (bad) return { error: bad };
  }
  const discount_amount = is_refund ? 0 : chosenDiscount(typed, due, amount, true);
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

const money2 = (v: FormDataEntryValue | null) => Math.round((Number(v) || 0) * 100) / 100;

/** A discount can only take off what the client still owes. */
function discountError(discount: number, due: number): string | undefined {
  if (discount < 0) return "Discount cannot be less than zero.";
  if (discount === 0 || discount <= due + 0.005) return undefined;
  return due > 0 ? `Only ${formatMoney(due)} is left to receive, so the discount cannot be more than that.` : "Nothing is left to receive from this client, so no discount can be added.";
}

/**
 * Changes a discount that was saved on its own, without a payment (an entry of amount 0). New discounts are saved
 * with the payment.
 */
export async function updateClientDiscount(id: string, clientId: string, formData: FormData): Promise<{ error?: string } | void> {
  const discount_amount = money2(formData.get("discount"));
  const payment_date = String(formData.get("payment_date") ?? "") || todayIST();
  if (!(discount_amount > 0)) return { error: "Enter a discount greater than zero." };
  if (isAfterCurrentMonth(payment_date)) return { error: FUTURE_MONTH_WARNING };

  const supabase = await createClient();
  const [balance, previous, against] = await Promise.all([
    supabase.from("client_balances").select("balance").eq("client_id", clientId).single(),
    supabase.from("client_payments").select("discount_amount").eq("id", id).eq("client_id", clientId).single(),
    againstFields(supabase, clientId, formData),
  ]);
  if (balance.error) throw balance.error;
  if (previous.error) throw previous.error;
  const bad = discountError(discount_amount, Number(balance.data.balance) + Number(previous.data.discount_amount ?? 0));
  if (bad) return { error: bad };

  const row = {
    discount_amount,
    payment_date,
    note: String(formData.get("note") ?? "").trim() || null,
    project_id: String(formData.get("project_id") ?? "") || null,
    ...against,
  };
  const { error } = await supabase.from("client_payments").update(row).eq("id", id).eq("client_id", clientId).eq("amount", 0);
  if (error) throw error;
  revalidatePath("/admin", "layout");
}

export async function deleteClientWork(id: string) {
  const supabase = await createClient();
  // If this was an Estimate's Detail Sheet due, the labour work assigned from that sheet goes with it, and the
  // estimate is put back to unconfirmed so it can be converted again (skipped if there is no estimates table yet).
  const { data: sheets, error: readError } = await supabase.from("estimates").select("id").eq("client_work_id", id);
  if (readError && !["42P01", "42703", "PGRST204", "PGRST205"].includes(readError.code)) throw readError;
  const ids = ((sheets ?? []) as { id: string }[]).map((e) => e.id);
  const { data: entry, error: entryError } = await supabase.from("client_work").select("project_id, description").eq("id", id).maybeSingle();
  if (entryError) throw entryError;
  if (ids.length) {
    await deleteSheetLabour(supabase, ids);
    const { error } = await supabase.from("estimates").update({ confirmed_at: null, client_work_id: null }).in("id", ids);
    if (error) throw error;
  }
  const { error } = await supabase.from("client_work").delete().eq("id", id);
  if (error) throw error;
  if (entry?.project_id && (ids.length || String(entry.description).startsWith("Estimate / Detail Sheet"))) await removeSheetProject(supabase, entry.project_id);
  // The labour ledgers, balances and dashboard change too.
  revalidatePath("/admin", "layout");
}

export async function deleteClientPayment(id: string, clientId: string) {
  const supabase = await createClient();
  await removeRow(supabase, "client_payments", id);
  revalidatePath("/admin/estimates");
  revalidatePath("/admin/invoices");
  revalidatePath(`/admin/clients/${clientId}`);
  revalidatePath("/admin");
}

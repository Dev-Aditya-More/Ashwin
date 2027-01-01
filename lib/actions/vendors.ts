"use server";

import { todayIST } from "@/lib/today";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { hasRecentDuplicate, duplicateWarning } from "@/lib/actions/duplicate-check";
import { currentUserEmail, insertWithActor, updateSafely } from "@/lib/actions/audit-helper";
import { paidDiscount } from "@/lib/actions/paid-discount";
import { must, one, readAll, removeRow } from "@/lib/supabase-rows";
import { applyOpeningBalance } from "@/lib/actions/import";
import { GSTIN_RE } from "@/lib/doc-calc";
import { isAfterCurrentMonth, FUTURE_MONTH_WARNING } from "@/lib/date-limits";
import { KEEP_LINK } from "@/lib/pay-against";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Vendor, VendorBalance, VendorBill, VendorPayment } from "@/lib/types";

/** Whether payments can be linked to a vendor bill yet (migration 0017). */
async function billLinksReady(supabase: SupabaseClient) {
  const { error } = await supabase.from("vendor_payments").select("vendor_bill_id").limit(1);
  return !error;
}

/** Column for the form's "Against Bill" choice; nothing when the form has no such choice, so a saved link stays. */
async function againstFields(supabase: SupabaseClient, vendorId: string, formData: FormData): Promise<Record<string, string | null>> {
  const raw = formData.get("against");
  if (raw === null || raw === KEEP_LINK) return {};
  const id = String(raw).split(":")[1];
  if (!id) return (await billLinksReady(supabase)) ? { vendor_bill_id: null } : {};
  const { data } = await supabase.from("vendor_bills").select("id").eq("id", id).eq("vendor_id", vendorId).maybeSingle();
  if (!data || !(await billLinksReady(supabase))) throw new Error("This bill cannot be linked.");
  return { vendor_bill_id: id };
}

const NO_AMOUNT = "Enter the details and an amount greater than zero.";

export type VendorWithTotals = Vendor & { balance: number; totalBilled: number; totalPaid: number };

export async function listVendors(): Promise<VendorWithTotals[]> {
  const supabase = await createClient();
  const [vendors, balances] = await Promise.all([
    readAll<Vendor>((a, b) => supabase.from("vendors").select("*").order("name").order("id").range(a, b)),
    readAll<VendorBalance>((a, b) => supabase.from("vendor_balances").select("*").order("vendor_id").range(a, b)),
  ]);

  const balanceMap = new Map<string, VendorBalance>(
    balances.map((b) => [b.vendor_id, b])
  );

  return vendors.map((v) => {
    const b = balanceMap.get(v.id);
    return { ...v, balance: b?.balance ?? 0, totalBilled: b?.total_billed ?? 0, totalPaid: b?.total_paid ?? 0 };
  });
}

export async function getVendor(id: string) {
  const supabase = await createClient();
  const [vendorRes, balanceRes, billsRes, paymentsRes, linksReady] = await Promise.all([
    supabase.from("vendors").select("*").eq("id", id).single(),
    supabase.from("vendor_balances").select("*").eq("vendor_id", id).maybeSingle(),
    supabase.from("vendor_bills").select("*").eq("vendor_id", id).order("bill_date", { ascending: false }),
    supabase
      .from("vendor_payments")
      .select("*")
      .eq("vendor_id", id)
      .order("payment_date", { ascending: false }),
    billLinksReady(supabase),
  ]);
  const vendor = one(vendorRes);
  const balance = one(balanceRes);
  const bills = vendor ? must(billsRes) : [];
  const payments = vendor ? must(paymentsRes) : [];

  return {
    vendor: vendor as Vendor,
    balance: (balance as VendorBalance | null) ?? {
      vendor_id: id,
      name: vendor?.name ?? "",
      total_billed: 0,
      total_paid: 0,
      total_discount: 0,
      balance: 0,
    },
    bills: (bills ?? []) as VendorBill[],
    payments: (payments ?? []) as VendorPayment[],
    linksReady,
  };
}

export async function createVendorRecord(formData: FormData): Promise<{ id?: string; error?: string }> {
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Name is required." };
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const category = String(formData.get("category") ?? "").trim() || null;
  const opening_balance = Number(formData.get("opening_balance") ?? 0) || 0;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vendors")
    .insert({ name, phone, category })
    .select("id")
    .single();
  if (error || !data) return { error: "Could not save. Please try again." };

  if (opening_balance) {
    const [fy, actorEmail] = await Promise.all([
      supabase.from("financial_years").select("id").eq("is_active", true).maybeSingle(),
      currentUserEmail(supabase),
    ]);
    await applyOpeningBalance(supabase, "vendors", data.id, opening_balance, fy.data?.id ?? null, actorEmail);
  }

  revalidatePath("/admin/vendors");
  revalidatePath("/admin");
  return { id: data.id };
}

export async function updateVendorRecord(id: string, formData: FormData): Promise<{ error?: string } | void> {
  const name = String(formData.get("name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const category = String(formData.get("category") ?? "").trim() || null;
  const notes = String(formData.get("notes") ?? "").trim() || null;

  const supabase = await createClient();
  if (!name) return { error: "Name is required." };
  const { error } = await supabase.from("vendors").update({ name, phone, category, notes }).eq("id", id);
  if (error) throw error;
  revalidatePath("/admin", "layout");
}

export async function deleteVendorRecord(id: string) {
  const supabase = await createClient();
  await removeRow(supabase, "vendors", id);
  revalidatePath("/admin/vendors");
  redirect("/admin/vendors");
}

/** Supplier GST details from the bill form. GSTIN must be 15 letters/numbers, else it is dropped. */
function gstFields(formData: FormData) {
  const gstin = String(formData.get("vendor_gstin") ?? "").trim().toUpperCase();
  const money = (k: string) => {
    const raw = String(formData.get(k) ?? "").trim();
    const n = Number(raw);
    return raw && Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
  };
  return {
    vendor_gstin: GSTIN_RE.test(gstin) ? gstin : null,
    taxable_amount: money("taxable_amount"),
    gst_amount: money("gst_amount"),
  };
}

export async function addVendorBill(
  vendorId: string,
  formData: FormData
): Promise<{ warning?: string; error?: string; id?: string } | void> {
  const description = String(formData.get("description") ?? "").trim() || "Bill";
  const amount = Number(formData.get("amount") ?? 0);
  const bill_date = String(formData.get("bill_date") ?? "") || todayIST();
  const bill_no = String(formData.get("bill_no") ?? "").trim() || null;
  const project_id = String(formData.get("project_id") ?? "") || null;
  if (!(amount > 0)) return { error: NO_AMOUNT };
  const confirmed = formData.get("confirm") === "1";
  if (isAfterCurrentMonth(bill_date)) return { warning: FUTURE_MONTH_WARNING };

  const supabase = await createClient();

  if (!confirmed) {
    const isDuplicate = await hasRecentDuplicate(
      supabase,
      "vendor_bills",
      "vendor_id",
      vendorId,
      amount,
      "bill_date",
      bill_date
    );
    if (isDuplicate) return { warning: duplicateWarning(amount, bill_date) };
  }

  const [fy, actorEmail] = await Promise.all([
    supabase.from("financial_years").select("id").eq("is_active", true).maybeSingle(),
    currentUserEmail(supabase),
  ]);
  const { data } = await insertWithActor(
    supabase,
    "vendor_bills",
    {
      vendor_id: vendorId,
      project_id,
      description,
      amount,
      bill_date,
      financial_year_id: fy.data?.id ?? null,
    },
    actorEmail,
    { bill_no, ...gstFields(formData) }
  );
  revalidatePath(`/admin/vendors/${vendorId}`);
  revalidatePath("/admin");
  return { id: data?.[0]?.id };
}

export async function updateVendorBill(id: string, vendorId: string, formData: FormData) {
  const description = String(formData.get("description") ?? "").trim() || "Bill";
  const amount = Number(formData.get("amount") ?? 0);
  const bill_date = String(formData.get("bill_date") ?? "") || todayIST();
  const bill_no = String(formData.get("bill_no") ?? "").trim() || null;
  const project_id = String(formData.get("project_id") ?? "") || null;
  if (!(amount > 0)) return { error: NO_AMOUNT };

  const supabase = await createClient();
  await updateSafely(
    supabase,
    "vendor_bills",
    id,
    { description, amount, bill_date, project_id },
    { bill_no, ...gstFields(formData) }
  );
  revalidatePath(`/admin/vendors/${vendorId}`);
  revalidatePath("/admin");
}

export async function updateVendorPayment(id: string, vendorId: string, formData: FormData): Promise<{ error?: string } | void> {
  const amount = Number(formData.get("amount") ?? 0);
  const payment_date =
    String(formData.get("payment_date") ?? "") || todayIST();
  const note = String(formData.get("note") ?? "").trim() || null;
  const payment_mode = String(formData.get("payment_mode") ?? "").trim() || null;
  if (!(amount > 0)) return { error: NO_AMOUNT };

  const supabase = await createClient();
  const discount = await paidDiscount(supabase, "vendor", vendorId, formData, amount, id);
  if ("error" in discount) return discount;
  const against = await againstFields(supabase, vendorId, formData);
  await updateSafely(
    supabase,
    "vendor_payments",
    id,
    { amount, payment_date, note, ...discount.fields },
    { payment_mode, ...against }
  );
  revalidatePath(`/admin/vendors/${vendorId}`);
  revalidatePath("/admin");
}

export async function addVendorPayment(
  vendorId: string,
  formData: FormData
): Promise<{ warning?: string; error?: string; id?: string } | void> {
  const amount = Number(formData.get("amount") ?? 0);
  const payment_date =
    String(formData.get("payment_date") ?? "") || todayIST();
  const note = String(formData.get("note") ?? "").trim() || null;
  const payment_mode = String(formData.get("payment_mode") ?? "").trim() || null;
  const is_refund = formData.get("is_refund") === "1";
  const confirmed = formData.get("confirm") === "1";
  if (!(amount > 0)) return { error: NO_AMOUNT };
  if (isAfterCurrentMonth(payment_date)) return { warning: FUTURE_MONTH_WARNING };

  const supabase = await createClient();
  const discount = await paidDiscount(supabase, "vendor", vendorId, formData, amount);
  if ("error" in discount) return discount;

  if (!confirmed) {
    const isDuplicate = await hasRecentDuplicate(
      supabase,
      "vendor_payments",
      "vendor_id",
      vendorId,
      amount,
      "payment_date",
      payment_date
    );
    if (isDuplicate) return { warning: duplicateWarning(amount, payment_date) };
  }

  const [fy, actorEmail, against] = await Promise.all([
    supabase.from("financial_years").select("id").eq("is_active", true).maybeSingle(),
    currentUserEmail(supabase),
    againstFields(supabase, vendorId, formData),
  ]);
  const { data } = await insertWithActor(
    supabase,
    "vendor_payments",
    {
      vendor_id: vendorId,
      amount,
      payment_date,
      note,
      ...discount.fields,
      financial_year_id: fy.data?.id ?? null,
    },
    actorEmail,
    { payment_mode, ...(is_refund ? { is_refund: true } : {}), ...against }
  );
  revalidatePath(`/admin/vendors/${vendorId}`);
  revalidatePath("/admin");
  return { id: data?.[0]?.id };
}

export async function deleteVendorBill(id: string, vendorId: string) {
  const supabase = await createClient();
  await removeRow(supabase, "vendor_bills", id);
  revalidatePath(`/admin/vendors/${vendorId}`);
  revalidatePath("/admin");
}

export async function deleteVendorPayment(id: string, vendorId: string) {
  const supabase = await createClient();
  await removeRow(supabase, "vendor_payments", id);
  revalidatePath(`/admin/vendors/${vendorId}`);
  revalidatePath("/admin");
}

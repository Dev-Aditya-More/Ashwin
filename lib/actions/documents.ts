"use server";

import { projectForSheet } from "@/lib/project-status";
import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { currentUserEmail, insertWithActor } from "@/lib/actions/audit-helper";
import { syncMeasurementLinks } from "@/lib/measure-links";
import { allocatePayments, type AllocPayment, type AllocWork } from "@/lib/pay-allocation";
import { readAll } from "@/lib/supabase-rows";
import { deleteSheetLabour } from "@/lib/sheet-labour";
import {
  calcEstimate,
  isFeeWork,
  mergeSameLines,
  CATALOG_KEYS,
  DEFAULT_QUOTE_TERMS,
  GSTIN_RE,
  type EstimateLineInput,
  type QuoteLine,
} from "@/lib/doc-calc";
import type {
  ActionResult,
  CatalogMap,
  DocClient,
  Estimate,
  EstimateOption,
  GstInvoice,
  Quotation,
  RegisterRow,
} from "@/lib/doc-types";

/** Postgres/PostgREST codes for "table or column does not exist" - i.e. migration 0007 hasn't been run. */
function isMissing(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "42703" ||
    error.code === "PGRST205" ||
    error.code === "PGRST204" ||
    /does not exist|schema cache/i.test(error.message ?? "")
  );
}

const SETUP_MESSAGE =
  "Database setup pending: run supabase/migrations/0007_quotation_estimate_invoice.sql in the Supabase SQL editor.";

const CLIENT_COLS = "id, name, phone, address, gstin";

async function activeFy(supabase: SupabaseClient) {
  const { data } = await supabase
    .from("financial_years")
    .select("id, label, start_date")
    .eq("is_active", true)
    .maybeSingle();
  return data as { id: string; label: string; start_date: string } | null;
}

/** ["2026", "27"] from the active FY label ("FY 2026-27"), falling back to the FY the start date is in. */
function fyParts(label: string | undefined, startDate: string | undefined): [string, string] {
  const m = label?.match(/(\d{4})\s*[-/]\s*(\d{2,4})/);
  if (m) return [m[1], m[2].slice(-2)];
  const d = startDate ? new Date(startDate) : new Date();
  const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return [String(y), String((y + 1) % 100).padStart(2, "0")];
}

type DocKind = "quotation" | "estimate" | "invoice";
const TABLE: Record<DocKind, string> = {
  quotation: "quotations",
  estimate: "estimates",
  invoice: "gst_invoices",
};

/** Next free number: Quotation 2026/27-001, Estimate 2026-27/001, GST invoice AE/2026/27-001, Non-GST bill AGS/2026/27-001. */
export async function getNextDocNo(kind: DocKind | "invoice-nongst" | "invoice-ashwin"): Promise<string> {
  const supabase = await createClient();
  const fy = await activeFy(supabase);
  const [y, yy] = fyParts(fy?.label, fy?.start_date);
  const prefix =
    kind === "quotation"
      ? `${y}/${yy}-`
      : kind === "estimate"
      ? `${y}-${yy}/`
      : kind === "invoice-nongst"
      ? `AGS/${y}/${yy}-`
      : kind === "invoice-ashwin"
      ? `${y}/${yy}-`
      : `AE/${y}/${yy}-`;
  const isInvoice = kind === "invoice" || kind === "invoice-nongst" || kind === "invoice-ashwin";
  // Each issuer has its own running serial: invoice = Ashwin Enterprises (AE/), invoice-nongst = Arnav (AGS/),
  // invoice-ashwin = Ashwin (plain 2026/27-001). Only that issuer's own bills are counted.
  const prefixes = [prefix];
  const table = isInvoice ? TABLE.invoice : TABLE[kind as DocKind];
  const { data } = await supabase
    .from(table)
    .select("no")
    .or(prefixes.map((p) => `no.like.${p}*`).join(","));
  let max = 0;
  for (const r of (data ?? []) as { no: string }[]) {
    const p = prefixes.find((x) => r.no.startsWith(x));
    if (!p) continue;
    const n = Number(r.no.slice(p.length).match(/^\d+/)?.[0] ?? 0);
    if (n > max) max = n;
  }
  return `${prefix}${String(max + 1).padStart(3, "0")}`;
}

function toDocClient(c: Partial<DocClient>): DocClient {
  return {
    id: c.id!,
    name: c.name!,
    phone: c.phone ?? null,
    address: c.address ?? null,
    gstin: c.gstin ?? null,
  };
}

export async function listDocClients(): Promise<DocClient[]> {
  const supabase = await createClient();
  const first = await supabase.from("clients").select(CLIENT_COLS).order("name");
  const res = first.error
    ? await supabase.from("clients").select("id, name, phone, address").order("name")
    : first;
  return ((res.data ?? []) as Partial<DocClient>[]).map(toDocClient);
}

/** One client's details, for an Edit pencil on a screen that only knows the client's id. */
export async function getDocClient(id: string): Promise<DocClient | null> {
  const supabase = await createClient();
  const first = await supabase.from("clients").select(CLIENT_COLS).eq("id", id).maybeSingle();
  const res = first.error ? await supabase.from("clients").select("id, name, phone, address").eq("id", id).maybeSingle() : first;
  return res.data ? toDocClient(res.data as Partial<DocClient>) : null;
}

export async function createDocClient(input: {
  name: string;
  phone?: string;
  address?: string;
  gstin?: string;
}): Promise<{ ok: true; client: DocClient } | { ok: false; error: string }> {
  const name = input.name.trim();
  if (!name) return { ok: false, error: "Client name is required." };
  const gstin = (input.gstin ?? "").trim().toUpperCase();
  if (gstin && !GSTIN_RE.test(gstin)) {
    return { ok: false, error: "GSTIN must contain exactly 15 letters/numbers." };
  }
  const supabase = await createClient();
  // Case-insensitive exact match: escape LIKE wildcards so "A_B" or "50% Glass" aren't treated as patterns.
  const { data: dup } = await supabase.from("clients").select("id").ilike("name", escapeLike(name)).limit(1);
  if (dup && dup.length) return { ok: false, error: "This client already exists." };

  const row = {
    name,
    phone: input.phone?.trim() || null,
    address: input.address?.trim() || null,
  };
  let { data, error } = await supabase
    .from("clients")
    .insert({ ...row, gstin: gstin || null })
    .select(CLIENT_COLS)
    .single();
  if (error) {
    ({ data, error } = await supabase.from("clients").insert(row).select("id, name, phone, address").single());
  }
  if (error || !data) return { ok: false, error: "Could not save the client." };
  revalidatePath("/admin/clients");
  return { ok: true, client: toDocClient(data as Partial<DocClient>) };
}

/** Changes a client's name, mobile, address or GSTIN from a document screen. Every document of theirs shows the new name. */
export async function updateDocClient(
  id: string,
  input: { name: string; phone?: string; address?: string; gstin?: string }
): Promise<{ ok: true; client: DocClient } | { ok: false; error: string }> {
  const name = input.name.trim();
  if (!name) return { ok: false, error: "Client name is required." };
  const gstin = (input.gstin ?? "").trim().toUpperCase();
  if (gstin && !GSTIN_RE.test(gstin)) return { ok: false, error: "GSTIN must contain exactly 15 letters/numbers." };
  const supabase = await createClient();
  const { data: dup } = await supabase.from("clients").select("id").ilike("name", escapeLike(name)).neq("id", id).limit(1);
  if (dup?.length) return { ok: false, error: "Another client already has this name." };

  const row = { name, phone: input.phone?.trim() || null, address: input.address?.trim() || null };
  let { data, error } = await supabase.from("clients").update({ ...row, gstin: gstin || null }).eq("id", id).select(CLIENT_COLS).maybeSingle();
  // No GSTIN column yet (migration 0007 pending): save the rest, unless a GSTIN was typed and would be lost.
  if (error && !gstin) ({ data, error } = await supabase.from("clients").update(row).eq("id", id).select("id, name, phone, address").maybeSingle());
  if (error || !data) return { ok: false, error: "Could not save the client." };
  revalidatePath("/admin", "layout");
  return { ok: true, client: toDocClient(data as Partial<DocClient>) };
}

/**
 * Deletes a client from a document screen's client dropdown (no redirect, unlike the Clients page's Delete).
 * The database removes the client's work, payments, quotations, estimates and invoices with it. Throws when
 * nothing was deleted, so the screen reports the failure instead of hiding a client that is still there.
 */
export async function deleteDocClient(id: string): Promise<void> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("clients").delete().eq("id", id).select("id");
  if (error || !data?.length) throw new Error(error?.message || "The client could not be deleted.");
  revalidatePath("/admin", "layout");
}

// ---------------------------------------------------------------- catalog
export async function getItemCatalog(): Promise<CatalogMap> {
  const supabase = await createClient();
  // `position` (migration 0010) keeps the workbook's order; older databases fall back to insertion order.
  const ordered = await supabase
    .from("item_catalog")
    .select("category, value")
    .order("position", { ascending: true, nullsFirst: false })
    .order("created_at")
    .order("value");
  const { data } = ordered.error
    ? await supabase.from("item_catalog").select("category, value").order("created_at").order("value")
    : ordered;
  const map: CatalogMap = {};
  for (const k of CATALOG_KEYS) map[k] = [];
  for (const r of (data ?? []) as { category: string; value: string }[]) {
    (map[r.category] ??= []).push(r.value);
  }
  return map;
}

export async function addCatalogItem(category: string, value: string): Promise<ActionResult> {
  const v = value.trim();
  if (!v || !(CATALOG_KEYS as readonly string[]).includes(category)) {
    return { ok: false, error: "Invalid option." };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("item_catalog").insert({ category, value: v });
  if (error && error.code !== "23505") {
    return { ok: false, error: isMissing(error) ? SETUP_MESSAGE : error.message };
  }
  return { ok: true };
}

// ---------------------------------------------------------------- lists
type Joined<T> = T & { clients: DocClient | null };
function flat<T extends { clients?: DocClient | null }>(r: T) {
  const { clients, ...rest } = r;
  return { ...rest, client: clients ?? null };
}

/** Every row of a documents table; `missing` while its setup is pending. Any other failure is thrown, not shown as an empty list. */
async function readDocs(page: Parameters<typeof readAll>[0]): Promise<{ data: unknown[]; missing: boolean }> {
  const first = await page(0, 999);
  if (first.error && isMissing(first.error)) return { data: [], missing: true };
  return { data: await readAll((a, b) => (a === 0 ? Promise.resolve(first) : page(a, b))), missing: false };
}

export async function listQuotations(): Promise<{ rows: Quotation[]; setup: boolean }> {
  const supabase = await createClient();
  const { data, missing } = await readDocs((a, b) =>
    supabase.from("quotations").select(`*, clients(${CLIENT_COLS})`).order("created_at", { ascending: false }).order("id").range(a, b)
  );
  if (missing) return { rows: [], setup: true };
  return {
    rows: ((data ?? []) as Joined<Omit<Quotation, "client">>[]).map(flat) as unknown as Quotation[],
    setup: false,
  };
}

/** What each client's money has paid for, from their ledger (see lib/pay-allocation.ts). */
async function loadPaid(supabase: SupabaseClient, clientIds: string[]) {
  const ids = [...new Set(clientIds)];
  type W = AllocWork & { client_id: string };
  type P = AllocPayment & { client_id: string };
  // A long list of ids does not fit in one request; everything is read then.
  const read = <T,>(table: string, columns: string) =>
    ids.length
      ? readAll<T>((a, b) => {
          const q = supabase.from(table).select(columns);
          return (ids.length > 100 ? q : q.in("client_id", ids)).order("id").range(a, b);
        })
      : Promise.resolve([] as T[]);
  const [work, payments, estimates] = await Promise.all([
    read<W>("client_work", "id, client_id, amount, work_date, created_at"),
    read<P>("client_payments", "*"),
    read<{ id: string; client_work_id: string | null }>("estimates", "id, client_work_id"),
  ]);
  const workOf = new Map(estimates.map((e) => [e.id, e.client_work_id]));
  const byClient = new Map<string, { work: W[]; payments: P[] }>(ids.map((id) => [id, { work: [], payments: [] }]));
  for (const w of work) byClient.get(w.client_id)?.work.push(w);
  for (const p of payments) byClient.get(p.client_id)?.payments.push(p);
  const done = new Map([...byClient].map(([id, c]) => [id, allocatePayments(c.work, c.payments, workOf)]));
  const amount = new Map(work.map((w) => [w.id, Number(w.amount) || 0]));
  return {
    workOf,
    /** Money and discount on one document; without a ledger entry yet, the client's money that is still free. */
    paidFor(clientId: string, estimateId: string | null, total: number): { cash: number; discount: number } {
      const a = done.get(clientId);
      if (!a) return { cash: 0, discount: 0 };
      const workId = estimateId ? workOf.get(estimateId) : null;
      const own = workId ? a.byWork.get(workId) : undefined;
      // A bill can be more than its ledger entry (GST added on the bill): money paid beyond the entry counts on it too.
      const extra = workId && own ? (total > (amount.get(workId) ?? 0) ? a.credit : 0) : 0;
      const got = own ?? (estimateId ? a.byOpenEstimate.get(estimateId) : undefined) ?? { cash: a.credit, discount: 0 };
      const cash = Math.min(Math.max(0, got.cash + extra), total || Infinity);
      return { cash: Math.round(cash * 100) / 100, discount: Math.round(Math.min(got.discount, Math.max(0, (total || Infinity) - cash)) * 100) / 100 };
    },
  };
}

/** Adds what each estimate was paid: the money recorded against it, else the client's money, oldest work first. */
async function withPaid(supabase: SupabaseClient, rows: Estimate[]): Promise<Estimate[]> {
  const paid = await loadPaid(supabase, rows.map((r) => r.client_id));
  return rows.map((r) => {
    const p = paid.paidFor(r.client_id, r.id, Number(r.total) || 0);
    return { ...r, paid: p.cash, paid_discount: p.discount };
  });
}

/** Unconfirmed estimates (the Estimate page) or confirmed ones (Detail Sheets). */
export async function listEstimates(
  confirmed: boolean,
  clientId?: string
): Promise<{ rows: Estimate[]; setup: boolean }> {
  const supabase = await createClient();
  const { data, missing } = await readDocs((a, b) => {
    let q = supabase.from("estimates").select(`*, clients(${CLIENT_COLS})`).order("created_at", { ascending: false }).order("id");
    q = confirmed ? q.not("confirmed_at", "is", null) : q.is("confirmed_at", null);
    if (clientId) q = q.eq("client_id", clientId);
    return q.range(a, b);
  });
  if (missing) return { rows: [], setup: true };
  return {
    rows: await withPaid(supabase, ((data ?? []) as Joined<Omit<Estimate, "client">>[]).map(flat) as unknown as Estimate[]),
    setup: false,
  };
}

/** Detail Sheets (confirmed estimates) for the invoice picker - only a Detail Sheet can be billed. No line items. */
export async function listEstimateOptions(): Promise<EstimateOption[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("estimates")
    .select("id, no, total, taxable, subtotal, site_name, work_type, clients(id, name, phone, address, gstin)")
    .not("confirmed_at", "is", null)
    .order("created_at", { ascending: false });
  return ((data ?? []) as unknown as (Omit<EstimateOption, "client"> & {
    clients: DocClient | null;
  })[]).map(({ clients, ...r }) => ({ ...r, client: clients ?? null }));
}

export async function listInvoices(): Promise<{ rows: GstInvoice[]; setup: boolean }> {
  const supabase = await createClient();
  const { data, missing } = await readDocs((a, b) =>
    supabase.from("gst_invoices").select(`*, clients(${CLIENT_COLS})`).order("created_at", { ascending: false }).order("id").range(a, b)
  );
  if (missing) return { rows: [], setup: true };
  // Advance on a bill: what the client's money has paid of it, or the figure typed on the bill when that is more.
  const invoices = ((data ?? []) as Joined<Omit<GstInvoice, "client">>[]).map(flat) as unknown as GstInvoice[];
  const paid = await loadPaid(supabase, invoices.map((r) => r.client_id));
  return {
    rows: invoices.map((r) => {
      const typed = Number(r.received) || 0;
      const total = Number(r.total) || 0;
      const p = paid.paidFor(r.client_id, r.estimate_id, total);
      const received = Math.min(Math.max(typed, p.cash), total || Infinity);
      return { ...r, typed_received: typed, received, paid_discount: Math.min(p.discount, Math.max(0, Math.round((total - received) * 100) / 100)) };
    }),
    setup: false,
  };
}

export async function countQuotations(): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase.from("quotations").select("id", { count: "exact", head: true });
  return count ?? 0;
}

// ---------------------------------------------------------------- save
type Header = {
  no: string;
  date: string;
  clientId: string;
  siteName: string;
  workType: string;
  note: string;
  /** Quotation only: custom Terms & Conditions; empty or identical to the default = use the default. */
  terms?: string;
};

/** null when the text is empty or still the default, so quotations keep following the default. */
function customTerms(t?: string) {
  const v = String(t ?? "").replace(/\r\n/g, "\n").trim();
  return !v || v === DEFAULT_QUOTE_TERMS ? null : v;
}

async function checkClient(supabase: SupabaseClient, clientId: string) {
  if (!clientId) return "Please select a Client.";
  const { data } = await supabase.from("clients").select("id").eq("id", clientId).maybeSingle();
  return data ? null : "Client not found.";
}

function cleanQuoteLines(lines: QuoteLine[]): QuoteLine[] | null {
  const clean = lines.map((l) => ({
    name: String(l.name ?? "").trim(),
    unit: l.unit || "Sq.Ft.",
    rate: Math.max(0, Number(l.rate) || 0),
  }));
  return !clean.length || clean.some((l) => !l.name) ? null : clean;
}

/** Saves changes to an existing quotation (number, date, client, site, work type, notes and lines). */
export async function updateQuotation(id: string, h: Header, lines: QuoteLine[]): Promise<ActionResult> {
  const supabase = await createClient();
  const bad = await checkClient(supabase, h.clientId);
  if (bad) return { ok: false, error: bad };
  const no = h.no.trim();
  if (!no) return { ok: false, error: "Document number required." };
  const clean = cleanQuoteLines(lines);
  if (!clean) return { ok: false, error: "Enter a Description for every line." };
  const patch = {
    no,
    doc_date: h.date || undefined,
    client_id: h.clientId,
    site_name: h.siteName.trim() || null,
    work_type: h.workType || null,
    note: h.note.trim() || null,
    lines: clean,
  };
  const terms = customTerms(h.terms);
  let { error } = await supabase.from("quotations").update({ ...patch, terms }).eq("id", id);
  // Migration 0011 (terms column) not run yet: only a quotation without custom terms can still be saved.
  if (error && isMissing(error) && !terms) ({ error } = await supabase.from("quotations").update(patch).eq("id", id));
  if (error) return fail(error);
  revalidatePath("/admin/quotations");
  revalidatePath("/admin");
  return { ok: true, id, message: "Quotation updated." };
}

export async function saveQuotation(h: Header, lines: QuoteLine[]): Promise<ActionResult> {
  const supabase = await createClient();
  const bad = await checkClient(supabase, h.clientId);
  if (bad) return { ok: false, error: bad };
  const no = h.no.trim();
  if (!no) return { ok: false, error: "Document number required." };
  const clean = cleanQuoteLines(lines);
  if (!clean) return { ok: false, error: "Enter a Description for every line." };
  const [fy, actor] = await Promise.all([activeFy(supabase), currentUserEmail(supabase)]);
  const row = {
    no,
    doc_date: h.date || undefined,
    client_id: h.clientId,
    financial_year_id: fy?.id ?? null,
    site_name: h.siteName.trim() || null,
    work_type: h.workType || null,
    note: h.note.trim() || null,
    lines: clean,
  };
  const terms = customTerms(h.terms);
  try {
    // `terms` is only sent when customised, so quotations still save before migration 0011 is run.
    const { data } = await insertStrict(supabase, "quotations", terms ? { ...row, terms } : row, actor);
    revalidatePath("/admin/quotations");
    revalidatePath("/admin");
    return { ok: true, id: data?.[0]?.id };
  } catch (e) {
    return fail(e);
  }
}

/** Transport and Hamali only apply to Glass & Aluminium work; Civil / Interior estimates never carry them. */
function estimateCharges<T extends { workType: string; transport: number; hamali: number }>(h: T): T {
  return isFeeWork(h.workType) ? { ...h, transport: 0, hamali: 0 } : h;
}

export async function saveEstimate(
  h: Header & {
    sourceQuoteId?: string;
    discountPct: number;
    discountAmount?: number | null;
    transport: number;
    hamali: number;
    gstRate: number;
  },
  lines: EstimateLineInput[]
): Promise<ActionResult> {
  const supabase = await createClient();
  const bad = await checkClient(supabase, h.clientId);
  if (bad) return { ok: false, error: bad };
  const no = h.no.trim();
  if (!no) return { ok: false, error: "Document number required." };
  const t = calcEstimate(mergeSameLines(lines), estimateCharges(h));
  if (!t.lines.length || t.subtotal <= 0) {
    return { ok: false, error: "Rate and amount are required for an Estimate." };
  }
  const [fy, actor] = await Promise.all([activeFy(supabase), currentUserEmail(supabase)]);
  try {
    const { data } = await insertStrict(
      supabase,
      "estimates",
      {
        no,
        doc_date: h.date || undefined,
        client_id: h.clientId,
        financial_year_id: fy?.id ?? null,
        site_name: h.siteName.trim() || null,
        work_type: h.workType || null,
        note: h.note.trim() || null,
        lines: t.lines,
        subtotal: t.subtotal,
        discount_pct: t.discountPct,
        discount: t.discount,
        after_discount: t.afterDiscount,
        transport: t.transport,
        hamali: t.hamali,
        taxable: t.taxable,
        gst_rate: t.gstRate,
        tax: t.tax,
        total: t.total,
        source_quote_id: h.sourceQuoteId || null,
      },
      actor
    );
    // Measurement Book rows imported into this estimate are recorded as used.
    if (data?.[0]?.id) await syncMeasurementLinks(supabase, data[0].id, t.lines);
    revalidatePath("/admin/estimates");
    revalidatePath("/admin/measurements");
    return { ok: true, id: data?.[0]?.id };
  } catch (e) {
    return fail(e);
  }
}

/**
 * Saves changes to an existing estimate and carries them everywhere it is used, so nothing goes stale:
 *  - its Detail Sheet (same row) and the Due it booked in the client's ledger,
 *  - any invoice / bill of supply made from it (amounts recalculated at that bill's own GST rate;
 *    the bill keeps its number, date and type).
 */
export async function updateEstimate(
  id: string,
  h: Header & { discountPct: number; discountAmount?: number | null; transport: number; hamali: number; gstRate: number },
  lines: EstimateLineInput[]
): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: est } = await supabase.from("estimates").select("id, client_id, client_work_id, total, taxable").eq("id", id).maybeSingle();
  if (!est) return { ok: false, error: "Estimate not found." };
  const bad = await checkClient(supabase, h.clientId);
  if (bad) return { ok: false, error: bad };
  const no = h.no.trim();
  if (!no) return { ok: false, error: "Document number required." };
  const t = calcEstimate(mergeSameLines(lines), estimateCharges(h));
  if (!t.lines.length || t.subtotal <= 0) {
    return { ok: false, error: "Rate and amount are required for an Estimate." };
  }
  // A change of site, date or note only leaves the amount in the ledger as it is.
  const sameAmount = Number(est.total) === t.total && Number(est.taxable) === t.taxable;
  try {
    const { error } = await supabase
      .from("estimates")
      .update({
        no,
        doc_date: h.date || undefined,
        client_id: h.clientId,
        site_name: h.siteName.trim() || null,
        work_type: h.workType || null,
        note: h.note.trim() || null,
        lines: t.lines,
        subtotal: t.subtotal,
        discount_pct: t.discountPct,
        discount: t.discount,
        after_discount: t.afterDiscount,
        transport: t.transport,
        hamali: t.hamali,
        taxable: t.taxable,
        gst_rate: t.gstRate,
        tax: t.tax,
        total: t.total,
      })
      .eq("id", id);
    if (error) throw error;
    await syncMeasurementLinks(supabase, id, t.lines);

    // Ledger: the Detail Sheet's Due follows the estimate.
    if (est.client_work_id) {
      const { error: wErr } = await supabase
        .from("client_work")
        .update({
          client_id: h.clientId,
          // Another client's project does not fit any more.
          ...(est.client_id !== h.clientId
            ? { project_id: await sheetProject(supabase, h.clientId, h.siteName, (await activeFy(supabase))?.id ?? null) }
            : {}),
          ...(sameAmount ? {} : { amount: t.total }),
          work_date: h.date || undefined,
          description: `Estimate / Detail Sheet ${no}`,
          bill_no: no,
        })
        .eq("id", est.client_work_id);
      if (wErr) throw wErr;
    }

    // Bills made from this estimate.
    const { data: bills, error: billsErr } = await supabase
      .from("gst_invoices")
      .select("id, invoice_type, gst_rate")
      .eq("estimate_id", id);
    if (billsErr && !isMissing(billsErr)) throw billsErr;
    for (const b of (bills ?? []) as { id: string; invoice_type: string; gst_rate: number }[]) {
      const rate = b.invoice_type === "GST" ? Number(b.gst_rate) || 0 : 0;
      const tax = Math.round(t.taxable * rate) / 100;
      const total = b.invoice_type === "GST" ? Math.round(t.taxable + tax) : Math.round(t.taxable * 100) / 100;
      const { error: bErr } = await supabase
        .from("gst_invoices")
        .update({
          client_id: h.clientId,
          estimate_no: no,
          site_name: h.siteName.trim() || null,
          work_type: h.workType || null,
          lines: t.lines,
          subtotal: t.subtotal,
          discount: t.discount,
          transport: t.transport,
          hamali: t.hamali,
          taxable: t.taxable,
          tax,
          total,
        })
        .eq("id", b.id);
      if (bErr) throw bErr;
      if (!sameAmount) await setLedgerDue(supabase, id, total);
    }
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/admin/estimates");
  revalidatePath("/admin/invoices");
  revalidatePath("/admin/measurements");
  revalidatePath(`/admin/clients/${h.clientId}`);
  if (est.client_id !== h.clientId) revalidatePath(`/admin/clients/${est.client_id}`);
  revalidatePath("/admin");
  return { ok: true, id, message: "Estimate updated - its Detail Sheet, ledger due and bills were updated too." };
}

export async function getEstimate(id: string): Promise<Estimate | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("estimates").select(`*, clients(${CLIENT_COLS})`).eq("id", id).maybeSingle();
  if (!data) return null;
  return flat(data as Joined<Omit<Estimate, "client">>) as unknown as Estimate;
}

/** Every estimate for one client, newest first - confirmed (Detail Sheet) or not. */
export async function listClientEstimates(clientId: string): Promise<Estimate[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("estimates")
    .select(`*, clients(${CLIENT_COLS})`)
    .eq("client_id", clientId)
    .order("created_at", { ascending: false });
  return withPaid(supabase, ((data ?? []) as Joined<Omit<Estimate, "client">>[]).map(flat) as unknown as Estimate[]);
}

/**
 * Quotation id → number of the estimate made from it. `confirmedOnly` counts only estimates already turned into a
 * Detail Sheet: that is when a quotation is considered converted (struck through, dropped from the quotation list).
 * Estimates created without picking the quotation are matched by client: each unlinked quotation pairs with
 * that client's earliest unused estimate dated on or after it.
 */
export async function getQuoteConversions(confirmedOnly = false): Promise<Record<string, string>> {
  const supabase = await createClient();
  const [est, quo] = await Promise.all([
    (confirmedOnly
      ? supabase.from("estimates").select("client_id, no, doc_date, source_quote_id").not("confirmed_at", "is", null)
      : supabase.from("estimates").select("client_id, no, doc_date, source_quote_id")),
    supabase.from("quotations").select("id, client_id, doc_date"),
  ]);
  const out: Record<string, string> = {};
  type E = { client_id: string; no: string; doc_date: string; source_quote_id: string | null };
  const estimates = (est.data ?? []) as E[];
  for (const e of estimates) if (e.source_quote_id) out[e.source_quote_id] = e.no;
  const free = estimates.filter((e) => !e.source_quote_id).sort((a, b) => a.doc_date.localeCompare(b.doc_date));
  const quotes = ((quo.data ?? []) as { id: string; client_id: string; doc_date: string }[])
    .filter((q) => !out[q.id])
    .sort((a, b) => a.doc_date.localeCompare(b.doc_date));
  for (const q of quotes) {
    const i = free.findIndex((e) => e.client_id === q.client_id && e.doc_date >= q.doc_date);
    if (i >= 0) out[q.id] = free.splice(i, 1)[0].no;
  }
  return out;
}

type DocCounts = { quotes: number; estimates: number; detailSheets: number; bills: number };

/** Per client: how many quotations, estimates, Detail Sheets (confirmed estimates) and bills exist (for the client list). */
export async function getClientDocCounts(): Promise<Record<string, DocCounts>> {
  const supabase = await createClient();
  const [q, e, b] = await Promise.all([
    supabase.from("quotations").select("client_id"),
    supabase.from("estimates").select("client_id, confirmed_at"),
    supabase.from("gst_invoices").select("client_id"),
  ]);
  const out: Record<string, DocCounts> = {};
  const row = (id: string) => (out[id] ??= { quotes: 0, estimates: 0, detailSheets: 0, bills: 0 });
  for (const r of q.data ?? []) row(r.client_id).quotes++;
  for (const r of (e.data ?? []) as { client_id: string; confirmed_at: string | null }[]) {
    row(r.client_id).estimates++;
    if (r.confirmed_at) row(r.client_id).detailSheets++;
  }
  for (const r of b.data ?? []) row(r.client_id).bills++;
  return out;
}

/**
 * The project a client's Detail Sheet goes in, added when there is none for its site. Null when it could not be
 * found or added: the Detail Sheet is still made, and can be put in a project later.
 */
async function sheetProject(supabase: SupabaseClient, clientId: string, siteName: string | null, fyId: string | null): Promise<string | null> {
  const [{ data: projects, error }, { data: client }] = await Promise.all([
    supabase.from("projects").select("id, name, site_address, status").eq("client_id", clientId).order("created_at", { ascending: false }),
    supabase.from("clients").select("name").eq("id", clientId).maybeSingle(),
  ]);
  if (error) return null;
  const found = projectForSheet(projects ?? [], siteName, client?.name ?? "");
  if ("id" in found) return found.id;
  const { data } = await supabase
    .from("projects")
    .insert({ name: found.create, client_id: clientId, status: "ongoing", financial_year_id: fyId })
    .select("id")
    .single();
  return data?.id ?? null;
}

/** Confirms an estimate as the client's Detail Sheet and books its total as a Due entry in their ledger. */
export async function convertToDetailSheet(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: est, error } = await supabase.from("estimates").select("*").eq("id", id).maybeSingle();
  if (error || !est) return { ok: false, error: "Estimate not found." };
  if (est.confirmed_at) return { ok: false, error: "A Detail Sheet already exists for this Estimate." };
  const [fy, actor] = await Promise.all([activeFy(supabase), currentUserEmail(supabase)]);
  const projectId = await sheetProject(supabase, est.client_id, est.site_name, fy?.id ?? null);
  // Already billed (its ledger entry was deleted and is now made again): the bill's amount is what is owed.
  const { data: billed, error: billErr } = await supabase.from("gst_invoices").select("total").eq("estimate_id", id).limit(1);
  if (billErr && !isMissing(billErr)) return fail(billErr);
  const due = Number(billed?.[0]?.total ?? est.total) || 0;
  // Marked first, and only if nobody else just did: a double tap cannot book the amount twice.
  const { data: marked, error: markError } = await supabase
    .from("estimates")
    .update({ confirmed_at: new Date().toISOString() })
    .eq("id", id)
    .is("confirmed_at", null)
    .select("id");
  if (markError) return fail(markError);
  if (!marked?.length) return { ok: false, error: "A Detail Sheet already exists for this Estimate." };
  let workId: string | undefined;
  try {
    const { data } = await insertWithActor(
      supabase,
      "client_work",
      {
        client_id: est.client_id,
        project_id: projectId,
        financial_year_id: fy?.id ?? null,
        description: `Estimate / Detail Sheet ${est.no}`,
        amount: due,
        work_date: est.doc_date,
      },
      actor,
      { bill_no: est.no }
    );
    workId = data?.[0]?.id;
    if (!workId) throw new Error("The ledger entry could not be saved. Please try again.");
    const { error: upErr } = await supabase.from("estimates").update({ client_work_id: workId }).eq("id", id);
    if (upErr) throw upErr;
  } catch (e) {
    if (workId) await supabase.from("client_work").delete().eq("id", workId);
    await supabase.from("estimates").update({ confirmed_at: null, client_work_id: null }).eq("id", id);
    return fail(e);
  }
  revalidatePath("/admin/estimates");
  revalidatePath(`/admin/clients/${est.client_id}`);
  revalidatePath("/admin");
  revalidatePath("/admin/quotations");
  revalidatePath("/admin/projects", "layout");
  return {
    ok: true,
    message: projectId
      ? "Detail Sheet created. It is in the client's ledger and in their project."
      : "Detail Sheet created and saved in the client's ledger, but it could not be put in a project. You can add it from the project's page.",
  };
}

/** The ledger entry of a billed Detail Sheet is what the client owes: the bill's own total, GST included. */
async function setLedgerDue(supabase: SupabaseClient, estimateId: string, amount: number) {
  const { data: est, error } = await supabase.from("estimates").select("client_work_id").eq("id", estimateId).maybeSingle();
  if (error) throw error;
  if (!est?.client_work_id) return;
  const { error: upErr } = await supabase.from("client_work").update({ amount }).eq("id", est.client_work_id);
  if (upErr) throw upErr;
}

export async function saveInvoice(input: {
  estimateId: string;
  no: string;
  date: string;
  type: "GST" | "Non-GST";
  brand?: "ashwin" | "enterprises" | "arnav";
  gstRate: number;
  received: number;
}): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: est } = await supabase
    .from("estimates")
    .select(`*, clients(${CLIENT_COLS})`)
    .eq("id", input.estimateId)
    .maybeSingle();
  if (!est) return { ok: false, error: "Select a Detail Sheet." };
  if (!est.confirmed_at) {
    return { ok: false, error: `Estimate ${est.no} is not a Detail Sheet yet. Convert it to a Detail Sheet first, then bill it.` };
  }
  // One bill per estimate: either the GST invoice or the Non-GST bill of supply, never both.
  const { data: already } = await supabase
    .from("gst_invoices")
    .select("no")
    .eq("estimate_id", est.id)
    .limit(1);
  if (already && already.length) {
    return { ok: false, error: `This estimate is already billed (${already[0].no}). Delete that bill first to re-issue it.` };
  }
  // The prefix always follows the type: AE/… = GST (ASHWIN ENTERPRISES), AGS/… = Non-GST (ARNAV GLASS SERVICES).
  const typedNo = input.no.trim();
  // Civil / Interior bills of supply are issued by ASHWIN ENTERPRISES with a plain 2026/27-001 number (no AGS/).
  const civilBill = input.type === "Non-GST" && (input.brand ? input.brand === "ashwin" : isFeeWork(est.work_type));
  const base = typedNo.replace(/^(AE|AGS)\//i, "");
  // The prefix is what tells the three issuers apart later: AE/ = Ashwin Enterprises, AGS/ = Arnav, none = Ashwin.
  const no = !base ? "" : civilBill ? base : (input.type === "GST" ? "AE/" : "AGS/") + base;
  if (!no) return { ok: false, error: "Invoice number missing." };
  const gst = input.type === "GST" ? Math.max(0, Number(input.gstRate) || 0) : 0;
  const taxable = Number(est.taxable ?? est.subtotal) || 0;
  const tax = Math.round(taxable * gst) / 100;
  // GST invoices round to the rupee; a Non-GST Bill of Supply keeps paise.
  const total = input.type === "GST" ? Math.round(taxable + tax) : Math.round(taxable * 100) / 100;
  const received = Math.max(0, Number(input.received) || 0);
  const c = (est.clients ?? {}) as Partial<DocClient>;
  const [fy, actor] = await Promise.all([activeFy(supabase), currentUserEmail(supabase)]);
  try {
    const { data } = await insertStrict(
      supabase,
      "gst_invoices",
      {
        no,
        doc_date: input.date || undefined,
        client_id: est.client_id,
        estimate_id: est.id,
        estimate_no: est.no,
        financial_year_id: fy?.id ?? null,
        invoice_type: input.type,
        site_name: est.site_name,
        work_type: est.work_type,
        client_mobile: c.phone ?? null,
        client_address: c.address ?? null,
        client_gstin: c.gstin ?? null,
        lines: est.lines,
        subtotal: est.subtotal,
        discount: est.discount,
        transport: est.transport,
        hamali: est.hamali,
        taxable,
        gst_rate: gst,
        tax,
        total,
        received,
      },
      actor
    );
    try {
      await setLedgerDue(supabase, est.id, total);
    } catch (e) {
      // No bill without its amount in the ledger: the two would disagree.
      if (data?.[0]?.id) await supabase.from("gst_invoices").delete().eq("id", data[0].id);
      return fail(e);
    }
    revalidatePath("/admin", "layout");
    return { ok: true, id: data?.[0]?.id };
  } catch (e) {
    return fail(e);
  }
}

/** Edit a saved invoice: number, date, issuer, GST % and advance. Amounts are recomputed from the bill's own taxable value. */
export async function updateInvoice(
  id: string,
  input: { no: string; date: string; type: "GST" | "Non-GST"; brand?: "ashwin" | "enterprises" | "arnav"; gstRate: number; received: number }
): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: inv } = await supabase.from("gst_invoices").select("taxable, subtotal, total, estimate_id").eq("id", id).maybeSingle();
  if (!inv) return { ok: false, error: "Invoice not found." };
  const oldTotal = Number(inv.total);
  const base = input.no.trim().replace(/^(AE|AGS)\//i, "");
  if (!base) return { ok: false, error: "Invoice number missing." };
  const plain = input.type === "Non-GST" && input.brand === "ashwin";
  const no = plain ? base : (input.type === "GST" ? "AE/" : "AGS/") + base;
  const gst = input.type === "GST" ? Math.max(0, Number(input.gstRate) || 0) : 0;
  const taxable = Number(inv.taxable ?? inv.subtotal) || 0;
  const tax = Math.round(taxable * gst) / 100;
  const total = input.type === "GST" ? Math.round(taxable + tax) : Math.round(taxable * 100) / 100;
  const { error } = await supabase
    .from("gst_invoices")
    .update({
      no,
      doc_date: input.date || undefined,
      invoice_type: input.type,
      gst_rate: gst,
      tax,
      total,
      received: Math.max(0, Number(input.received) || 0),
    })
    .eq("id", id);
  if (error) return fail(error);
  // Only when the amount changed: correcting a date or number on an old bill must not change what the client owes.
  if (inv.estimate_id && oldTotal !== total) {
    try {
      await setLedgerDue(supabase, inv.estimate_id, total);
    } catch {
      await supabase.from("gst_invoices").update({ total: oldTotal }).eq("id", id);
      return { ok: false, error: "The bill amount could not be changed in the client's ledger. Please save again." };
    }
  }
  revalidatePath("/admin", "layout");
  return { ok: true, id, message: "Invoice updated." };
}

export async function deleteDocument(kind: DocKind, id: string): Promise<ActionResult> {
  const supabase = await createClient();
  if (kind === "estimate") {
    try {
      await deleteSheetLabour(supabase, [id]);
    } catch (e) {
      return fail(e);
    }
  }
  const { data: bill, error: readErr } =
    kind === "invoice" ? await supabase.from("gst_invoices").select("estimate_id, total").eq("id", id).maybeSingle() : { data: null, error: null };
  if (readErr) return fail(readErr);
  const { error } = await supabase.from(TABLE[kind]).delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  if (bill?.estimate_id) {
    // Without its bill the client owes the Detail Sheet's amount again, unless the entry was changed by hand.
    const { data: est, error: estErr } = await supabase.from("estimates").select("total, client_work_id").eq("id", bill.estimate_id).maybeSingle();
    const { error: dueErr } = est?.client_work_id
      ? await supabase.from("client_work").update({ amount: Number(est.total) || 0 }).eq("id", est.client_work_id).eq("amount", bill.total)
      : { error: null };
    if (estErr || dueErr) return { ok: false, error: "The bill was deleted, but the amount in the client's ledger was not changed back. Please check it there." };
    revalidatePath("/admin", "layout");
  }
  if (kind === "estimate") revalidatePath("/admin", "layout");
  revalidatePath(`/admin/${kind === "invoice" ? "invoices" : `${kind}s`}`);
  revalidatePath("/admin");
  return { ok: true };
}

// ---------------------------------------------------------------- register
type Named = { name: string } | null;

export async function getDocumentRegister(
  month: string,
  type: "all" | "quotation" | "estimate" | "invoice" | "purchase"
): Promise<{ rows: RegisterRow[]; invoiceGst: number; purchaseGst: number }> {
  const supabase = await createClient();
  if (!/^\d{4}-\d{2}$/.test(month)) return { rows: [], invoiceGst: 0, purchaseGst: 0 };
  const [y, m] = month.split("-").map(Number);
  const from = `${month}-01`;
  const to = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  const rows: RegisterRow[] = [];
  let invoiceGst = 0;

  if (type === "all" || type === "quotation") {
    const { data } = await supabase
      .from("quotations")
      .select("no, doc_date, clients(name)")
      .gte("doc_date", from)
      .lt("doc_date", to);
    for (const r of (data ?? []) as unknown as { no: string; doc_date: string; clients: Named }[]) {
      rows.push({ group: "document", inSales: false, kind: "Quotation", no: r.no, date: r.doc_date, party: r.clients?.name ?? "", taxable: 0, gst: 0, total: 0 });
    }
  }
  if (type === "all" || type === "estimate") {
    const { data } = await supabase
      .from("estimates")
      .select("no, doc_date, subtotal, tax, total, clients(name)")
      .gte("doc_date", from)
      .lt("doc_date", to);
    for (const r of (data ?? []) as unknown as {
      no: string; doc_date: string; subtotal: number; tax: number; total: number; clients: Named;
    }[]) {
      rows.push({ group: "document", inSales: false, kind: "Estimate", no: r.no, date: r.doc_date, party: r.clients?.name ?? "", taxable: Number(r.subtotal), gst: Number(r.tax), total: Number(r.total) });
    }
  }
  {
    // Always read invoices: the "Invoice GST" summary card needs them whatever the filter.
    const { data } = await supabase
      .from("gst_invoices")
      .select("no, doc_date, invoice_type, subtotal, tax, total, clients(name)")
      .gte("doc_date", from)
      .lt("doc_date", to);
    for (const r of (data ?? []) as unknown as {
      no: string; doc_date: string; invoice_type: string; subtotal: number; tax: number; total: number; clients: Named;
    }[]) {
      invoiceGst += Number(r.tax);
      if (type === "all" || type === "invoice") {
        rows.push({ group: "document", inSales: true, kind: `${r.invoice_type} Invoice`, no: r.no, date: r.doc_date, party: r.clients?.name ?? "", taxable: Number(r.subtotal), gst: Number(r.tax), total: Number(r.total) });
      }
    }
  }
  let purchaseGst = 0;
  if (type === "all" || type === "purchase") {
    // Purchases = bills received from vendors. GST is included when the bill carries it (migration 0012);
    // older databases without those columns fall back to the plain amount.
    type P = { bill_no: string | null; bill_date: string; amount: number; taxable_amount?: number | null; gst_amount?: number | null; vendors: Named };
    let res: { data: unknown; error: unknown } = await supabase
      .from("vendor_bills")
      .select("bill_no, bill_date, amount, taxable_amount, gst_amount, vendors(name)")
      .gte("bill_date", from)
      .lt("bill_date", to);
    if (res.error) {
      res = await supabase.from("vendor_bills").select("bill_no, bill_date, amount, vendors(name)").gte("bill_date", from).lt("bill_date", to);
    }
    for (const r of (res.data ?? []) as unknown as P[]) {
      const gst = Number(r.gst_amount) || 0;
      purchaseGst += gst;
      const total = Number(r.amount);
      rows.push({ group: "purchase", inSales: false, kind: "Purchase", no: r.bill_no ?? "-", date: r.bill_date, party: r.vendors?.name ?? "", taxable: r.taxable_amount != null ? Number(r.taxable_amount) : total, gst, total });
    }
  }
  rows.sort((a, b) => a.date.localeCompare(b.date));
  return { rows, invoiceGst, purchaseGst };
}

// ---------------------------------------------------------------- internals
function escapeLike(s: string) {
  return s.replace(/[\\%_]/g, (c) => "\\" + c);
}

function fail(e: unknown): ActionResult {
  const err = e as { code?: string; message?: string };
  if (isMissing(err)) return { ok: false, error: SETUP_MESSAGE };
  if (err?.code === "23505" && /one_per_estimate/.test(err.message ?? "")) {
    return { ok: false, error: "This estimate is already billed. Delete that bill first to re-issue it." };
  }
  if (err?.code === "23505") return { ok: false, error: "This document number already exists." };
  return { ok: false, error: err?.message || "Something went wrong. Please try again." };
}

/** Plain insert that throws on error - the new tables have no older shape to fall back to. */
async function insertStrict(
  supabase: SupabaseClient,
  table: string,
  row: Record<string, unknown>,
  actor: string | null
): Promise<{ data: { id: string }[] | null }> {
  const clean = Object.fromEntries(Object.entries(row).filter(([, v]) => v !== undefined));
  const { data, error } = await supabase
    .from(table)
    .insert({ ...clean, ...(actor ? { created_by: actor } : {}) })
    .select("id");
  if (error) throw error;
  return { data };
}

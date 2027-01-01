// What a payment is recorded against: a client's estimate or bill, or one vendor bill. Shared by the payment
// dialogs, the ledgers and Quick Add so they all agree on what is paid and what is still due.

import type { ClientPayment, ClientWork, VendorBill, VendorPayment } from "@/lib/types";

/** One choice in the "Against" picker. `id` is "e:<estimate>", "w:<work entry / bill>" or "v:<vendor bill>". */
export type BillOption = {
  id: string;
  label: string;
  /** Document total minus what was paid against it. */
  due: number;
  /** Cash actually paid. */
  paid: number;
  /** Discount/write-off applied to the document. */
  discount?: number;
  /** The ledger's Work / Due entry behind this document, when it has one. */
  workId?: string;
};

/** Picker value that leaves the payment's present link as it is (its document is no longer listed). */
export const KEEP_LINK = "keep";

type EstimateRef = { id: string; no: string; doc_date: string; total: number; client_work_id: string | null };
type InvoiceRef = { no: string; doc_date: string; total: number; estimate_id: string | null; estimate_no: string | null };

const round2 = (n: number) => Math.round(n * 100) / 100;
const signed = (p: { amount: number; discount_amount?: number | null; is_refund?: boolean | null }) =>
  (p.is_refund ? -1 : 1) * ((Number(p.amount) || 0) + (p.is_refund ? 0 : Number(p.discount_amount) || 0));
const dmy = (d: string) => String(d).slice(0, 10).split("-").reverse().join("/");

function add(m: Map<string, number>, key: string, n: number) {
  m.set(key, (m.get(key) ?? 0) + n);
}

/**
 * The client's estimates and bills, newest first. An estimate that was billed is listed twice, as the estimate and
 * as the bill: it is the same money, so a payment against either one lowers what is due on both.
 * `estimatesReady` is false until migration 0017 is run; then only ledger entries can be chosen, as before.
 */
export function clientBillOptions(
  work: ClientWork[],
  payments: ClientPayment[],
  estimates: EstimateRef[],
  invoices: InvoiceRef[],
  estimatesReady: boolean
): BillOption[] {
  const estOfWork = new Map(estimates.filter((e) => e.client_work_id).map((e) => [e.client_work_id as string, e.id]));
  const byEstimate = new Map<string, number>();
  const byWork = new Map<string, number>();
  const discountByEstimate = new Map<string, number>();
  const discountByWork = new Map<string, number>();
  for (const p of payments) {
    const est = p.estimate_id ?? (p.client_work_id ? estOfWork.get(p.client_work_id) : undefined);
    if (est) {
      add(byEstimate, est, signed(p));
      if (!p.is_refund) add(discountByEstimate, est, Number(p.discount_amount) || 0);
    } else if (p.client_work_id) {
      add(byWork, p.client_work_id, signed(p));
      if (!p.is_refund) add(discountByWork, p.client_work_id, Number(p.discount_amount) || 0);
    }
  }

  const shown = new Set(work.map((w) => w.id));
  // What is owed for a document is its ledger entry; only an estimate without one goes by its own total.
  const owed = new Map(work.map((w) => [w.id, Number(w.amount) || 0]));
  const out: (BillOption & { sort: string })[] = [];
  const push = (sort: string, id: string, name: string, date: string, total: number, paid: number, discount: number, workId?: string) =>
    out.push({ sort, id, label: `${name} (${dmy(date)})`, paid: round2(paid), discount: round2(discount), due: round2((Number(total) || 0) - paid - discount), workId });

  for (const e of estimates) {
    // Entries of an account that was already settled are not offered again.
    if (e.client_work_id && !shown.has(e.client_work_id)) continue;
    const workId = e.client_work_id ?? undefined;
    const total = (workId ? owed.get(workId) : undefined) ?? e.total;
    const discount = discountByEstimate.get(e.id) ?? 0;
    const paid = (byEstimate.get(e.id) ?? 0) - discount;
    const bill = invoices.find((b) => (b.estimate_id ? b.estimate_id === e.id : b.estimate_no === e.no));
    if (bill && workId) push(`${e.doc_date}${e.no}2`, `w:${workId}`, `Bill ${bill.no}`, bill.doc_date, total, paid, discount, workId);
    if (estimatesReady) push(`${e.doc_date}${e.no}1`, `e:${e.id}`, `Estimate ${e.no}`, e.doc_date, total, paid, discount, workId);
    else if (workId && !bill) push(`${e.doc_date}${e.no}1`, `w:${workId}`, `Estimate ${e.no}`, e.doc_date, total, paid, discount, workId);
  }
  for (const w of work) {
    if (estOfWork.has(w.id)) continue;
    const discount = discountByWork.get(w.id) ?? 0;
    push(`${w.work_date}${w.created_at}`, `w:${w.id}`, w.bill_no ? `Bill ${w.bill_no}` : w.description || "Work", w.work_date, w.amount, (byWork.get(w.id) ?? 0) - discount, discount, w.id);
  }
  return out.sort((a, b) => b.sort.localeCompare(a.sort)).map(({ id, label, due, paid, discount, workId }) => ({ id, label, due, paid, discount, workId }));
}

/** The vendor's bills, newest first, with what is still to be paid on each. */
export function vendorBillOptions(bills: VendorBill[], payments: VendorPayment[]): BillOption[] {
  const settled = new Map<string, number>();
  const discounts = new Map<string, number>();
  for (const p of payments) {
    if (!p.vendor_bill_id) continue;
    add(settled, p.vendor_bill_id, signed(p));
    if (!p.is_refund) add(discounts, p.vendor_bill_id, Number(p.discount_amount) || 0);
  }
  return [...bills]
    .sort((a, b) => `${b.bill_date}${b.created_at}`.localeCompare(`${a.bill_date}${a.created_at}`))
    .map((b) => {
      const got = round2(settled.get(b.id) ?? 0);
      const discount = round2(discounts.get(b.id) ?? 0);
      return {
        id: `v:${b.id}`,
        label: `${b.bill_no ? `Bill ${b.bill_no}` : b.description || "Bill"} (${dmy(b.bill_date)})`,
        paid: round2(got - discount),
        discount,
        due: round2(Number(b.amount) - got),
      };
    });
}

type Linked = { client_work_id?: string | null; estimate_id?: string | null; vendor_bill_id?: string | null };

/** The choice a saved payment is recorded against; undefined when it is not linked or no longer listed. */
export function linkedOption(p: Linked, options: BillOption[]): BillOption | undefined {
  const at = (id: string) => options.find((o) => o.id === id);
  if (p.vendor_bill_id) return at(`v:${p.vendor_bill_id}`);
  if (p.client_work_id) return at(`w:${p.client_work_id}`) ?? options.find((o) => o.workId === p.client_work_id);
  return p.estimate_id ? at(`e:${p.estimate_id}`) : undefined;
}

const isLinked = (p: Linked) => !!(p.vendor_bill_id || p.client_work_id || p.estimate_id);

/** Starting value of the picker when a saved payment is edited. */
export function againstValue(p: Linked, options: BillOption[]): string {
  return linkedOption(p, options)?.id ?? (isLinked(p) ? KEEP_LINK : "");
}

/** "Estimate 2026-27/003" for the ledger, or undefined for a general payment. */
export function againstText(p: Linked, options: BillOption[]): string | undefined {
  if (!isLinked(p)) return undefined;
  return linkedOption(p, options)?.label.replace(/ \([^()]*\)$/, "") ?? "an older bill";
}

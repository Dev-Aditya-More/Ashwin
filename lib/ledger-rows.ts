import type { ClientPayment, ClientWork, LabourPayment, VendorBill, VendorPayment } from "@/lib/types";
import type { LabourWorkWithSite } from "@/lib/actions/labour";
import { againstText, type BillOption } from "@/lib/pay-against";
import type { LedgerPrintRow } from "@/lib/print/documents";

type Keyed = LedgerPrintRow & { key: string };

/**
 * Settled accounts start fresh: once the running balance comes back to ₹0 and a newer entry follows,
 * everything up to that settlement is left out so the current account stands on its own. The records stay in
 * the database; an account that is settled with nothing after it keeps showing its history.
 * `debit` adds to what is owed (work, bills, refunds); `credit` reduces it (payments).
 */
export function sinceLastSettlement<W, P>(
  work: W[],
  payments: P[],
  w: (x: W) => { key: string; debit: number },
  p: (x: P) => { key: string; debit: number; credit: number }
) {
  const entries = [
    ...work.map((x) => ({ ...w(x), credit: 0 })),
    ...payments.map(p),
  ].sort((a, b) => a.key.localeCompare(b.key));
  let run = 0;
  let cutoff: string | null = null;
  entries.forEach((e, i) => {
    run += e.debit - e.credit;
    if (Math.abs(run) < 0.005 && i < entries.length - 1) cutoff = e.key;
  });
  if (cutoff === null) return { work, payments, cutoff: null as string | null, hidden: 0 };
  const keep = (k: string) => k.localeCompare(cutoff as string) > 0;
  const kw = work.filter((x) => keep(w(x).key));
  const kp = payments.filter((x) => keep(p(x).key));
  return { work: kw, payments: kp, cutoff: cutoff as string | null, hidden: work.length + payments.length - kw.length - kp.length };
}

/** Discount saved with a payment; a refund never has one. */
export const discountOf = (p: { discount_amount?: number | null; is_refund?: boolean | null }) => (p.is_refund ? 0 : Number(p.discount_amount) || 0);

const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100;

export function clientSinceSettlement(work: ClientWork[], payments: ClientPayment[]) {
  const r = sinceLastSettlement(
    work,
    payments,
    (x) => ({ key: `${x.work_date}T${x.created_at}`, debit: Number(x.amount) || 0 }),
    (x) => ({
      key: `${x.payment_date}T${x.created_at}`,
      debit: x.is_refund ? Number(x.amount) || 0 : 0,
      credit: x.is_refund ? 0 : (Number(x.amount) || 0) + (Number(x.discount_amount) || 0),
    })
  );
  return {
    ...r,
    totalWork: sum(r.work.map((x) => Number(x.amount) || 0)),
    totalPaid: sum(r.payments.map((x) => (x.is_refund ? -1 : 1) * (Number(x.amount) || 0))),
    totalDiscount: sum(r.payments.map((x) => (x.is_refund ? 0 : Number(x.discount_amount) || 0))),
  };
}

export function vendorSinceSettlement(bills: VendorBill[], payments: VendorPayment[]) {
  const r = sinceLastSettlement(
    bills,
    payments,
    (x) => ({ key: `${x.bill_date}T${x.created_at}`, debit: Number(x.amount) || 0 }),
    (x) => ({ key: `${x.payment_date}T${x.created_at}`, debit: x.is_refund ? Number(x.amount) || 0 : 0, credit: x.is_refund ? 0 : (Number(x.amount) || 0) + discountOf(x) })
  );
  return {
    ...r,
    totalBilled: sum(r.work.map((x) => Number(x.amount) || 0)),
    totalPaid: sum(r.payments.map((x) => (x.is_refund ? -1 : 1) * (Number(x.amount) || 0))),
    totalDiscount: sum(r.payments.map(discountOf)),
  };
}

export function labourSinceSettlement(work: LabourWorkWithSite[], payments: LabourPayment[]) {
  const r = sinceLastSettlement(
    work,
    payments,
    (x) => ({ key: `${x.work_date}T${x.created_at}`, debit: Number(x.amount) || 0 }),
    (x) => ({ key: `${x.payment_date}T${x.created_at}`, debit: x.is_refund ? Number(x.amount) || 0 : 0, credit: x.is_refund ? 0 : (Number(x.amount) || 0) + discountOf(x) })
  );
  return {
    ...r,
    totalWork: sum(r.work.map((x) => Number(x.amount) || 0)),
    totalPaid: sum(r.payments.map((x) => (x.is_refund ? -1 : 1) * (Number(x.amount) || 0))),
    totalDiscount: sum(r.payments.map(discountOf)),
  };
}
const finish = (rows: Keyed[]): LedgerPrintRow[] =>
  rows
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((r) => ({ date: r.date, particulars: r.particulars, debit: r.debit, credit: r.credit, discount: r.discount }));

/** How a Detail Sheet's entry in the ledger is described; its bill_no holds the estimate's number. */
const AUTO_DETAIL_SHEET = /^Estimate \/ Detail Sheet\b/i;

export type BillNo = { no: string; estimate_no: string | null };

/** "Bill AE/2026/27-001 (Estimate 2026-27/001)" once a Detail Sheet is billed, "Estimate 2026-27/001" before that. */
function workLabel(w: ClientWork, billOf: Map<string, string>): string {
  if (!w.bill_no) return w.description ?? "";
  const bill = billOf.get(w.bill_no);
  if (!AUTO_DETAIL_SHEET.test(w.description ?? "")) return [`Bill ${w.bill_no}`, w.description].filter(Boolean).join(" - ");
  return bill ? `Bill ${bill} (Estimate ${w.bill_no})` : `Estimate ${w.bill_no}`;
}

/** A discount added by hand: saved with the payments, but no money came in. */
export const isOnlyDiscount = (p: ClientPayment) => !p.is_refund && !Number(p.amount) && Number(p.discount_amount) > 0;

/** What a client's payment is called on every ledger, with the note typed for it. */
export function clientPaymentLabel(p: ClientPayment): string {
  const what = p.is_refund ? "Refund given" : isOnlyDiscount(p) ? "Discount given" : "Payment received";
  const note = p.note?.trim();
  return !note || note.toLowerCase() === what.toLowerCase() ? what : `${what}: ${note}`;
}

/**
 * Debit = work billed; credit = money really received (a refund is taken off it); discount is kept apart, so the
 * totals match the cards on the client's page.
 */
export function clientLedgerRows(work: ClientWork[], payments: ClientPayment[], options: BillOption[] = [], bills: BillNo[] = []): LedgerPrintRow[] {
  const billOf = new Map(bills.filter((b) => b.estimate_no).map((b) => [b.estimate_no as string, b.no]));
  return finish([
    ...work.map((w) => ({
      key: `${w.work_date}T${w.created_at}`,
      date: w.work_date,
      particulars: workLabel(w, billOf),
      debit: Number(w.amount),
      credit: 0,
    })),
    ...payments.map((p) => {
      const against = options.length ? againstText(p, options) : undefined;
      const base = clientPaymentLabel(p);
      return {
        key: `${p.payment_date}T${p.created_at}`,
        date: p.payment_date,
        particulars: against ? `${base} - against ${against}` : base,
        debit: 0,
        credit: (p.is_refund ? -1 : 1) * Number(p.amount),
        discount: p.is_refund ? 0 : Number(p.discount_amount) || 0,
      };
    }),
  ]);
}

export function vendorLedgerRows(bills: VendorBill[], payments: VendorPayment[], options: BillOption[] = []): LedgerPrintRow[] {
  return finish([
    ...bills.map((b) => ({
      key: `${b.bill_date}T${b.created_at}`,
      date: b.bill_date,
      particulars: [b.bill_no ? `Bill ${b.bill_no}` : "", b.description].filter(Boolean).join(" - "),
      debit: Number(b.amount),
      credit: 0,
    })),
    ...payments.map((p) => ({
      key: `${p.payment_date}T${p.created_at}`,
      date: p.payment_date,
      particulars: [p.note ?? (p.is_refund ? "Refund" : "Payment made"), options.length ? againstText(p, options) : ""].filter(Boolean).join(" - against "),
      debit: p.is_refund ? Number(p.amount) : 0,
      credit: p.is_refund ? 0 : Number(p.amount),
      discount: discountOf(p),
    })),
  ]);
}

export function labourLedgerRows(work: LabourWorkWithSite[], payments: LabourPayment[]): LedgerPrintRow[] {
  return finish([
    ...work.map((w) => ({
      key: `${w.work_date}T${w.created_at}`,
      date: w.work_date,
      particulars: [w.client_name, w.site_location, w.description].filter(Boolean).join(" - "),
      debit: Number(w.amount),
      credit: 0,
    })),
    ...payments.map((p) => ({
      key: `${p.payment_date}T${p.created_at}`,
      date: p.payment_date,
      particulars: p.note ?? (p.is_refund ? "Refund" : p.entry_type === "Advance" ? "Advance" : "Payment made"),
      debit: p.is_refund ? Number(p.amount) : 0,
      credit: p.is_refund ? 0 : Number(p.amount),
      discount: discountOf(p),
    })),
  ]);
}

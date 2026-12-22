import type { ClientPayment, ClientWork, LabourPayment, VendorBill, VendorPayment } from "@/lib/types";
import type { LabourWorkWithSite } from "@/lib/actions/labour";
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

const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100;

export function clientSinceSettlement(work: ClientWork[], payments: ClientPayment[]) {
  const r = sinceLastSettlement(
    work,
    payments,
    (x) => ({ key: `${x.work_date}T${x.created_at}`, debit: Number(x.amount) || 0 }),
    (x) => ({ key: `${x.payment_date}T${x.created_at}`, debit: x.is_refund ? Number(x.amount) || 0 : 0, credit: x.is_refund ? 0 : Number(x.amount) || 0 })
  );
  return {
    ...r,
    totalWork: sum(r.work.map((x) => Number(x.amount) || 0)),
    totalPaid: sum(r.payments.map((x) => (x.is_refund ? -1 : 1) * (Number(x.amount) || 0))),
  };
}

export function vendorSinceSettlement(bills: VendorBill[], payments: VendorPayment[]) {
  const r = sinceLastSettlement(
    bills,
    payments,
    (x) => ({ key: `${x.bill_date}T${x.created_at}`, debit: Number(x.amount) || 0 }),
    (x) => ({ key: `${x.payment_date}T${x.created_at}`, debit: x.is_refund ? Number(x.amount) || 0 : 0, credit: x.is_refund ? 0 : Number(x.amount) || 0 })
  );
  return {
    ...r,
    totalBilled: sum(r.work.map((x) => Number(x.amount) || 0)),
    totalPaid: sum(r.payments.map((x) => (x.is_refund ? -1 : 1) * (Number(x.amount) || 0))),
  };
}

export function labourSinceSettlement(work: LabourWorkWithSite[], payments: LabourPayment[]) {
  const r = sinceLastSettlement(
    work,
    payments,
    (x) => ({ key: `${x.work_date}T${x.created_at}`, debit: Number(x.amount) || 0 }),
    (x) => ({ key: `${x.payment_date}T${x.created_at}`, debit: x.is_refund ? Number(x.amount) || 0 : 0, credit: x.is_refund ? 0 : Number(x.amount) || 0 })
  );
  return {
    ...r,
    totalWork: sum(r.work.map((x) => Number(x.amount) || 0)),
    totalPaid: sum(r.payments.map((x) => (x.is_refund ? -1 : 1) * (Number(x.amount) || 0))),
  };
}
const finish = (rows: Keyed[]): LedgerPrintRow[] =>
  rows
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((r) => ({ date: r.date, particulars: r.particulars, debit: r.debit, credit: r.credit }));

/** The Due booked by a Detail Sheet is described as "Estimate / Detail Sheet <no>" - on the ledger the Bill No. says it all. */
const AUTO_DETAIL_SHEET = /^Estimate \/ Detail Sheet\b/i;

/** What a bill is called on screen: its Tax Invoice / Bill no. when it was billed, else its Bill No. or description. */
export function workLabel(w: ClientWork, invoiceNoFor?: (billNo: string) => string | undefined): string {
  const inv = w.bill_no ? invoiceNoFor?.(w.bill_no) : undefined;
  if (inv) return `Bill ${inv}`;
  if (w.bill_no) return `Bill ${w.bill_no}`;
  return w.description || "Work";
}

/** Net money received against each bill (refunds linked to a bill count against it). */
export function paidByWork(payments: ClientPayment[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const p of payments) {
    if (!p.client_work_id) continue;
    out.set(p.client_work_id, (out.get(p.client_work_id) ?? 0) + (p.is_refund ? -1 : 1) * (Number(p.amount) || 0));
  }
  return out;
}

/** The client's bills for the payment dialogs' "Against Bill" picker, newest first, with what is still due on each. */
export function clientBillOptions(
  work: ClientWork[],
  payments: ClientPayment[],
  invoiceNoFor?: (billNo: string) => string | undefined
): { id: string; label: string; due: number }[] {
  const paid = paidByWork(payments);
  return [...work]
    .sort((a, b) => `${b.work_date}${b.created_at}`.localeCompare(`${a.work_date}${a.created_at}`))
    .map((w) => ({
      id: w.id,
      label: `${workLabel(w, invoiceNoFor)} (${w.work_date.split("-").reverse().join("/")})`,
      due: Math.round((Number(w.amount) - (paid.get(w.id) ?? 0)) * 100) / 100,
    }));
}

/** Debit = increases what the client owes (work billed, refunds); credit = payments received. */
export function clientLedgerRows(work: ClientWork[], payments: ClientPayment[]): LedgerPrintRow[] {
  return finish([
    ...work.map((w) => ({
      key: `${w.work_date}T${w.created_at}`,
      date: w.work_date,
      particulars: w.bill_no
        ? [`Bill ${w.bill_no}`, AUTO_DETAIL_SHEET.test(w.description ?? "") ? "" : w.description].filter(Boolean).join(" - ")
        : w.description ?? "",
      debit: Number(w.amount),
      credit: 0,
    })),
    ...payments.map((p) => {
      const bill = p.client_work_id ? work.find((w) => w.id === p.client_work_id) : undefined;
      const base = p.note ?? (p.is_refund ? "Refund" : "Payment received");
      return {
        key: `${p.payment_date}T${p.created_at}`,
        date: p.payment_date,
        particulars: bill ? `${base} - against ${workLabel(bill)}` : base,
        debit: p.is_refund ? Number(p.amount) : 0,
        credit: p.is_refund ? 0 : Number(p.amount),
      };
    }),
  ]);
}

export function vendorLedgerRows(bills: VendorBill[], payments: VendorPayment[]): LedgerPrintRow[] {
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
      particulars: p.note ?? (p.is_refund ? "Refund" : "Payment made"),
      debit: p.is_refund ? Number(p.amount) : 0,
      credit: p.is_refund ? 0 : Number(p.amount),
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
    })),
  ]);
}

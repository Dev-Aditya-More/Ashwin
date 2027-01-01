import { todayIST } from "@/lib/today";
import { hasEnded } from "@/lib/project-status";

type Project = { id: string; client_id: string | null; status: string; created_at: string; started_on?: string | null; ended_on?: string | null };
export type DateWork = { id: string; project_id: string | null; client_id: string; amount: number | string; work_date: string; created_at: string; bill_no?: string | null };
export type DatePayment = {
  project_id: string | null; client_id: string; amount: number | string; discount_amount?: number | string | null; is_refund?: boolean | null;
  payment_date: string; created_at: string; client_work_id?: string | null; estimate_id?: string | null;
};
export type Advance = { amount: number; date: string };
export type ProjectDates = {
  /** The day its first Detail Sheet was made; payments never move it. */
  start: string;
  /** Work completed: the newest bill once everything on the project is billed, else the date typed by hand. */
  billed: string | null;
  /** The billed date is a bill's own date, so it is not typed. */
  fromBill: boolean;
  /** Site written on its estimate. */
  site: string | null;
  /** The day nothing was left to receive for the project any more. */
  settled: string | null;
  /** The newest money received from the client for it. */
  advance: Advance | null;
  /** In the Ended list: marked completed, or billed with nothing left to receive. */
  over: boolean;
};

type Entry = { key: string; date: string; /** What it adds to the amount owed. */ owed: number; work: boolean };

/** The day the running balance came down to nothing for the last time; null while money is due or nothing was billed. */
export function settledDay(entries: Entry[]): string | null {
  let run = 0;
  let billed = false;
  let day: string | null = null;
  for (const e of [...entries].sort((a, b) => a.key.localeCompare(b.key))) {
    run = Math.round((run + e.owed) * 100) / 100;
    if (e.work) billed = true;
    if (run > 0) day = null;
    // Work that an advance already covers is settled the day it is billed.
    else if (billed && (!day || e.work)) day = e.date;
  }
  return day;
}

/**
 * Dates of every project, worked out from the ledger so they follow each new bill and payment.
 * Entries not put in a project count for it when it is the client's only one, or when they are recorded against a bill of it.
 */
export function projectDates(
  projects: Project[],
  work: DateWork[],
  payments: DatePayment[],
  estimates: { id: string; client_work_id: string | null; confirmed_at?: string | null; site_name?: string | null }[],
  bills: { estimate_id: string | null; doc_date: string }[],
  today = todayIST()
): Record<string, ProjectDates> {
  const own = new Map<string, string[]>();
  for (const p of projects) if (p.client_id) own.set(p.client_id, [...(own.get(p.client_id) ?? []), p.id]);
  const only = (clientId: string) => (own.get(clientId)?.length === 1 ? own.get(clientId)![0] : null);

  const workProject = new Map(work.map((w) => [w.id, w.project_id ?? only(w.client_id)]));
  const workOfEstimate = new Map(estimates.map((e) => [e.id, e.client_work_id]));
  const isSheet = new Set(estimates.map((e) => e.client_work_id).filter(Boolean));
  const sheetOfWork = new Map(estimates.filter((e) => e.client_work_id).map((e) => [e.client_work_id as string, e]));
  const billOfWork = new Map<string, string>();
  for (const b of bills) {
    const w = b.estimate_id ? workOfEstimate.get(b.estimate_id) : null;
    if (w) billOfWork.set(w, b.doc_date);
  }

  const group = <T>(rows: T[], key: (r: T) => string | null | undefined) => {
    const m = new Map<string, T[]>();
    for (const r of rows) {
      const k = key(r);
      if (!k) continue;
      const list = m.get(k);
      if (list) list.push(r);
      else m.set(k, [r]);
    }
    return m;
  };
  const payProject = (p: DatePayment) => {
    const w = p.client_work_id ?? (p.estimate_id ? workOfEstimate.get(p.estimate_id) : null);
    return p.project_id ?? (w ? workProject.get(w) : null) ?? only(p.client_id);
  };
  const workIn = group(work, (w) => workProject.get(w.id));
  const paidIn = group(payments, payProject);
  const workBy = group(work, (w) => w.client_id);
  const paidBy = group(payments, (p) => p.client_id);

  const entries = (ws: DateWork[], ps: DatePayment[]): Entry[] => [
    ...ws.map((w) => ({ key: `${w.work_date}T${w.created_at}`, date: w.work_date, owed: Number(w.amount) || 0, work: true })),
    ...ps.map((p) => ({
      key: `${p.payment_date}T${p.created_at}`,
      date: p.payment_date,
      owed: p.is_refund ? Number(p.amount) || 0 : -((Number(p.amount) || 0) + (Number(p.discount_amount) || 0)),
      work: false,
    })),
  ];

  const out: Record<string, ProjectDates> = {};
  for (const p of projects) {
    const ws = workIn.get(p.id) ?? [];
    const ps = paidIn.get(p.id) ?? [];
    const sheets = ws.filter((w) => isSheet.has(w.id));
    const made = sheets.map((w) => sheetOfWork.get(w.id)?.confirmed_at).filter((d) => !!d).map((d) => todayIST(new Date(d as string))).sort();
    const days = [todayIST(new Date(p.created_at)), ...ws.map((w) => w.work_date)].sort();
    const billDays = (sheets.length ? sheets.map((w) => billOfWork.get(w.id)) : ws.filter((w) => w.bill_no).map((w) => w.work_date)).map((d) => d ?? "");
    const fromBills = billDays.length && billDays.every(Boolean) ? [...billDays].sort().at(-1)! : null;
    const billed = fromBills ?? (p.ended_on && (p.ended_on <= today || hasEnded(p.status)) ? p.ended_on : null);

    const settled =
      settledDay(entries(ws, ps)) ??
      // Payments of a client with several projects may not say which one they are for; nothing due at all settles every one.
      (ws.length && p.client_id ? settledDay(entries(workBy.get(p.client_id) ?? [], paidBy.get(p.client_id) ?? [])) : null);

    const last = ps
      .filter((x) => !x.is_refund && Number(x.amount) > 0)
      .reduce<DatePayment | null>((a, b) => (!a || `${b.payment_date}T${b.created_at}` > `${a.payment_date}T${a.created_at}` ? b : a), null);

    out[p.id] = {
      start: p.started_on || made[0] || days[0],
      billed,
      fromBill: !!fromBills,
      site: sheets.map((w) => sheetOfWork.get(w.id)?.site_name?.trim()).find(Boolean) ?? null,
      settled,
      advance: last ? { amount: Number(last.amount), date: last.payment_date } : null,
      over: hasEnded(p.status) || !!(billed && settled),
    };
  }
  return out;
}

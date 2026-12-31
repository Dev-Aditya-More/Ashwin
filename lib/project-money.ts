// Money of a project / site, added up from the entries tagged with it. Shared by the dashboard, the project
// pages and the client page.

export type ProjectMoney = {
  /** Work billed to the client. */
  billed: number;
  /** Payments received, refunds taken off. */
  received: number;
  discount: number;
  /** Still to come from the client; negative when they paid in advance. */
  left: number;
  /** Labour work and vendor bills count when they are entered, whether or not they are paid yet. */
  labour: number;
  material: number;
  other: number;
  spent: number;
  /** Billed, less discount and everything spent. */
  profit: number;
  /** Date of the newest entry. */
  last: string;
  entries: number;
};

type Row = { project_id: string | null; amount: number | string; date: string };
export type ProjectRows = {
  work: Row[];
  payments: (Row & { discount_amount?: number | string | null; is_refund?: boolean | null })[];
  labour: Row[];
  bills: Row[];
  expenses: Row[];
};

export const NO_MONEY: ProjectMoney = { billed: 0, received: 0, discount: 0, left: 0, labour: 0, material: 0, other: 0, spent: 0, profit: 0, last: "", entries: 0 };

const r2 = (n: number) => Math.round(n * 100) / 100;

export function projectMoney(rows: ProjectRows): Record<string, ProjectMoney> {
  const out: Record<string, ProjectMoney> = {};
  const each = <R extends Row>(list: R[], add: (m: ProjectMoney, r: R, amount: number) => void) => {
    for (const r of list) {
      if (!r.project_id) continue;
      const m = (out[r.project_id] ??= { ...NO_MONEY });
      add(m, r, Number(r.amount) || 0);
      m.entries++;
      if (r.date > m.last) m.last = r.date;
    }
  };
  each(rows.work, (m, _, a) => (m.billed += a));
  each(rows.payments, (m, r, a) => {
    m.received += r.is_refund ? -a : a;
    if (!r.is_refund) m.discount += Number(r.discount_amount) || 0;
  });
  each(rows.labour, (m, _, a) => (m.labour += a));
  each(rows.bills, (m, _, a) => (m.material += a));
  each(rows.expenses, (m, _, a) => (m.other += a));
  for (const m of Object.values(out)) {
    m.billed = r2(m.billed);
    m.received = r2(m.received);
    m.discount = r2(m.discount);
    m.labour = r2(m.labour);
    m.material = r2(m.material);
    m.other = r2(m.other);
    m.left = r2(m.billed - m.received - m.discount);
    m.spent = r2(m.labour + m.material + m.other);
    m.profit = r2(m.billed - m.discount - m.spent);
  }
  return out;
}

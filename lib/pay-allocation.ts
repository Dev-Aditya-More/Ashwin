// Which of a client's work entries their money has paid for, so every estimate and bill shows its own advance and
// balance. Used by the printed documents and the document lists.

export type AllocWork = { id: string; amount: number | string; work_date: string; created_at?: string | null };
export type AllocPayment = {
  amount: number | string;
  discount_amount?: number | string | null;
  is_refund?: boolean | null;
  payment_date: string;
  created_at?: string | null;
  client_work_id?: string | null;
  estimate_id?: string | null;
};
/** Money received and discount given. */
export type Paid = { cash: number; discount: number };

export type Allocation = {
  byWork: Map<string, Paid>;
  /** Recorded against an estimate that is not in the ledger yet: it is not free for anything else. */
  byOpenEstimate: Map<string, Paid>;
  /** Money still left over after all work is paid. */
  credit: number;
};

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * One client's payments on their work. A payment recorded against an estimate or bill pays that one first; all other
 * money clears the oldest work first. A refund takes back the newest money.
 * `workOf` gives the ledger entry of an estimate, when it has one.
 */
export function allocatePayments(work: AllocWork[], payments: AllocPayment[], workOf: Map<string, string | null>): Allocation {
  const need = new Map(work.map((w) => [w.id, Number(w.amount) || 0]));
  const byWork = new Map<string, Paid>(work.map((w) => [w.id, { cash: 0, discount: 0 }]));
  const byOpenEstimate = new Map<string, Paid>();
  const pool: Paid[] = [];
  let refunds = 0;

  const pay = (id: string, p: Paid): Paid => {
    const got = byWork.get(id)!;
    const room = () => Math.max(0, r2(need.get(id)! - got.cash - got.discount));
    const cash = Math.min(p.cash, room());
    got.cash = r2(got.cash + cash);
    const discount = Math.min(p.discount, room());
    got.discount = r2(got.discount + discount);
    return { cash: r2(p.cash - cash), discount: r2(p.discount - discount) };
  };

  const sorted = [...payments].sort((a, b) => `${a.payment_date}T${a.created_at ?? ""}`.localeCompare(`${b.payment_date}T${b.created_at ?? ""}`));
  for (const p of sorted.filter((x) => !x.is_refund)) {
    const chunk = { cash: Number(p.amount) || 0, discount: Number(p.discount_amount) || 0 };
    const linked = p.client_work_id ?? (p.estimate_id ? workOf.get(p.estimate_id) : undefined);
    if (linked && byWork.has(linked)) pool.push(pay(linked, chunk));
    else if (p.estimate_id && workOf.has(p.estimate_id) && !workOf.get(p.estimate_id)) {
      const held = byOpenEstimate.get(p.estimate_id) ?? { cash: 0, discount: 0 };
      byOpenEstimate.set(p.estimate_id, { cash: r2(held.cash + chunk.cash), discount: r2(held.discount + chunk.discount) });
    } else pool.push(chunk);
  }
  for (const p of sorted.filter((x) => x.is_refund)) {
    let back = Number(p.amount) || 0;
    const linked = p.client_work_id ?? (p.estimate_id ? workOf.get(p.estimate_id) : undefined);
    const from = (linked ? byWork.get(linked) : undefined) ?? (p.estimate_id ? byOpenEstimate.get(p.estimate_id) : undefined);
    if (from) {
      const take = Math.min(back, from.cash);
      from.cash = r2(from.cash - take);
      back = r2(back - take);
    }
    refunds = r2(refunds + back);
  }

  const take = (from: Paid) => {
    const n = Math.min(refunds, from.cash);
    from.cash = r2(from.cash - n);
    refunds = r2(refunds - n);
  };
  for (const chunk of [...pool].reverse()) take(chunk);

  const order = [...work].sort((a, b) => `${a.work_date}T${a.created_at ?? ""}`.localeCompare(`${b.work_date}T${b.created_at ?? ""}`));
  // Refunded more than was lying free: it comes off what paid for the newest work.
  for (const w of [...order].reverse()) take(byWork.get(w.id)!);

  let credit = 0;
  for (let rest of pool) {
    for (const w of order) {
      if (rest.cash <= 0 && rest.discount <= 0) break;
      rest = pay(w.id, rest);
    }
    credit = r2(credit + rest.cash);
  }
  return { byWork, byOpenEstimate, credit };
}

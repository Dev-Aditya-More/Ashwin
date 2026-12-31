import type { CashFlows } from "@/lib/revenue";

export type Expense = {
  id: string;
  expense_date: string;
  category: string;
  amount: number;
  payment_mode: string | null;
  note: string | null;
  created_at?: string;
  /** The project it was spent on (migration 0024). */
  project_id?: string | null;
  project_name?: string | null;
};

/** Income that is not from a client has the same details as an expense. */
export type EntryKind = "expense" | "income";

export type MoneyType = "Client" | "Labour" | "Vendor" | "Other expense" | "Other income";

/** One line of the monthly sheet: money that came in or went out on a day. */
export type MoneyRow = {
  key: string;
  date: string;
  type: MoneyType;
  /** The client, labourer or vendor, or what the expense was for. */
  name: string;
  /** Their ledger page; none for other expenses. */
  href?: string;
  details: string;
  moneyIn: number;
  moneyOut: number;
  /** When it was saved. */
  at?: string | null;
  /** Set for other expenses and other income, which are edited and deleted on the sheet itself. */
  entry?: Expense;
};

export type MoneySheet = {
  /** Newest day first. */
  rows: MoneyRow[];
  /** Refunds are already taken off each of these. `received` includes other income. */
  totals: { received: number; labour: number; vendor: number; other: number; balance: number };
  /** Other expenses added up by type, biggest first. */
  categories: { name: string; amount: number }[];
};

export const INCOME_TYPES = ["Scrap Sale", "Commission", "Rent Received", "Interest", "Other"];

export const EXPENSE_TYPES = [
  "Petrol / Diesel",
  "Transport",
  "Tea & Food",
  "Shop Rent",
  "Electricity Bill",
  "Mobile & Internet",
  "Tools & Repair",
  "Office & Stationery",
  "Staff Salary",
  "Other",
];

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** First and last day of a "YYYY-MM" month. */
export function monthDays(month: string): { from: string; to: string } {
  const [y, m] = month.split("-").map(Number);
  return { from: `${month}-01`, to: `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}` };
}

/** Puts client, labour and vendor payments and the other expenses of a month on one sheet. */
export function buildMoneySheet(flows: CashFlows, expenses: Expense[], income: Expense[] = []): MoneySheet {
  // A refund is a negative payment, so it shows on the opposite side.
  const party = (list: CashFlows["revenue"], type: MoneyType, path: string, receiving: boolean): MoneyRow[] =>
    list.map((r, i) => {
      const cameIn = receiving === r.amount >= 0;
      return {
        key: `${path}${i}`,
        date: r.date,
        type,
        name: r.name ?? "Unknown",
        href: `/admin/${path}/${r.entity}`,
        details: r.description,
        at: r.at,
        moneyIn: cameIn ? Math.abs(r.amount) : 0,
        moneyOut: cameIn ? 0 : Math.abs(r.amount),
      };
    });
  const loose = (e: Expense, type: "Other expense" | "Other income"): MoneyRow => ({
    key: `${type}${e.id}`,
    date: e.expense_date,
    type,
    name: e.category,
    details: [e.project_name, e.payment_mode, e.note].filter(Boolean).join(" · "),
    moneyIn: type === "Other income" ? e.amount : 0,
    moneyOut: type === "Other income" ? 0 : e.amount,
    at: e.created_at,
    entry: e,
  });
  const rows = [
    ...party(flows.revenue, "Client", "clients", true),
    ...party(flows.labour, "Labour", "labour", false),
    ...party(flows.vendor, "Vendor", "vendors", false),
    ...expenses.map((e) => loose(e, "Other expense")),
    ...income.map((e) => loose(e, "Other income")),
  ].sort((a, b) => b.date.localeCompare(a.date) || String(b.at ?? "").localeCompare(String(a.at ?? "")));

  const sum = (list: { amount: number }[]) => round2(list.reduce((s, r) => s + r.amount, 0));
  const received = round2(sum(flows.revenue) + sum(income)), labour = sum(flows.labour), vendor = sum(flows.vendor), other = sum(expenses);

  // "Petrol" and "petrol " are the same type.
  const byType = new Map<string, { name: string; amount: number }>();
  for (const e of expenses) {
    const k = e.category.trim().toLowerCase();
    const g = byType.get(k) ?? { name: e.category.trim(), amount: 0 };
    g.amount = round2(g.amount + e.amount);
    byType.set(k, g);
  }
  return {
    rows,
    totals: { received, labour, vendor, other, balance: round2(received - labour - vendor - other) },
    categories: [...byType.values()].sort((a, b) => b.amount - a.amount),
  };
}

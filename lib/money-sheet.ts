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

export type MoneyType = "Client" | "Labour" | "Vendor" | "Other expense";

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
  /** Set for other expenses, which are edited and deleted on the sheet itself. */
  expense?: Expense;
};

export type MoneySheet = {
  /** Newest day first. */
  rows: MoneyRow[];
  /** Refunds are already taken off each of these. */
  totals: { received: number; labour: number; vendor: number; other: number; balance: number };
  /** Other expenses added up by type, biggest first. */
  categories: { name: string; amount: number }[];
};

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
export function buildMoneySheet(flows: CashFlows, expenses: Expense[]): MoneySheet {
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
        moneyIn: cameIn ? Math.abs(r.amount) : 0,
        moneyOut: cameIn ? 0 : Math.abs(r.amount),
      };
    });
  const rows = [
    ...party(flows.revenue, "Client", "clients", true),
    ...party(flows.labour, "Labour", "labour", false),
    ...party(flows.vendor, "Vendor", "vendors", false),
    ...expenses.map((e): MoneyRow => ({
      key: `x${e.id}`,
      date: e.expense_date,
      type: "Other expense",
      name: e.category,
      details: [e.project_name, e.payment_mode, e.note].filter(Boolean).join(" · "),
      moneyIn: 0,
      moneyOut: e.amount,
      expense: e,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const sum = (list: { amount: number }[]) => round2(list.reduce((s, r) => s + r.amount, 0));
  const received = sum(flows.revenue), labour = sum(flows.labour), vendor = sum(flows.vendor), other = sum(expenses);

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

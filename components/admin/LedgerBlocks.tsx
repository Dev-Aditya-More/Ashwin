import Link from "next/link";
import {
  Phone,
  MessageCircle,
  Users,
  Truck,
  HardHat,
  ArrowRight,
  X,
  FileText,
  Calculator,
  Receipt,
  BarChart3,
  Upload,
  ArrowLeftRight,
} from "lucide-react";
import { formatMoney } from "@/lib/format";
import { buildWhatsappLink, buildWhatsappMessage } from "@/lib/whatsapp";
import type { WhatsappContact } from "@/lib/actions/whatsapp";
import type { MonthlyRow, DailyRow } from "@/lib/actions/dashboard";
import { endOfCurrentMonth } from "@/lib/date-limits";
import { BreakdownCell } from "@/components/admin/BreakdownCell";
import { formatDate } from "@/lib/format";
import { GLOSSARY, type Term } from "@/lib/glossary";
import { InfoTip } from "@/components/admin/InfoTip";
import { ClientName } from "@/components/admin/docs/shared";

/** First and last day of a "YYYY-MM" month. */
function monthRange(key: string) {
  const [y, m] = key.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${key}-01`, to: `${key}-${String(last).padStart(2, "0")}` };
}
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function SummaryTile({
  label,
  value,
  tone,
  info,
}: {
  label: string;
  value: number;
  tone: "emerald" | "rose" | "amber" | "blue";
  info?: Term;
}) {
  const toneClass = {
    emerald: "bg-emerald-50 text-emerald-700",
    rose: "bg-rose-50 text-rose-700",
    amber: "bg-amber-50 text-amber-700",
    blue: "bg-blue-50 text-blue-700",
  }[tone];

  return (
    <div className={`rounded-xl border border-[var(--border)] p-4 ${toneClass}`}>
      <p className="text-xs flex items-center gap-1">
        {label}
        {info && <InfoTip term={info} />}
      </p>
      <p className="text-xl font-semibold mt-1">{formatMoney(value)}</p>
    </div>
  );
}

export function QuickAccess() {
  const links = [
    { label: "Client Ledger", href: "/admin/clients", icon: Users, tone: "text-emerald-600" },
    { label: "Vendor Ledger", href: "/admin/vendors", icon: Truck, tone: "text-rose-600" },
    { label: "Labour Ledger", href: "/admin/labour", icon: HardHat, tone: "text-amber-600" },
    { label: "Quotation", href: "/admin/quotations", icon: FileText, tone: "text-[var(--brand-2)]" },
    { label: "Estimate", href: "/admin/estimates", icon: Calculator, tone: "text-[var(--brand-2)]" },
    { label: "GST & Invoices", href: "/admin/invoices", icon: Receipt, tone: "text-[var(--brand-2)]" },
    { label: "Transactions", href: "/admin/transactions", icon: ArrowLeftRight, tone: "text-[var(--text-secondary)]" },
    { label: "Reports & Registers", href: "/admin/reports", icon: BarChart3, tone: "text-[var(--text-secondary)]" },
    { label: "Import & Backup", href: "/admin/import", icon: Upload, tone: "text-[var(--text-secondary)]" },
  ];

  return (
    <div className="rounded-xl border border-[var(--border)] bg-white overflow-hidden">
      <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-2)]">
        <p className="font-semibold text-sm">Quick Access</p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 [&>*]:border-b [&>*]:border-r [&>*]:border-[var(--border)]">
        {links.map((l) => {
          const Icon = l.icon;
          return (
            <Link
              key={l.href}
              href={l.href}
              className="flex items-center justify-center gap-2 px-4 py-4 text-sm font-medium hover:bg-[var(--bg-2)] transition-colors"
            >
              <Icon className={`size-4 ${l.tone}`} />
              {l.label}
              <ArrowRight className="size-3.5 text-[var(--text-muted)]" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}

const PARTS = [
  ["revenue", "Received"],
  ["labour", "Labour"],
  ["vendor", "Vendors"],
  ["expenses", "Expenses"],
] as const;

export function MonthlyPerformance({
  rows,
  dailyRows,
  from,
  to,
}: {
  rows: MonthlyRow[];
  /** When present (a date range was applied), shown day-by-day instead of the FY month rows. */
  dailyRows?: DailyRow[];
  from?: string;
  to?: string;
}) {
  const filtering = !!dailyRows;
  const totalRows = filtering ? dailyRows! : rows;
  const totals = totalRows.reduce(
    (acc, r) => ({
      revenue: acc.revenue + r.revenue,
      labour: acc.labour + r.labour,
      vendor: acc.vendor + r.vendor,
      expenses: acc.expenses + r.expenses,
      net: acc.net + r.net,
    }),
    { revenue: 0, labour: 0, vendor: 0, expenses: 0, net: 0 }
  );
  // Phones list only the months or days that had money in or out.
  const phoneRows = (
    filtering
      ? dailyRows!.map((d) => ({ ...d, from: d.key, to: d.key, label: formatDate(d.key), href: undefined }))
      : rows.map((m) => ({ ...m, ...monthRange(m.key), label: `${m.month} ${m.year}`, href: `/admin?from=${monthRange(m.key).from}&to=${monthRange(m.key).to}` }))
  ).filter((r) => r.revenue || r.labour || r.vendor || r.expenses);

  return (
    <div className="rounded-xl border border-[var(--border)] bg-white overflow-hidden">
      <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-2)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <p className="font-semibold text-sm flex items-center">
          {filtering ? "Performance - Day by Day" : "FY Monthly Performance"}
          <InfoTip term={GLOSSARY.performance} className="ml-1.5" />
        </p>
        <form action="/admin" className="flex flex-wrap items-center gap-1.5">
          <input
            type="date"
            name="from"
            defaultValue={from}
            max={endOfCurrentMonth()}
            className="h-8 rounded-md border border-[var(--border)] bg-white px-2 text-xs"
            aria-label="From date"
          />
          <span className="text-xs text-[var(--text-muted)]">to</span>
          <input
            type="date"
            name="to"
            defaultValue={to}
            max={endOfCurrentMonth()}
            className="h-8 rounded-md border border-[var(--border)] bg-white px-2 text-xs"
            aria-label="To date"
          />
          <button
            type="submit"
            className="h-8 px-3 rounded-md text-xs font-medium bg-[var(--brand-2)] text-white hover:opacity-90 transition-opacity"
          >
            View Day-wise
          </button>
          {filtering && (
            <Link
              href="/admin"
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center gap-1 ml-1"
            >
              <X className="size-3" /> Clear
            </Link>
          )}
        </form>
      </div>
      <div className="md:hidden">
        {totalRows.length > 0 && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-b border-[var(--border)] px-4 py-3">
            <div className="col-span-2 flex items-baseline justify-between">
              <dt className="text-sm font-semibold">Total left</dt>
              <dd className={`text-lg font-semibold tabular-nums ${totals.net < 0 ? "text-rose-600" : "text-emerald-600"}`}>{formatMoney(totals.net)}</dd>
            </div>
            {PARTS.map(([c, label]) => (
              <div key={c} className="min-w-0">
                <dt className="text-[11px] text-[var(--text-muted)]">{label}</dt>
                <dd className="text-sm font-semibold tabular-nums">{formatMoney(totals[c])}</dd>
              </div>
            ))}
          </dl>
        )}
        <ul className="divide-y divide-[var(--border)]">
          {phoneRows.map((r) => (
            <li key={r.key} className="px-4 py-3 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                {r.href ? <Link href={r.href} className="font-medium text-[var(--brand-2)]">{r.label}</Link> : <span className="font-medium">{r.label}</span>}
                <BreakdownCell category="net" value={r.net} from={r.from} to={r.to} label={r.label} className={`font-semibold tabular-nums ${r.net < 0 ? "text-rose-600" : "text-emerald-600"}`} />
              </div>
              <div className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                {PARTS.filter(([c]) => r[c]).map(([c, label]) => (
                  <div key={c} className="flex justify-between gap-2">
                    <span className="text-[var(--text-muted)]">{label}</span>
                    <BreakdownCell category={c} value={r[c]} from={r.from} to={r.to} label={r.label} className="tabular-nums" />
                  </div>
                ))}
              </div>
            </li>
          ))}
          {phoneRows.length === 0 && <li className="px-4 py-8 text-center text-sm text-[var(--text-muted)]">{filtering ? "No activity in that range." : "No money in or out yet this year."}</li>}
        </ul>
      </div>
      <div className="hidden overflow-x-auto md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{filtering ? "Date" : "Month"}</TableHead>
              <TableHead className="text-right">
                <span className="inline-flex items-center gap-1">Revenue <InfoTip term={GLOSSARY.revenue} /></span>
              </TableHead>
              <TableHead className="text-right">
                <span className="inline-flex items-center gap-1">Labour <InfoTip term={GLOSSARY.labourFlow} /></span>
              </TableHead>
              <TableHead className="text-right">
                <span className="inline-flex items-center gap-1">Vendor <InfoTip term={GLOSSARY.vendorFlow} /></span>
              </TableHead>
              <TableHead className="text-right">
                <span className="inline-flex items-center gap-1">Expenses <InfoTip term={GLOSSARY.expensesFlow} /></span>
              </TableHead>
              <TableHead className="text-right">
                <span className="inline-flex items-center gap-1">Net <InfoTip term={GLOSSARY.net} /></span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtering
              ? dailyRows!.map((d) => {
                  const hasActivity = d.revenue > 0 || d.labour > 0 || d.vendor > 0 || d.expenses > 0;
                  return (
                    <TableRow key={d.key}>
                      <TableCell className={hasActivity ? "font-medium" : "font-medium text-[var(--text-muted)]"}>
                        {d.label}
                      </TableCell>
                      {(["revenue", "labour", "vendor", "expenses"] as const).map((c) => (
                        <TableCell key={c} className="text-right">
                          {d[c] ? (
                            <BreakdownCell category={c} value={d[c]} from={d.key} to={d.key} label={formatDate(d.key)} />
                          ) : (
                            "-"
                          )}
                        </TableCell>
                      ))}
                      <TableCell
                        className={`text-right font-medium ${
                          !hasActivity ? "text-[var(--text-muted)]" : d.net < 0 ? "text-rose-600" : "text-emerald-600"
                        }`}
                      >
                        {hasActivity ? (
                          <BreakdownCell category="net" value={d.net} from={d.key} to={d.key} label={formatDate(d.key)} />
                        ) : (
                          "-"
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              : rows.map((m) => {
                  const hasActivity = m.revenue > 0 || m.labour > 0 || m.vendor > 0 || m.expenses > 0;
                  const range = monthRange(m.key);
                  const label = `${m.month} ${m.year}`;
                  return (
                    <TableRow key={m.key}>
                      <TableCell className="font-medium">
                        {hasActivity ? (
                          <Link
                            href={`/admin?from=${range.from}&to=${range.to}`}
                            className="text-[var(--brand-2)] hover:underline"
                            title="Open this month day-wise"
                          >
                            {m.month}
                          </Link>
                        ) : (
                          <span className="text-[var(--text-muted)]">{m.month}</span>
                        )}
                      </TableCell>
                      {(["revenue", "labour", "vendor", "expenses"] as const).map((c) => (
                        <TableCell key={c} className="text-right">
                          {m[c] ? (
                            <BreakdownCell category={c} value={m[c]} from={range.from} to={range.to} label={label} />
                          ) : (
                            "-"
                          )}
                        </TableCell>
                      ))}
                      <TableCell
                        className={`text-right font-medium ${
                          !hasActivity ? "text-[var(--text-muted)]" : m.net < 0 ? "text-rose-600" : "text-emerald-600"
                        }`}
                      >
                        {hasActivity ? (
                          <BreakdownCell category="net" value={m.net} from={range.from} to={range.to} label={label} />
                        ) : (
                          "-"
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
            {filtering && dailyRows!.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-[var(--text-muted)] py-8">
                  No activity in that range.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
          {totalRows.length > 0 && (
            <TableFooter>
              <TableRow>
                <TableCell>Total</TableCell>
                <TableCell className="text-right">{formatMoney(totals.revenue)}</TableCell>
                <TableCell className="text-right">{formatMoney(totals.labour)}</TableCell>
                <TableCell className="text-right">{formatMoney(totals.vendor)}</TableCell>
                <TableCell className="text-right">{formatMoney(totals.expenses)}</TableCell>
                <TableCell
                  className={`text-right ${totals.net < 0 ? "text-rose-600" : "text-emerald-600"}`}
                >
                  {formatMoney(totals.net)}
                </TableCell>
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </div>
    </div>
  );
}

export type LedgerRow = { id: string; name: string; phone: string | null; balance: number };

export function LedgerTable({
  title,
  category,
  rows,
  tone,
}: {
  title: string;
  category: WhatsappContact["category"];
  rows: LedgerRow[];
  tone: "emerald" | "amber" | "rose";
}) {
  const toneClass = {
    emerald: "text-emerald-600",
    amber: "text-amber-600",
    rose: "text-rose-600",
  }[tone];
  const totalBalance = rows.reduce((a, r) => a + r.balance, 0);

  return (
    <div className="rounded-xl border border-[var(--border)] bg-white overflow-hidden">
      <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-2)] flex items-center justify-between">
        <p className="font-semibold text-sm">{title}</p>
        <p className="text-xs text-[var(--text-muted)]">{rows.length} outstanding</p>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Contact</TableHead>
            <TableHead className="text-right">
              <span className="inline-flex items-center gap-1">Balance <InfoTip term={GLOSSARY.ledgerBalance} /></span>
            </TableHead>
            <TableHead className="text-center w-24">Contact</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => {
            const contact: WhatsappContact = {
              id: r.id,
              name: r.name,
              phone: r.phone,
              balance: r.balance,
              category,
            };
            const message = buildWhatsappMessage(contact) ?? "";
            return (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{category === "Client" ? <ClientName id={r.id} name={r.name} /> : r.name}</TableCell>
                <TableCell className="text-[var(--text-muted)]">{r.phone ?? "-"}</TableCell>
                <TableCell className={`text-right font-medium ${toneClass}`}>
                  {formatMoney(r.balance)}
                </TableCell>
                <TableCell>
                  <div className="flex items-center justify-center gap-1.5">
                    {r.phone ? (
                      <>
                        <a
                          href={`tel:${r.phone}`}
                          className="size-7 rounded-full flex items-center justify-center text-[var(--brand-2)] hover:bg-blue-50 transition-colors"
                          title="Call"
                        >
                          <Phone className="size-3.5" />
                        </a>
                        <a
                          href={buildWhatsappLink(r.phone, message)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="size-7 rounded-full flex items-center justify-center text-[var(--accent-green)] hover:bg-emerald-50 transition-colors"
                          title="WhatsApp"
                        >
                          <MessageCircle className="size-3.5" />
                        </a>
                      </>
                    ) : (
                      <span className="text-xs text-[var(--text-muted)]">No phone</span>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={4} className="text-center text-[var(--text-muted)] py-6">
                Nothing outstanding. 🎉
              </TableCell>
            </TableRow>
          )}
        </TableBody>
        {rows.length > 0 && (
          <TableFooter>
            <TableRow>
              <TableCell colSpan={2}>Total</TableCell>
              <TableCell className={`text-right font-medium ${toneClass}`}>
                {formatMoney(totalBalance)}
              </TableCell>
              <TableCell />
            </TableRow>
          </TableFooter>
        )}
      </Table>
    </div>
  );
}

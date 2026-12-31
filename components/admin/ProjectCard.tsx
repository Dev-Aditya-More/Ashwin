import Link from "next/link";
import { formatMoney } from "@/lib/format";
import { NO_MONEY, type ProjectMoney } from "@/lib/project-money";
import { STATUS_LABEL, STATUS_TONE } from "@/lib/project-status";

/** One project at a glance: how much of the bill came in, what was spent and what is earned so far. */
export function ProjectCard({
  project,
  money = NO_MONEY,
}: {
  project: { id: string; name: string; status?: string; client_name?: string | null };
  money?: ProjectMoney;
}) {
  const status = project.status ?? "";
  const cleared = money.billed > 0 ? Math.min(100, Math.max(0, Math.round(((money.received + money.discount) / money.billed) * 100))) : 0;
  return (
    <Link
      href={`/admin/projects/${project.id}`}
      className="block min-w-0 rounded-xl border border-[var(--border)] bg-white p-4 transition-colors hover:border-[var(--brand-2)] hover:bg-[var(--bg-2)]"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold">{project.name}</p>
          {project.client_name && <p className="truncate text-xs text-[var(--text-muted)]">{project.client_name}</p>}
        </div>
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs ${STATUS_TONE[status] ?? ""}`}>{STATUS_LABEL[status] ?? status}</span>
      </div>
      {money.entries === 0 ? (
        <p className="mt-3 text-sm text-[var(--text-muted)]">No entries yet. Open it to add work, bills and expenses.</p>
      ) : (
        <>
          <div className="mt-3 flex justify-between gap-2 text-xs text-[var(--text-muted)]">
            <span>Received {formatMoney(money.received)}</span>
            <span>{money.billed > 0 ? `of ${formatMoney(money.billed)} billed` : "Nothing billed yet"}</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--bg-2)]">
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${cleared}%` }} />
          </div>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
            <Figure label={money.left < 0 ? "Advance" : "To receive"} value={Math.abs(money.left)} tone={money.left > 0 ? "text-amber-600" : "text-emerald-600"} />
            <Figure label="Spent" value={money.spent} tone="text-rose-600" />
            {money.billed > 0 && <Figure label={money.profit < 0 ? "Loss so far" : "Profit so far"} value={Math.abs(money.profit)} tone={money.profit < 0 ? "text-rose-600" : "text-emerald-600"} />}
          </dl>
        </>
      )}
    </Link>
  );
}

function Figure({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-[var(--text-muted)]">{label}</dt>
      <dd className={`truncate font-semibold tabular-nums ${tone}`}>{formatMoney(value)}</dd>
    </div>
  );
}

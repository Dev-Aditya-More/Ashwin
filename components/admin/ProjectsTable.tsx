"use client";

import { useState } from "react";
import Link from "next/link";
import { formatDate, formatMoney } from "@/lib/format";
import { AddValue, EditableName } from "@/components/admin/EditableCell";
import { EditProjectDialog } from "@/components/admin/dialogs/ProjectDialogs";
import { DataTable, type Column } from "@/components/admin/DataTable";
import type { ProjectStatus } from "@/lib/types";
import { hasEnded, startDay, STATUS_LABEL, STATUS_TONE, type Advance } from "@/lib/project-status";

export type ProjectRow = {
  id: string;
  name: string;
  client_id: string | null;
  client_name: string | null;
  site_address: string | null;
  status: ProjectStatus;
  created_at: string;
  started_on?: string | null;
  ended_on?: string | null;
  /** Newest money received from the client for it. */
  advance?: Advance | null;
};

/** Each project with its site, dates and last advance. The rest of the money is in the client's ledger, one tap away. */
export function ProjectsTable({
  rows,
  clients,
  limit,
  hideClient,
}: {
  rows: ProjectRow[];
  clients: { id: string; name: string }[];
  /** Show only the newest few, without search (dashboard, client page). */
  limit?: number;
  /** On the client's own page. */
  hideClient?: boolean;
}) {
  const [ended, setEnded] = useState(false);
  const [row, setRow] = useState<ProjectRow | null>(null);
  const [open, setOpen] = useState(false);
  const edit = (p: ProjectRow) => {
    setRow(p);
    setOpen(true);
  };
  const list = rows.filter((p) => hasEnded(p.status) === ended);
  const count = (e: boolean) => rows.filter((p) => hasEnded(p.status) === e).length;

  const name = (p: ProjectRow) => <EditableName href={`/admin/projects/${p.id}`} name={p.name} onEdit={() => edit(p)} />;
  const client = (p: ProjectRow) =>
    p.client_id && p.client_name ? (
      <Link href={`/admin/clients/${p.client_id}`} className="text-[var(--brand-2)] hover:underline">
        {p.client_name}
      </Link>
    ) : (
      <AddValue what="client" onClick={() => edit(p)} />
    );
  const status = (p: ProjectRow) => <span className={`rounded-full border px-2 py-0.5 text-xs ${STATUS_TONE[p.status] ?? ""}`}>{STATUS_LABEL[p.status] ?? p.status}</span>;
  const site = (p: ProjectRow) => p.site_address || <AddValue what="site address" onClick={() => edit(p)} />;
  const started = (p: ProjectRow) => formatDate(startDay(p));
  const advance = (p: ProjectRow) =>
    p.advance ? (
      <>
        <span className="font-medium text-emerald-600">{formatMoney(p.advance.amount)}</span>
        <span className="block text-[11px] text-[var(--text-muted)]">{formatDate(p.advance.date)}</span>
      </>
    ) : (
      "None yet"
    );
  const endDay = (p: ProjectRow) => (p.ended_on ? formatDate(p.ended_on) : <AddValue what="end date" onClick={() => edit(p)} />);

  const tabs = (
    <div role="group" aria-label="Show projects" className="inline-flex gap-1 rounded-lg bg-[var(--bg-2)] p-1">
      {[false, true].map((e) => (
        <button
          key={String(e)}
          type="button"
          aria-pressed={ended === e}
          onClick={() => setEnded(e)}
          className={`min-h-8 rounded-md px-3 text-xs font-medium ${ended === e ? "bg-white shadow-sm" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"}`}
        >
          {e ? "Ended" : "Ongoing"} ({count(e)})
        </button>
      ))}
    </div>
  );
  const empty = ended ? "No ended projects yet." : "No ongoing projects. One is added by itself when you make a Detail Sheet.";
  const muted = "text-[var(--text-muted)]";

  const columns: Column<ProjectRow>[] = [
    { id: "name", header: "Project", value: (p) => p.name, filter: "text", cell: name },
    { id: "client", header: "Client", value: (p) => p.client_name ?? "", cell: client },
    { id: "site", header: "Site Address", value: (p) => p.site_address ?? "", cell: site, filter: "text", className: muted },
    { id: "status", header: "Status", value: (p) => STATUS_LABEL[p.status] ?? p.status, cell: status },
    { id: "started", header: "Start", value: startDay, cell: started, filter: "date", className: muted },
    { id: "ended", header: ended ? "End" : "Planned End", value: (p) => p.ended_on ?? "", cell: endDay, filter: "date", className: muted },
    { id: "advance", header: "Last Advance", value: (p) => p.advance?.amount ?? 0, cell: advance, filter: "range", align: "right", className: muted },
  ];

  return (
    <>
      {limit === undefined ? (
        <DataTable key={String(ended)} title={tabs} rows={list} rowKey={(p) => p.id} empty={empty} searchPlaceholder="Search projects…" columns={columns} />
      ) : (
        <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-white">
          <div className="border-b border-[var(--border)] px-4 py-2.5">{tabs}</div>
          <ul className="divide-y divide-[var(--border)]">
            {list.slice(0, limit).map((p) => (
              <li key={p.id} className="space-y-2 px-4 py-3 text-sm lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-center lg:gap-6 lg:space-y-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {name(p)}
                    {!hideClient && <div className="truncate">{client(p)}</div>}
                  </div>
                  <span className="shrink-0">{status(p)}</span>
                </div>
                <dl className="grid grid-cols-3 gap-x-3 gap-y-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
                  {([
                    ["Site address", site(p), "col-span-3 lg:col-span-1"],
                    ["Start", started(p), ""],
                    [ended ? "End" : "Planned end", endDay(p), ""],
                    ["Last advance", advance(p), ""],
                  ] as const).map(([label, value, cls]) => (
                    <div key={label} className={`min-w-0 ${cls}`}>
                      <dt className={`text-[11px] ${muted}`}>{label}</dt>
                      <dd className="break-words text-xs">{value}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
            {list.length === 0 && <li className={`px-4 py-6 text-center text-sm ${muted}`}>{empty}</li>}
          </ul>
          {list.length > limit && (
            <Link href="/admin/projects" className="block border-t border-[var(--border)] px-4 py-2 text-center text-xs font-medium text-[var(--brand-2)] hover:underline">
              View all {list.length}
            </Link>
          )}
        </div>
      )}
      {row && <EditProjectDialog key={row.id} project={row} clients={clients} open={open} onOpenChange={setOpen} />}
    </>
  );
}

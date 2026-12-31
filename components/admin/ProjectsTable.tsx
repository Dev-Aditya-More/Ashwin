"use client";

import { useState } from "react";
import Link from "next/link";
import { formatDate } from "@/lib/format";
import { AddValue, EditableName } from "@/components/admin/EditableCell";
import { EditProjectDialog } from "@/components/admin/dialogs/ProjectDialogs";
import { DataTable, type Column } from "@/components/admin/DataTable";
import type { ProjectStatus } from "@/lib/types";
import { hasEnded, STATUS_LABEL, STATUS_TONE } from "@/lib/project-status";
import { todayIST } from "@/lib/today";

export type ProjectRow = {
  id: string;
  name: string;
  client_id: string | null;
  client_name: string | null;
  site_address: string | null;
  status: ProjectStatus;
  created_at: string;
  ended_on?: string | null;
};

/** Projects without any money: that is in the client's ledger, one tap away on the client's name. */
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
  const started = (p: ProjectRow) => formatDate(todayIST(new Date(p.created_at)));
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
    { id: "site", header: "Site Address", value: (p) => p.site_address ?? "", cell: (p) => p.site_address || <AddValue what="site address" onClick={() => edit(p)} />, filter: "text", className: muted },
    { id: "status", header: "Status", value: (p) => STATUS_LABEL[p.status] ?? p.status, cell: status },
    { id: "started", header: "Started", value: (p) => todayIST(new Date(p.created_at)), cell: started, filter: "date", align: "right", className: muted },
    ...(ended ? [{ id: "ended", header: "Ended", value: (p: ProjectRow) => p.ended_on ?? "", cell: endDay, filter: "date" as const, align: "right" as const, className: muted }] : []),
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
              <li key={p.id} className="flex items-center gap-3 px-4 py-2 text-sm">
                <div className="min-w-0 flex-1 sm:grid sm:grid-cols-2 sm:items-center sm:gap-3">
                  {name(p)}
                  {!hideClient && <div className="truncate">{client(p)}</div>}
                </div>
                <div className={`shrink-0 text-right text-xs ${muted}`}>
                  {ended ? <>Ended {endDay(p)}</> : <span className="flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-3">{status(p)} <span>{started(p)}</span></span>}
                </div>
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

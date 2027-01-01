"use client";

import { useState } from "react";
import Link from "next/link";
import { formatDate, formatMoney } from "@/lib/format";
import { AddValue, EditableName } from "@/components/admin/EditableCell";
import { EditProjectDialog } from "@/components/admin/dialogs/ProjectDialogs";
import { DataTable, PhoneCard, type Column } from "@/components/admin/DataTable";
import type { ProjectStatus } from "@/lib/types";
import type { Advance } from "@/lib/project-dates";
import { STATUS_LABEL, STATUS_TONE } from "@/lib/project-status";
import { EditClientButton } from "@/components/admin/docs/shared";

export type ProjectRow = {
  id: string;
  name: string;
  client_id: string | null;
  client_name: string | null;
  /** The client's address: every site of theirs is there. */
  address: string | null;
  status: ProjectStatus;
  start: string;
  /** Work completed. */
  billed: string | null;
  /** That date comes from the bill, so it is not typed. */
  fromBill: boolean;
  /** Nothing left to receive since this day. */
  settled: string | null;
  /** Newest money received from the client for it. */
  advance: Advance | null;
  over: boolean;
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
  const [openId, setOpenId] = useState<string | null>(null);
  const [row, setRow] = useState<ProjectRow | null>(null);
  const [open, setOpen] = useState(false);
  const edit = (p: ProjectRow) => {
    setRow(p);
    setOpen(true);
  };
  const list = rows.filter((p) => p.over === ended);
  const count = (e: boolean) => rows.filter((p) => p.over === e).length;

  const name = (p: ProjectRow) => <EditableName href={`/admin/projects/${p.id}`} name={p.name} onEdit={() => edit(p)} />;
  const client = (p: ProjectRow) =>
    p.client_id && p.client_name ? (
      <Link href={`/admin/clients/${p.client_id}`} className="text-[var(--brand-2)] hover:underline">
        {p.client_name}
      </Link>
    ) : (
      <AddValue what="client" onClick={() => edit(p)} />
    );
  const state = (p: ProjectRow) => (p.over ? "completed" : p.status);
  const status = (p: ProjectRow) => <span className={`whitespace-nowrap rounded-full border px-2 py-0.5 text-xs ${STATUS_TONE[state(p)] ?? ""}`}>{STATUS_LABEL[state(p)] ?? state(p)}</span>;
  const address = (p: ProjectRow) =>
    p.address || (p.client_id && p.client_name ? <EditClientButton id={p.client_id} name={p.client_name} add="address" /> : <AddValue what="client" onClick={() => edit(p)} />);
  const started = (p: ProjectRow) => formatDate(p.start);
  const advance = (p: ProjectRow) =>
    p.advance ? (
      <>
        <span className="font-medium text-emerald-600">{formatMoney(p.advance.amount)}</span>
        <span className="block text-[11px] text-[var(--text-muted)]">{formatDate(p.advance.date)}</span>
      </>
    ) : (
      "None yet"
    );
  const billed = (p: ProjectRow) => (p.billed ? formatDate(p.billed) : "Not billed yet");
  const settled = (p: ProjectRow) => (p.settled ? <span className="text-emerald-600">{formatDate(p.settled)}</span> : "Not settled yet");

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
    { id: "name", header: "Project", value: (p) => p.name, filter: "text", cell: name, card: "title" },
    ...(hideClient ? [] : [{ id: "client", header: "Client", value: (p: ProjectRow) => p.client_name ?? "", cell: client, card: "sub" as const, showEmpty: true }]),
    { id: "status", header: "Status", value: (p) => STATUS_LABEL[state(p)] ?? state(p), cell: status, card: "end" },
    { id: "address", header: "Site Address", value: (p) => p.address ?? "", cell: address, filter: "text", className: muted, showEmpty: true },
    { id: "start", header: "Start", value: (p) => p.start, cell: started, filter: "date", className: muted },
    { id: "billed", header: "Billed Date", value: (p) => p.billed ?? "", cell: billed, filter: "date", className: muted, showEmpty: true },
    { id: "settled", header: "Payment Settled", value: (p) => p.settled ?? "", cell: settled, filter: "date", className: muted, showEmpty: true },
    { id: "advance", header: "Last Advance", value: (p) => p.advance?.amount ?? 0, cell: advance, filter: "range", align: "right", className: muted, showEmpty: true },
  ];

  return (
    <>
      {limit === undefined ? (
        <DataTable key={String(ended)} title={tabs} rows={list} rowKey={(p) => p.id} empty={empty} searchPlaceholder="Search projects…" columns={columns} />
      ) : (
        <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-white">
          <div className="border-b border-[var(--border)] px-4 py-2.5">{tabs}</div>
          <ul className="divide-y divide-[var(--border)] md:hidden">
            {list.slice(0, limit).map((p) => (
              <PhoneCard key={p.id} row={p} columns={columns} open={openId === p.id} onToggle={() => setOpenId(openId === p.id ? null : p.id)} />
            ))}
          </ul>
          <ul className="hidden divide-y divide-[var(--border)] md:block">
            {list.slice(0, limit).map((p) => (
              <li key={p.id} className="grid gap-2 px-4 py-3 text-sm lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-center lg:gap-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {name(p)}
                    {!hideClient && <div className="truncate">{client(p)}</div>}
                  </div>
                  <span className="shrink-0 pt-1">{status(p)}</span>
                </div>
                <dl className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr] gap-x-4">
                  {([
                    ["Site address", address(p)],
                    ["Start", started(p)],
                    ["Billed date", billed(p)],
                    ["Payment settled", settled(p)],
                    ["Last advance", advance(p)],
                  ] as const).map(([label, value]) => (
                    <div key={label} className="min-w-0">
                      <dt className={`text-[11px] ${muted}`}>{label}</dt>
                      <dd className="break-words text-xs">{value}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
          {list.length === 0 && <p className={`px-4 py-6 text-center text-sm ${muted}`}>{empty}</p>}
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

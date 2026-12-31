"use client";

import { useState } from "react";
import { formatDate, formatMoney } from "@/lib/format";
import type { ProjectMoney } from "@/lib/project-money";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { AddValue, EditableName } from "@/components/admin/EditableCell";
import { EditProjectDialog } from "@/components/admin/dialogs/ProjectDialogs";
import type { ProjectStatus } from "@/lib/types";
import { STATUS_LABEL, STATUS_TONE } from "@/lib/project-status";

type ProjectRow = { id: string; name: string; client_id: string | null; client_name: string | null; site_address: string | null; status: ProjectStatus; created_at: string; money: ProjectMoney };


const amount = (id: "billed" | "received" | "left" | "spent" | "profit", header: string, tone: (n: number) => string): Column<ProjectRow> => ({
  id,
  header,
  value: (p) => p.money[id],
  cell: (p) => (p.money[id] ? <span className={tone(p.money[id])}>{formatMoney(p.money[id])}</span> : "-"),
  filter: "range",
  align: "right",
});

export function ProjectsTable({ rows, clients }: { rows: ProjectRow[]; clients: { id: string; name: string }[] }) {
  const [row, setRow] = useState<ProjectRow | null>(null);
  const [open, setOpen] = useState(false);
  const edit = (p: ProjectRow) => {
    setRow(p);
    setOpen(true);
  };
  return (
    <>
    <DataTable
      rows={rows}
      rowKey={(p) => p.id}
      empty="No projects yet. Add your first project/site to get started."
      searchPlaceholder="Search projects…"
      columns={[
        {
          id: "name",
          header: "Project",
          value: (p) => p.name,
          filter: "text",
          cell: (p) => <EditableName href={`/admin/projects/${p.id}`} name={p.name} onEdit={() => edit(p)} />,
        },
        { id: "client", header: "Client", value: (p) => p.client_name ?? "", cell: (p) => p.client_name || <AddValue what="client" onClick={() => edit(p)} />, className: "text-[var(--text-muted)]" },
        { id: "site", header: "Site Address", value: (p) => p.site_address ?? "", cell: (p) => p.site_address || <AddValue what="site address" onClick={() => edit(p)} />, filter: "text", className: "text-[var(--text-muted)]" },
        {
          id: "status",
          header: "Status",
          value: (p) => STATUS_LABEL[p.status] ?? p.status,
          cell: (p) => <span className={`rounded-full border px-2 py-0.5 text-xs ${STATUS_TONE[p.status] ?? ""}`}>{STATUS_LABEL[p.status] ?? p.status}</span>,
        },
        amount("billed", "Billed", () => ""),
        amount("received", "Received", () => "text-emerald-600"),
        amount("left", "To Receive", (n) => (n > 0 ? "text-amber-600" : "text-emerald-600")),
        amount("spent", "Spent", () => "text-rose-600"),
        amount("profit", "Profit So Far", (n) => (n < 0 ? "font-medium text-rose-600" : "font-medium text-emerald-600")),
        { id: "created", header: "Created", value: (p) => p.created_at, cell: (p) => formatDate(p.created_at), filter: "date", align: "right", className: "text-[var(--text-muted)]" },
      ]}
    />
    {row && <EditProjectDialog project={row} clients={clients} open={open} onOpenChange={setOpen} />}
    </>
  );
}

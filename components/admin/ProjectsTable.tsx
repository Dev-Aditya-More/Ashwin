"use client";

import Link from "next/link";
import { formatDate } from "@/lib/format";
import { DataTable } from "@/components/admin/DataTable";
import { STATUS_LABEL, STATUS_TONE } from "@/lib/project-status";

type ProjectRow = { id: string; name: string; client_name: string | null; site_address: string | null; status: string; created_at: string };


export function ProjectsTable({ rows }: { rows: ProjectRow[] }) {
  return (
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
          cell: (p) => (
            <Link href={`/admin/projects/${p.id}`} className="font-medium hover:underline">
              {p.name}
            </Link>
          ),
        },
        { id: "client", header: "Client", value: (p) => p.client_name ?? "", cell: (p) => p.client_name ?? "-", className: "text-[var(--text-muted)]" },
        { id: "site", header: "Site Address", value: (p) => p.site_address ?? "", cell: (p) => p.site_address ?? "-", filter: "text", className: "text-[var(--text-muted)]" },
        {
          id: "status",
          header: "Status",
          value: (p) => STATUS_LABEL[p.status] ?? p.status,
          cell: (p) => <span className={`rounded-full border px-2 py-0.5 text-xs ${STATUS_TONE[p.status] ?? ""}`}>{STATUS_LABEL[p.status] ?? p.status}</span>,
        },
        { id: "created", header: "Created", value: (p) => p.created_at, cell: (p) => formatDate(p.created_at), filter: "date", align: "right", className: "text-[var(--text-muted)]" },
      ]}
    />
  );
}

import { getProjectMoney, listProjects, listClientsForSelect } from "@/lib/actions/projects";
import { AddProjectDialog } from "@/components/admin/dialogs/ProjectDialogs";
import { NO_MONEY } from "@/lib/project-money";
import { ProjectsTable } from "@/components/admin/ProjectsTable";

export default async function ProjectsPage() {
  const [projects, clients, money] = await Promise.all([listProjects(), listClientsForSelect(), getProjectMoney()]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Projects / Sites</h1>
          <p className="text-sm text-[var(--text-muted)]">
            {projects.length} project{projects.length === 1 ? "" : "s"}
          </p>
        </div>
        <AddProjectDialog clients={clients} />
      </div>

      <ProjectsTable clients={clients} rows={projects.map((p) => ({ id: p.id, name: p.name, client_id: p.client_id, client_name: p.client_name ?? null, site_address: p.site_address ?? null, status: p.status, created_at: p.created_at, money: money[p.id] ?? NO_MONEY }))} />
    </div>
  );
}

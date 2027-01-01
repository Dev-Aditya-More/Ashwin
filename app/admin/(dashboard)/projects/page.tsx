import { listProjectRows, listClientsForSelect } from "@/lib/actions/projects";
import { AddProjectDialog } from "@/components/admin/dialogs/ProjectDialogs";
import { ProjectsTable } from "@/components/admin/ProjectsTable";

export default async function ProjectsPage() {
  const [projects, clients] = await Promise.all([listProjectRows(), listClientsForSelect()]);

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

      <ProjectsTable clients={clients} rows={projects} />
    </div>
  );
}

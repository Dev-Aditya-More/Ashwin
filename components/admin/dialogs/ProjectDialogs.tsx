"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { FormDialog } from "@/components/admin/FormDialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { createProject, updateProject } from "@/lib/actions/projects";
import { AddableSelect } from "@/components/admin/dialogs/shared";
import { createDocClient } from "@/lib/actions/documents";
import { hasEnded } from "@/lib/project-status";
import { todayIST } from "@/lib/today";
import type { Project } from "@/lib/types";

/** A project with its dates as the lists show them (see lib/project-dates.ts). */
export type EditableProject = Pick<Project, "id" | "name" | "client_id" | "status"> & { start: string; billed: string | null; fromBill: boolean; over: boolean };

/** Status with the start and billed date. */
function StatusAndDates({ project }: { project?: EditableProject }) {
  const [status, setStatus] = useState<string>(project?.status ?? "ongoing");
  const [billed, setBilled] = useState(project?.billed ?? "");
  const start = project ? project.start : todayIST();
  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor="status">Status</Label>
        <select
          id="status"
          name="status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            // Completed today unless a day was already there.
            if (hasEnded(e.target.value) && !billed) setBilled(todayIST());
          }}
          className="w-full h-9 rounded-md border border-[var(--border)] bg-background px-3 text-sm"
        >
          <option value="ongoing">Ongoing</option>
          <option value="completed">Completed</option>
          <option value="on_hold">On Hold</option>
        </select>
        {project?.over && !hasEnded(status) && (
          <p className="text-xs text-[var(--text-muted)]">This project is billed and fully paid, so it is in the Ended list. It comes back when new work is billed.</p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="started_on">Start Date</Label>
          <Input id="started_on" name="started_on" type="date" className="min-w-0 max-w-full" defaultValue={start} />
          {/* A new project only keeps a start date when another day is picked. */}
          <input type="hidden" name="started_was" value={start} />
        </div>
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="ended_on">Billed Date</Label>
          <Input id="ended_on" name="ended_on" type="date" className="min-w-0 max-w-full" value={billed} readOnly={project?.fromBill} onChange={(e) => setBilled(e.target.value)} />
          <input type="hidden" name="ended_was" value={project?.billed ?? ""} />
        </div>
      </div>
      <p className="text-xs text-[var(--text-muted)]">
        {project?.fromBill
          ? "Billed Date is the date on the bill. To change it, change the date on the bill."
          : "Billed Date is when the work was completed. It fills in by itself once the Detail Sheet is billed."}
      </p>
    </>
  );
}

function ClientSelect({
  clients,
  defaultValue = "",
}: {
  clients: { id: string; name: string }[];
  defaultValue?: string;
}) {
  return (
    <AddableSelect
      name="client_id"
      options={clients}
      defaultValue={defaultValue}
      none="- No client -"
      what="client"
      onAdd={async (name) => {
        const res = await createDocClient({ name });
        return res.ok ? { id: res.client.id } : { error: res.error };
      }}
    />
  );
}

export function AddProjectDialog({ clients, small }: { clients: { id: string; name: string }[]; small?: boolean }) {
  return (
    <FormDialog
      trigger={
        <Button size={small ? "sm" : undefined}>
          <Plus className="size-4" /> Add Project
        </Button>
      }
      title="Add Project / Site"
      action={createProject}
      submitLabel="Add Project"
    >
      <div className="space-y-1.5">
        <Label htmlFor="name">Project Name</Label>
        <Input id="name" name="name" placeholder="e.g. Patil Residence" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="client_id">Client</Label>
        <ClientSelect clients={clients} />
      </div>
      <StatusAndDates />
    </FormDialog>
  );
}

export function EditProjectDialog({
  project,
  clients,
  open,
  onOpenChange,
}: {
  project: EditableProject;
  clients: { id: string; name: string }[];
  /** Open it from outside (e.g. a list's pencil) instead of its own Edit button. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      trigger={<Button variant="outline" size="sm">Edit</Button>}
      title="Edit Project"
      action={(fd) => updateProject(project.id, fd)}
    >
      <div className="space-y-1.5">
        <Label htmlFor="name">Project Name</Label>
        <Input id="name" name="name" defaultValue={project.name} required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="client_id">Client</Label>
        <ClientSelect clients={clients} defaultValue={project.client_id ?? ""} />
      </div>
      <StatusAndDates project={project} />
    </FormDialog>
  );
}

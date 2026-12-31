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

/** Status, with the end date beside it once the project is completed. */
function StatusSelect({ defaultValue = "ongoing", endedOn }: { defaultValue?: string; endedOn?: string | null }) {
  const [status, setStatus] = useState(defaultValue);
  return (
    <>
    <select
      id="status"
      name="status"
      value={status}
      onChange={(e) => setStatus(e.target.value)}
      className="w-full h-9 rounded-md border border-[var(--border)] bg-background px-3 text-sm"
    >
      <option value="ongoing">Ongoing</option>
      <option value="completed">Completed</option>
      <option value="on_hold">On Hold</option>
    </select>
    {hasEnded(status) && (
      <div className="space-y-1.5 pt-2">
        <Label htmlFor="ended_on">End Date</Label>
        <Input id="ended_on" name="ended_on" type="date" required defaultValue={endedOn || todayIST()} />
      </div>
    )}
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
      <div className="space-y-1.5">
        <Label htmlFor="site_address">Site Address</Label>
        <Input id="site_address" name="site_address" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="status">Status</Label>
        <StatusSelect />
      </div>
    </FormDialog>
  );
}

export function EditProjectDialog({
  project,
  clients,
  open,
  onOpenChange,
}: {
  project: Pick<Project, "id" | "name" | "client_id" | "site_address" | "status" | "ended_on">;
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
      <div className="space-y-1.5">
        <Label htmlFor="site_address">Site Address</Label>
        <Input id="site_address" name="site_address" defaultValue={project.site_address ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="status">Status</Label>
        <StatusSelect defaultValue={project.status} endedOn={project.ended_on} />
      </div>
    </FormDialog>
  );
}

// Labels and badge colours for a project's status, shared by the Projects table and the dashboard.

export const STATUS_LABEL: Record<string, string> = { ongoing: "Ongoing", completed: "Completed", on_hold: "On Hold" };

export const STATUS_TONE: Record<string, string> = {
  ongoing: "bg-blue-50 text-blue-700 border-blue-200",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  on_hold: "bg-amber-50 text-amber-700 border-amber-200",
};

/** A client's only running project: new entries for that client start on it. Empty when there is none or a choice. */
export function soleProject(projects: { id: string; status?: string }[]): string {
  const running = projects.filter((p) => p.status === "ongoing");
  return running.length === 1 ? running[0].id : "";
}

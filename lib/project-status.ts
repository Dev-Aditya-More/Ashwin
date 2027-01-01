// Labels and badge colours for a project's status, shared by the Projects table and the dashboard.

export const STATUS_LABEL: Record<string, string> = { ongoing: "Ongoing", completed: "Completed", on_hold: "On Hold" };

export const STATUS_TONE: Record<string, string> = {
  ongoing: "bg-blue-50 text-blue-700 border-blue-200",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  on_hold: "bg-amber-50 text-amber-700 border-amber-200",
};

/** The two lists a project can be in: a site on hold is not over, so it stays with the ongoing ones. */
export const hasEnded = (status: string) => status === "completed";

/**
 * The project a new Detail Sheet belongs to: the client's running project for the same site, or their only running
 * one when the sheet names no site. Without a match, the name to give the new project.
 */
export function projectForSheet(
  projects: { id: string; name: string; site_address?: string | null; status: string }[],
  siteName: string | null | undefined,
  clientName: string
): { id: string } | { create: string } {
  const norm = (t?: string | null) => String(t ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  const running = projects.filter((p) => !hasEnded(p.status));
  const site = norm(siteName);
  const match = site
    ? running.find((p) => norm(p.name) === site || norm(p.site_address) === site)
    : running.length === 1
    ? running[0]
    : running.find((p) => norm(p.name) === norm(clientName));
  return match ? { id: match.id } : { create: String(siteName ?? "").trim().replace(/\s+/g, " ") || clientName.trim() || "New project" };
}

/** A client's only running project: new entries for that client start on it. Empty when there is none or a choice. */
export function soleProject(projects: { id: string; status?: string }[]): string {
  const running = projects.filter((p) => p.status === "ongoing");
  return running.length === 1 ? running[0].id : "";
}

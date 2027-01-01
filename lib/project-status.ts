// Labels and badge colours for a project's status, shared by the Projects table and the dashboard.

import { todayIST } from "@/lib/today";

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

/** The day a project began: its own start date, else the day it was added. */
export const startDay = (p: { started_on?: string | null; created_at: string }) => p.started_on || todayIST(new Date(p.created_at));

export type Advance = { amount: number; date: string };
export type AdvanceRow = { project_id: string | null; client_id: string; amount: number | string; payment_date: string; created_at: string; is_refund?: boolean | null };

/**
 * The newest money received for each project. Payments not put in a project count when it is the client's only one,
 * as there is nothing else they could be mixed up with.
 */
export function findLastAdvances(projects: { id: string; client_id: string | null }[], payments: AdvanceRow[]): Record<string, Advance> {
  const perClient = new Map<string, string[]>();
  for (const p of projects) if (p.client_id) perClient.set(p.client_id, [...(perClient.get(p.client_id) ?? []), p.id]);
  const out: Record<string, Advance> = {};
  const newest: Record<string, string> = {};
  for (const r of payments) {
    if (r.is_refund || !(Number(r.amount) > 0)) continue;
    const own = perClient.get(r.client_id) ?? [];
    const id = r.project_id ?? (own.length === 1 ? own[0] : undefined);
    const key = `${r.payment_date}T${r.created_at}`;
    if (!id || (newest[id] && newest[id] >= key)) continue;
    newest[id] = key;
    out[id] = { amount: Number(r.amount), date: r.payment_date };
  }
  return out;
}

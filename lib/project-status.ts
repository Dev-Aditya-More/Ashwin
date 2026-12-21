// Labels and badge colours for a project's status, shared by the Projects table and the dashboard.

export const STATUS_LABEL: Record<string, string> = { ongoing: "Ongoing", completed: "Completed", on_hold: "On Hold" };

export const STATUS_TONE: Record<string, string> = {
  ongoing: "bg-blue-50 text-blue-700 border-blue-200",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  on_hold: "bg-amber-50 text-amber-700 border-amber-200",
};

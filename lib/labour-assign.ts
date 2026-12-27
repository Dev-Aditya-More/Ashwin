import { measureLabel, type EstimateLine } from "@/lib/doc-calc";

/** One kind of work on a Detail Sheet: every line with the same product and unit added together. */
export type WorkGroup = { key: string; name: string; unit: string; qty: number; items: number };

export type AssignedWork = {
  id: string;
  labourerId: string;
  /** WorkGroup key, or null for work typed in by hand. */
  workItem: string | null;
  description: string;
  quantity: number;
  rate: number;
  amount: number;
};

export type AssignInput = {
  /** Set when changing an entry that is already in the labourer's ledger. */
  id?: string;
  labourerId: string;
  workItem: string | null;
  description: string;
  quantity: number;
  rate: number;
};

export type LabourPlan = {
  no: string;
  client: string;
  site: string;
  taxable: number;
  groups: WorkGroup[];
  assigned: AssignedWork[];
  labourers: { id: string; name: string }[];
  /** Past rates for the same kinds of work, newest first. */
  rates: { labourerId: string; workItem: string; rate: number }[];
};

export type AssignableSheet = { id: string; no: string; date: string; client: string; site: string; assigned: number };

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function groupWork(lines: EstimateLine[] | null | undefined): WorkGroup[] {
  const out = new Map<string, WorkGroup>();
  for (const l of lines ?? []) {
    const name = String(l.productType ?? "").trim() || "Work";
    const unit = l.lumpSum ? "Job" : measureLabel(l.unit);
    const key = `${name.toLowerCase()}|${unit}`;
    const g = out.get(key) ?? { key, name, unit, qty: 0, items: 0 };
    g.qty = round2(g.qty + (l.lumpSum ? Number(l.qty) || 1 : Number(l.sqft) || 0));
    g.items++;
    out.set(key, g);
  }
  return [...out.values()];
}

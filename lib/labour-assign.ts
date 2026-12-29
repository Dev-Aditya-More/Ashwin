import { measureLabel, type EstimateLine } from "@/lib/doc-calc";

/**
 * One kind of work on a Detail Sheet: every line with the same product, material, glass, shade and unit added
 * together. Lines that differ in any of these are separate work, so each can have its own labour rate.
 */
export type WorkGroup = {
  key: string;
  name: string;
  /** Material, glass and shade, e.g. "Domal · Clear 5 mm · White"; "" when none is set. */
  details: string;
  unit: string;
  qty: number;
  items: number;
};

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

const isBlank = (v: string) => /^(n\/?a|-+|none)?$/i.test(v);
const clean = (v: unknown) => {
  const t = String(v ?? "").trim().replace(/\s+/g, " ");
  return isBlank(t) ? "" : t;
};

/** Product and unit only: how work was grouped before material, glass and shade counted too. */
const productKey = (name: string, unit: string) => `${name.toLowerCase()}|${unit}`;

/** The product-and-unit part of any group key, to find a past rate for the same product in another finish. */
export function productKeyOf(key: string): string {
  const parts = key.split("|");
  return `${parts[0]}|${parts[parts.length - 1]}`;
}

/**
 * Adds up a Detail Sheet's lines by kind of work. `savedKeys` are the groups labour was already assigned to: a
 * product saved the older way (all finishes together) stays one group, so work given out before never shows as
 * unassigned.
 */
export function groupWork(lines: EstimateLine[] | null | undefined, savedKeys: (string | null)[] = []): WorkGroup[] {
  const saved = new Set(savedKeys);
  const out = new Map<string, WorkGroup>();
  for (const l of lines ?? []) {
    const name = String(l.productType ?? "").trim().replace(/\s+/g, " ") || "Work";
    const unit = l.lumpSum ? "Job" : measureLabel(l.unit);
    const together = saved.has(productKey(name, unit));
    const finish = together ? [] : [clean(l.materialType), clean(l.glassType), clean(l.shadeType)];
    const key = together ? productKey(name, unit) : [name, ...finish, unit].map((v, i, all) => (i === all.length - 1 ? v : v.toLowerCase())).join("|");
    const g = out.get(key) ?? { key, name, details: finish.filter(Boolean).join(" · "), unit, qty: 0, items: 0 };
    g.qty = round2(g.qty + (l.lumpSum ? Number(l.qty) || 1 : Number(l.sqft) || 0));
    g.items++;
    out.set(key, g);
  }
  return [...out.values()];
}

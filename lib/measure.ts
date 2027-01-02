// Measurement Book (Glass & Aluminium site measurements): shared types, dropdown lists and helpers.
// Measurements are recorded in inches at the site and retain the estimate unit and product/type for each row.

import { billedQuantity, feetText, halfFoot, inchesToFraction, measureLabel, parseInches, UNITS, unitKind } from "@/lib/doc-calc";

export const CUSTOM = "Other / Custom";

export const FLOORS = ["Ground Floor", "1st Floor", "2nd Floor", "3rd Floor", "4th Floor", "Terrace", CUSTOM];

export const LOCATIONS = [
  "Bedroom 1",
  "Bedroom 2",
  "Master Bedroom",
  "Living Room",
  "Hall",
  "Kitchen",
  "Bathroom",
  "Balcony",
  "Passage",
  CUSTOM,
];

export type MeasurementStatus = "in_progress" | "completed";

/** One measurement session: a client's site measured on one date. */
export type Measurement = {
  id: string;
  client_id: string;
  site_name: string;
  measurement_date: string;
  status: MeasurementStatus;
  created_at: string;
  updated_at: string;
  client?: { id: string; name: string; phone?: string | null; address?: string | null } | null;
  items: MeasurementItem[];
};

/** Which estimates a measurement row has been imported into. */
export type MeasurementUse = { estimate_id: string; estimate_no: string; linked_at: string };

export type MeasurementItem = {
  id: string;
  measurement_id: string;
  serial_number: number;
  /** A FLOORS value, or the floor typed in for "Other / Custom". */
  floor: string;
  /** A LOCATIONS value; "Other / Custom" means `custom_location` holds the place. */
  specify: string;
  custom_location: string | null;
  product_type: string;
  unit: string;
  height_inches: number;
  length_inches: number;
  notes: string | null;
  /** Its picture, a key of DESIGNS (lib/designs.ts). Missing before migration 0028. */
  design?: string | null;
  created_at: string;
  updated_at: string;
  used: MeasurementUse[];
};

/** Row as typed in the Measurement Book (numbers still text while editing). */
export type MeasurementItemInput = {
  floor: string;
  specify: string;
  customLocation: string;
  productType: string;
  unit: string;
  height: string;
  length: string;
  notes: string;
  design: string;
};

/** Where the row was measured, as people say it: "Bedroom 1", or the custom place typed in. */
export function locationOf(i: Pick<MeasurementItem, "specify" | "custom_location">): string {
  return i.specify === CUSTOM ? String(i.custom_location ?? "").trim() || CUSTOM : i.specify;
}

/**
 * Sessions with only the rows still free to import. A row is taken when it is already on the open estimate
 * (saved or not) or when any other estimate uses it. Sessions with nothing left are dropped.
 */
export function unusedMeasurements(rows: Measurement[], estimateId: string | null, onEstimate: string[]): Measurement[] {
  const taken = new Set(onEstimate);
  return rows
    .map((m) => ({ ...m, items: m.items.filter((i) => !taken.has(i.id) && i.used.every((u) => u.estimate_id === estimateId)) }))
    .filter((m) => m.items.length);
}

/**
 * Sq. Ft. worked out the same way as on the Estimate: each side is rounded up to the next half foot, then
 * Height × Length. E.g. 45 5/8″ × 78 7/8″ → 4′ × 7′ = 28 Sq. Ft.
 */
export function sqftOf(heightIn: number, lengthIn: number): number {
  return Math.round(halfFoot(heightIn) * halfFoot(lengthIn) * 100) / 100;
}

/** Billed quantity in the selected estimate unit, using the estimate's own unit calculations. */
export function unitQuantityOf(heightIn: number, lengthIn: number, unit: string): number {
  return billedQuantity(unit, {
    h: halfFoot(heightIn),
    len: halfFoot(lengthIn),
    hIn: heightIn,
    lIn: lengthIn,
    qty: 1,
  });
}

export function formatUnitQuantity(quantity: number, unit: string): string {
  const amount = Number(quantity.toFixed(2)).toString();
  return `${amount} ${measureLabel(unit)}`;
}

export function unitsTextOf(i: Pick<MeasurementItem, "height_inches" | "length_inches" | "unit">): string {
  return formatUnitQuantity(unitQuantityOf(i.height_inches, i.length_inches, i.unit), i.unit);
}

/** The rounded size in feet used for Sq. Ft.: "3 1/2′ × 5′" on screen; prints pass `feetDecimal` for "3.5′ × 5′". A side of 0 is left out. */
export function feetSizeOf(heightIn: number, lengthIn: number, text: (n: number) => string = feetText): string {
  return [heightIn, lengthIn].filter((n) => n > 0).map((n) => `${text(halfFoot(n))}′`).join(" × ");
}

/** The measured size in inches on one line: `57 1/2″ × 44 3/8″`. A side of 0 is left out (running-feet items): `876″`. */
export function inchSizeOf(heightIn: number, lengthIn: number): string {
  return [heightIn, lengthIn].filter((n) => n > 0).map((n) => `${inchesToFraction(n)}″`).join(" × ");
}

/** Serial number as printed in the register: 01, 02 … 10, 11 … */
export const serialText = (n: number) => String(n).padStart(2, "0");

/** A dimension in inches as typed (decimals or fractions such as 45 3/8); 0 when it is not a positive number. */
export function inches(v: string): number {
  const n = parseInches(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 1000) / 1000 : 0;
}

/** What is wrong with a row before it can be saved, or "" when it is fine. */
export function measurementError(r: MeasurementItemInput): string {
  if (!r.floor.trim() || r.floor === CUSTOM) return "Choose the floor (or type it for Other / Custom).";
  if (!r.specify.trim()) return "Choose the location (Specify).";
  if (r.specify === CUSTOM && !r.customLocation.trim()) return "Type the location for Other / Custom.";
  if (!(UNITS as readonly string[]).includes(r.unit)) return "Choose a valid unit.";
  if (unitKind(r.unit) === "rft") {
    if (!inches(r.length)) return "Enter the Length in inches for a running-feet item.";
    return "";
  }
  if (!inches(r.height)) return "Enter the Height in inches.";
  if (!inches(r.length)) return "Enter the Length in inches.";
  return "";
}

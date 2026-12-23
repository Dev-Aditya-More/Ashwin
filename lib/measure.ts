// Measurement Book (Glass & Aluminium site measurements): shared types, dropdown lists and helpers.
// Measurements are recorded in inches at the site; product details are chosen later, on the Estimate.

import { parseInches } from "@/lib/doc-calc";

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
  client?: { id: string; name: string } | null;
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
  height_inches: number;
  length_inches: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
  used: MeasurementUse[];
};

/** Row as typed in the Measurement Book (numbers still text while editing). */
export type MeasurementItemInput = {
  floor: string;
  specify: string;
  customLocation: string;
  height: string;
  length: string;
  notes: string;
};

/** Where the row was measured, as people say it: "Bedroom 1", or the custom place typed in. */
export function locationOf(i: Pick<MeasurementItem, "specify" | "custom_location">): string {
  return i.specify === CUSTOM ? String(i.custom_location ?? "").trim() || CUSTOM : i.specify;
}

/** Sq. Ft. = (Height × Length) / 144, both in inches, to 2 decimals. */
export function sqftOf(heightIn: number, lengthIn: number): number {
  return Math.round(((Number(heightIn) || 0) * (Number(lengthIn) || 0) * 100) / 144) / 100;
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
  if (!inches(r.height)) return "Enter the Height in inches.";
  if (!inches(r.length)) return "Enter the Length in inches.";
  return "";
}

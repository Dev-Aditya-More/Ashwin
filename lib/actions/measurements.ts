"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { currentUserEmail } from "@/lib/actions/audit-helper";
import {
  CUSTOM,
  inches,
  measurementError,
  type Measurement,
  type MeasurementItem,
  type MeasurementItemInput,
  type MeasurementStatus,
} from "@/lib/measure";

const SETUP =
  "Database setup needed: run supabase/migrations/0016_measurement_book.sql, supabase/migrations/0018_measurement_product_units.sql, and supabase/migrations/0020_measurement_rft_height.sql in the Supabase SQL editor.";

/** The picture column is not there yet: the row is saved without its picture. */
const NO_DESIGN = "Saved without the picture. To save pictures, run supabase/migrations/0028_measurement_design.sql in the Supabase SQL editor.";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

function missing(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  return ["42P01", "42703", "PGRST205", "PGRST204", "PGRST200"].includes(error.code ?? "") || /does not exist|schema cache/i.test(error.message ?? "");
}

function failed(error: { code?: string; message?: string } | null | undefined, fallback = "Something went wrong. Please try again."): { ok: false; error: string } {
  if (missing(error)) return { ok: false, error: SETUP };
  return { ok: false, error: error?.message || fallback };
}

const SELECT =
  "id, client_id, site_name, measurement_date, status, created_at, updated_at, clients(id, name, phone, address), " +
  "measurement_items(*, measurement_estimate_links(estimate_id, linked_at, estimates(no)))";

type RawLink = { estimate_id: string; linked_at: string; estimates: { no: string } | { no: string }[] | null };
type RawItem = Omit<MeasurementItem, "used"> & { measurement_estimate_links?: RawLink[] | null };
type RawClient = { id: string; name: string; phone?: string | null; address?: string | null };
type RawMeasurement = Omit<Measurement, "client" | "items"> & {
  clients: RawClient | RawClient[] | null;
  measurement_items: RawItem[] | null;
};

const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null);

function shape(m: RawMeasurement): Measurement {
  const { clients, measurement_items, ...rest } = m;
  return {
    ...rest,
    client: one(clients),
    items: (measurement_items ?? [])
      .map(({ measurement_estimate_links, ...i }) => ({
        ...i,
        height_inches: Number(i.height_inches),
        length_inches: Number(i.length_inches),
        used: (measurement_estimate_links ?? []).map((l) => ({
          estimate_id: l.estimate_id,
          estimate_no: one(l.estimates)?.no ?? "",
          linked_at: l.linked_at,
        })),
      }))
      .sort((a, b) => a.serial_number - b.serial_number),
  };
}

async function fetchMeasurements(supabase: SupabaseClient, clientId?: string) {
  let q = supabase.from("measurements").select(SELECT).order("measurement_date", { ascending: false }).order("created_at", { ascending: false });
  if (clientId) q = q.eq("client_id", clientId);
  const { data, error } = await q;
  if (error) return { rows: [] as Measurement[], setup: missing(error), error: error.message };
  return { rows: ((data ?? []) as unknown as RawMeasurement[]).map(shape), setup: false, error: "" };
}

/** Every measurement session with its rows and where each row was used, newest first. */
export async function listMeasurements(): Promise<{ rows: Measurement[]; setup: boolean }> {
  const supabase = await createClient();
  const { rows, setup } = await fetchMeasurements(supabase);
  return { rows, setup };
}

/** One client's measurement sessions (for "Import Site Measurements" on the Estimate). */
export async function listClientMeasurements(clientId: string): Promise<Result<{ rows: Measurement[] }>> {
  if (!clientId) return { ok: true, rows: [] };
  const supabase = await createClient();
  const { rows, setup, error } = await fetchMeasurements(supabase, clientId);
  if (setup) return { ok: false, error: SETUP };
  if (error) return { ok: false, error };
  return { ok: true, rows };
}

export type MeasurementHeader = { clientId: string; siteName: string; date: string };

function headerError(h: MeasurementHeader) {
  if (!h.clientId) return "Select the client first.";
  if (!h.siteName.trim()) return "Enter the Site / Project name first.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(h.date)) return "Enter the measurement date.";
  return "";
}

async function createSession(supabase: SupabaseClient, h: MeasurementHeader): Promise<Result<{ id: string }>> {
  const actor = await currentUserEmail(supabase);
  const { data, error } = await supabase
    .from("measurements")
    .insert({ client_id: h.clientId, site_name: h.siteName.trim(), measurement_date: h.date, ...(actor ? { created_by: actor } : {}) })
    .select("id")
    .single();
  if (error || !data) return failed(error, "Could not start the measurement.");
  return { ok: true, id: data.id as string };
}

/** Changes the client / site / date of a session (its rows stay as they are). */
export async function updateMeasurement(id: string, h: MeasurementHeader): Promise<Result> {
  const bad = headerError(h);
  if (bad) return { ok: false, error: bad };
  const supabase = await createClient();
  const { error } = await supabase
    .from("measurements")
    .update({ client_id: h.clientId, site_name: h.siteName.trim(), measurement_date: h.date })
    .eq("id", id);
  if (error) return failed(error);
  revalidatePath("/admin/measurements");
  return { ok: true };
}

/** Save / Finish (completed) or reopen (in progress) a session. */
export async function setMeasurementStatus(id: string, status: MeasurementStatus): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.from("measurements").update({ status }).eq("id", id);
  if (error) return failed(error);
  revalidatePath("/admin/measurements");
  return { ok: true };
}

/** Deletes a whole session and its rows. Estimates made from it keep their own copy of the measurements. */
export async function deleteMeasurement(id: string): Promise<void> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("measurements").delete().eq("id", id).select("id");
  if (error || !data?.length) throw new Error(error?.message || "The measurement could not be deleted.");
  revalidatePath("/admin/measurements");
}

function rowValues(r: MeasurementItemInput) {
  const floor = r.floor.trim();
  const specify = r.specify.trim();
  return {
    floor,
    specify,
    custom_location: specify === CUSTOM ? r.customLocation.trim() || null : null,
    product_type: r.productType.trim(),
    unit: r.unit,
    height_inches: inches(r.height),
    length_inches: inches(r.length),
    notes: r.notes.trim() || null,
    design: r.design || null,
  };
}

/**
 * Saves one measurement row the moment "+" is pressed. A new session (client, site, date) is created first when
 * this is its first row. New rows get the next serial number of their session.
 */
export async function saveMeasurementItem(input: {
  measurementId: string | null;
  header: MeasurementHeader;
  row: MeasurementItemInput;
}): Promise<Result<{ measurementId: string; item: MeasurementItem; note?: string }>> {
  const bad = measurementError(input.row) || (input.measurementId ? "" : headerError(input.header));
  if (bad) return { ok: false, error: bad };
  const supabase = await createClient();

  let measurementId = input.measurementId;
  if (!measurementId) {
    const s = await createSession(supabase, input.header);
    if (!s.ok) return s;
    measurementId = s.id;
  }

  const actor = await currentUserEmail(supabase);
  const { design, ...plain } = rowValues(input.row);
  let noDesign = false;
  // Next serial = highest so far + 1; if two phones save at once, the unique constraint makes one retry.
  for (let attempt = 0; attempt < 4; attempt++) {
    const { data: last, error: lastErr } = await supabase
      .from("measurement_items")
      .select("serial_number")
      .eq("measurement_id", measurementId)
      .order("serial_number", { ascending: false })
      .limit(1);
    if (lastErr) return failed(lastErr);
    const serial = (Number(last?.[0]?.serial_number) || 0) + 1;
    const { data, error } = await supabase
      .from("measurement_items")
      .insert({ measurement_id: measurementId, serial_number: serial, ...plain, ...(noDesign ? {} : { design }), ...(actor ? { created_by: actor } : {}) })
      .select("*")
      .single();
    if (!error && data) {
      revalidatePath("/admin/measurements");
      const item = data as Omit<MeasurementItem, "used">;
      return {
        ok: true,
        measurementId,
        ...(noDesign && design ? { note: NO_DESIGN } : {}),
        item: { ...item, height_inches: Number(item.height_inches), length_inches: Number(item.length_inches), used: [] },
      };
    }
    if (!noDesign && missing(error)) {
      noDesign = true;
      continue;
    }
    if (error?.code !== "23505") return failed(error, "Could not save the measurement.");
  }
  return { ok: false, error: "Could not give the row a serial number. Please try again." };
}

/** Edits a saved row (its serial number stays). Estimates already made from it are not changed. */
export async function updateMeasurementItem(id: string, row: MeasurementItemInput): Promise<Result<{ note?: string }>> {
  const bad = measurementError(row);
  if (bad) return { ok: false, error: bad };
  const supabase = await createClient();
  const { design, ...plain } = rowValues(row);
  const save = (values: object) => supabase.from("measurement_items").update(values).eq("id", id).select("id");
  let { data, error } = await save({ ...plain, design });
  const noDesign = missing(error);
  if (noDesign) ({ data, error } = await save(plain));
  if (error || !data?.length) return failed(error, "Could not update the measurement.");
  revalidatePath("/admin/measurements");
  return { ok: true, ...(noDesign && design ? { note: NO_DESIGN } : {}) };
}

/** Deletes one row. The other rows keep their serial numbers, so numbers already used on estimates stay true. */
export async function deleteMeasurementItem(id: string): Promise<void> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("measurement_items").delete().eq("id", id).select("id");
  if (error || !data?.length) throw new Error(error?.message || "The row could not be deleted.");
  revalidatePath("/admin/measurements");
}

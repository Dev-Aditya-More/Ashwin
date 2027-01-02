"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, CheckCircle2, FolderOpen, Loader2, Pencil, Plus, Printer, Share2, Trash2, X } from "lucide-react";
import { printMeasurementSheet } from "@/lib/print/documents";
import { sharePdf } from "@/components/admin/docs/SharePdfButton";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DeleteRowButton } from "@/components/admin/dialogs/DeleteRowButton";
import { DataTable, type Column } from "@/components/admin/DataTable";
import { FractionButtons, withFraction } from "@/components/admin/measure/FractionButtons";
import { ClientName, ClientPicker, EditClientButton, Field, useDocClients } from "@/components/admin/docs/shared";
import {
  deleteMeasurement,
  deleteMeasurementItem,
  saveMeasurementItem,
  setMeasurementStatus,
  updateMeasurement,
  updateMeasurementItem,
} from "@/lib/actions/measurements";
import { DESIGNS, designForProduct, designImage } from "@/lib/designs";
import type { DocClient } from "@/lib/doc-types";
import { formatDate } from "@/lib/format";
import {
  CUSTOM,
  FLOORS,
  LOCATIONS,
  inches,
  locationOf,
  measurementError,
  serialText,
  unitQuantityOf,
  formatUnitQuantity,
  unitsTextOf,
  type Measurement,
  type MeasurementItem,
  type MeasurementItemInput,
} from "@/lib/measure";
import { todayIST } from "@/lib/today";
import { addCatalogItem } from "@/lib/actions/documents";
import { CATALOG_LABEL, inchesToFraction, tidyInches, UNITS, unitKind } from "@/lib/doc-calc";
import type { CatalogMap } from "@/lib/doc-types";

/** A row being typed: Floor / Specify are the dropdown choice, with the text typed for "Other / Custom". */
type Draft = { floor: string; floorCustom: string; specify: string; customLocation: string; productType: string; unit: string; height: string; length: string; notes: string; design: string };

const emptyDraft = (keep?: Pick<Draft, "floor" | "floorCustom" | "specify" | "customLocation" | "productType" | "unit" | "design">): Draft => ({
  floor: keep?.floor ?? FLOORS[0],
  floorCustom: keep?.floorCustom ?? "",
  specify: keep?.specify ?? LOCATIONS[0],
  customLocation: keep?.customLocation ?? "",
  productType: keep?.productType ?? "",
  unit: keep?.unit ?? "Sq.Ft.",
  height: "",
  length: "",
  notes: "",
  design: keep?.design ?? "",
});

const toInput = (d: Draft): MeasurementItemInput => ({
  floor: d.floor === CUSTOM ? d.floorCustom.trim() : d.floor,
  specify: d.specify,
  customLocation: d.specify === CUSTOM ? d.customLocation : "",
  productType: d.productType,
  unit: d.unit,
  height: d.height,
  length: d.length,
  notes: d.notes,
  design: d.design,
});

const fromItem = (i: MeasurementItem): Draft => {
  const listed = FLOORS.includes(i.floor) && i.floor !== CUSTOM;
  return {
    floor: listed ? i.floor : CUSTOM,
    floorCustom: listed ? "" : i.floor,
    specify: LOCATIONS.includes(i.specify) ? i.specify : CUSTOM,
    customLocation: LOCATIONS.includes(i.specify) ? i.custom_location ?? "" : i.custom_location || i.specify,
    productType: i.product_type ?? "",
    unit: i.unit || "Sq.Ft.",
    height: num(i.height_inches),
    length: num(i.length_inches),
    notes: i.notes ?? "",
    design: i.design ?? "",
  };
};

/** The first new row: like the last saved one, with the product's usual picture when that one has none. */
const firstDraft = (last?: MeasurementItem): Draft => {
  const d = emptyDraft(last ? fromItem(last) : undefined);
  return { ...d, design: d.design || designForProduct(d.productType) };
};

/** Inches as a fraction; blank when there is no such side (running-feet items). */
const num = (n: number) => (n > 0 ? inchesToFraction(n) : "");

/** The row's picture, in the shape of its size. */
function DesignPicture({ design, height, length }: { design?: string | null; height: number; length: number }) {
  const img = designImage(design, length, height);
  // eslint-disable-next-line @next/next/no-img-element
  return img && design ? <img src={img.src} width={img.width} height={img.height} alt={DESIGNS[design].label} title={DESIGNS[design].label} className="mx-auto" /> : null;
}

const cell = "h-8 text-sm";
const sel = "h-8 w-full rounded-md border border-[var(--border)] bg-background px-1.5 text-sm";
const usedText = (i: MeasurementItem) => (i.used.length ? i.used.map((u) => `E-${u.estimate_no}`).join(", ") : "");

function InlineMeasurementRows({
  measurement,
  catalog,
  onProductPick,
  onPrint,
  onDelete,
  onReopen,
}: {
  measurement: Measurement;
  catalog: CatalogMap;
  onProductPick: (value: string, apply: (product: string) => void) => void;
  onPrint: () => void;
  onDelete: () => void;
  onReopen: () => void;
}) {
  const router = useRouter();
  const last = measurement.items[measurement.items.length - 1];
  const [entry, setEntry] = useState<Draft>(() => firstDraft(last));
  const [editId, setEditId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Draft | null>(null);
  const [search, setSearch] = useState("");
  const [pending, startTransition] = useTransition();
  const heightRef = useRef<HTMLInputElement>(null);
  const lengthRef = useRef<HTMLInputElement>(null);
  const [dim, setDim] = useState<"height" | "length">("height");
  const shown = measurement.items.filter((item) =>
    [serialText(item.serial_number), item.floor, locationOf(item), item.product_type, item.notes, unitsTextOf(item)]
      .join(" ").toLowerCase().includes(search.trim().toLowerCase())
  );

  function saveEdit() {
    if (!editId || !editDraft) return;
    const row = toInput(editDraft);
    const bad = measurementError(row);
    if (bad) {
      toast.error(bad);
      return;
    }
    startTransition(async () => {
      const result = await updateMeasurementItem(editId, row);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Measurement updated.");
      if (result.note) toast.warning(result.note);
      setEditId(null);
      setEditDraft(null);
      router.refresh();
    });
  }

  function addItem() {
    const row = toInput(entry);
    const bad = measurementError(row);
    if (bad) {
      toast.error(bad);
      return;
    }
    startTransition(async () => {
      const result = await saveMeasurementItem({
        measurementId: measurement.id,
        header: { clientId: measurement.client_id, siteName: measurement.site_name, date: measurement.measurement_date },
        row,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setEntry((current) => emptyDraft(current));
      toast.success(`Row ${serialText(result.item.serial_number)} added.`);
      if (result.note) toast.warning(result.note);
      router.refresh();
      requestAnimationFrame(() => heightRef.current?.focus());
    });
  }

  function onEnter() {
    if (editId) saveEdit();
    else addItem();
  }

  function addFraction(fraction: string) {
    setEntry((current) => ({ ...current, [dim]: withFraction(current[dim], fraction) }));
    (dim === "height" ? heightRef : lengthRef).current?.focus();
  }

  const fixedCell = "px-2 py-1.5 text-center leading-8";
  return (
    <div className="rounded-xl border border-[var(--border)] bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--bg-2)] px-4 py-3">
        <p className="text-sm font-semibold">
          {measurement.site_name || "(no site)"} <span className="font-normal text-[var(--text-muted)]">· {formatDate(measurement.measurement_date)}</span>
          <span className={`ml-2 rounded-full border px-2 py-0.5 text-xs font-normal ${measurement.status === "completed" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
            {measurement.status === "completed" ? "Completed" : "In progress"}
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <Input className="h-8 w-full sm:max-w-56" placeholder="Search this site…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <Button type="button" size="icon-sm" variant="ghost" title="Print this site" onClick={onPrint}><Printer className="size-4" /></Button>
          {measurement.status === "completed" && <Button type="button" size="sm" variant="outline" onClick={onReopen}><Pencil className="size-3.5" /> Reopen</Button>}
          <Button type="button" size="icon-sm" variant="ghost" title="Delete this measurement" onClick={onDelete}><Trash2 className="size-4" /></Button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table data-mobile-center className="w-full min-w-[1390px] border-collapse text-sm">
          <colgroup>
            <col style={{ width: 56 }} /><col style={{ width: 130 }} /><col style={{ width: 145 }} />
            <col style={{ width: 145 }} /><col style={{ width: 90 }} /><col style={{ width: 90 }} />
            <col style={{ width: 125 }} /><col style={{ width: 150 }} /><col /><col style={{ width: 110 }} /><col style={{ width: 92 }} />
          </colgroup>
          <thead className="bg-[var(--bg-2)]">
            <tr>
              {["Sr. No.", "Floor", "Specify", "Product / Type", "Height (in)", "Length (in)", "Units", "Picture", "Notes", "Used in", ""].map((label, index) => (
                <th key={label || index} className={`px-2 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] whitespace-nowrap ${index >= 4 ? "text-center" : "text-left"}`}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((item) => editId === item.id && editDraft ? (
              <tr key={item.id} className="border-t bg-blue-50/60">
                <td className="sticky left-0 z-10 bg-blue-50 px-2 py-1.5 font-mono leading-8">{serialText(item.serial_number)}</td>
                <RowInputs
                  d={editDraft}
                  onChange={(p) => setEditDraft((current) => current ? { ...current, ...p } : current)}
                  onEnter={onEnter}
                  catalog={catalog}
                  onProductPick={onProductPick}
                />
                <td className={fixedCell}>{usedText(item) || "Not used"}</td>
                <td className="px-1.5 py-1.5">
                  <div className="flex gap-1">
                    <Button type="button" size="icon-sm" title="Save row" onClick={saveEdit} disabled={pending}><Check className="size-4" /></Button>
                    <Button type="button" size="icon-sm" variant="ghost" title="Cancel" onClick={() => { setEditId(null); setEditDraft(null); }}><X className="size-4" /></Button>
                  </div>
                </td>
              </tr>
            ) : (
              <tr key={item.id} className="border-t">
                <td className="sticky left-0 z-10 bg-white px-2 py-1.5 font-mono leading-8">{serialText(item.serial_number)}</td>
                <td className="px-2 py-1.5 leading-8">{item.floor}</td>
                <td className="px-2 py-1.5 leading-8">{locationOf(item)}</td>
                <td className="px-2 py-1.5 leading-8">{item.product_type || "–"}</td>
                <td className={fixedCell}>{num(item.height_inches)}</td>
                <td className={fixedCell}>{num(item.length_inches)}</td>
                <td className={fixedCell}>{unitsTextOf(item)}</td>
                <td className={fixedCell}><DesignPicture design={item.design} height={item.height_inches} length={item.length_inches} /></td>
                <td className={fixedCell}>{item.notes || "–"}</td>
                <td className={`${fixedCell} text-xs text-emerald-700`}>{usedText(item) || <span className="text-[var(--text-muted)]">Not used</span>}</td>
                <td className="px-1.5 py-1.5">
                  <div className="flex gap-1">
                    <Button type="button" size="icon-sm" variant="ghost" title="Edit row" disabled={!!editId} onClick={() => { setEditId(item.id); setEditDraft(fromItem(item)); }}>
                      <Pencil className="size-3.5" />
                    </Button>
                    <DeleteRowButton what={`row ${serialText(item.serial_number)}${item.used.length ? " (estimates made from it keep their copy)" : ""}`} action={() => deleteMeasurementItem(item.id)} />
                  </div>
                </td>
              </tr>
            ))}
            <tr className="border-t-2 border-[var(--brand-2)]/30 bg-[var(--bg-2)]/40">
              <td className="sticky left-0 z-10 bg-[#f7f8fb] px-2 py-1.5 font-mono font-semibold leading-8 text-[var(--brand-2)]">
                {serialText((measurement.items.reduce((max, item) => Math.max(max, item.serial_number), 0) || 0) + 1)}
              </td>
              <RowInputs
                d={entry}
                onChange={(p) => setEntry((current) => ({ ...current, ...p }))}
                onEnter={onEnter}
                heightRef={heightRef}
                lengthRef={lengthRef}
                onFocusDim={setDim}
                catalog={catalog}
                onProductPick={onProductPick}
              />
              <td />
              <td className="px-1.5 py-1.5">
                <Button type="button" size="icon" title="Add row" onClick={addItem} disabled={pending}>
                  {pending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-5" />}
                </Button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="px-3 py-2">
        <FractionButtons label={dim === "height" ? "Height" : "Length"} onPick={addFraction} />
      </div>
    </div>
  );
}

/** The row's cells as inputs (shared by the entry row and row editing). */
function RowInputs({
  d,
  onChange,
  onEnter,
  catalog,
  onProductPick,
  heightRef,
  lengthRef,
  onFocusDim,
}: {
  d: Draft;
  onChange: (p: Partial<Draft>) => void;
  onEnter: () => void;
  catalog: CatalogMap;
  onProductPick: (value: string, apply: (product: string) => void) => void;
  heightRef?: React.Ref<HTMLInputElement>;
  lengthRef?: React.Ref<HTMLInputElement>;
  /** Height or Length got the cursor (the fraction buttons fill that one). */
  onFocusDim?: (k: "height" | "length") => void;
}) {
  const enter = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      onEnter();
    }
  };
  return (
    <>
      <td className="px-1.5 py-1.5 align-top">
        <select className={sel} value={d.floor} onChange={(e) => onChange({ floor: e.target.value })} aria-label="Floor">
          {FLOORS.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
        {d.floor === CUSTOM && (
          <Input className={`${cell} mt-1`} placeholder="Type floor" value={d.floorCustom} onChange={(e) => onChange({ floorCustom: e.target.value })} onKeyDown={enter} />
        )}
      </td>
      <td className="px-1.5 py-1.5 align-top">
        <select className={sel} value={d.specify} onChange={(e) => onChange({ specify: e.target.value })} aria-label="Specify">
          {LOCATIONS.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        {d.specify === CUSTOM && (
          <Input className={`${cell} mt-1`} placeholder="Type location" value={d.customLocation} onChange={(e) => onChange({ customLocation: e.target.value })} onKeyDown={enter} />
        )}
      </td>
      <td className="px-1.5 py-1.5 align-top">
        <select
          className={`${sel} min-w-32`}
          value={d.productType}
          aria-label="Product / type"
          onChange={(e) => onProductPick(e.target.value, (product) =>
            // The usual picture of the product comes with it, unless another one was chosen.
            onChange({ productType: product, ...(!d.design || d.design === designForProduct(d.productType) ? { design: designForProduct(product) } : {}) })
          )}
        >
          <option value="">Select product</option>
          {(catalog.product ?? []).map((product) => <option key={product} value={product}>{product}</option>)}
          {d.productType && !(catalog.product ?? []).includes(d.productType) && <option value={d.productType}>{d.productType}</option>}
          <option value={CUSTOM}>+ Add new product…</option>
        </select>
      </td>
      <td className="px-1.5 py-1.5 align-top">
        <Input ref={heightRef} type="text" inputMode="text" autoComplete="off" className={`${cell} text-right`} placeholder={unitKind(d.unit) === "rft" ? "Optional for Rft." : "45 3/8"} aria-label="Height (inches; optional for Rft.)" value={d.height} onFocus={() => onFocusDim?.("height")} onBlur={() => onChange({ height: tidyInches(d.height) })} onChange={(e) => onChange({ height: e.target.value })} onKeyDown={enter} />
      </td>
      <td className="px-1.5 py-1.5 align-top">
        <Input ref={lengthRef} type="text" inputMode="text" autoComplete="off" className={`${cell} text-right`} placeholder="62 1/2" aria-label="Length (inches)" value={d.length} onFocus={() => onFocusDim?.("length")} onBlur={() => onChange({ length: tidyInches(d.length) })} onChange={(e) => onChange({ length: e.target.value })} onKeyDown={enter} />
      </td>
      <td className="px-1.5 py-1.5 align-top">
        <select className={sel} value={d.unit} onChange={(e) => onChange({ unit: e.target.value })} aria-label="Unit">
          {UNITS.map((unit) => <option key={unit}>{unit}</option>)}
        </select>
        <p className="text-center text-xs tabular-nums text-[var(--text-muted)] leading-5">
          {(unitKind(d.unit) === "rft" ? inches(d.length) : inches(d.height) && inches(d.length))
            ? formatUnitQuantity(unitQuantityOf(inches(d.height), inches(d.length), d.unit), d.unit)
            : "–"}
        </p>
      </td>
      <td className="px-1.5 py-1.5 align-top">
        <select className={`${sel} mb-1`} value={d.design} onChange={(e) => onChange({ design: e.target.value })} aria-label="Picture">
          <option value="">No picture</option>
          {Object.entries(DESIGNS).map(([key, design]) => <option key={key} value={key}>{design.label}</option>)}
        </select>
        <DesignPicture design={d.design} height={inches(d.height)} length={inches(d.length)} />
      </td>
      <td className="px-1.5 py-1.5 align-top">
        <Input className={`${cell} text-center`} placeholder="Optional" aria-label="Notes / Special Requirements" value={d.notes} onChange={(e) => onChange({ notes: e.target.value })} onKeyDown={enter} />
      </td>
    </>
  );
}

export function MeasurementBook({
  initialClients,
  initialCatalog,
  rows,
  setup,
  openId: initialOpen,
}: {
  initialClients: DocClient[];
  initialCatalog: CatalogMap;
  rows: Measurement[];
  setup: boolean;
  /** Session opened from the URL (?m=<id>), so a refresh comes back to it. */
  openId?: string | null;
}) {
  const router = useRouter();
  const { clients, addClient } = useDocClients(initialClients);
  const [catalog, setCatalog] = useState(initialCatalog);
  const start = rows.find((r) => r.id === initialOpen) ?? null;
  const [openId, setOpenId] = useState<string | null>(start?.id ?? null);
  const [showForm, setShowForm] = useState(!!start);
  const [clientId, setClientId] = useState(start?.client_id ?? "");
  const [site, setSite] = useState(start?.site_name ?? "");
  const [date, setDate] = useState(start?.measurement_date ?? todayIST());
  const [entry, setEntry] = useState<Draft>(() => {
    const last = start?.items[start.items.length - 1];
    return firstDraft(last);
  });
  const [editId, setEditId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Draft | null>(null);
  const [deletingSession, setDeletingSession] = useState<Measurement | null>(null);
  /** The client whose collection of measurements is open (null: the list of clients). */
  const [collection, setCollection] = useState<string | null>(start?.client_id ?? null);
  const [pending, startTransition] = useTransition();
  const heightRef = useRef<HTMLInputElement>(null);
  const lengthRef = useRef<HTMLInputElement>(null);
  const [dim, setDim] = useState<"height" | "length">("height");

  function pickProduct(value: string, apply: (product: string) => void) {
    if (value !== CUSTOM) {
      apply(value);
      return;
    }
    const entered = window.prompt(`New ${CATALOG_LABEL.product} - enter:`);
    const product = entered?.trim();
    if (!product) return;
    startTransition(async () => {
      const result = await addCatalogItem("product", product);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setCatalog((current) => ({
        ...current,
        product: (current.product ?? []).some((item) => item.toLowerCase() === product.toLowerCase())
          ? current.product ?? []
          : [...(current.product ?? []), product],
      }));
      apply(product);
      toast.success("New product option saved.");
    });
  }
  /** A fraction button: add it to the entry row's Height or Length (whichever was last tapped). */
  function addFraction(f: string) {
    setEntry((c) => ({ ...c, [dim]: withFraction(c[dim], f) }));
    (dim === "height" ? heightRef : lengthRef).current?.focus();
  }

  // The open session always shows what the server has (saving a row refreshes the page data).
  const session = rows.find((r) => r.id === openId) ?? null;
  const items = session?.items ?? [];
  const nextSerial = (items.reduce((m, i) => Math.max(m, i.serial_number), 0) || 0) + 1;
  const headerChanged = !!session && (session.client_id !== clientId || session.site_name !== site.trim() || session.measurement_date !== date);
  const clientSites = useMemo(
    () => [...new Set(rows.filter((r) => r.client_id === clientId).map((r) => r.site_name).filter(Boolean))],
    [rows, clientId]
  );

  function remember(id: string | null) {
    setOpenId(id);
    router.replace(id ? `/admin/measurements?m=${id}` : "/admin/measurements", { scroll: false });
  }

  function newSession(forClient = "") {
    if (editId) cancelEdit();
    remember(null);
    setClientId(forClient);
    setSite("");
    setDate(todayIST());
    setEntry(emptyDraft());
    setShowForm(true);
  }

  function closeForm() {
    cancelEdit();
    remember(null);
    setShowForm(false);
  }

  /** "+": validate, save this row now, and start the next one below it with the same Floor / Specify. */
  function addRow() {
    const row = toInput(entry);
    const err = measurementError(row) || (!openId ? (!clientId ? "Select the client first." : !site.trim() ? "Enter the Site / Project name first." : "") : "");
    if (err) {
      toast.error(err);
      return;
    }
    startTransition(async () => {
      const res = await saveMeasurementItem({ measurementId: openId, header: { clientId, siteName: site, date }, row });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      if (res.measurementId !== openId) {
        remember(res.measurementId);
        setCollection(clientId);
      }
      setEntry((cur) => emptyDraft(cur));
      toast.success(`Row ${serialText(res.item.serial_number)} saved`);
      if (res.note) toast.warning(res.note);
      requestAnimationFrame(() => heightRef.current?.focus());
    });
  }

  function saveHeader() {
    if (!session) return;
    startTransition(async () => {
      const res = await updateMeasurement(session.id, { clientId, siteName: site, date });
      if (res.ok) toast.success("Measurement details updated.");
      else toast.error(res.error);
    });
  }

  function finish() {
    if (!session) {
      closeForm();
      return;
    }
    const typed = !!(entry.height || entry.length || entry.productType.trim() || entry.notes.trim());
    if (typed && !window.confirm("The row you are typing has not been added with “+”. Finish without it?")) return;
    startTransition(async () => {
      const res = await setMeasurementStatus(session.id, "completed");
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Measurement saved: ${items.length} row${items.length === 1 ? "" : "s"}.`);
      closeForm();
    });
  }

  function reopen(m: Measurement) {
    startTransition(async () => {
      const res = await setMeasurementStatus(m.id, "in_progress");
      if (!res.ok) toast.error(res.error);
      else {
        toast.success("Measurement reopened.");
        router.refresh();
      }
    });
  }

  function startEdit(i: MeasurementItem) {
    setEditId(i.id);
    setEditDraft(fromItem(i));
  }
  function cancelEdit() {
    setEditId(null);
    setEditDraft(null);
  }
  function saveEdit() {
    if (!editId || !editDraft) return;
    const row = toInput(editDraft);
    const err = measurementError(row);
    if (err) {
      toast.error(err);
      return;
    }
    startTransition(async () => {
      const res = await updateMeasurementItem(editId, row);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Row updated.");
      if (res.note) toast.warning(res.note);
      cancelEdit();
    });
  }

  // ---- collections: one per client, each holding that client's measurements
  type Collection = { clientId: string; name: string; sessions: Measurement[]; rows: number; units: Record<string, number>; last: string; sites: string[]; used: number };
  const collections: Collection[] = useMemo(() => {
    const by = new Map<string, Collection>();
    for (const m of rows) {
      const c = by.get(m.client_id) ?? { clientId: m.client_id, name: m.client?.name ?? "", sessions: [], rows: 0, units: {}, last: "", sites: [], used: 0 };
      c.sessions.push(m);
      c.rows += m.items.length;
      for (const i of m.items) c.units[i.unit] = (c.units[i.unit] ?? 0) + unitQuantityOf(i.height_inches, i.length_inches, i.unit);
      c.used += m.items.filter((i) => i.used.length).length;
      if (m.measurement_date > c.last) c.last = m.measurement_date;
      if (m.site_name && !c.sites.includes(m.site_name)) c.sites.push(m.site_name);
      by.set(m.client_id, c);
    }
    return [...by.values()].sort((x, y) => y.last.localeCompare(x.last) || x.name.localeCompare(y.name));
  }, [rows]);
  const current = collections.find((c) => c.clientId === collection) ?? null;

  const collectionColumns: Column<Collection>[] = [
    {
      id: "client",
      header: "Client",
      value: (c) => c.name,
      cell: (c) => (
        <ClientName id={c.clientId} name={c.name}>
          <button type="button" className="font-medium text-[var(--brand-2)] hover:underline text-left" onClick={() => setCollection(c.clientId)}>
            {c.name}
          </button>
        </ClientName>
      ),
    },
    { id: "sites", header: "Sites", value: (c) => c.sites.join(", ") },
    { id: "visits", header: "Measurements", value: (c) => c.sessions.length, filter: "range", align: "right" },
    { id: "rows", header: "Rows", value: (c) => c.rows, filter: "range", align: "right" },
    { id: "units", header: "Units", value: (c) => Object.entries(c.units).map(([unit, quantity]) => formatUnitQuantity(quantity, unit)).join(", "), filter: "text" },
    { id: "last", header: "Last measured", value: (c) => c.last, cell: (c) => formatDate(c.last), filter: "date", className: "whitespace-nowrap" },
    {
      id: "used",
      header: "Used in Estimate",
      value: (c) => (!c.rows ? "–" : !c.used ? "Not used" : c.used === c.rows ? "All rows used" : "Partly used"),
      cell: (c) =>
        !c.rows ? (
          <span className="text-[var(--text-muted)]">–</span>
        ) : !c.used ? (
          <span className="text-[var(--text-muted)]">Not used</span>
        ) : (
          <span className="text-emerald-700">
            {c.used} of {c.rows} rows
          </span>
        ),
    },
  ];

  /** Print preview of a client's measurements (all their site visits, or just one). */
  const printSheet = (sessions: Measurement[]) => {
    const c = sessions[0]?.client;
    printMeasurementSheet({ name: c?.name ?? "", phone: c?.phone, address: c?.address }, sessions);
  };
  const shareSheet = (sessions: Measurement[]) => {
    const name = sessions[0]?.client?.name ?? "";
    void sharePdf(() => printSheet(sessions), `${name} Measurements`);
  };

  const th = "px-2 py-2 text-left text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] whitespace-nowrap";
  const srCell = "sticky left-0 z-10 bg-white px-2 py-1.5 align-top font-mono text-sm leading-8 whitespace-nowrap";

  return (
    <div className="space-y-6">
      {setup && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          Database setup needed: open the Supabase SQL editor and run{" "}
          <code className="font-mono text-xs">0016_measurement_book.sql</code> followed by{" "}
          <code className="font-mono text-xs">0018_measurement_product_units.sql</code> and{" "}
          <code className="font-mono text-xs">0020_measurement_rft_height.sql</code>, then reload this page.
        </p>
      )}

      {showForm ? (
        <div className="rounded-xl border border-[var(--border)] bg-white p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-sm">
              {session ? `Measurement · ${session.client?.name ?? ""} · ${session.site_name}` : "New Site Measurement"}
              {session?.status === "completed" && <span className="ml-2 text-xs font-normal text-emerald-700">(completed)</span>}
            </h2>
            <Button type="button" variant="ghost" size="icon-sm" title="Close" onClick={closeForm}>
              <X className="size-4" />
            </Button>
          </div>

          {/* Client and site: entered once for the whole session. */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <Field label="Client Name">
              <ClientPicker clients={clients} value={clientId} onChange={setClientId} onCreated={addClient} />
            </Field>
            <Field label="Site / Project Name">
              <Input value={site} list="mb-sites" placeholder="e.g. Hospital, Resort Project" onChange={(e) => setSite(e.target.value)} />
              <datalist id="mb-sites">
                {clientSites.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </Field>
            <Field label="Measurement Date">
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
          </div>
          {headerChanged && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-amber-800">Client / site / date changed.</span>
              <Button type="button" size="sm" variant="outline" onClick={saveHeader} disabled={pending}>
                Update details
              </Button>
            </div>
          )}

          {/* The register: one measured opening per row, new rows below. */}
          <div className="rounded-lg border border-[var(--border)] overflow-x-auto">
            <table className="w-full min-w-[1270px] border-collapse text-sm">
              <colgroup>
                <col style={{ width: 56 }} />
                <col style={{ width: 140 }} />
                <col style={{ width: 160 }} />
                <col style={{ width: 160 }} />
                <col style={{ width: 92 }} />
                <col style={{ width: 92 }} />
                <col style={{ width: 130 }} />
                <col style={{ width: 150 }} />
                <col />
                <col style={{ width: 92 }} />
              </colgroup>
              <thead className="bg-[var(--bg-2)]">
                <tr>
                  <th className={`${th} sticky left-0 z-10 bg-[var(--bg-2)]`}>Sr. No.</th>
                  <th className={th}>Floor</th>
                  <th className={th}>Specify</th>
                  <th className={th}>Product / Type</th>
                  <th className={`${th} text-right`}>Height (in)</th>
                  <th className={`${th} text-right`}>Length (in)</th>
                  <th className={`${th} text-center`}>Units</th>
                  <th className={`${th} text-center`}>Picture</th>
                  <th className={`${th} text-center`}>Notes / Special Requirements</th>
                  <th className={th} />
                </tr>
              </thead>
              <tbody>
                {items.map((i) =>
                  editId === i.id && editDraft ? (
                    <tr key={i.id} className="border-t border-[var(--border)] bg-blue-50/60">
                      <td className={`${srCell} bg-blue-50`}>{serialText(i.serial_number)}</td>
                      <RowInputs d={editDraft} onChange={(p) => setEditDraft((c) => (c ? { ...c, ...p } : c))} onEnter={saveEdit} catalog={catalog} onProductPick={pickProduct} />
                      <td className="px-1.5 py-1.5 align-top">
                        <div className="flex gap-1">
                          <Button type="button" size="icon-sm" title="Save row" onClick={saveEdit} disabled={pending}>
                            <Check className="size-4" />
                          </Button>
                          <Button type="button" size="icon-sm" variant="ghost" title="Cancel" onClick={cancelEdit}>
                            <X className="size-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    <tr key={i.id} className="border-t border-[var(--border)]">
                      <td className={srCell}>{serialText(i.serial_number)}</td>
                      <td className="px-2 py-1.5 align-top leading-8">{i.floor}</td>
                      <td className="px-2 py-1.5 align-top leading-8">{locationOf(i)}</td>
                      <td className="px-2 py-1.5 align-top leading-8">{i.product_type || <span className="text-[var(--text-muted)]">–</span>}</td>
                      <td className="px-2 py-1.5 align-top leading-8 text-right tabular-nums">{num(i.height_inches)}</td>
                      <td className="px-2 py-1.5 align-top leading-8 text-right tabular-nums">{num(i.length_inches)}</td>
                      <td className="px-2 py-1.5 align-top text-center leading-8 tabular-nums">{unitsTextOf(i)}</td>
                      <td className="px-2 py-1.5 align-top"><DesignPicture design={i.design} height={i.height_inches} length={i.length_inches} /></td>
                      <td className="px-2 py-1.5 align-top text-center leading-8">
                        {i.notes || <span className="text-[var(--text-muted)]">–</span>}
                        {i.used.length > 0 && <span className="block text-xs leading-4 text-emerald-700">Used in {usedText(i)}</span>}
                      </td>
                      <td className="px-1.5 py-1.5 align-top">
                        <div className="flex gap-1">
                          <Button type="button" size="icon-sm" variant="ghost" title="Edit row" onClick={() => startEdit(i)} disabled={!!editId}>
                            <Pencil className="size-3.5" />
                          </Button>
                          <DeleteRowButton
                            what={`row ${serialText(i.serial_number)}${i.used.length ? ` (estimates made from it keep their copy)` : ""}`}
                            action={() => deleteMeasurementItem(i.id)}
                          />
                        </div>
                      </td>
                    </tr>
                  )
                )}

                {/* Entry row: always the last row. */}
                <tr className="border-t-2 border-[var(--brand-2)]/30 bg-[var(--bg-2)]/40">
                  <td className={`${srCell} bg-[#f7f8fb] text-[var(--brand-2)] font-semibold`}>{serialText(nextSerial)}</td>
                  <RowInputs d={entry} onChange={(p) => setEntry((c) => ({ ...c, ...p }))} onEnter={addRow} heightRef={heightRef} lengthRef={lengthRef} onFocusDim={setDim} catalog={catalog} onProductPick={pickProduct} />
                  <td className="px-1.5 py-1.5 align-top">
                    <Button type="button" size="icon" title="Save this row and add the next one (Enter)" onClick={addRow} disabled={pending}>
                      {pending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-5" />}
                    </Button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <FractionButtons label={dim === "height" ? "Height" : "Length"} onPick={addFraction} />

          <div className="flex flex-wrap items-center gap-2">
            {/* Same as the row's "+", always in reach on a phone where the table scrolls sideways. */}
            <Button type="button" onClick={addRow} disabled={pending} className="sm:hidden flex-1">
              <Plus className="size-4" /> Add row {serialText(nextSerial)}
            </Button>
            <Button type="button" variant="outline" onClick={finish} disabled={pending}>
              <CheckCircle2 className="size-4" /> Save / Finish
            </Button>
            <div className="text-xs text-[var(--text-muted)] basis-full space-y-1">
              <p>Enter Height and Length in inches, like 45 3/8. For Rft., only Length is required. Type the whole inches, then tap a fraction button.</p>
              <p>Press + or Enter to save the row. The next row keeps the same Floor and Specify.</p>
              <p>Picking a product fills in its usual picture. You can choose another one. It also prints on the Estimate and Detail Sheet.</p>
              <p>Product / type is saved with each row. Other estimate details can be selected later.</p>
            </div>
          </div>
        </div>
      ) : null}

      {current ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <Button type="button" variant="ghost" size="sm" className="-ml-2" onClick={() => setCollection(null)}>
                <ArrowLeft className="size-4" /> All clients
              </Button>
              <h2 className="text-lg font-semibold flex items-center gap-1">{current.name} <EditClientButton id={current.clientId} name={current.name} /></h2>
              <p className="text-sm text-[var(--text-muted)]">
                {current.sessions.length} measurement{current.sessions.length === 1 ? "" : "s"} · {current.rows} rows · {Object.entries(current.units).map(([unit, quantity]) => formatUnitQuantity(quantity, unit)).join(" · ")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => printSheet(current.sessions)}>
                <Printer className="size-4" /> Print all
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => shareSheet(current.sessions)}>
                <Share2 className="size-4" /> Share PDF
              </Button>
              {!showForm && (
                <Button type="button" size="sm" onClick={() => newSession(current.clientId)}>
                  <Plus className="size-4" /> New Measurement
                </Button>
              )}
            </div>
          </div>
          {current.sessions.map((m) => (
            <InlineMeasurementRows
              key={m.id}
              measurement={m}
              catalog={catalog}
              onProductPick={pickProduct}
              onPrint={() => printSheet([m])}
              onDelete={() => setDeletingSession(m)}
              onReopen={() => reopen(m)}
            />
          ))}
        </div>
      ) : (
        <DataTable
          title="Measurement Book"
          rows={collections}
          columns={collectionColumns}
          rowKey={(c) => c.clientId}
          empty="No measurements yet. Press “New Measurement” at the site to start."
          searchPlaceholder="Search client, site…"
          toolbar={
            !showForm && (
              <Button type="button" size="sm" onClick={() => newSession()}>
                <Plus className="size-4" /> New Measurement
              </Button>
            )
          }
          actions={(c) => [
            { label: "Open", icon: FolderOpen, onSelect: () => setCollection(c.clientId) },
            { label: "Print", icon: Printer, onSelect: () => printSheet(c.sessions) },
            { label: "Share PDF", icon: Share2, onSelect: () => shareSheet(c.sessions) },
            { label: "New measurement for this client", icon: Plus, onSelect: () => newSession(c.clientId) },
          ]}
        />
      )}

      {deletingSession && (
        <DeleteRowButton
          open
          onOpenChange={(o) => !o && setDeletingSession(null)}
          what={`measurement of ${deletingSession.client?.name ?? ""} · ${deletingSession.site_name} with all ${deletingSession.items.length} rows (estimates made from it keep their copy)`}
          action={async () => {
            await deleteMeasurement(deletingSession.id);
            if (openId === deletingSession.id) closeForm();
          }}
        />
      )}
    </div>
  );
}

"use client";

import { useMemo, useState, useTransition } from "react";
import { Loader2, Ruler } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, selectCls } from "@/components/admin/docs/shared";
import { listClientMeasurements } from "@/lib/actions/measurements";
import { CATALOG_LABEL, UNITS, inchesToFraction, type CatalogKey, type EstimateLineInput } from "@/lib/doc-calc";
import { designForProduct } from "@/lib/designs";
import type { CatalogMap } from "@/lib/doc-types";
import { formatDate } from "@/lib/format";
import { locationOf, serialText, sqftOf, unusedMeasurements, type Measurement, type MeasurementItem } from "@/lib/measure";

/** Product details chosen for the imported rows (the site only recorded where and how big). */
const SPEC_KEYS: CatalogKey[] = ["product", "material", "glass", "shade"];
type Spec = { product: string; specify: string; material: string; glass: string; shade: string; unit: string; rate: string };

/** Inches as a fraction; blank when there is no such side (running-feet items). */
const num = (n: number) => (n > 0 ? inchesToFraction(n) : "");

/** One estimate item per measurement row, with a snapshot of the row (later edits there never change it). */
function toLine(m: Measurement, i: MeasurementItem, s: Spec): EstimateLineInput {
  const place = locationOf(i);
  return {
    productType: s.product,
    sheetType: "",
    materialType: s.material,
    glassType: s.glass,
    shadeType: s.shade,
    floorType: i.floor,
    height: num(i.height_inches),
    length: num(i.length_inches),
    qty: 1,
    unit: s.unit,
    rate: Number(s.rate) || 0,
    specify: s.specify.trim() || place,
    note: i.notes?.trim() ?? "",
    design: designForProduct(s.product),
    site: {
      itemId: i.id,
      measurementId: m.id,
      serial: i.serial_number,
      floor: i.floor,
      specify: place,
      height: num(i.height_inches),
      length: num(i.length_inches),
      ...(i.notes?.trim() ? { notes: i.notes.trim() } : {}),
    },
  };
}

export function ImportMeasurements({
  clientId,
  clientName,
  site,
  catalog,
  estimateId,
  onEstimate,
  onImport,
}: {
  clientId: string;
  clientName: string;
  /** The estimate's Site Name: that site's measurements are picked first. */
  site: string;
  catalog: CatalogMap;
  /** The saved estimate being edited, if any: rows used only by it can come back once taken off it. */
  estimateId: string | null;
  /** Measurement rows already on this estimate, saved or not. */
  onEstimate: string[];
  /** Adds the items; `siteName` fills the estimate's Site Name when it is still empty. */
  onImport: (lines: EstimateLineInput[], siteName: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Measurement[]>([]);
  /** How many rows were left out because an estimate already uses them. */
  const [hidden, setHidden] = useState(0);
  const [sessionId, setSessionId] = useState("all");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [spec, setSpec] = useState<Spec>(() => ({
    product: catalog.product?.[0] ?? "",
    specify: "",
    material: catalog.material?.[0] ?? "",
    glass: catalog.glass?.[0] ?? "",
    shade: catalog.shade?.[0] ?? "",
    unit: "Sq.Ft.",
    rate: "",
  }));
  const [loading, startLoading] = useTransition();

  function show() {
    if (!clientId) {
      toast.error("Select the client first.");
      return;
    }
    setPicked(new Set());
    setOpen(true);
    startLoading(async () => {
      const res = await listClientMeasurements(clientId);
      if (!res.ok) {
        toast.error(res.error);
        setRows([]);
        setHidden(0);
        return;
      }
      // Only rows no estimate uses yet, so the same opening is never billed twice.
      const unused = unusedMeasurements(res.rows, estimateId, onEstimate);
      const count = (list: Measurement[]) => list.reduce((n, m) => n + m.items.length, 0);
      setRows(unused);
      setHidden(count(res.rows) - count(unused));
      // Start on the estimate's site when it has unused rows, else show every site.
      const match = unused.find((m) => m.site_name.trim().toLowerCase() === site.trim().toLowerCase() && site.trim());
      setSessionId(match ? match.id : "all");
    });
  }

  const shown = useMemo(() => (sessionId === "all" ? rows : rows.filter((m) => m.id === sessionId)), [rows, sessionId]);
  const shownItems = shown.flatMap((m) => m.items.map((i) => ({ m, i })));
  const allPicked = shownItems.length > 0 && shownItems.every(({ i }) => picked.has(i.id));
  const toggle = (id: string) =>
    setPicked((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const setAll = (on: boolean) =>
    setPicked((cur) => {
      const next = new Set(cur);
      for (const { i } of shownItems) {
        if (on) next.add(i.id);
        else next.delete(i.id);
      }
      return next;
    });

  function doImport() {
    const chosen = rows.flatMap((m) => m.items.filter((i) => picked.has(i.id)).map((i) => ({ m, i })));
    if (!chosen.length) {
      toast.error("Tick the measurement rows to import.");
      return;
    }
    if (!spec.product) {
      toast.error("Choose the Product Type for these rows.");
      return;
    }
    const lines = chosen.map(({ m, i }) => toLine(m, i, spec));
    const sites = [...new Set(chosen.map(({ m }) => m.site_name).filter(Boolean))];
    onImport(lines, sites.length === 1 ? sites[0] : "");
    toast.success(`${lines.length} row${lines.length === 1 ? "" : "s"} added. Check the rates before saving.`);
    setOpen(false);
  }

  const th = "px-2 py-2 text-left text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] whitespace-nowrap";

  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={show}>
        <Ruler className="size-4" /> Import Site Measurements
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Import Site Measurements</DialogTitle>
            <DialogDescription>
              {clientName}: tick the rows you want, then choose the product for them. Each row becomes one item in the estimate.
            </DialogDescription>
          </DialogHeader>

          {loading ? (
            <p className="flex items-center gap-2 py-8 justify-center text-sm text-[var(--text-muted)]">
              <Loader2 className="size-4 animate-spin" /> Loading measurements…
            </p>
          ) : !rows.length ? (
            <p className="py-8 text-center text-sm text-[var(--text-muted)]">
              {hidden
                ? "All measurements for this client are already used in estimates. Add new ones in the Measurement Book."
                : "No measurements saved for this client yet. Record them in the Measurement Book first."}
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end gap-3">
                <Field label="Site / Measurement" className="min-w-[16rem] flex-1">
                  <select className={selectCls} value={sessionId} onChange={(e) => setSessionId(e.target.value)}>
                    <option value="all">All sites ({rows.length})</option>
                    {rows.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.site_name || "(no site)"} · {formatDate(m.measurement_date)} · {m.items.length} rows
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => setAll(true)}>
                    Select all
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setAll(false)}>
                    Clear
                  </Button>
                </div>
              </div>

              <div className="rounded-lg border border-[var(--border)] overflow-x-auto max-h-[40vh] overflow-y-auto">
                <table className="w-full min-w-[720px] border-collapse text-sm">
                  <thead className="bg-[var(--bg-2)] sticky top-0">
                    <tr>
                      <th className={`${th} w-8`}>
                        <input type="checkbox" aria-label="Select all" checked={allPicked} onChange={(e) => setAll(e.target.checked)} />
                      </th>
                      <th className={th}>Sr.</th>
                      {sessionId === "all" && <th className={th}>Site</th>}
                      <th className={th}>Floor</th>
                      <th className={th}>Specify</th>
                      <th className={`${th} text-right`}>H (in)</th>
                      <th className={`${th} text-right`}>L (in)</th>
                      <th className={`${th} text-right`}>Sq.Ft.</th>
                      <th className={th}>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shownItems.map(({ m, i }) => (
                      <tr key={i.id} className="border-t border-[var(--border)] cursor-pointer hover:bg-[var(--bg-2)]/50" onClick={() => toggle(i.id)}>
                        <td className="px-2 py-1.5">
                          <input type="checkbox" aria-label={`Row ${serialText(i.serial_number)}`} checked={picked.has(i.id)} onChange={() => toggle(i.id)} onClick={(e) => e.stopPropagation()} />
                        </td>
                        <td className="px-2 py-1.5 font-mono">{serialText(i.serial_number)}</td>
                        {sessionId === "all" && <td className="px-2 py-1.5">{m.site_name}</td>}
                        <td className="px-2 py-1.5 whitespace-nowrap">{i.floor}</td>
                        <td className="px-2 py-1.5">{locationOf(i)}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums">{num(i.height_inches)}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums">{num(i.length_inches)}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums">{sqftOf(i.height_inches, i.length_inches).toFixed(2)}</td>
                        <td className="px-2 py-1.5">{i.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {hidden > 0 && (
                <p className="text-xs text-[var(--text-muted)]">
                  {hidden} row{hidden === 1 ? " is" : "s are"} hidden because {hidden === 1 ? "it is" : "they are"} already used in an estimate.
                </p>
              )}

              <div className="rounded-lg border border-[var(--border)] p-3 space-y-3">
                <p className="text-sm font-semibold">Product for the selected rows</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {SPEC_KEYS.map((k) => (
                    <Field key={k} label={CATALOG_LABEL[k]}>
                      <select className={selectCls} value={spec[k as keyof Spec]} onChange={(e) => setSpec((s) => ({ ...s, [k]: e.target.value }))}>
                        <option value="">-</option>
                        {(catalog[k] ?? []).map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </Field>
                  ))}
                  <Field label="Specify">
                    <Input value={spec.specify} placeholder="Keep each row's own" onChange={(e) => setSpec((s) => ({ ...s, specify: e.target.value }))} />
                  </Field>
                  <Field label="Unit">
                    <select className={selectCls} value={spec.unit} onChange={(e) => setSpec((s) => ({ ...s, unit: e.target.value }))}>
                      {UNITS.map((u) => (
                        <option key={u}>{u}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Rate ₹">
                    <Input type="number" min="0" step="0.01" placeholder="0" value={spec.rate} onChange={(e) => setSpec((s) => ({ ...s, rate: e.target.value }))} />
                  </Field>
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  Need a different product for some rows? Import them separately, or change the item later with ✏️.
                </p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={doImport} disabled={loading || !picked.size}>
              Import {picked.size || ""} row{picked.size === 1 ? "" : "s"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

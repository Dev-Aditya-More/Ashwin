"use client";

import { todayIST } from "@/lib/today";

import { Fragment, useMemo, useRef, useState, useTransition } from "react";
import { Check, ChevronDown, ChevronUp, Loader2, Pencil, Plus, Printer, Settings2, Share2, Trash2, X } from "lucide-react";
import { sharePdf } from "@/components/admin/docs/SharePdfButton";
import { DataTable } from "@/components/admin/DataTable";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AssignLabourDialog } from "@/components/admin/AssignLabour";
import { DeleteRowButton } from "@/components/admin/dialogs/DeleteRowButton";
import { ClientName, ClientPicker, useDocClients, Field, SetupNotice, WORK_TYPES, selectCls } from "@/components/admin/docs/shared";
import {
  addCatalogItem,
  convertToDetailSheet,
  deleteDocument,
  getNextDocNo,
  saveEstimate,
  updateEstimate,
} from "@/lib/actions/documents";
import {
  CATALOG_KEYS,
  CATALOG_LABEL,
  GST_RATES,
  UNITS,
  calcEstimate,
  calcEstimateLine,
  cleanManual,
  measureLabel,
  unitKind,
  unitNeedsSize,
  lineToInput,
  sameItemKey,
  sizeAsWritten,
  type CatalogKey,
  type EstimateLineInput,
  type ManualKey,
  tidyInches,
  feetText,
} from "@/lib/doc-calc";
import { DESIGNS, designForProduct, designImage } from "@/lib/designs";
import type { CatalogMap, DocClient, Estimate, Quotation } from "@/lib/doc-types";
import { FractionButtons, withFraction } from "@/components/admin/measure/FractionButtons";
import { ImportMeasurements } from "@/components/admin/measure/ImportMeasurements";
import { CUSTOM as MB_CUSTOM, LOCATIONS, serialText } from "@/lib/measure";
import { printDetailSheet, printQuotationOrEstimate, type PrintDoc } from "@/lib/print/documents";
import { money } from "@/lib/print/frame";
import { formatDate } from "@/lib/format";

const today = () => todayIST();
type DiscountMode = "pct" | "amount";
const CUSTOM = "__custom__";

const FIELD_OF: Record<CatalogKey, keyof EstimateLineInput> = {
  product: "productType",
  sheet: "sheetType",
  material: "materialType",
  glass: "glassType",
  shade: "shadeType",
  floor: "floorType",
};

/** Civil / Interior estimates are charged as fees; Glass & Aluminium is measured item by item. */
const FEES_FOR: Record<string, string[]> = {
  Civil: ["Civil Fees"],
  Interior: ["Interior Fees"],
  "Civil & Interior": ["Civil Fees", "Interior Fees"],
};

const newLine = (cat: CatalogMap): EstimateLineInput => ({
  productType: cat.product?.[0] ?? "",
  sheetType: cat.sheet?.[0] ?? "",
  materialType: cat.material?.[0] ?? "",
  glassType: cat.glass?.[0] ?? "",
  shadeType: cat.shade?.[0] ?? "",
  floorType: cat.floor?.[0] ?? "",
  height: "",
  length: "",
  qty: 1,
  unit: "Sq.Ft.",
  rate: 0,
  design: designForProduct(cat.product?.[0] ?? ""),
});

/** A change to an item. A new product brings its usual picture, unless another one (or none) was chosen by hand. */
const patched = (l: EstimateLineInput, p: Partial<EstimateLineInput>): EstimateLineInput => ({
  ...l,
  ...(p.productType !== undefined && (l.design ?? "") === designForProduct(l.productType) ? { design: designForProduct(p.productType) } : {}),
  ...p,
});

export function estimatePrintDoc(e: Estimate): PrintDoc {
  return {
    no: e.no,
    date: e.doc_date,
    client: e.client?.name ?? "",
    clientMobile: e.client?.phone,
    clientAddress: e.client?.address,
    siteName: e.site_name,
    workType: e.work_type,
    subtotal: Number(e.subtotal),
    discount: Number(e.discount),
    afterDiscount: Number(e.after_discount),
    transport: Number(e.transport),
    hamali: Number(e.hamali),
    taxable: Number(e.taxable),
    gstRate: Number(e.gst_rate),
    tax: Number(e.tax),
    total: Number(e.total),
    received: Number(e.paid) || 0,
    paidDiscount: Number(e.paid_discount) || 0,
  };
}

export function printEstimate(e: Estimate) {
  printQuotationOrEstimate("estimate", estimatePrintDoc(e), e.lines, {
    name: e.client?.name ?? "",
    phone: e.client?.phone,
    address: e.client?.address,
  });
}

export function openDetailSheet(e: Estimate) {
  printDetailSheet(estimatePrintDoc(e), e.lines);
}

function formFrom(e: Estimate) {
  const inputs = (e.lines ?? []).map(lineToInput);
  const isFees = inputs.length > 0 && inputs.every((l) => l.lumpSum);
  return {
    no: e.no,
    date: e.doc_date,
    clientId: e.client_id,
    site: e.site_name ?? "",
    workType: e.work_type ?? "Glass & Aluminium",
    note: e.note ?? "",
    gstRate: Number(e.gst_rate) || 0,
    discountPct: Number(e.discount_pct) || 0,
    // Saved as a rupee amount when the stored discount is not just subtotal × % (a % discount always is).
    discountMode: (Math.abs((Number(e.discount) || 0) - Math.round((Number(e.subtotal) || 0) * (Number(e.discount_pct) || 0)) / 100) > 0.01
      ? "amount"
      : "pct") as DiscountMode,
    discountAmount: Number(e.discount) || 0,
    transport: Number(e.transport) || 0,
    hamali: Number(e.hamali) || 0,
    lines: isFees ? [] : inputs,
    fees: isFees ? Object.fromEntries(inputs.map((l) => [l.productType, (Number(l.rate) || 0) * (Number(l.qty) || 1)])) : {},
  };
}

const balanceOf = (e: Estimate) => Number(e.total || 0) - Number(e.paid || 0) - Number(e.paid_discount || 0);

export function EstimateManager({
  initialClients,
  initialNo,
  catalog: initialCatalog,
  rows,
  quotations,
  setup,
  editing,
}: {
  initialClients: DocClient[];
  initialNo: string;
  catalog: CatalogMap;
  rows: Estimate[];
  quotations: Quotation[];
  setup: boolean;
  /** Opened from a client's ledger with ?edit=<id>: start with that estimate loaded. */
  editing?: Estimate | null;
}) {
  const router = useRouter();
  /** The estimate that was just made a Detail Sheet: its work can go to labour right away. */
  const [assigning, setAssigning] = useState<string | null>(null);
  const init = editing ? formFrom(editing) : null;
  const [editingId, setEditingId] = useState<string | null>(editing?.id ?? null);
  const [editingConfirmed, setEditingConfirmed] = useState(!!editing?.confirmed_at);
  const { clients, addClient, removeClient } = useDocClients(initialClients);
  const [catalog, setCatalog] = useState(initialCatalog);
  const [no, setNo] = useState(init?.no ?? initialNo);
  const [date, setDate] = useState(init?.date ?? today());
  const [clientId, setClientId] = useState(init?.clientId ?? "");
  const [site, setSite] = useState(init?.site ?? "");
  const [workType, setWorkType] = useState(init?.workType ?? "Glass & Aluminium");
  const [note, setNote] = useState(init?.note ?? "");
  const [gstRate, setGstRate] = useState(init?.gstRate ?? 18);
  const [discountPct, setDiscountPct] = useState(init?.discountPct ?? 0);
  // Discount as a percentage of the subtotal, or as a fixed rupee amount.
  const [discountMode, setDiscountMode] = useState<DiscountMode>(init?.discountMode ?? "pct");
  const [discountAmount, setDiscountAmount] = useState(init?.discountAmount ?? 0);
  // Transport and Hamali are entered for Glass & Aluminium only; Civil / Interior fee estimates never carry them.
  const [transportInput, setTransport] = useState(init?.transport ?? 0);
  const [hamaliInput, setHamali] = useState(init?.hamali ?? 0);
  // Items already added to the estimate, and the one being filled in (like the workbook's item panel).
  const [lines, setLines] = useState<EstimateLineInput[]>(init?.lines ?? []);
  const [draft, setDraft] = useState<EstimateLineInput>(() => newLine(initialCatalog));
  /** Item open for editing in the table (its editor shows right under the row), with its unsaved copy. */
  const [openRow, setOpenRow] = useState<number | null>(null);
  const [rowDraft, setRowDraft] = useState<EstimateLineInput | null>(null);
  /** Items / fees as last loaded or saved, to warn before throwing away changes. */
  const [loaded, setLoaded] = useState(() => JSON.stringify({ lines: init?.lines ?? [], fees: init?.fees ?? {} }));
  const [fees, setFees] = useState<Record<string, number>>(init?.fees ?? {});
  /** Material, glass, shade … of the entry row are folded away until asked for. */
  const [entryMore, setEntryMore] = useState(false);
  /** The size field last tapped, which the fraction buttons fill. */
  const [dim, setDim] = useState<{ row: "entry" | "edit"; key: SizeKey }>({ row: "entry", key: "height" });
  const dimInput = useRef<HTMLInputElement | null>(null);
  const entryHeight = useRef<HTMLInputElement>(null);
  const [sourceQuoteId, setSourceQuoteId] = useState("");
  const [manageOpen, setManageOpen] = useState(false);
  // The form stays folded away until New / Edit (or when opened to edit a Detail Sheet).
  const [showForm, setShowForm] = useState(!!editing);
  const [deleting, setDeleting] = useState<Estimate | null>(null);
  const [pending, startTransition] = useTransition();

  const client = clients.find((c) => c.id === clientId);
  const feeLabels = FEES_FOR[workType] ?? [];
  const byFees = feeLabels.length > 0;
  const transport = byFees ? 0 : transportInput;
  const hamali = byFees ? 0 : hamaliInput;
  // What gets saved: the measured items, or one line per fee for Civil / Interior work.
  const docLines = useMemo<EstimateLineInput[]>(
    () =>
      byFees
        ? feeLabels
            .filter((f) => (fees[f] ?? 0) > 0)
            .map((f) => ({ ...newLine({}), productType: f, unit: "LS", qty: 1, rate: fees[f], lumpSum: true }))
        : lines,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [byFees, workType, fees, lines]
  );
  const totals = useMemo(
    () =>
      calcEstimate(docLines, {
        discountPct,
        discountAmount: discountMode === "amount" ? discountAmount : null,
        transport,
        hamali,
        gstRate,
      }),
    [docLines, discountPct, discountMode, discountAmount, transport, hamali, gstRate]
  );
  const patchDraft = (p: Partial<EstimateLineInput>) => setDraft((cur) => patched(cur, p));
  const patchRow = (p: Partial<EstimateLineInput>) => setRowDraft((cur) => (cur ? patched(cur, p) : cur));
  const patchLine = (i: number, p: Partial<EstimateLineInput>) => setLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, ...p } : l)));
  const rowChanged = openRow !== null && !!rowDraft && JSON.stringify(rowDraft) !== JSON.stringify(lines[openRow]);
  const draftFilled = !!(draft.height || draft.length || draft.rate || draft.note?.trim());
  const unsaved = JSON.stringify({ lines, fees }) !== loaded || rowChanged || draftFilled;

  async function addOption(key: CatalogKey, value: string): Promise<boolean> {
    const v = value.trim();
    if (!v) return false;
    const res = await addCatalogItem(key, v);
    if (!res.ok) {
      toast.error(res.error);
      return false;
    }
    setCatalog((c) =>
      (c[key] ?? []).some((x) => x.toLowerCase() === v.toLowerCase()) ? c : { ...c, [key]: [...(c[key] ?? []), v] }
    );
    return true;
  }

  /** A dropdown changed; "+ Add new option…" asks for the new value and saves it to the list first. */
  async function pickCatalog(key: CatalogKey, value: string, patch: (p: Partial<EstimateLineInput>) => void) {
    if (value !== CUSTOM) return patch({ [FIELD_OF[key]]: value } as Partial<EstimateLineInput>);
    const v = window.prompt(`New ${CATALOG_LABEL[key]} - enter:`);
    if (v && (await addOption(key, v))) patch({ [FIELD_OF[key]]: v.trim() } as Partial<EstimateLineInput>);
  }

  function resetDraft() {
    // Keep the dropdown choices (most items on a site share material/glass/shade); clear the numbers.
    setDraft((cur) => ({ ...cur, height: "", length: "", qty: 1, rate: 0, note: "", manual: undefined }));
  }

  function closeItem() {
    setOpenRow(null);
    setRowDraft(null);
    setDim({ row: "entry", key: "height" });
  }

  /** Open the editor under row `i` (asks first if another item has unsaved changes). */
  function openItem(i: number) {
    if (openRow === i) return closeItem();
    if (rowChanged && !window.confirm(`Discard your changes to item ${openRow! + 1}?`)) return;
    setOpenRow(i);
    setRowDraft(lines[i]);
  }

  function saveItem() {
    if (openRow === null || !rowDraft) return;
    const err = lineError(rowDraft);
    if (err) {
      toast.error(err);
      return;
    }
    setLines((ls) => ls.map((l, i) => (i === openRow ? rowDraft : l)));
    closeItem();
  }

  /** Ask before throwing away unsaved items / edits; true when it is fine to go on. */
  const okToDiscard = () => !unsaved || window.confirm("You have unsaved changes to this estimate. Discard them?");

  function addItem() {
    const err = lineError(draft);
    if (err) {
      toast.error(err);
      return;
    }
    // The same item again (same product, finish, size and rate) just raises the Qty of the existing line.
    const k = sameItemKey(draft);
    const at = lines.findIndex((l) => sameItemKey(l) === k);
    if (at >= 0) {
      const qty = (Number(lines[at].qty) || 0) + (Number(draft.qty) || 0);
      setLines((ls) => ls.map((l, i) => (i === at ? { ...l, qty } : l)));
      toast.success(`Same item already added - Qty of item ${at + 1} is now ${qty}.`);
    } else {
      setLines((ls) => [...ls, draft]);
    }
    resetDraft();
    setDim({ row: "entry", key: "height" });
    dimInput.current = entryHeight.current;
    requestAnimationFrame(() => entryHeight.current?.focus());
  }

  /** A fraction button: add it to the Height or Length last tapped, in the entry row or the row being edited. */
  function addFraction(f: string) {
    const editingRow = dim.row === "edit" && rowDraft;
    const line = editingRow ? rowDraft : draft;
    if (!unitNeedsSize(line.unit)) return;
    lineEditor(line, editingRow ? patchRow : patchDraft).change({ [dim.key]: withFraction(line[dim.key], f) });
    (editingRow ? dimInput.current : dim.key === "height" ? entryHeight.current : dimInput.current)?.focus();
  }
  const focusDim = (row: "entry" | "edit") => (key: SizeKey, el: HTMLInputElement) => {
    setDim({ row, key });
    dimInput.current = el;
  };

  function removeItem(i: number) {
    setLines((ls) => ls.filter((_, idx) => idx !== i));
    if (openRow === i) closeItem();
    else if (openRow !== null && openRow > i) setOpenRow(openRow - 1);
  }

  function loadQuote(id: string) {
    setSourceQuoteId(id);
    const q = quotations.find((x) => x.id === id);
    if (!q) return;
    setClientId(q.client_id);
    setDate(today());
    setWorkType(q.work_type ?? WORK_TYPES[0]);
    setSite(q.site_name ?? "");
    setNote(q.note ?? "");
    setLines([]);
    setDraft(newLine(catalog));
    closeItem();
    toast.info("Client / Site / Work Category loaded. Quotation descriptions were not copied - add Estimate items separately.");
  }

  function save() {
    if (byFees && !docLines.length) {
      toast.error(`Enter the ${feeLabels.join(" / ")}.`);
      return;
    }
    if (!byFees && !lines.length) {
      toast.error(
        draft.height || draft.length ? "Press + to add the row you filled in, then save." : "Add at least one item."
      );
      return;
    }
    if (!byFees) {
      if (rowChanged) {
        toast.error(`Item ${openRow! + 1} is still open: press ✓ to keep the changes or ✕ to cancel first.`);
        return;
      }
      const bad = lines.findIndex((l) => lineError(l));
      if (bad >= 0) {
        toast.error(`Item ${bad + 1}: ${lineError(lines[bad])}`);
        return;
      }
      if (draftFilled && !window.confirm("The last row has not been added with +. Save the estimate without it?")) return;
    }
    startTransition(async () => {
      const header = {
        no, date, clientId, siteName: site, workType, note, transport, hamali, gstRate,
        discountPct: discountMode === "pct" ? discountPct : 0,
        discountAmount: discountMode === "amount" ? discountAmount : null,
      };
      const res = editingId
        ? await updateEstimate(editingId, header, docLines)
        : await saveEstimate({ ...header, sourceQuoteId }, docLines);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(editingId ? res.message ?? "Estimate updated." : "Estimate saved.");
      await startNew();
    });
  }

  /** Clear the form for a brand-new estimate (also leaves edit mode). */
  async function startNew() {
    setLines([]);
    setFees({});
    setDraft(newLine(catalog));
    closeItem();
    setLoaded(JSON.stringify({ lines: [], fees: {} }));
    setSite("");
    setNote("");
    setSourceQuoteId("");
    setDiscountPct(0);
    setDiscountMode("pct");
    setDiscountAmount(0);
    setTransport(0);
    setHamali(0);
    setEditingId(null);
    setEditingConfirmed(false);
    if (editing) router.replace("/admin/estimates");
    setNo(await getNextDocNo("estimate"));
  }

  /** Load a saved estimate into the form to change it. */
  function loadForEdit(e: Estimate) {
    if (showForm && !okToDiscard()) return;
    const f = formFrom(e);
    setEditingId(e.id);
    setEditingConfirmed(!!e.confirmed_at);
    setNo(f.no);
    setDate(f.date);
    setClientId(f.clientId);
    setSite(f.site);
    setWorkType(f.workType);
    setNote(f.note);
    setGstRate(f.gstRate);
    setDiscountPct(f.discountPct);
    setDiscountMode(f.discountMode);
    setDiscountAmount(f.discountAmount);
    setTransport(f.transport);
    setHamali(f.hamali);
    setLines(f.lines);
    setFees(f.fees);
    setLoaded(JSON.stringify({ lines: f.lines, fees: f.fees }));
    setDraft(newLine(catalog));
    closeItem();
    setSourceQuoteId("");
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function convert(e: Estimate) {
    if (!window.confirm(`${e.client?.name}: confirm Estimate ${e.no} as a Detail Sheet? This will create a Due entry in the Client Ledger.`)) return;
    startTransition(async () => {
      const res = await convertToDetailSheet(e.id);
      if (res.ok) {
        toast.success(res.message ?? "Detail Sheet created.");
        setAssigning(e.id);
      } else toast.error(res.error);
    });
  }

  const readOnly = readOnlyCls;
  const entryKeys = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") {
      e.preventDefault();
      addItem();
    }
  };

  return (
    <div className="space-y-6">
      {setup && <SetupNotice />}

      {showForm && (
      <div className="rounded-xl border border-[var(--border)] bg-white p-4 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-sm">{editingId ? `Edit Estimate ${no}` : "Create Estimate"}</h2>
          <Button type="button" variant="ghost" size="icon-sm" title="Close" onClick={async () => { if (!okToDiscard()) return; setShowForm(false); await startNew(); }}>
            <X className="size-4" />
          </Button>
        </div>
        {editingId && editingConfirmed && (
          <p className="rounded-md border-l-4 border-blue-400 bg-blue-50 px-3 py-2 text-sm">
            This estimate is confirmed as a Detail Sheet. Saving updates the Detail Sheet, the due in the client&apos;s
            ledger and any bill made from it.
          </p>
        )}

        <Field label="Create Estimate from an existing Quotation (optional)">
          <select className={`${selectCls} max-w-xl`} value={sourceQuoteId} onChange={(e) => loadQuote(e.target.value)}>
            <option value="">Select quotation</option>
            {quotations.map((q) => (
              <option key={q.id} value={q.id}>
                {q.no} - {q.client?.name} - {q.site_name ?? ""}
              </option>
            ))}
          </select>
        </Field>

        {/* Client block */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <Field label="Client Name" className="sm:col-span-2 lg:col-span-1">
            <ClientPicker
              clients={clients}
              value={clientId}
              onChange={setClientId}
              onCreated={addClient}
              onDeleted={removeClient}
            />
          </Field>
          <Field label="Mobile Number">
            <Input value={client?.phone ?? ""} readOnly placeholder={client ? "Not added. Press the pencil to add it" : "Select a client"} className={readOnly} />
          </Field>
          <Field label="Client Address">
            <Input value={client?.address ?? ""} readOnly placeholder={client ? "Not added. Press the pencil to add it" : "Select a client"} className={readOnly} />
          </Field>
          <Field label="Work Category">
            <select className={selectCls} value={workType} onChange={(e) => setWorkType(e.target.value)}>
              {WORK_TYPES.map((w) => (
                <option key={w}>{w}</option>
              ))}
            </select>
          </Field>
          <Field label="Date">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Estimate Number">
            <Input value={no} onChange={(e) => setNo(e.target.value)} />
          </Field>
          <Field label="Site Name">
            <Input value={site} placeholder="Site / Project Name" onChange={(e) => setSite(e.target.value)} />
          </Field>
          <Field label="Notes / Terms" className="sm:col-span-2 lg:col-span-2">
            <Input value={note} placeholder="Notes / Terms" onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>

        {byFees ? (
          <div className="rounded-lg border border-[var(--border)] p-4 space-y-3">
            <p className="font-semibold text-sm uppercase tracking-wide">{workType} Fees</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl">
              {feeLabels.map((f) => (
                <Field key={f} label={`${f} ₹`}>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0"
                    value={fees[f] || ""}
                    onChange={(e) => setFees((cur) => ({ ...cur, [f]: Number(e.target.value) }))}
                  />
                </Field>
              ))}
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              {workType}{" "}estimates are charged as fees. Choose “Glass &amp; Aluminium” as the Work Category to enter measured
              items instead.
            </p>
          </div>
        ) : (
          <>
        {/* The register: one item per row, typed in place, new rows at the bottom (like the Measurement Book). */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-sm">{workType} Items</p>
            <div className="flex flex-wrap gap-2">
              <ImportMeasurements
                clientId={clientId}
                clientName={client?.name ?? ""}
                site={site}
                catalog={catalog}
                estimateId={editingId}
                onEstimate={lines.flatMap((l) => (l.site?.itemId ? [l.site.itemId] : []))}
                onImport={(imported, siteName) => {
                  setLines((ls) => [...ls, ...imported]);
                  if (!site.trim() && siteName) setSite(siteName);
                }}
              />
              <Button type="button" variant="ghost" size="sm" onClick={() => setManageOpen(true)}>
                <Settings2 className="size-4" /> Manage dropdown options
              </Button>
            </div>
          </div>
          <datalist id="estimate-specify">
            {LOCATIONS.filter((l) => l !== MB_CUSTOM).map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>

          <div className="rounded-lg border border-[var(--border)] overflow-x-auto">
            <table data-mobile-center className="w-full min-w-[1190px] table-fixed border-collapse text-sm">
              <colgroup>
                {[44, 124, 112, undefined, 130, 84, 84, 56, 84, 84, 84, 100, 76].map((width, i) => (
                  <col key={i} style={{ width }} />
                ))}
              </colgroup>
              <thead className="bg-[var(--bg-2)]">
                <tr>
                  <th className={`${th} sticky left-0 z-10 bg-[var(--bg-2)]`}>Sr.</th>
                  <th className={th}>Floor</th>
                  <th className={th}>Specify</th>
                  <th className={th}>Product / Type</th>
                  <th className={`${th} text-center`}>Picture</th>
                  <th className={`${th} text-right`}>Height (in)</th>
                  <th className={`${th} text-right`}>Length (in)</th>
                  <th className={`${th} text-right`}>Qty</th>
                  <th className={th}>Unit</th>
                  <th className={`${th} text-right`}>Billed</th>
                  <th className={`${th} text-right`}>Rate ₹</th>
                  <th className={`${th} text-right`}>Amount ₹</th>
                  <th className={`${th} sticky right-0 z-10 bg-[var(--bg-2)]`} />
                </tr>
              </thead>
              <tbody>
                {lines.map((l, i) => {
                  if (openRow === i && rowDraft) {
                    const keys = (e: React.KeyboardEvent) => {
                      if (e.key === "Escape") closeItem();
                      if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") {
                        e.preventDefault();
                        saveItem();
                      }
                    };
                    return (
                      <Fragment key={i}>
                        <tr className="border-t border-[var(--border)] bg-blue-50/60" onKeyDown={keys}>
                          <td className={`${srCell} bg-blue-50`}>{serialText(i + 1)}</td>
                          <ItemCells line={rowDraft} onPatch={patchRow} onPick={(k, v) => pickCatalog(k, v, patchRow)} catalog={catalog} onFocusDim={focusDim("edit")} />
                          <td className={`${actCell} bg-blue-50`}>
                            <div className="flex gap-1">
                              <Button type="button" size="icon-sm" title="Keep changes (Enter)" onClick={saveItem}>
                                <Check className="size-4" />
                              </Button>
                              <Button type="button" size="icon-sm" variant="ghost" title="Cancel (Esc)" onClick={closeItem}>
                                <X className="size-4" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                        <tr className="bg-blue-50/60" onKeyDown={keys}>
                          <td />
                          <td colSpan={12} className="px-1.5 pb-3">
                            <ItemDetails line={rowDraft} onPatch={patchRow} onPick={(k, v) => pickCatalog(k, v, patchRow)} catalog={catalog} />
                          </td>
                        </tr>
                      </Fragment>
                    );
                  }
                  const c = calcEstimateLine(l);
                  const text = "px-2 py-1.5 align-top leading-8 break-words";
                  const sized = unitNeedsSize(l.unit);
                  return (
                    <tr key={i} className="border-t border-[var(--border)]">
                      <td className={`${srCell} bg-white`}>{serialText(i + 1)}</td>
                      <td className={text}>{l.floorType || "–"}</td>
                      <td className={text}>{l.specify?.trim() || "–"}</td>
                      <td className={text}>
                        <span className="font-medium">{l.productType}</span>
                        {l.site && (
                          <span className="ml-1.5 rounded border border-[var(--border)] px-1 py-px text-[10px] text-[var(--text-muted)]" title={`Measurement Book row ${serialText(l.site.serial)}: ${l.site.floor}, ${l.site.specify}, ${l.site.height} × ${l.site.length} in`}>
                            Site #{serialText(l.site.serial)}
                          </span>
                        )}
                        <span className="block text-xs leading-4 text-[var(--text-muted)]">{finishText(l)}</span>
                        {l.note?.trim() && <span className="block text-xs leading-4 italic text-[var(--text-muted)]">{l.note}</span>}
                        {c.sizeText && <span className="block text-xs leading-4 text-[var(--text-muted)]">Size: {c.sizeText}</span>}
                      </td>
                      <td className={tdCls}><ItemPicture line={l} /></td>
                      {([["height", "heightFt"], ["length", "lengthFt"]] as const).map(([k, ft]) => (
                        <td key={k} className={`${text} text-right tabular-nums`}>
                          {(sized && l[k]) || "–"}
                          {sized && c[ft] > 0 && <span className="block text-[11px] leading-4 text-[var(--text-muted)]">{feetText(c[ft])} ft</span>}
                        </td>
                      ))}
                      <td className={tdCls}>
                        <Input type="number" min="1" aria-label={`Qty of item ${i + 1}`} value={l.qty || ""} onChange={(e) => lineEditor(l, (p) => patchLine(i, p)).change({ qty: Number(e.target.value) })} className={`${numCell} px-1.5`} />
                      </td>
                      <td className={text}>{l.unit}</td>
                      <td className={`${text} text-right tabular-nums`}>{Number(c.sqft.toFixed(2))}</td>
                      <td className={tdCls}>
                        <Input type="number" min="0" step="0.01" placeholder="0" aria-label={`Rate of item ${i + 1}`} value={l.rate || ""} onChange={(e) => lineEditor(l, (p) => patchLine(i, p)).change({ rate: Number(e.target.value) })} className={`${numCell} px-1.5`} />
                      </td>
                      <td className={`${text} text-right font-medium tabular-nums`}>{money(c.amount)}</td>
                      <td className={`${actCell} bg-white`}>
                        <div className="flex gap-1">
                          <Button type="button" variant="ghost" size="icon-sm" title="Edit this row" onClick={() => openItem(i)}>
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button type="button" variant="ghost" size="icon-sm" title="Remove this row" onClick={() => removeItem(i)}>
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {/* Entry row: always the last row. */}
                <tr className="border-t-2 border-[var(--brand-2)]/30 bg-[var(--bg-2)]/40" onKeyDown={entryKeys}>
                  <td className={`${srCell} bg-[#f7f8fb] text-[var(--brand-2)] font-semibold`}>{serialText(lines.length + 1)}</td>
                  <ItemCells line={draft} onPatch={patchDraft} onPick={(k, v) => pickCatalog(k, v, patchDraft)} catalog={catalog} onFocusDim={focusDim("entry")} heightRef={entryHeight} />
                  <td className={`${actCell} bg-[#f7f8fb]`}>
                    <Button type="button" size="icon" title="Add this row and start the next one (Enter)" onClick={addItem}>
                      <Plus className="size-5" />
                    </Button>
                  </td>
                </tr>
                <tr className="bg-[var(--bg-2)]/40" onKeyDown={entryKeys}>
                  <td />
                  <td colSpan={12} className="px-1.5 pb-2 space-y-2">
                    <button type="button" aria-expanded={entryMore} onClick={() => setEntryMore((v) => !v)} className="flex items-center gap-1 text-left text-xs text-[var(--brand-2)] hover:underline">
                      {entryMore ? <ChevronUp className="size-3.5 shrink-0" /> : <ChevronDown className="size-3.5 shrink-0" />}
                      {entryMore ? "Hide details" : "Material, glass, shade, notes"}
                      {!entryMore && <span className="text-[var(--text-muted)]">({[finishText(draft), draft.note?.trim()].filter(Boolean).join(" · ") || "not set"})</span>}
                    </button>
                    {entryMore && <ItemDetails line={draft} onPatch={patchDraft} onPick={(k, v) => pickCatalog(k, v, patchDraft)} catalog={catalog} />}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <FractionButtons label={`${dim.key === "height" ? "Height" : "Length"}${dim.row === "edit" && openRow !== null ? ` of row ${serialText(openRow + 1)}` : ""}`} onPick={addFraction} />
          {/* Same as the row's "+", always in reach on a phone where the table scrolls sideways. */}
          <Button type="button" onClick={addItem} className="w-full sm:hidden">
            <Plus className="size-4" /> Add row {serialText(lines.length + 1)}
          </Button>
          <div className="text-xs text-[var(--text-muted)] space-y-1">
            <p>Enter Height and Length in inches, like 45 3/8. Type the whole inches, then tap a fraction button.</p>
            <p>Press + or Enter to add the row. The next row keeps the same floor, product, material and glass.</p>
            <p>Sq.Ft. and Rft. round each side up to the next half foot. Sq.Mtr. uses the exact size. Nos. and Set charge per piece. LS means the rate is the full amount.</p>
            <p>Picking a product fills in its usual picture. You can choose another one or No picture. It prints on the Estimate and Detail Sheet.</p>
            <p>You can type over Billed and Amount. Press ✏️ to change anything else in a row.</p>
          </div>
        </div>

          </>
        )}

        {/* Charges + totals */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <div className="grid grid-cols-2 gap-3">
            <Field label="GST">
              <select className={selectCls} value={gstRate} onChange={(e) => setGstRate(Number(e.target.value))}>
                {GST_RATES.map((g) => (
                  <option key={g} value={g}>
                    {g === 0 ? "0% / Non-GST" : `${g}%`}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={discountMode === "pct" ? "Discount (%)" : "Discount ₹"}>
              <div className="flex gap-2">
                <div role="group" aria-label="Discount in" className="inline-flex shrink-0 rounded-md border border-[var(--border)] p-0.5 bg-[var(--bg-2)]">
                  {(["pct", "amount"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={discountMode === m}
                      title={m === "pct" ? "Discount as a percentage of the subtotal" : "Discount as a fixed rupee amount"}
                      onClick={() => {
                        if (m === discountMode) return;
                        // Carry the current discount across so switching never changes the total by itself.
                        if (m === "amount") setDiscountAmount(totals.discount);
                        else setDiscountPct(totals.discountPct);
                        setDiscountMode(m);
                      }}
                      className={`px-2.5 h-7 rounded text-sm font-medium ${discountMode === m ? "bg-white shadow-sm text-[var(--text-primary)]" : "text-[var(--text-muted)]"}`}
                    >
                      {m === "pct" ? "%" : "₹"}
                    </button>
                  ))}
                </div>
                {discountMode === "pct" ? (
                  <Input type="number" min="0" max="100" step="0.01" placeholder="0" value={discountPct || ""} onChange={(e) => setDiscountPct(Number(e.target.value))} />
                ) : (
                  <Input type="number" min="0" step="0.01" placeholder="0" value={discountAmount || ""} onChange={(e) => setDiscountAmount(Number(e.target.value))} />
                )}
              </div>
            </Field>
            {!byFees && (
              <>
                <Field label="Transport ₹">
                  <Input type="number" min="0" step="0.01" placeholder="0" value={transportInput || ""} onChange={(e) => setTransport(Number(e.target.value))} />
                </Field>
                <Field label="Hamali ₹">
                  <Input type="number" min="0" step="0.01" placeholder="0" value={hamaliInput || ""} onChange={(e) => setHamali(Number(e.target.value))} />
                </Field>
              </>
            )}
          </div>

          <div className="rounded-lg bg-[var(--bg-2)] p-4 text-sm space-y-1">
            <Row label="Subtotal" value={money(totals.subtotal)} />
            {totals.discount > 0 && (
              <Row
                label={discountMode === "pct" ? `Discount (${totals.discountPct}%)` : `Discount (≈ ${totals.discountPct}%)`}
                value={`− ${money(totals.discount)}`}
              />
            )}
            {totals.transport > 0 && <Row label="Transport" value={money(totals.transport)} />}
            {totals.hamali > 0 && <Row label="Hamali" value={money(totals.hamali)} />}
            <Row label="Taxable Amount" value={money(totals.taxable)} />
            <Row label={`GST (${totals.gstRate}%)`} value={money(totals.tax)} />
            <div className="flex justify-between border-t border-[var(--border)] pt-2 text-base font-semibold">
              <span>Total Amount</span>
              <span>{money(totals.total)}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={save} disabled={pending}>
            {pending && <Loader2 className="size-4 animate-spin" />} {editingId ? "Update Estimate" : "Save Estimate"}
          </Button>
          <Button type="button" variant="ghost" disabled={pending} onClick={async () => { if (!okToDiscard()) return; setShowForm(false); await startNew(); }}>
            Cancel
          </Button>
        </div>
      </div>
      )}

      <DataTable
        title="Saved Estimates"
        rows={rows}
        rowKey={(e) => e.id}
        empty="No open Estimates. Converted Estimates become Detail Sheets on the client's page."
        searchPlaceholder="Search estimates…"
        columns={[
          { id: "date", card: "sub", header: "Date", value: (e) => e.doc_date, cell: (e) => formatDate(e.doc_date), filter: "date", className: "whitespace-nowrap text-[var(--text-muted)]" },
          { id: "no", card: "sub", header: "No.", value: (e) => e.no, filter: "text", className: "font-medium" },
          { id: "client", card: "title", header: "Client", value: (e) => e.client?.name ?? "", cell: (e) => <ClientName id={e.client_id} name={e.client?.name ?? ""} /> },
          { id: "site", header: "Site", value: (e) => e.site_name ?? "", cell: (e) => e.site_name || "-", filter: "text", className: "text-[var(--text-muted)]" },
          { id: "work", header: "Work Type", value: (e) => e.work_type ?? "", className: "text-[var(--text-muted)]" },
          { id: "total", card: "end", header: "Total", value: (e) => Number(e.total), cell: (e) => money(e.total), filter: "range", align: "right" },
          { id: "paid", header: "Advance", value: (e) => Number(e.paid || 0), cell: (e) => money(e.paid || 0), filter: "range", align: "right" },
          { id: "balance", header: "Balance", value: (e) => balanceOf(e), cell: (e) => money(balanceOf(e)), filter: "range", align: "right" },
          {
            id: "convert",
            header: "",
            showEmpty: true,
            value: () => "",
            filter: "none",
            align: "right",
            cell: (e) => (
              <Button size="sm" variant="outline" disabled={pending} onClick={() => convert(e)}>
                Make Detail Sheet
              </Button>
            ),
          },
        ]}
        toolbar={
          !showForm && (
            <Button type="button" size="sm" onClick={async () => { await startNew(); setShowForm(true); }}>
              <Plus className="size-4" /> New Estimate
            </Button>
          )
        }
        actions={(e) => [
          { label: "View / Print", icon: Printer, onSelect: () => printEstimate(e) },
          { label: "Share PDF", icon: Share2, onSelect: () => void sharePdf(() => printEstimate(e), `${e.client?.name ?? ""} E-${e.no}`) },
          { label: "Edit", icon: Pencil, onSelect: () => loadForEdit(e) },
          { label: "Delete", icon: Trash2, destructive: true, onSelect: () => setDeleting(e) },
        ]}
        totals={(shown) => [["Total", money(shown.reduce((s, e) => s + Number(e.total || 0), 0))], ["Advance", money(shown.reduce((s, e) => s + Number(e.paid || 0), 0))], ["Balance", money(shown.reduce((s, e) => s + balanceOf(e), 0))]]}
        footer={(shown) => (
          <tr className="border-t bg-[var(--bg-2)] font-semibold">
            <td className="p-2" colSpan={5}>Total ({shown.length})</td>
            <td className="p-2 text-right">{money(shown.reduce((s, e) => s + Number(e.total || 0), 0))}</td>
            <td className="p-2 text-right">{money(shown.reduce((s, e) => s + Number(e.paid || 0), 0))}</td>
            <td className="p-2 text-right">{money(shown.reduce((s, e) => s + balanceOf(e), 0))}</td>
            <td colSpan={2} />
          </tr>
        )}
      />
      {deleting && (
        <DeleteRowButton
          open
          onOpenChange={(o) => !o && setDeleting(null)}
          what="estimate"
          action={async () => {
            const r = await deleteDocument("estimate", deleting.id);
            if (!r.ok) throw new Error(r.error);
          }}
        />
      )}

      {assigning && <AssignLabourDialog estimateId={assigning} justMade onClose={() => setAssigning(null)} />}

      <ManageItemsDialog open={manageOpen} onOpenChange={setManageOpen} catalog={catalog} onAdd={addOption} />
    </div>
  );
}

/** What is wrong with an item before it can be added or saved, or null when it is fine. */
function lineError(l: EstimateLineInput): string | null {
  const c = calcEstimateLine(l);
  const kind = unitKind(l.unit);
  // A Billed quantity or Amount typed by hand stands in for the measurements.
  const m = cleanManual(l.manual);
  const typedTotal = m?.sqft !== undefined || m?.amount !== undefined;
  if (!typedTotal && (kind === "sqft" || kind === "sqm") && (!c.heightIn || !c.lengthIn)) return "Enter Height and Length in inches (e.g. 45 3/8).";
  if (!typedTotal && kind === "rft" && !c.lengthIn) return "Enter the Length in inches (e.g. 62½) for a running-feet item.";
  if (!(c.qty > 0)) return "Qty must be at least 1.";
  return null;
}

const readOnlyCls = "bg-[var(--bg-2)] text-[var(--text-secondary)]";

/**
 * Typed values over the calculated ones that a change makes out of date: e.g. a new Height in inches throws
 * away a Height (Ft), Size, Billed quantity and Amount that were typed by hand, so they are worked out again.
 */
const STALE: Partial<Record<keyof EstimateLineInput | ManualKey, ManualKey[]>> = {
  height: ["heightFt", "size", "sqft", "amount"],
  length: ["lengthFt", "size", "sqft", "amount"],
  unit: ["heightFt", "lengthFt", "size", "sqft", "amount"],
  heightFt: ["sqft", "amount"],
  lengthFt: ["sqft", "amount"],
  qty: ["sqft", "amount"],
  sqft: ["amount"],
  rate: ["amount"],
};

type SizeKey = "height" | "length";
type ItemProps = {
  line: EstimateLineInput;
  onPatch: (p: Partial<EstimateLineInput>) => void;
  /** A dropdown changed (may be "+ Add new option…"). */
  onPick: (key: CatalogKey, value: string) => void;
  catalog: CatalogMap;
};

const th = "px-2 py-2 text-left text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] whitespace-nowrap";
const tdCls = "px-1.5 py-1.5 align-top";
const srCell = "sticky left-0 z-10 px-2 py-1.5 align-top font-mono text-sm leading-8 whitespace-nowrap";
/** The row's buttons stay in view when the table scrolls sideways. */
const actCell = `${tdCls} sticky right-0 z-10`;
const cellSel = "h-8 w-full rounded-md border border-[var(--border)] bg-background px-1.5 text-sm";
const numCell = "h-8 text-sm text-right";

/** Material, glass and shade of an item on one line. */
const finishText = (l: EstimateLineInput) => [l.materialType, l.glassType, l.shadeType].filter(Boolean).join(" · ");

/** Changing an item: works out which hand-typed values a change makes out of date and drops them. */
function lineEditor(line: EstimateLineInput, onPatch: (p: Partial<EstimateLineInput>) => void) {
  const manual = line.manual ?? {};
  const put = (next: NonNullable<EstimateLineInput["manual"]>, p: Partial<EstimateLineInput> = {}) =>
    onPatch({ ...p, manual: Object.keys(next).length ? next : undefined });
  const edited = (k: ManualKey) => k in manual;
  return {
    edited,
    /** What a calculated field shows: the value typed over it, else the calculated one. */
    shown: (k: ManualKey, calculated: string) => (edited(k) ? String(manual[k] ?? "") : calculated),
    /** A field changed: patch it and drop the typed values it makes out of date. */
    change: (p: Partial<EstimateLineInput>) => {
      const stale = Object.keys(p).flatMap((k) => STALE[k as keyof EstimateLineInput] ?? []);
      if (!stale.length || !line.manual) return onPatch(p);
      const next = { ...line.manual };
      for (const k of stale) delete next[k];
      put(next, p);
    },
    /** Type over a calculated value (empty while retyping); fields that depend on it are worked out again. */
    setManual: (k: ManualKey, v: string) => {
      const next = { ...manual, [k]: v };
      for (const s of STALE[k] ?? []) delete next[s];
      put(next);
    },
    reset: (k: ManualKey) => {
      const next = { ...manual };
      delete next[k];
      put(next);
    },
  };
}

const editedCls = (on: boolean) => (on ? "border-amber-400 bg-amber-50/40" : "");

/** "edited ↺ reset" beside a calculated value that was typed over. */
function ResetEdited({ show, onReset }: { show: boolean; onReset: () => void }) {
  if (!show) return null;
  return (
    <button type="button" onClick={onReset} className="text-[11px] font-normal leading-4 text-amber-700 hover:underline" title="Typed by hand. Go back to the calculated value">
      ↺ reset
    </button>
  );
}

function CatalogSelect({ k, line, catalog, onPick, className }: Pick<ItemProps, "line" | "catalog" | "onPick"> & { k: CatalogKey; className: string }) {
  const v = line[FIELD_OF[k]] as string;
  const options = catalog[k] ?? [];
  return (
    <select className={className} value={v} aria-label={CATALOG_LABEL[k]} title={v} onChange={(e) => onPick(k, e.target.value)}>
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
      {!options.includes(v) && <option value={v}>{v || "Select"}</option>}
      <option value={CUSTOM}>+ Add new option…</option>
    </select>
  );
}

/** The item's picture, in the shape of its size. */
function ItemPicture({ line }: { line: EstimateLineInput }) {
  const c = calcEstimateLine(line);
  const img = designImage(line.design, c.lengthIn, c.heightIn);
  // eslint-disable-next-line @next/next/no-img-element
  return img && line.design ? <img src={img.src} width={img.width} height={img.height} alt={DESIGNS[line.design].label} title={DESIGNS[line.design].label} className="mx-auto" /> : null;
}

/** The item's cells as inputs, Floor to Amount. Used by the entry row and by the row being edited. */
function ItemCells({
  line,
  onPatch,
  onPick,
  catalog,
  onFocusDim,
  heightRef,
}: ItemProps & {
  /** Height or Length got the cursor (the fraction buttons fill that one). */
  onFocusDim: (k: SizeKey, el: HTMLInputElement) => void;
  heightRef?: React.Ref<HTMLInputElement>;
}) {
  const ed = lineEditor(line, onPatch);
  const c = calcEstimateLine(line);
  const kind = unitKind(line.unit);
  const decimals = kind === "sqft" || kind === "sqm" || kind === "rft";
  const size = (k: SizeKey) => {
    if (!unitNeedsSize(line.unit)) return <span className="block text-right leading-8 text-[var(--text-muted)]">–</span>;
    const typed = line[k].trim();
    const ok = k === "height" ? c.heightIn : c.lengthIn;
    const ft = k === "height" ? c.heightFt : c.lengthFt;
    return (
      <>
        <Input
          ref={k === "height" ? heightRef : undefined}
          type="text"
          inputMode="text"
          autoComplete="off"
          aria-label={k === "height" ? "Height (inches)" : "Length (inches)"}
          placeholder={k === "height" ? (kind === "rft" ? "Optional" : "45 3/8") : "62 1/2"}
          className={`${numCell} px-1.5`}
          value={line[k]}
          onFocus={(e) => onFocusDim(k, e.target)}
          onBlur={() => {
            const t = tidyInches(line[k]);
            if (t !== line[k]) ed.change({ [k]: t });
          }}
          onChange={(e) => ed.change({ [k]: e.target.value })}
        />
        {typed && <span className={`block text-right text-[11px] leading-4 ${ok ? "text-[var(--text-muted)]" : "text-rose-600"}`}>{ok ? `${feetText(ft)} ft` : "Type like 45 3/8"}</span>}
      </>
    );
  };
  return (
    <>
      <td className={tdCls}>
        <CatalogSelect k="floor" line={line} catalog={catalog} onPick={onPick} className={cellSel} />
      </td>
      <td className={tdCls}>
        <Input className="h-8 text-sm px-1.5" value={line.specify ?? ""} list="estimate-specify" placeholder="Bedroom 1" aria-label="Specify (where it goes)" onChange={(e) => onPatch({ specify: e.target.value })} />
      </td>
      <td className={tdCls}>
        <CatalogSelect k="product" line={line} catalog={catalog} onPick={onPick} className={cellSel} />
      </td>
      <td className={tdCls}>
        <select className={`${cellSel} mb-1`} aria-label="Picture" value={line.design ?? ""} onChange={(e) => onPatch({ design: e.target.value })}>
          <option value="">No picture</option>
          {Object.entries(DESIGNS).map(([key, d]) => (
            <option key={key} value={key}>{d.label}</option>
          ))}
        </select>
        <ItemPicture line={line} />
      </td>
      <td className={tdCls}>{size("height")}</td>
      <td className={tdCls}>{size("length")}</td>
      <td className={tdCls}>
        <Input type="number" min="1" aria-label="Qty" className={`${numCell} px-1.5`} value={line.qty || ""} placeholder="1" onChange={(e) => ed.change({ qty: Number(e.target.value) })} />
      </td>
      <td className={tdCls}>
        <select
          className={cellSel}
          aria-label="Unit"
          value={line.unit}
          onChange={(e) => ed.change(unitNeedsSize(e.target.value) ? { unit: e.target.value } : { unit: e.target.value, height: "", length: "" })}
        >
          {!(UNITS as readonly string[]).includes(line.unit) && <option>{line.unit}</option>}
          {UNITS.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
      </td>
      <td className={`${tdCls} text-right`}>
        <Input
          type="number"
          min="0"
          step={decimals ? "0.01" : "1"}
          aria-label={`Billed ${measureLabel(line.unit)}`}
          className={`${numCell} px-1.5 ${editedCls(ed.edited("sqft"))}`}
          value={ed.shown("sqft", c.sqft || ed.edited("heightFt") || ed.edited("lengthFt") ? (decimals ? c.sqft.toFixed(2) : String(c.sqft)) : "")}
          onChange={(e) => ed.setManual("sqft", e.target.value)}
        />
        <ResetEdited show={ed.edited("sqft")} onReset={() => ed.reset("sqft")} />
      </td>
      <td className={tdCls}>
        <Input type="number" min="0" step="0.01" placeholder="0" aria-label="Rate ₹" className={`${numCell} px-1.5`} value={line.rate || ""} onChange={(e) => ed.change({ rate: Number(e.target.value) })} />
      </td>
      <td className={`${tdCls} text-right`}>
        <Input
          type="number"
          min="0"
          step="0.01"
          aria-label="Amount ₹"
          className={`${numCell} px-1.5 font-semibold ${editedCls(ed.edited("amount"))}`}
          value={ed.shown("amount", c.amount ? c.amount.toFixed(2) : "")}
          onChange={(e) => ed.setManual("amount", e.target.value)}
        />
        <ResetEdited show={ed.edited("amount")} onReset={() => ed.reset("amount")} />
      </td>
    </>
  );
}

/** The rest of an item, under its row: material, glass, shade, the rounded feet, the printed size and notes. */
function ItemDetails({ line, onPatch, onPick, catalog }: ItemProps) {
  const ed = lineEditor(line, onPatch);
  // What the line works out to without any typed values: shown in a field until something is typed over it.
  const auto = calcEstimateLine({ ...line, manual: undefined });
  const label = (text: string, k: ManualKey) => (
    <span className="flex items-center gap-1.5">
      {text}
      <ResetEdited show={ed.edited(k)} onReset={() => ed.reset(k)} />
    </span>
  );
  const calc = (text: string, k: "heightFt" | "lengthFt" | "size", value: string, placeholder?: string) => (
    <Field label={label(text, k)}>
      <Input type="text" autoComplete="off" value={ed.shown(k, value)} placeholder={placeholder} onChange={(e) => ed.setManual(k, e.target.value)} className={`h-8 ${editedCls(ed.edited(k))}`} />
    </Field>
  );
  return (
    <div className="grid grid-cols-3 lg:grid-cols-6 gap-3 rounded-md border border-[var(--border)] bg-white p-3">
      {(["material", "glass", "shade"] as const).map((k) => (
        <Field key={k} label={CATALOG_LABEL[k]}>
          <CatalogSelect k={k} line={line} catalog={catalog} onPick={onPick} className={cellSel} />
        </Field>
      ))}
      {unitNeedsSize(line.unit) && (
        <>
          {calc("Height (Ft)", "heightFt", auto.heightIn ? feetText(auto.heightFt) : "")}
          {calc("Length (Ft)", "lengthFt", auto.lengthIn ? feetText(auto.lengthFt) : "")}
          {calc("Size", "size", sizeAsWritten(auto), "132″ × 60″")}
        </>
      )}
      <Field label="Notes (optional)" className="col-span-full">
        <Input className="h-8" value={line.note ?? ""} placeholder="Anything extra for this item, e.g. with mosquito net" onChange={(e) => onPatch({ note: e.target.value })} />
      </Field>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-[var(--text-muted)]">{label}</span>
      <span>{value}</span>
    </div>
  );
}

function ManageItemsDialog({
  open,
  onOpenChange,
  catalog,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  catalog: CatalogMap;
  onAdd: (key: CatalogKey, value: string) => Promise<boolean>;
}) {
  const [key, setKey] = useState<CatalogKey>("product");
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);

  async function add() {
    setBusy(true);
    if (await onAdd(key, value)) {
      toast.success("New option saved.");
      setValue("");
    }
    setBusy(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Manage Items / Dropdown Options</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <Field label="List">
            <select className={selectCls} value={key} onChange={(e) => setKey(e.target.value as CatalogKey)}>
              {CATALOG_KEYS.map((k) => (
                <option key={k} value={k}>
                  {CATALOG_LABEL[k]}
                </option>
              ))}
            </select>
          </Field>
          <Field label={`New ${CATALOG_LABEL[key]} option`}>
            <Input value={value} onChange={(e) => setValue(e.target.value)} />
          </Field>
          <p className="text-xs text-[var(--text-muted)]">Current: {(catalog[key] ?? []).join(", ")}</p>
        </div>
        <DialogFooter>
          <Button onClick={add} disabled={busy || !value.trim()}>
            {busy && <Loader2 className="size-4 animate-spin" />} Add option
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

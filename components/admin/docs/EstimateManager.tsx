"use client";

import { todayIST } from "@/lib/today";

import { Fragment, useMemo, useState, useTransition } from "react";
import { Loader2, Pencil, Plus, Printer, Settings2, Share2, Trash2, X } from "lucide-react";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DeleteRowButton } from "@/components/admin/dialogs/DeleteRowButton";
import { ClientPicker, useDocClients, Field, SetupNotice, WORK_TYPES, selectCls } from "@/components/admin/docs/shared";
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
  measureText,
  unitKind,
  unitNeedsSize,
  describeInches,
  lineToInput,
  sameItemKey,
  sizeAsWritten,
  sizeInFeet,
  type CatalogKey,
  type EstimateLineInput,
  type ManualKey,
  tidyInches,
  feetText,
} from "@/lib/doc-calc";
import type { CatalogMap, DocClient, Estimate, Quotation } from "@/lib/doc-types";
import { ImportMeasurements } from "@/components/admin/measure/ImportMeasurements";
import { CUSTOM as MB_CUSTOM, LOCATIONS } from "@/lib/measure";
import { printDetailSheet, printQuotationOrEstimate, type PrintDoc } from "@/lib/print/documents";
import { fmt, money } from "@/lib/print/frame";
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
  const patchDraft = (p: Partial<EstimateLineInput>) => setDraft((cur) => ({ ...cur, ...p }));
  const patchRow = (p: Partial<EstimateLineInput>) => setRowDraft((cur) => (cur ? { ...cur, ...p } : cur));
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
    setDraft((cur) => ({ ...cur, height: "", length: "", qty: 1, rate: 0, note: "" }));
  }

  function closeItem() {
    setOpenRow(null);
    setRowDraft(null);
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
  }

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
        draft.height || draft.length ? "Press “Add Item” to add the item you filled in, then save." : "Add at least one item."
      );
      return;
    }
    if (!byFees) {
      if (rowChanged) {
        toast.error(`Item ${openRow! + 1} is still open: press “Save item” or Cancel first.`);
        return;
      }
      const bad = lines.findIndex((l) => lineError(l));
      if (bad >= 0) {
        toast.error(`Item ${bad + 1}: ${lineError(lines[bad])}`);
        return;
      }
      if (draftFilled && !window.confirm("The item filled in under “Add Item” hasn't been added. Save the estimate without it?")) return;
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
      if (res.ok) toast.success(res.message ?? "Detail Sheet created.");
      else toast.error(res.error);
    });
  }

  const readOnly = readOnlyCls;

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
            <Input value={client?.phone ?? ""} readOnly placeholder="Select a client" className={readOnly} />
          </Field>
          <Field label="Client Address">
            <Input value={client?.address ?? ""} readOnly placeholder="Select a client" className={readOnly} />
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
              {workType} estimates are charged as fees. Choose “Glass &amp; Aluminium” as the Work Category to enter measured
              items instead.
            </p>
          </div>
        ) : (
          <>
        {/* Item panel */}
        <div className="rounded-lg border border-[var(--border)] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-sm uppercase tracking-wide">
              Add {workType} Item
            </p>
            <div className="flex flex-wrap gap-2">
              <ImportMeasurements
                clientId={clientId}
                clientName={client?.name ?? ""}
                site={site}
                catalog={catalog}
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

          <ItemFields line={draft} onPatch={patchDraft} onPick={(k, v) => pickCatalog(k, v, patchDraft)} catalog={catalog} />

          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={addItem}>
              <Plus className="size-4" /> Add Item
            </Button>
          </div>
          <div className="text-xs text-[var(--text-muted)] space-y-1">
            <p>Enter sizes in inches. You can type 45 3/8, 45½ or 45.375. The size prints just as you typed it.</p>
            <p>
              How the amount is worked out: Sq.Ft. and Rft. round each side up to the next half foot. Sq.Mtr. uses the exact
              size. Nos. and Set charge per piece. LS means the rate is the full amount.
            </p>
            <p>To change an item you already added, edit its Qty or Rate in the table below, or press ✏️ to change everything.</p>
          </div>
        </div>

        {/* Added items */}
        <div className="rounded-lg border border-[var(--border)] overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">#</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Material / Glass</TableHead>
                <TableHead>Size</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Billed</TableHead>
                <TableHead className="text-right">Rate</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="w-24" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {lines.map((l, i) => {
                const c = calcEstimateLine(l);
                const open = openRow === i;
                return (
                  <Fragment key={i}>
                  <TableRow className={open ? "bg-blue-50 hover:bg-blue-50" : ""}>
                    <TableCell>{i + 1}</TableCell>
                    <TableCell className="font-medium">
                      {l.productType}
                      {l.specify?.trim() && <span className="ml-1.5 font-normal text-[var(--text-muted)]">· {l.specify}</span>}
                      {l.site && (
                        <span className="ml-1.5 rounded border border-[var(--border)] px-1 py-px text-[10px] font-normal text-[var(--text-muted)]" title={`Measurement Book row ${String(l.site.serial).padStart(2, "0")}: ${l.site.floor}, ${l.site.specify}, ${l.site.height} × ${l.site.length} in`}>
                          Site #{String(l.site.serial).padStart(2, "0")}
                        </span>
                      )}
                      {l.note?.trim() && (
                        <span className="block text-xs font-normal italic text-[var(--text-muted)]">{l.note}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-[var(--text-muted)]">
                      {[l.materialType, l.glassType].filter(Boolean).join(" · ")}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {sizeAsWritten(c)}
                      <span className="block text-xs text-[var(--text-muted)]">{sizeInFeet(c)}</span>
                    </TableCell>
                    <TableCell className="text-right">
                      {open ? (
                        c.qty
                      ) : (
                        <Input
                          type="number"
                          min="1"
                          aria-label={`Qty of item ${i + 1}`}
                          value={l.qty || ""}
                          onChange={(e) => patchLine(i, { qty: Number(e.target.value) })}
                          className="h-8 w-16 ml-auto text-right"
                        />
                      )}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">{measureText(c)}</TableCell>
                    <TableCell className="text-right">
                      {open ? (
                        fmt(c.rate)
                      ) : (
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          aria-label={`Rate of item ${i + 1}`}
                          value={l.rate || ""}
                          onChange={(e) => patchLine(i, { rate: Number(e.target.value) })}
                          className="h-8 w-24 ml-auto text-right"
                        />
                      )}
                    </TableCell>
                    <TableCell className="text-right font-medium">{fmt(c.amount)}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          type="button"
                          variant={open ? "secondary" : "ghost"}
                          size="icon-sm"
                          title={open ? "Close editor" : "Edit all details of this item"}
                          aria-expanded={open}
                          onClick={() => openItem(i)}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button type="button" variant="ghost" size="icon-sm" title="Remove item" onClick={() => removeItem(i)}>
                          <X className="size-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                  {open && rowDraft && (
                    <TableRow className="bg-blue-50/50 hover:bg-blue-50/50">
                      <TableCell colSpan={9} className="whitespace-normal p-4">
                        <div
                          className="space-y-3"
                          onKeyDown={(e) => {
                            if (e.key === "Escape") closeItem();
                            if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") {
                              e.preventDefault();
                              saveItem();
                            }
                          }}
                        >
                          <p className="text-sm font-semibold">Editing item {i + 1}</p>
                          <ItemFields line={rowDraft} onPatch={patchRow} onPick={(k, v) => pickCatalog(k, v, patchRow)} catalog={catalog} />
                          <div className="flex flex-wrap gap-2">
                            <Button type="button" size="sm" onClick={saveItem}>
                              Save item
                            </Button>
                            <Button type="button" size="sm" variant="outline" onClick={closeItem}>
                              Cancel
                            </Button>
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                  </Fragment>
                );
              })}
              {lines.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} className="text-center text-[var(--text-muted)] py-6">
                    No items yet - fill in the item details above and press “Add Item”.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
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
          { id: "date", header: "Date", value: (e) => e.doc_date, cell: (e) => formatDate(e.doc_date), filter: "date", className: "whitespace-nowrap text-[var(--text-muted)]" },
          { id: "no", header: "No.", value: (e) => e.no, filter: "text", className: "font-medium" },
          { id: "client", header: "Client", value: (e) => e.client?.name ?? "" },
          { id: "site", header: "Site", value: (e) => e.site_name ?? "", cell: (e) => e.site_name || "-", filter: "text", className: "text-[var(--text-muted)]" },
          { id: "work", header: "Work Type", value: (e) => e.work_type ?? "", className: "text-[var(--text-muted)]" },
          { id: "total", header: "Total", value: (e) => Number(e.total), cell: (e) => money(e.total), filter: "range", align: "right" },
          {
            id: "convert",
            header: "",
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
        footer={(shown) => (
          <tr className="border-t bg-[var(--bg-2)] font-semibold">
            <td className="p-2" colSpan={5}>Total ({shown.length})</td>
            <td className="p-2 text-right">{money(shown.reduce((s, e) => s + Number(e.total || 0), 0))}</td>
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
  if (!typedTotal && kind === "rft" && !c.heightIn && !c.lengthIn) return "Enter the Length in inches (e.g. 62½) for a running-feet item.";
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

/**
 * Every field of one item. Used by the "add item" panel and by the editor that opens under a row in the
 * items table, so both look and behave the same.
 */
function ItemFields({
  line,
  onPatch,
  onPick,
  catalog,
}: {
  line: EstimateLineInput;
  onPatch: (p: Partial<EstimateLineInput>) => void;
  /** A dropdown changed (may be "+ Add new option…"). */
  onPick: (key: CatalogKey, value: string) => void;
  catalog: CatalogMap;
}) {
  const d = calcEstimateLine(line);
  // What the line works out to without any typed values: shown in a field until something is typed over it.
  const auto = calcEstimateLine({ ...line, manual: undefined });
  const manual = line.manual ?? {};
  const edited = (k: ManualKey) => k in manual;
  /** A field changed: patch it and drop the typed values it makes out of date. */
  const change = (p: Partial<EstimateLineInput>) => {
    const stale = Object.keys(p).flatMap((k) => STALE[k as keyof EstimateLineInput] ?? []);
    if (!stale.length || !line.manual) return onPatch(p);
    const next = { ...line.manual };
    for (const k of stale) delete next[k];
    onPatch({ ...p, manual: Object.keys(next).length ? next : undefined });
  };
  /** Type over a calculated value (empty while retyping); fields that depend on it are worked out again. */
  const setManual = (k: ManualKey, v: string) => {
    const next = { ...manual, [k]: v };
    for (const s of STALE[k] ?? []) delete next[s];
    onPatch({ manual: next });
  };
  const resetManual = (k: ManualKey) => {
    const next = { ...manual };
    delete next[k];
    onPatch({ manual: Object.keys(next).length ? next : undefined });
  };
  /** Label of a calculated field, with "edited · reset" once a value was typed over it. */
  const calcLabel = (text: string, k: ManualKey) =>
    edited(k) ? (
      <span className="flex items-center gap-1.5">
        {text}
        <span className="text-[11px] font-normal text-amber-700">edited</span>
        <button type="button" onClick={() => resetManual(k)} className="text-[11px] font-normal text-[var(--brand-2)] hover:underline" title="Go back to the calculated value">
          ↺ reset
        </button>
      </span>
    ) : (
      text
    );
  const shown = (k: ManualKey, calculated: string) => (edited(k) ? String(manual[k] ?? "") : calculated);
  const editedCls = (k: ManualKey) => (edited(k) ? "border-amber-400 bg-amber-50/40" : "");
  const kind = unitKind(line.unit);
  const fixed = kind === "sqft" || kind === "sqm" || kind === "rft";
  const cat = (key: CatalogKey) => {
    const v = line[FIELD_OF[key]] as string;
    return (
      <select className={selectCls} value={v} onChange={(e) => onPick(key, e.target.value)}>
        {(catalog[key] ?? []).map((o) => (
          <option key={o}>{o}</option>
        ))}
        {!(catalog[key] ?? []).includes(v) && v && <option>{v}</option>}
        <option value={CUSTOM}>+ Add new option…</option>
      </select>
    );
  };
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
      <Field label="Material">{cat("material")}</Field>
      <Field label="Floor Type">{cat("floor")}</Field>
      <Field label="Product / Type">{cat("product")}</Field>
      <Field label="Specify (where it goes)">
        <Input value={line.specify ?? ""} list="estimate-specify" placeholder="e.g. Bedroom 1, Hall" onChange={(e) => onPatch({ specify: e.target.value })} />
        <datalist id="estimate-specify">
          {LOCATIONS.filter((l) => l !== MB_CUSTOM).map((l) => (
            <option key={l} value={l} />
          ))}
        </datalist>
      </Field>
      <Field label="Glass Type">{cat("glass")}</Field>
      <Field label="Shade Type">{cat("shade")}</Field>
      <Field label="Unit">
        <select
          className={selectCls}
          value={line.unit}
          onChange={(e) => change(unitNeedsSize(e.target.value) ? { unit: e.target.value } : { unit: e.target.value, height: "", length: "" })}
        >
          {UNITS.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
      </Field>
      {unitNeedsSize(line.unit) && (
        <>
          <Field label={unitKind(line.unit) !== "rft" ? "Height (Inch)" : "Height (Inch, optional)"}>
            <Input type="text" inputMode="text" autoComplete="off" placeholder="e.g. 45 3/8" value={line.height} onBlur={() => { const t = tidyInches(line.height); if (t !== line.height) change({ height: t }); }} onChange={(e) => change({ height: e.target.value })} />
            <p className="text-[11px] text-[var(--text-muted)]">{describeInches(line.height)}</p>
          </Field>
          <Field label="Length (Inch)">
            <Input type="text" inputMode="text" autoComplete="off" placeholder="e.g. 62½" value={line.length} onBlur={() => { const t = tidyInches(line.length); if (t !== line.length) change({ length: t }); }} onChange={(e) => change({ length: e.target.value })} />
            <p className="text-[11px] text-[var(--text-muted)]">{describeInches(line.length)}</p>
          </Field>
          <Field label={calcLabel("Height (Ft)", "heightFt")}>
            <Input type="text" inputMode="text" autoComplete="off" value={shown("heightFt", auto.heightIn ? feetText(auto.heightFt) : "")} onChange={(e) => setManual("heightFt", e.target.value)} className={editedCls("heightFt")} />
          </Field>
          <Field label={calcLabel("Length (Ft)", "lengthFt")}>
            <Input type="text" inputMode="text" autoComplete="off" value={shown("lengthFt", auto.lengthIn ? feetText(auto.lengthFt) : "")} onChange={(e) => setManual("lengthFt", e.target.value)} className={editedCls("lengthFt")} />
          </Field>
          <Field label={calcLabel("Size", "size")}>
            <Input value={shown("size", sizeAsWritten(auto))} placeholder="e.g. 132″ × 60″" onChange={(e) => setManual("size", e.target.value)} className={editedCls("size")} />
          </Field>
        </>
      )}
      <Field label="Qty">
        <Input type="number" min="1" value={line.qty || ""} placeholder="1" onChange={(e) => change({ qty: Number(e.target.value) })} />
      </Field>
      <Field label={calcLabel(`Billed ${measureLabel(line.unit)}`, "sqft")}>
        <Input
          type="number"
          min="0"
          step={fixed ? "0.01" : "1"}
          value={shown("sqft", d.sqft || edited("heightFt") || edited("lengthFt") ? (fixed ? Number(d.sqft).toFixed(2) : String(d.sqft)) : "")}
          onChange={(e) => setManual("sqft", e.target.value)}
          className={editedCls("sqft")}
        />
      </Field>
      <Field label="Rate ₹">
        <Input type="number" min="0" step="0.01" placeholder="0" value={line.rate || ""} onChange={(e) => change({ rate: Number(e.target.value) })} />
      </Field>
      <Field label={calcLabel("Amount ₹", "amount")}>
        <Input
          type="number"
          min="0"
          step="0.01"
          value={shown("amount", d.amount ? d.amount.toFixed(2) : "")}
          onChange={(e) => setManual("amount", e.target.value)}
          className={`font-semibold ${editedCls("amount")}`}
        />
      </Field>
      <Field label="Notes (optional)" className="sm:col-span-2 lg:col-span-3 xl:col-span-4">
        <Input
          value={line.note ?? ""}
          placeholder="Anything extra for this item, e.g. with mosquito net, client to supply handles"
          onChange={(e) => onPatch({ note: e.target.value })}
        />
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

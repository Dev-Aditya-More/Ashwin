// Pure helpers for Quotation / Estimate / Invoice maths. Used by the client forms
// (live totals) and re-run on the server when saving, so stored totals never
// depend on what the browser sent.

export const UNITS = ["Sq.Ft.", "Sq.Mtr.", "Rft.", "Nos.", "Set", "LS"] as const;

/**
 * How a unit bills an item:
 *  - Sq.Ft.  → area: height × length (each rounded up to the next half-foot) × Qty
 *  - Sq.Mtr. → area in square metres from the exact inches × Qty
 *  - Rft.    → running feet: length (rounded up to the next half-foot; height if no length) × Qty
 *  - Nos. / Set → per piece: Qty
 *  - LS      → lump sum: the rate is the whole amount
 * Older lines saved as "Job" bill per piece.
 */
export type UnitKind = "sqft" | "sqm" | "rft" | "count" | "lump";
export function unitKind(unit: unknown): UnitKind {
  const u = String(unit ?? "").trim().toLowerCase().replace(/[.\s]/g, "");
  if (!u || u === "sqft" || u === "sqf") return "sqft";
  if (u === "sqmtr" || u === "sqm") return "sqm";
  if (u === "rft" || u === "rf") return "rft";
  if (u === "ls") return "lump";
  return "count";
}
/** Whether the unit needs Height / Length to work out the amount. */
export const unitNeedsSize = (unit: unknown) => ["sqft", "sqm", "rft"].includes(unitKind(unit));
/** Label for what the item is billed by, e.g. "Sq. Ft.", "Sq. Mtr.", "Rft.", "Nos.". */
export function measureLabel(unit: unknown): string {
  switch (unitKind(unit)) {
    case "sqft": return "Sq. Ft.";
    case "sqm": return "Sq. Mtr.";
    case "rft": return "Rft.";
    case "lump": return "LS";
    default: return String(unit ?? "").trim() === "Job" ? "Nos." : String(unit || "Nos.");
  }
}
export const GST_RATES = [0, 5, 12, 18, 28] as const;

export const CATALOG_KEYS = ["product", "sheet", "material", "glass", "shade", "floor"] as const;
export type CatalogKey = (typeof CATALOG_KEYS)[number];
export const CATALOG_LABEL: Record<CatalogKey, string> = {
  product: "Product Type",
  sheet: "Sheet Type",
  material: "Material Type",
  glass: "Glass Type",
  shade: "Shade Type",
  floor: "Floor Type",
};

/** Civil / Interior work is charged as fees: no Transport / Hamali, and its documents print the ASHWIN civil logo. */
export const FEE_WORK_TYPES = ["Civil", "Interior", "Civil & Interior"] as const;
export const isFeeWork = (workType: unknown) => (FEE_WORK_TYPES as readonly string[]).includes(String(workType ?? ""));

/**
 * HSN / SAC code for a bill line, worked out from what the item is (a code typed on the line wins).
 *  - Civil / Interior fees → SAC 9954 (construction works) / 998391 (interior design services)
 *  - SS railing → 7308 (iron/steel structures) · ACP → 7606 (aluminium sheets)
 *  - Glass-led items (glass partition/door/railing, glazing, etching) → by glass:
 *    toughened 7007 · mirror 7009 · patterned/etched/processed 7006 · plain float 7005
 *  - Everything else (aluminium windows, doors, partitions, nets, louvers) → 7610 (aluminium structures)
 * Rates and codes must still be confirmed with the accountant.
 */
export function hsnFor(l: Pick<EstimateLine, "hsn" | "productType" | "materialType" | "glassType" | "lumpSum">): string {
  if (l.hsn?.trim()) return l.hsn.trim();
  const product = (l.productType ?? "").toLowerCase();
  const material = (l.materialType ?? "").toLowerCase();
  const glass = (l.glassType ?? "").toLowerCase();
  if (l.lumpSum) return product.includes("interior") ? "998391" : "9954";
  if (material.includes("ss railing") || (product.includes("railing") && !product.includes("glass") && material.includes("ss"))) return "7308";
  if (product.includes("acp") || glass.includes("acp")) return "7606";
  const glassLed = /glass|glazing|etching/.test(product) || material.includes("toughened glass railing");
  if (glassLed) {
    if (glass.includes("toughened") || material.includes("toughened") || product.includes("12 mm")) return "7007";
    if (glass.includes("mirror")) return "7009";
    if (product.includes("etching") || /karachi|bindiya|bajra|diomond|rubik|grill|sigma|dd |karishma|fluted/.test(glass)) return "7006";
    return "7005";
  }
  return "7610";
}

export type QuoteLine = { name: string; unit: string; rate: number };

/**
 * Values typed over the worked-out ones on an item (the estimate form's Height / Length in feet, Size,
 * Billed quantity and Amount). Anything left out is calculated as usual.
 */
export type ManualFields = { heightFt?: number; lengthFt?: number; size?: string; sqft?: number; amount?: number };
export const MANUAL_KEYS = ["heightFt", "lengthFt", "size", "sqft", "amount"] as const;
export type ManualKey = (typeof MANUAL_KEYS)[number];
/** The same overrides while being typed in the form: a key that is present but empty means "being retyped". */
export type ManualInput = { [K in ManualKey]?: string | number };

/** Only the overrides that hold a usable value (numbers ≥ 0, non-empty size); undefined when there are none. */
export function cleanManual(m: ManualInput | undefined | null): ManualFields | undefined {
  if (!m || typeof m !== "object") return undefined;
  const out: ManualFields = {};
  for (const k of ["heightFt", "lengthFt", "sqft", "amount"] as const) {
    const v = m[k];
    if (v === undefined || v === null || String(v).trim() === "") continue;
    // Feet may be typed as fractions too (3 1/2, 3½); amounts and quantities are plain numbers.
    const n = k === "heightFt" || k === "lengthFt" ? parseInches(v) : Number(v);
    if (Number.isFinite(n) && n >= 0) out[k] = n;
  }
  const size = String(m.size ?? "").trim();
  if (size) out.size = size;
  return Object.keys(out).length ? out : undefined;
}

/**
 * Where an estimate item came from in the Measurement Book: a snapshot of the measurement row as it was when it
 * was imported (later edits to the Measurement Book never change the estimate), plus the ids that link them.
 */
export type SiteRef = {
  itemId: string;
  measurementId: string;
  serial: number;
  floor: string;
  specify: string;
  height: string;
  length: string;
  notes?: string;
  /** Picture of an item imported while the Measurement Book had pictures; now it is the item's own `design`. */
  design?: string;
};

export type EstimateLine = {
  /** Imported from the Measurement Book (see SiteRef). */
  site?: SiteRef;
  productType: string;
  sheetType: string;
  materialType: string;
  glassType: string;
  shadeType: string;
  floorType: string;
  heightIn: number;
  lengthIn: number;
  heightFt: number;
  lengthFt: number;
  qty: number;
  unit: string;
  /**
   * Billed quantity in the line's unit: square feet for Sq.Ft. (the original meaning, hence the name),
   * square metres for Sq.Mtr., running feet for Rft., pieces for Nos./Set, 1 for LS.
   */
  sqft: number;
  rate: number;
  amount: number;
  hsn?: string;
  /** Measurement exactly as typed (e.g. "45 3/8") - what every document prints. */
  heightText?: string;
  lengthText?: string;
  lumpSum?: boolean;
  /** Optional remark for a Glass & Aluminium item (e.g. "with mosquito net"). */
  note?: string;
  /** Where the item goes at the site (Bedroom 1, Hall …); shown in the Detail Sheet's Specify column. */
  specify?: string;
  /** Values typed over the calculated ones (see ManualFields); kept so the item reopens exactly as entered. */
  manual?: ManualFields;
  /** Size typed by hand (manual.size), printed instead of `height × length`. */
  sizeText?: string;
  /** Its picture, a key of DESIGNS (lib/designs.ts); "" when none is wanted. */
  design?: string;
};

/** An item's picture key, "" when it has none. */
export const designOf = (l: Pick<EstimateLine, "design" | "site">): string => l.design ?? l.site?.design ?? "";

/** Raw line as typed in the form (dimensions are free text such as "45 1/8"). */
export type EstimateLineInput = {
  productType: string;
  sheetType: string;
  materialType: string;
  glassType: string;
  shadeType: string;
  floorType: string;
  height: string;
  length: string;
  qty: number;
  unit: string;
  rate: number;
  /** A fee charged as one amount (Civil / Interior Fees): no measurements, amount = rate × qty. */
  lumpSum?: boolean;
  /** Optional remark for this item. */
  note?: string;
  /** Where the item goes at the site (Bedroom 1, Hall …); shown in the Detail Sheet's Specify column. */
  specify?: string;
  /** Values typed over the calculated Height / Length (ft), Size, Billed quantity and Amount. */
  manual?: ManualInput;
  /** Imported from the Measurement Book (see SiteRef). */
  site?: SiteRef;
  /** Its picture, a key of DESIGNS (lib/designs.ts); "" when none is wanted. */
  design?: string;
};

/**
 * "45.375", "45 3/8", "45-3/8", "45+3/8", "45½", "3/8", "45 1" (= 45 + 1/8, i.e. eighths), "45 1 soot".
 * Returns 0 when it can't be understood.
 */
const UNICODE_FRACTIONS: Record<string, string> = {
  "½": " 1/2", "⅓": " 1/3", "⅔": " 2/3", "¼": " 1/4", "¾": " 3/4", "⅛": " 1/8", "⅜": " 3/8", "⅝": " 5/8", "⅞": " 7/8",
};

export function parseInches(value: unknown): number {
  const s = String(value ?? "")
    .replace(/[½⅓⅔¼¾⅛⅜⅝⅞]/g, (c) => UNICODE_FRACTIONS[c])
    .replace(/⁄/g, "/")
    .replace(/\+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/″|"|inch|inches/g, "")
    .replace(/soot|सूतो?|सू्त/g, " soot ")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!s) return 0;
  let m = s.match(/^(-?\d+(?:\.\d+)?)\s+(\d+)\s*\/\s*(\d+)$/);
  if (m) return Number(m[1]) + Number(m[2]) / Number(m[3]);
  m = s.match(/^(-?\d+(?:\.\d+)?)\s+(\d+)\s*soot$/);
  if (m) return Number(m[1]) + Number(m[2]) / 8;
  m = s.match(/^(-?\d+(?:\.\d+)?)\s+(\d+)$/);
  if (m) return Number(m[1]) + Number(m[2]) / 8;
  const f = s.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (f) return Number(f[1]) / Number(f[2]);
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

/** Inches → feet, each dimension rounded UP to the next half-foot (62.25″ → 5.5, 68.5″ → 6). */
export function halfFoot(inches: unknown): number {
  const n = parseInches(inches);
  return Math.ceil((n - 1e-9) / 6) / 2 || 0;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

export function calcEstimateLine(l: EstimateLineInput): EstimateLine {
  const qty = Math.max(0, num(l.qty));
  const rate = Math.max(0, num(l.rate));
  if (l.lumpSum) {
    return {
      productType: l.productType ?? "", sheetType: "", materialType: "", glassType: "", shadeType: "", floorType: "",
      heightIn: 0, lengthIn: 0, heightText: "", lengthText: "", heightFt: 0, lengthFt: 0,
      qty: qty || 1, unit: l.unit || "LS", sqft: 0, rate, amount: rate * (qty || 1), lumpSum: true,
    };
  }
  const manual = cleanManual(l.manual);
  const h = manual?.heightFt ?? halfFoot(l.height);
  const len = manual?.lengthFt ?? halfFoot(l.length);
  const sqft = manual?.sqft ?? billedQuantity(l.unit, { h, len, hIn: parseInches(l.height), lIn: parseInches(l.length), qty });
  const note = String(l.note ?? "").trim().replace(/\s+/g, " ");
  const specify = String(l.specify ?? "").trim().replace(/\s+/g, " ");
  return {
    ...(l.site?.itemId ? { site: { ...l.site } } : {}),
    ...(l.design !== undefined ? { design: l.design } : {}),
    ...(note ? { note } : {}),
    ...(specify ? { specify } : {}),
    ...(manual ? { manual } : {}),
    ...(manual?.size ? { sizeText: manual.size } : {}),
    productType: l.productType ?? "",
    sheetType: l.sheetType ?? "",
    materialType: l.materialType ?? "",
    glassType: l.glassType ?? "",
    shadeType: l.shadeType ?? "",
    floorType: l.floorType ?? "",
    heightIn: parseInches(l.height),
    lengthIn: parseInches(l.length),
    heightText: String(l.height ?? "").trim(),
    lengthText: String(l.length ?? "").trim(),
    heightFt: h,
    lengthFt: len,
    qty,
    unit: l.unit || "Sq.Ft.",
    sqft,
    rate,
    amount: manual?.amount ?? round2(sqft * rate),
  };
}

/** The quantity the rate is charged on, for the line's unit (see `unitKind`). */
export function billedQuantity(unit: unknown, m: { h: number; len: number; hIn: number; lIn: number; qty: number }): number {
  switch (unitKind(unit)) {
    case "sqft": return round2(m.h * m.len * m.qty);
    case "sqm": return round2(m.hIn * m.lIn * 0.00064516 * m.qty); // 1 sq. inch = 0.00064516 m²
    case "rft": return round2(m.len * m.qty);
    case "lump": return 1;
    default: return m.qty;
  }
}

/** Billed quantity with its unit for documents, e.g. "24.00 Sq. Ft.", "12.50 Rft.", "3 Nos.", "1 LS". */
export function measureText(l: Pick<EstimateLine, "sqft" | "unit" | "lumpSum">): string {
  if (l.lumpSum) return "";
  const k = unitKind(l.unit);
  const n = Number(l.sqft) || 0;
  const quantity = k === "count" || k === "lump" ? String(n) : String(Number(n.toFixed(2)));
  return `${quantity} ${measureLabel(l.unit)}`;
}

export type EstimateTotals = {
  lines: EstimateLine[];
  subtotal: number;
  discountPct: number;
  discount: number;
  afterDiscount: number;
  transport: number;
  hamali: number;
  taxable: number;
  gstRate: number;
  tax: number;
  total: number;
};

export function calcEstimate(
  inputs: EstimateLineInput[],
  opts: {
    discountPct?: number;
    /** Discount as a rupee amount instead of a percentage (wins over discountPct when given). */
    discountAmount?: number | null;
    transport?: number;
    hamali?: number;
    gstRate?: number;
  }
): EstimateTotals {
  const lines = inputs.map(calcEstimateLine);
  const subtotal = lines.reduce((a, l) => a + l.amount, 0);
  const byAmount = opts.discountAmount != null && Number.isFinite(Number(opts.discountAmount));
  const discount = byAmount
    ? Math.min(subtotal, Math.max(0, num(opts.discountAmount)))
    : (subtotal * Math.min(100, Math.max(0, num(opts.discountPct)))) / 100;
  // A rupee discount is also kept as the percentage it comes to (2 decimals), for the % shown beside it.
  const discountPct = byAmount
    ? subtotal > 0 ? Math.round((discount / subtotal) * 10000) / 100 : 0
    : Math.min(100, Math.max(0, num(opts.discountPct)));
  const afterDiscount = Math.max(0, subtotal - discount);
  const transport = Math.max(0, num(opts.transport));
  const hamali = Math.max(0, num(opts.hamali));
  const taxable = afterDiscount + transport + hamali;
  const gstRate = Math.max(0, num(opts.gstRate));
  const tax = (taxable * gstRate) / 100;
  return {
    lines,
    subtotal: round2(subtotal),
    discountPct,
    discount: round2(discount),
    afterDiscount: round2(afterDiscount),
    transport,
    hamali,
    taxable: round2(taxable),
    gstRate,
    tax: round2(tax),
    total: round2(taxable + tax),
  };
}

export const GSTIN_RE = /^[0-9A-Z]{15}$/;

/** Indian-rupees-in-words for the tax invoice. */
export function amountInWords(n: number): string {
  if (!n) return "Zero Rupees only";
  let x = Math.round(n);
  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const under = (v: number) => (v < 20 ? ones[v] : tens[Math.floor(v / 10)] + (v % 10 ? " " + ones[v % 10] : ""));
  const part = (v: number) => {
    const out: string[] = [];
    if (v >= 100) {
      out.push(ones[Math.floor(v / 100)] + " Hundred");
      v %= 100;
    }
    if (v) out.push(under(v));
    return out.join(" ");
  };
  const out: string[] = [];
  const cr = Math.floor(x / 10000000);
  x %= 10000000;
  const lk = Math.floor(x / 100000);
  x %= 100000;
  if (cr) out.push(part(cr) + " Crore");
  if (lk) out.push(part(lk) + " Lakh");
  const th = Math.floor(x / 1000);
  x %= 1000;
  if (th) out.push(part(th) + " Thousand");
  if (x) out.push(part(x));
  return out.join(" ") + " Rupees only";
}

/** 45.375 → "45 3/8", 0.5 → "1/2", 45 → "45" (nearest 1/16 inch). */
export function inchesToFraction(n: number): string {
  if (!Number.isFinite(n)) return "";
  const sixteenths = Math.round(Math.abs(n) * 16);
  const whole = Math.floor(sixteenths / 16);
  let num = sixteenths % 16;
  let den = 16;
  while (num && num % 2 === 0) {
    num /= 2;
    den /= 2;
  }
  const sign = n < 0 ? "-" : "";
  if (!num) return `${sign}${whole}`;
  return whole ? `${sign}${whole} ${num}/${den}` : `${sign}${num}/${den}`;
}

/**
 * An inch measurement written the shop's way: 45.625 → "45 5/8", 45-3/8 or 45½ → "45 3/8" / "45 1/2". Text that
 * is not a measurement is left as it is.
 */
export function tidyInches(value: string): string {
  const t = String(value ?? "").trim();
  if (!t) return "";
  const n = parseInches(t);
  return n > 0 ? inchesToFraction(n) : value;
}

/** One dimension as the user wrote it, always as a fraction (decimals typed earlier are shown as fractions). */
function dimAsWritten(text: string | undefined, inches: number | undefined): string {
  const t = String(text ?? "").trim().replace(/\s+/g, " ").replace(/[″"]+$/, "").trim();
  if (/^0+(\.0+)?$/.test(t)) return ""; // no such side (running-feet items): never print 0″
  if (t && /\d\.\d/.test(t)) return tidyInches(t);
  if (t) return t;
  return inches != null && Number(inches) ? inchesToFraction(Number(inches)) : "";
}

/** Size column for documents: `45 3/8″ × 62½″` exactly as typed - no conversion to decimals or feet. */
export function sizeAsWritten(l: Pick<EstimateLine, "heightText" | "lengthText" | "heightIn" | "lengthIn"> & { sizeText?: string }): string {
  if (l.sizeText?.trim()) return l.sizeText.trim();
  const h = dimAsWritten(l.heightText, l.heightIn);
  const w = dimAsWritten(l.lengthText, l.lengthIn);
  if (!h && !w) return "";
  // Running-feet items may have just one dimension: print only what was typed.
  if (!h || !w) return `${h || w}″`;
  return `${h}″ × ${w}″`;
}

let manualSeq = 0;
/**
 * Same product, finish, size and rate → the same line (sizes compared by value, so 45 3/8 = 45.375).
 * An item with values typed over the calculated ones is never folded into another (its amount would not add up).
 */
export function sameItemKey(l: EstimateLineInput): string {
  // Typed-over values and Measurement Book rows each stay their own line (merging would lose them / their link).
  if (cleanManual(l.manual) || l.site?.itemId) return `manual|${++manualSeq}`;
  const dim = (v: string) => (String(v ?? "").trim() ? String(parseInches(v)) : "");
  return [
    l.lumpSum ? "fee" : "item",
    l.productType, l.materialType, l.glassType, l.shadeType, l.floorType,
    dim(l.height), dim(l.length), l.unit, Number(l.rate) || 0, String(l.note ?? "").trim(), String(l.specify ?? "").trim(), l.design ?? "",
  ].join("|").toLowerCase();
}

/** Identical items are one line with a bigger Qty instead of repeated rows. */
export function mergeSameLines(lines: EstimateLineInput[]): EstimateLineInput[] {
  const out: EstimateLineInput[] = [];
  const at = new Map<string, number>();
  for (const l of lines) {
    const k = sameItemKey(l);
    const i = at.get(k);
    if (i === undefined) {
      at.set(k, out.length);
      out.push({ ...l });
    } else {
      out[i] = { ...out[i], qty: (Number(out[i].qty) || 0) + (Number(l.qty) || 0) };
    }
  }
  return out;
}

/** A saved line back into what the form edits (sizes as they were typed). */
export function lineToInput(l: EstimateLine): EstimateLineInput {
  return {
    productType: l.productType ?? "",
    sheetType: l.sheetType ?? "",
    materialType: l.materialType ?? "",
    glassType: l.glassType ?? "",
    shadeType: l.shadeType ?? "",
    floorType: l.floorType ?? "",
    height: l.lumpSum ? "" : l.heightText || (l.heightIn ? inchesToFraction(l.heightIn) : ""),
    length: l.lumpSum ? "" : l.lengthText || (l.lengthIn ? inchesToFraction(l.lengthIn) : ""),
    qty: Number(l.qty) || 1,
    unit: l.unit || "Sq.Ft.",
    rate: Number(l.rate) || 0,
    lumpSum: l.lumpSum,
    note: l.note ?? "",
    specify: l.specify ?? "",
    design: l.lumpSum ? undefined : designOf(l),
    ...(l.manual ? { manual: { ...l.manual } } : {}),
    ...(l.site ? { site: { ...l.site } } : {}),
  };
}

/** A printed row: one or more saved lines that come out the same once sizes are rounded to feet. */
export type PrintLine = EstimateLine & {
  /** Each exact measurement folded into this row, as typed, with how many of that size. */
  sizes: { text: string; qty: number }[];
};

/**
 * Lines with the same product, finish, rate and size in rounded feet print as ONE row with the Qty,
 * Sq.Ft. and Amount added up (e.g. 45 1/8″ × 47 2/8″ and 46 3/8″ × 43 5/8″ are both 4′ × 4′).
 * `splitBy` keeps lines apart when it gives different text (the estimate's Specify column).
 * The exact inch sizes are kept in `sizes` so the Detail Sheet can still show every measurement.
 */
export function mergeForPrint(lines: EstimateLine[], opts: { ignoreNotes?: boolean; splitBy?: (l: EstimateLine) => string } = {}): PrintLine[] {
  const out: PrintLine[] = [];
  const at = new Map<string, number>();
  for (const l of lines) {
    const text = sizeAsWritten(l);
    const k = [
      l.lumpSum ? "fee" : "item",
      l.productType, l.materialType, l.glassType, l.shadeType, l.floorType,
      l.heightFt, l.lengthFt, l.unit, Number(l.rate) || 0, l.hsn ?? "", opts.ignoreNotes ? "" : l.note ?? "", opts.splitBy?.(l) ?? "",
    ].join("|").toLowerCase();
    const i = at.get(k);
    if (i === undefined || l.lumpSum) {
      at.set(k, out.length);
      out.push({ ...l, sizes: text ? [{ text, qty: Number(l.qty) || 0 }] : [] });
      continue;
    }
    const row = out[i];
    row.qty = (Number(row.qty) || 0) + (Number(l.qty) || 0);
    row.sqft = Math.round(((Number(row.sqft) || 0) + (Number(l.sqft) || 0)) * 100) / 100;
    row.amount = Math.round(((Number(row.amount) || 0) + (Number(l.amount) || 0)) * 100) / 100;
    const same = row.sizes.find((s) => s.text === text);
    if (same) same.qty += Number(l.qty) || 0;
    else if (text) row.sizes.push({ text, qty: Number(l.qty) || 0 });
  }
  return out;
}

/** Size in rounded feet, e.g. `4′ × 5 1/2′` on screen; prints pass `feetDecimal` for `4′ × 5.5′` (fee lines have none). */
export function sizeInFeet(l: Pick<EstimateLine, "heightFt" | "lengthFt" | "lumpSum">, text: (n: number) => string = feetText): string {
  if (l.lumpSum) return "";
  if (!l.heightFt || !l.lengthFt) return l.heightFt || l.lengthFt ? `${text(Number(l.heightFt || l.lengthFt))}′` : "";
  return `${text(Number(l.heightFt))}′ × ${text(Number(l.lengthFt))}′`;
}

/** Feet as a decimal, for every printed sheet: 4.5 → "4.5", 4 → "4". */
export function feetDecimal(n: number): string {
  return String(Math.round((Number(n) || 0) * 100) / 100);
}

/** Feet as a fraction, like inches: 3.5 → "3 1/2", 4 → "4". */
export function feetText(n: number): string {
  return inchesToFraction(Number(n) || 0);
}

/** First line of every quotation's terms: the payment schedule. */
export const QUOTE_PAYMENT_TERM = "Payment: 50% advance, 30% upon delivery of materials at site, 20% upon completion of installation work.";

/** Default quotation Terms & Conditions, one per line. A quotation can replace these with its own text. */
export const DEFAULT_QUOTE_TERMS = [
  QUOTE_PAYMENT_TERM,
  "Work Commencement: Work will commence within 1 day after receipt of advance payment.",
  "Completion Period: 15 working days from the date of work order.",
  "Taxes & Charges: GST @18% and transportation charges shall be extra as applicable.",
  "Rate Variation: Rates may vary depending on final material selection.",
  "Quotation Validity: This quotation is valid for 3 days from the date of issue.",
  "Scaffolding: Scaffolding shall be arranged by the client. If provided by us, it will be charged separately.",
].join("\n");

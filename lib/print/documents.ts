// Print templates ported 1:1 from the ASHWIN starter (A4 with 12.7 mm margins, pinned
// quotation footer, detail sheet, GST tax invoice with UPI QR, party ledger).

import { DEFAULT_QUOTE_TERMS, QUOTE_PAYMENT_TERM, amountInWords, feetDecimal, hsnFor, isFeeWork, measureText, mergeForPrint, sizeAsWritten, sizeInFeet as sizeInFeetAs, unitKind } from "@/lib/doc-calc";
import type { EstimateLine, QuoteLine } from "@/lib/doc-calc";
import { arnavLogoUrl, civilLogoUrl, esc, fmtDate, logoUrl, money, printHtmlInFrame } from "@/lib/print/frame";
import type { PrintOptions } from "@/lib/print/frame";
import { getPrintTheme } from "@/lib/print/theme";
import { designImage } from "@/lib/designs";
import { feetSizeOf, formatUnitQuantity, inchSizeOf, locationOf, serialText, unitQuantityOf, type Measurement } from "@/lib/measure";

/** Every printed sheet shows feet as decimals (4.5′), never as fractions (4 1/2′). */
const sizeInFeet = (l: EstimateLine) => sizeInFeetAs(l, feetDecimal);

export type PrintParty = { name: string; phone?: string | null; address?: string | null; gstin?: string | null };

/** Who issues the bill: Ashwin (Non-GST), Ashwin Enterprises (GST) or Arnav (Non-GST). Decides logo, address and bank. */
export type Brand = "ashwin" | "enterprises" | "arnav";

export type PrintDoc = {
  brand?: Brand;
  no: string;
  date: string;
  client: string;
  clientMobile?: string | null;
  clientAddress?: string | null;
  clientGstin?: string | null;
  siteName?: string | null;
  workType?: string | null;
  subtotal?: number;
  discount?: number;
  afterDiscount?: number;
  transport?: number;
  hamali?: number;
  taxable?: number;
  gstRate?: number;
  tax?: number;
  total?: number;
  received?: number;
  /** Discount given when the client paid: it is not due any more. */
  paidDiscount?: number;
  type?: string;
  /** Quotation only: custom Terms & Conditions (one per line). */
  terms?: string | null;
};

/** The part of a document written off as discount at payment time, never more than what the advance left. */
const paidOff = (d: PrintDoc, total: number, received: number) => Math.round(Math.min(Math.max(0, Number(d.paidDiscount) || 0), Math.max(0, total - received)) * 100) / 100;

/**
 * Civil / Interior documents carry the square ASHWIN "Plan · Design · Execute" mark (class `sq`, sized
 * by height in each template); everything else keeps the ASHWIN enterprises wordmark.
 */
function brandLogo(workType: unknown, cls: string, brand?: Brand) {
  if (brand === "arnav") return `<img class="${cls}" width="491" height="164" src="${arnavLogoUrl()}">`;
  return (brand ? brand === "ashwin" : isFeeWork(workType))
    ? `<img class="${cls} sq" width="480" height="267" src="${civilLogoUrl()}">`
    : `<img class="${cls}" width="300" height="138" src="${logoUrl()}">`;
}

/**
 * Size / Qty / Area / Rate only mean something for measured glass & aluminium work. Civil / Interior
 * bills are fees, so they print just Sr. | Description | Amount.
 */
function isFeeBill(workType: unknown, lines: EstimateLine[]) {
  return isFeeWork(workType) || (lines.length > 0 && lines.every((l) => l.lumpSum));
}

/**
 * Print-preview title - also the file name when saved as PDF: party name (when there is one) + document no.,
 * e.g. "Amol Chothre E-2026/27-005".
 */
function docTitle(party: string | null | undefined, no: string) {
  return [String(party ?? "").trim(), no].filter(Boolean).join(" ");
}

/** An item's description cell: its Product / Type, with the optional item note in smaller text underneath. */
function describe(l: Pick<EstimateLine, "productType" | "note">) {
  const note = String(l.note ?? "").trim();
  return esc(l.productType || "") + (note ? `<div style="font-size:.88em;color:#555;font-style:italic;margin-top:1px">${esc(note)}</div>` : "");
}

/** One professional sans-serif stack for every printed document (falls back by platform). */
const FONT = "'Segoe UI',Calibri,'Helvetica Neue',Helvetica,Arial,sans-serif";

/**
 * Letterhead details per brand. Glass & Aluminium documents go out as ASHWIN ENTERPRISES (wordmark logo) or
 * ARNAV GLASS SERVICES (Non-GST bills); Civil / Interior documents carry the blue-and-gold ASHWIN mark.
 */
const GHOLE = "Ghole Complex, Near Mhaske Petrol Pump, Beed Bypass Road";
const GSTIN = "27AEGPT6645A1ZF";
type Company = { name: string; shop: string; address: string; phone: string; email: string; gstin?: string };
const COMPANY: Record<Brand, Company> = {
  enterprises: { name: "ASHWIN ENTERPRISES", shop: "Shop No. 10", address: `${GHOLE}, Satara Parisar, Chh. Sambhajinagar - 431010`, phone: "9822990577", email: "ashwin.enterrprises@gmail.com", gstin: GSTIN },
  arnav: { name: "ARNAV GLASS SERVICES", shop: "Shop No. 8-9", address: `${GHOLE}, Chh. Sambhajinagar - 431002`, phone: "9665343737", email: "arnavglassservices@gmail.com" },
  ashwin: { name: "ASHWIN CREATIONS", shop: "Shop No. 10", address: `${GHOLE}, Satara Parisar, Chh. Sambhajinagar - 431010`, phone: "9822990577", email: "vikas@ashwincreations.com" },
};
const companyFor = (workType: unknown) => (isFeeWork(workType) ? COMPANY.ashwin : COMPANY.enterprises);

/** Bank account each issuer is paid into (same accounts as on the Tax Invoice / Bill of Supply). */
const BANK = {
  enterprises: "Account Name: ASHWIN ENTERPRISES<br>Bank: Shri Rajarshi Shahu Co-op Bank Ltd., Beed Bypass Road,<br>Ch. Sambhajinagar<br>Account No.: 013002100000673<br>IFSC: CRUB0000014",
  arnav: "Account Name: ARNAV GLASS SERVICES<br>Bank: HDFC Bank Ltd., Beed Bypass Road,<br>Chh. Sambhajinagar<br>Account No.: 50200061793113<br>IFSC: HDFC0009426",
  ashwin: "Account Name: Vikas Karbhrai Thokal<br>Bank: SBI, Satara Parisar Branch, Beed Bypass Road,<br>Chh. Sambhajinagar<br>Account No.: 30705278225<br>IFSC: SBIN0021138",
};
const bankFor = (workType: unknown) => (isFeeWork(workType) ? BANK.ashwin : BANK.enterprises);

/** UPI payee for each issuer: NPCI's account@IFSC address, so the QR pays straight into the account printed beside it. */
const UPI = {
  enterprises: { pa: "013002100000673@CRUB0000014.ifsc.npci.upi", pn: "ASHWIN ENTERPRISES" },
  arnav: { pa: "50200061793113@HDFC0009426.ifsc.npci.upi", pn: "ARNAV GLASS SERVICES" },
  ashwin: { pa: "30705278225@SBIN0021138.ifsc.npci.upi", pn: "Vikas Karbhrai Thokal" },
};
const upiFor = (workType: unknown) => (isFeeWork(workType) ? UPI.ashwin : UPI.enterprises);

/** Scan-to-pay QR image URL for the amount still due on a document; "" when nothing is due. */
function balanceQr(payee: { pa: string; pn: string }, balance: number, note: string) {
  if (!(balance > 0)) return "";
  const upi = `upi://pay?pa=${payee.pa}&pn=${encodeURIComponent(payee.pn)}&am=${balance.toFixed(2)}&cu=INR&tn=${encodeURIComponent(note)}`;
  return qrImage(upi);
}

/**
 * QR for invoices and bills: always there. While money is due it carries the balance; once nothing is due it opens the
 * same account and the payer types the amount.
 */
function invoiceQr(payee: { pa: string; pn: string }, balance: number, note: string) {
  if (balance > 0) return balanceQr(payee, balance, note);
  return qrImage(`upi://pay?pa=${payee.pa}&pn=${encodeURIComponent(payee.pn)}&cu=INR&tn=${encodeURIComponent(note)}`);
}
const qrImage = (upi: string) => "https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=4&data=" + encodeURIComponent(upi);

/** Bank details with the balance QR beside them: under the amount in words on estimates, next to the party on fee-only detail sheets. */
function payBlock(workType: unknown, balance: number, note: string) {
  const qr = balanceQr(upiFor(workType), balance, note);
  return `<div class="paybox">${qr ? `<div class="qrw"><img src="${qr}" alt="UPI payment QR"><div>Scan to pay<br><b>${money(balance)}</b></div></div>` : ""}<div><b>Bank Details:</b><br>${bankFor(workType).replace(/,<br>/g, ", ")}</div></div>`;
}
const PAY_CSS = `.paybox{display:flex;gap:8px;align-items:center;flex:0 0 auto;max-width:310px;padding:5px 7px;border:1px solid #999;font-size:8.5px;line-height:1.4;color:#222}.paybox .qrw{text-align:center;flex:none;font-size:.85em;line-height:1.25}.paybox .qrw img{display:block;width:72px;height:72px;object-fit:contain;margin:0 auto 2px}`;

/** A4 height minus the 12.7 mm margins; the letterhead repeated on every page (`.phc`) is taken off too. */
const PIN_PAGE = { content: ".page", spacer: ".spacer", usableMm: 297 - 25.4, repeat: ".items thead", header: ".phc", footer: { selector: ".pfoot", mm: 14 }, widthMm: 210 };

const FRAME_CSS = `.frame{width:100%;border-collapse:collapse;border:0;font-size:var(--fs)}.frame>thead>tr>td,.frame>tfoot>tr>td{height:12.7mm;padding:0;border:0}.frame>tbody>tr>td{padding:0 12.7mm;border:0;vertical-align:top}`;

/**
 * Every document is laid out inside a one-cell "frame" table. The browser prints a table's <thead> at the top of
 * EVERY page, so the letterhead goes there: page 2, 3 … start with the same header as page 1 instead of a bare
 * table cut off mid-way. The cell's top padding is the 12.7 mm page margin; `.phc` is the header itself (measured
 * by fitPages and the PDF export).
 */
const PAGE_HEAD_CSS = `.frame>thead>tr>td.ph{height:auto;padding:12.7mm 12.7mm 0;vertical-align:top}.frame .phc{padding-bottom:3mm}tfoot.close{display:table-footer-group}tfoot.close td{height:0!important;padding:0!important;border:0!important;border-top:1px solid #777!important;background:none!important}`;
function frameStart(header = "") {
  return `<table class="frame"><thead><tr>${header ? `<td class="ph"><div class="phc">${header}</div></td>` : "<td></td>"}</tr></thead><tbody><tr><td>`;
}
const FRAME_END = `</td></tr></tbody><tfoot><tr><td></td></tr></tfoot></table>`;

/**
 * No. / Date block: one line per field, each value right after its label, every line flush with the right margin
 * so it lines up under the document title and the table's right edge (a short value never leaves a gap).
 */
function metaBlock(pairs: [string, string][]) {
  return `<div class="qmeta">${pairs.map(([k, v]) => `<div><b>${k}</b><span>${v}</span></div>`).join("")}</div>`;
}
const META_CSS = `.qmeta{display:flex;flex-direction:column;align-items:flex-end;row-gap:1.2mm;line-height:1.35;white-space:nowrap}.qmeta>div{text-align:right}.qmeta b{display:inline!important;min-width:0!important;margin-right:1.5mm}`;

/**
 * The plain "Simple" letterhead (the Detail Sheet look): logo on the left and a rule underneath. The document
 * title with No. / Date sits on the page beside the party block (`docHead`), and the issuer's address, phone,
 * e-mail and GSTIN go in the page footer.
 */
function simpleHeader(logo: string) {
  return `<div class="sh"><div class="sl">${logo}</div></div>`;
}
/** Document title with No. / Date under it, placed on the right, level with the party name and address. */
function docHead(title: string, meta: [string, string][]) {
  return `<div class="dh"><h2>${esc(title)}</h2>${metaBlock(meta)}</div>`;
}
const SIMPLE_HEAD_CSS = `.sh{display:flex;justify-content:space-between;align-items:flex-end;gap:10mm;padding-bottom:3mm}.sh .sl img{display:block;width:150px;height:auto;max-height:68px;object-fit:contain;margin:0}.sh .sl img.sq{width:auto;height:76px;max-height:76px}
.dh{flex:none;text-align:right}.dh h2{margin:0 0 2mm;font-size:18px;line-height:1.1;font-weight:bold;letter-spacing:.6px;color:#000;text-decoration:none;text-align:right}.dh .qmeta{font-size:10px}
.qrow{display:flex;justify-content:space-between;align-items:flex-start;gap:10mm;margin:1mm 0 5mm}.qrow>.to,.qrow>.cl{margin:0;flex:1;min-width:0}`;

/** Height the company footer takes at the bottom of every page (block + gap above it). */
const FOOT_MM = 14;
const FOOT_FIT = { selector: ".pfoot", mm: FOOT_MM };
/** The issuer's name, address, phone, e-mail and (when it has one) GSTIN, printed at the bottom of every page. */
function pageFooter(co: Company) {
  return `<div class="pfoot">${esc(co.shop)}, ${esc(co.address)}<br>Phone: ${esc(co.phone)} · Email: ${esc(co.email)}${co.gstin ? ` · GSTIN: ${esc(co.gstin)}` : ""}</div>`;
}
/** Fixed elements print on every page; the frame's <tfoot> keeps the page content clear of it. */
const FOOT_CSS = `.pfoot{position:fixed;left:12.7mm;right:12.7mm;bottom:12.7mm;height:${FOOT_MM - 3}mm;border-top:1px solid #999;padding-top:1.5mm;text-align:center;font-size:8.5px;line-height:1.45;color:#333;background:#fff}.pfoot b{color:#000}.frame>tfoot>tr>td{height:${12.7 + FOOT_MM}mm!important}`;
/** Frame end plus the company footer. */
function frameEnd(co: Company) {
  return FRAME_END + pageFooter(co);
}

/**
 * Last part of every items table: an empty <tfoot> row with a top border. Browsers repeat a table's <tfoot> at
 * the bottom of each page the table runs across, so the table is closed with a line where a page ends (and the
 * repeated <thead> opens it again on the next page).
 */
const closeRow = (cols: number) => `<tfoot class="close"><tr><td colspan="${cols}"></td></tr></tfoot>`;

/** Terms & Conditions block: one bullet per non-empty line of `terms` (the default text when none is given). */
function quoteTerms(terms?: string | null) {
  // An older payment-schedule line ("Payment: 50% advance payment, …") prints in the current wording.
  const items = String(terms ?? "")
    .split(/\r?\n/)
    .map((t) => t.replace(/^\s*[•\-*]\s*/, "").trim())
    .filter(Boolean)
    .map((t) => (/^payment\s*:/i.test(t) ? QUOTE_PAYMENT_TERM : t));
  const list = items.length ? items : DEFAULT_QUOTE_TERMS.split("\n");
  return `<h3 class="terms-heading">Terms & Conditions</h3><div class="terms">${list.map((t) => `<div>• ${esc(t)}</div>`).join("")}</div>`;
}

// ------------------------------------------------------------ Quotation / Estimate

/**
 * Last row of an items table: one empty row with the column lines, stretched by `fitPages` so the table runs
 * down to the totals / footer instead of leaving blank paper under it.
 */
function fillerRow(cols: number) {
  return `<tr class="fill"><td class="spacer"></td>${"<td></td>".repeat(cols - 1)}</tr>`;
}

/** A cell value that says nothing: empty, "N/A", "NA", "-" … */
const blank = (v: unknown) => /^\s*(n\/?a|-+|—|none)?\s*$/i.test(String(v ?? ""));

/** A row's picture from the Measurement Book; "" when it has none. */
function designCell(design: string | null | undefined, lengthIn: number, heightIn: number, maxW = 76, maxH = 58) {
  const img = designImage(design, lengthIn, heightIn, maxW, maxH);
  return img ? `<img src="${img.src}" width="${img.width}" height="${img.height}" style="display:block;margin:1px auto">` : "";
}
const lineDesign = (l: EstimateLine) => designCell(l.site?.design, l.lengthIn, l.heightIn);

/** Where an item goes at the site: its Specify, else the Measurement Book place, else (older items) its note. */
function specifyOf(l: EstimateLine) {
  const place = String(l.specify ?? "").trim() || String(l.site?.specify ?? "").trim();
  const note = String(l.note ?? "").trim();
  if (!place) return note;
  return note && note.toLowerCase() !== place.toLowerCase() ? `${place}, ${note}` : place;
}

/**
 * The measured items table (estimate / detail sheet). Optional columns (Specify, Material, Glass Type, Shade,
 * Floor, sizes) are dropped when every line leaves them blank or "N/A", so the space goes to the columns that
 * carry information. The Total row adds up Qty, the billed quantity per unit (never added across units) and
 * Amount, for whichever of those columns are printed.
 */
function measuredTable(
  lines: EstimateLine[],
  size: { head: string; cell: (l: EstimateLine) => string; raw: (l: EstimateLine) => string },
  opts: {
    /** Columns never printed on this document, by heading. */
    omit?: string[];
    /** Print each item's note under its Product / Type. */
    notes?: boolean;
    /** Add a Specify column (where the item goes) after Product / Type. */
    specify?: boolean;
    /** Add a Size (ft) column after the size column. */
    feet?: boolean;
  } = {}
) {
  type Col = { head: string; cls?: string; cell: (l: EstimateLine, i: number) => string; optional?: (l: EstimateLine) => unknown };
  const omit = opts.omit ?? [];
  const all: Col[] = [
    { head: "Sr.", cls: "c", cell: (_l, i) => String(i + 1) },
    { head: "Product / Type", cls: "d", cell: (l) => (opts.notes === false ? esc(l.productType || "") : describe(l)) },
    // Not last: the totals under the table line up with the last column, Amount.
    { head: "Image", cls: "c", cell: lineDesign, optional: lineDesign },
    ...(opts.specify ? [{ head: "Specify", cls: "d", cell: (l: EstimateLine) => esc(specifyOf(l)), optional: (l: EstimateLine) => specifyOf(l) }] : []),
    { head: "Material", cell: (l) => esc(l.materialType || ""), optional: (l) => l.materialType },
    { head: "Glass Type", cell: (l) => esc(l.glassType || ""), optional: (l) => l.glassType },
    { head: "Shade", cell: (l) => esc(l.shadeType || ""), optional: (l) => l.shadeType },
    { head: "Floor", cell: (l) => esc(l.floorType || ""), optional: (l) => l.floorType },
    { head: size.head, cls: "c", cell: (l) => size.cell(l), optional: (l) => size.raw(l) },
    ...(opts.feet ? [{ head: "Size (ft)", cls: "c", cell: (l: EstimateLine) => esc(sizeInFeet(l)), optional: (l: EstimateLine) => sizeInFeet(l) }] : []),
    { head: "Qty", cls: "c", cell: (l) => (l.lumpSum ? "" : String(l.qty || "")), optional: (l) => (l.lumpSum ? "" : l.qty || "") },
    { head: "Billed Qty", cls: "r", cell: (l) => (Number(l.sqft) ? esc(measureText(l)) : ""), optional: (l) => (l.lumpSum ? "" : Number(l.sqft) || "") },
    { head: "Rate (₹)", cls: "num", cell: (l) => (Number(l.rate) ? money(l.rate) : ""), optional: (l) => Number(l.rate) || "" },
    { head: "Amount (₹)", cls: "num", cell: (l) => money(l.amount) },
  ];
  const cols = all.filter((c) => !omit.includes(c.head) && (!c.optional || lines.some((l) => !blank(c.optional!(l)))));
  const td = (c: Col, v: string) => `<td${c.cls ? ` class="${c.cls}"` : ""}>${v}</td>`;
  const head = cols.map((c) => `<th${c.cls ? ` class="${c.cls}"` : ""}>${c.head}</th>`).join("");
  const rows = lines.map((l, i) => `<tr>${cols.map((c) => td(c, c.cell(l, i))).join("")}</tr>`).join("");

  const measured = lines.filter((l) => !l.lumpSum);
  const qty = measured.reduce((s, l) => s + (Number(l.qty) || 0), 0);
  const byUnit = new Map<string, EstimateLine>();
  for (const l of measured) {
    const k = unitKind(l.unit);
    const prev = byUnit.get(k);
    byUnit.set(k, prev ? { ...prev, sqft: (Number(prev.sqft) || 0) + (Number(l.sqft) || 0) } : { ...l, sqft: Number(l.sqft) || 0 });
  }
  const billed = [...byUnit.values()].map((l) => esc(measureText({ ...l, sqft: Math.round(Number(l.sqft) * 100) / 100 }))).join("<br>");
  const amount = lines.reduce((s, l) => s + Number(l.amount || 0), 0);
  // The Total label runs up to the first column that is added up.
  const summed = cols.findIndex((c) => ["Qty", "Billed Qty", "Amount (₹)"].includes(c.head));
  const qtyAt = summed < 0 ? cols.length : summed;
  const totalCell = (c: Col) =>
    c.head === "Qty"
      ? `<td class="c"><b>${Math.round(qty * 100) / 100}</b></td>`
      : c.head === "Billed Qty"
      ? `<td class="r"><b>${billed}</b></td>`
      : c.head === "Amount (₹)"
      ? `<td class="num"><b>${money(amount)}</b></td>`
      : "<td></td>";
  const total = summed < 0 ? "" : `<tr class="tot"><td colspan="${qtyAt}" class="r"><b>Total</b></td>${cols.slice(qtyAt).map(totalCell).join("")}</tr>`;
  return `<table class="it items fit"><thead><tr>${head}</tr></thead><tbody>${rows}${fillerRow(cols.length)}${total}</tbody>${closeRow(cols.length)}</table>`;
}

/** Charges table (Subtotal → Discount → Transport → Hamali → Taxable → GST → Total) for estimates and detail sheets. */
function chargesTable(d: PrintDoc) {
  const subtotal = Number(d.subtotal) || 0;
  const discount = Number(d.discount) || 0;
  const after = Number(d.afterDiscount ?? subtotal - discount);
  const transport = Number(d.transport) || 0;
  const hamali = Number(d.hamali) || 0;
  const taxable = Number(d.taxable ?? after + transport + hamali);
  const tax = Number(d.tax) || 0;
  const total = Number(d.total) || taxable + tax;
  // The advance shown can never exceed the document total (extra payments belong to other work / later bills).
  const adv = Math.min(Math.max(0, Number(d.received) || 0), total);
  const off = paidOff(d, total, adv);
  const row = (a: string, b: string, cls = "") => `<tr${cls ? ` class="${cls}"` : ""}><td>${a}</td><td class="num">${b}</td></tr>`;
  const balance = Math.max(0, Math.round((total - adv - off) * 100) / 100);
  return {
    total,
    balance,
    html:
      `<table class="charges"><tbody>` +
      row("Subtotal", money(subtotal)) +
      (discount ? row("Discount (−)", "− " + money(discount)) + row("After Discount", money(after)) : "") +
      (transport ? row("Transport", money(transport)) : "") +
      (hamali ? row("Hamali", money(hamali)) : "") +
      // A row that would only say ₹0 is left out; without GST there is no taxable value to show either.
      (tax ? row("Taxable", money(taxable)) + row(`GST @ ${(Number(d.gstRate) || 0).toFixed(1)}%`, money(tax)) : "") +
      row("Total", money(total), "grand") +
      (adv ? row("Advance", money(adv)) : "") +
      (off ? row("Discount on payment", "− " + money(off)) : "") +
      (balance ? row("Balance", money(balance), "grand") : "") +
      `</tbody></table>`,
  };
}

/** Longest address printed on a single line; it still clears the document title on the right. */
const ADDRESS_LINE = 72;

/**
 * The whole address on one line when it fits. A longer one puts the last comma-separated part on its own line:
 * "Shahapur Banjar (Wadachi Wadi), Tq. Gangapur,<br>Dist. Ch. Sambhajinagar".
 */
function addrLines(a: string) {
  const raw = String(a || "").split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
  const parts = raw.map(esc);
  if (parts.length < 2 || raw.join(", ").length <= ADDRESS_LINE) return parts.join(", ");
  return parts.slice(0, -1).join(", ") + ",<br>" + parts[parts.length - 1];
}

/** Party block: name, then mobile / address / site exactly as saved - each only when it was entered. */
function partyBlock(d: PrintDoc, party?: PrintParty, extra: string[] = []) {
  const mobile = String(d.clientMobile || party?.phone || "").trim();
  const address = String(d.clientAddress || party?.address || "").trim();
  const site = String(d.siteName || "").trim();
  return [
    `<b class="pn">${esc(d.client)}</b>`,
    mobile ? `Mobile: ${esc(mobile)}` : "",
    address ? `Address: ${addrLines(address)}` : "",
    site ? `Site: ${esc(site)}` : "",
    ...extra,
  ]
    .filter(Boolean)
    .join("<br>");
}

/** Item tables: fixed column widths, and every value wraps inside its cell instead of spilling past it. */
const ITEMS_CSS = `.it tr.tot td{border-top:1px solid #777;background:#f3f4f7;break-inside:avoid}.it{border:1px solid #777}.it tbody td{border-top:0;border-bottom:0}.it tbody tr.tot td{border-top:1px solid #777;border-bottom:1px solid #777}table{font-size:var(--fs)}.it{width:100%;border-collapse:collapse;table-layout:fixed}.it th,.it td{border:1px solid #777;padding:4px 3px;text-align:center;vertical-align:middle;overflow-wrap:anywhere;line-height:1.3}.it th{background:#f3f4f7;font-weight:bold}.it .r{text-align:center}.it .c{text-align:center}.it .num{text-align:center;white-space:nowrap}.it tr.fill td{padding:0;border-top:0}.it tr{break-inside:avoid}.it tr.fill{break-inside:auto}.it.fit{table-layout:auto}.it.fit th,.it.fit td{white-space:nowrap;overflow-wrap:normal}.it thead{display:table-header-group}@media print{body{print-color-adjust:exact;-webkit-print-color-adjust:exact}}`;

/** Quotation overrides for the Divine look: accent table header, accent headings, accent footer line. */
const DIVINE_QUOTE_CSS = `.dvq .qrow{display:flex;justify-content:space-between;align-items:flex-start;gap:10mm;margin:1mm 0 5mm}.dvq .qrow .to{margin:0;flex:1}.dvq .qmeta{font-size:10px}
.dvq .it{border-collapse:separate;border-spacing:0}.dvq .it th{background:var(--ac);color:#fff;border-color:var(--ac)}
.dvq .it{border:0}.dvq .it td{border:0;border-right:1px solid #888}.dvq .it td:first-child{border-left:1px solid #888}.dvq .it tbody tr:last-child td{border-bottom:1px solid #888}
.dvq .terms-heading{color:var(--ac);border-bottom-color:var(--ac)}.dvq .address{border-top:2px solid var(--ac)}.dvq .thankyou{color:var(--ac2)}.dvq .to{line-height:1.6;font-size:10px}.dvq .to b.pn{color:var(--ac2);font-size:14px;line-height:1.5}
.ise .dvh{height:27mm;margin-bottom:0}.ise .dvb{border-radius:0 0 10mm 0}.ise .dvl{width:30mm;height:13mm;left:3mm;top:3mm}.ise .dvg{left:3mm;bottom:2.5mm;font-size:8.5px;line-height:1.4}.ise .dvo{height:16mm;border-radius:8mm 0 0 8mm;left:26%}.ise .dvt{font-size:20px;bottom:1mm}
.ise .qrow{margin-bottom:5mm}.ise .qmeta{font-size:9.5px}
.ise .charges td,.ise .summary .words{border-color:#888}.ise .charges .grand td{background:var(--ac);color:#fff}.ise .address{margin-top:6px}
.ise .dvg{font-size:9px}.ise .dvo{font-size:9px}`;

/** Height of the quotation's pinned footer (terms, signatures, thank-you), room for a real signature included. */
const QUOTE_FOOT_MM = 77;

export function printQuotationOrEstimate(
  kind: "quotation" | "estimate",
  d: PrintDoc,
  lines: (QuoteLine | EstimateLine)[],
  party: PrintParty
) {
  const quote = kind === "quotation";
  if (!quote) lines = mergeForPrint(lines as EstimateLine[], { ignoreNotes: true, splitBy: (l) => `${specifyOf(l)}|${l.site?.design ?? ""}` });
  // Civil / Interior estimates are fees only: print Sr. | Description | Amount instead of the measured-glass columns.
  const fees = !quote && lines.length > 0 && (lines as EstimateLine[]).every((l) => l.lumpSum);
  const rows = lines
    .map((raw, i) => {
      if (fees) {
        const l = raw as EstimateLine;
        return `<tr><td class="c">${i + 1}</td><td class="d">${describe(l)}</td><td class="num">${money(l.amount)}</td></tr>`;
      }
      if (quote) {
        const l = raw as QuoteLine;
        return `<tr><td class="c">${i + 1}</td><td class="d">${esc(l.name || "")}</td><td class="num">${money(l.rate)}</td><td class="c">${esc(l.unit || "")}</td></tr>`;
      }
      return "";
    })
    .join("");

  const cols = fees ? 3 : 4;
  const colgroup = fees
    ? `<col style="width:8%"><col><col style="width:24%">`
    : `<col style="width:8%"><col><col style="width:18%"><col style="width:14%">`;
  const head = fees
    ? `<th class="c">Sr.</th><th class="d">Description</th><th class="num">Amount (₹)</th>`
    : quote
    ? `<th class="c">Sr. No.</th><th class="d">Description</th><th class="num">Rate (₹)</th><th class="c">Unit</th>`
    : "";
  const fit = !quote && !fees; // measured estimate: columns size to their content, one line each
  const itemsTable = fit
    ? measuredTable(lines as EstimateLine[], { head: "Size (ft)", cell: (l) => esc(sizeInFeet(l)), raw: (l) => sizeInFeet(l) }, { omit: ["Material", "Glass Type", "Shade"], notes: false, specify: true })
    : `<table class="it items"><colgroup>${colgroup}</colgroup><thead><tr>${head}</tr></thead><tbody>${rows}${fillerRow(cols)}</tbody>${closeRow(cols)}</table>`;

  const charges = quote ? null : chargesTable(d);
  const sign = `<div class="forco"><b>For</b> ${brandLogo(d.workType, "forlogo")}<div class="signgap"></div>Authorised Signatory</div>`;
  const summary = charges
    ? `<div class="summary"><div class="words"><div><b>In Words:</b><br>${esc(amountInWords(charges.total))}</div>${payBlock(d.workType, charges.balance, "Estimate " + d.no)}</div>${charges.html}</div><div class="signpush"></div><div class="esign"><div class="receiver">Client’s Signature</div>${sign}</div>`
    : "";
  const footer = "";
  const estimateBottom = quote
    ? ""
    : `<div class="tail">${summary}${footer}</div>`;
  const toExtra = !quote && d.workType ? [`Work: ${esc(d.workType)}`] : [];

  const title = docTitle(d.client, (quote ? "Q-" : "E-") + d.no);
  // Same look as the Tax Invoice (Settings → Print): Divine coloured header, or the classic boxed letterhead.
  const layout = getPrintTheme().invoiceLayout;
  const divine = layout === "divine";
  const simple = layout === "simple";
  const co = companyFor(d.workType);
  const docName = quote ? "QUOTATION" : "ESTIMATE";
  const classicHead = `<table class="hd2"><tr><td class="lg">${brandLogo(d.workType, "hlogo")}</td><td class="co"><div class="fn">${esc(co.name)}</div>${esc(co.shop)}, ${esc(co.address)}<br>Phone: ${esc(co.phone)} · Email: ${esc(co.email)}<br><b>GSTIN: ${GSTIN}</b></td><td class="mt"><div class="dtitle">${docName}</div><b>${quote ? "Quotation" : "Estimate"} No.:</b> ${esc(d.no)}<br><b>Date:</b> ${esc(fmtDate(d.date))}</td></tr></table>`;
  const html = `<html><head><title>${esc(title)}</title><style>@page{size:A4 portrait;margin:0}${divine ? divineHeaderCss() : ""}${FRAME_CSS}${PAGE_HEAD_CSS}${META_CSS}${ITEMS_CSS}*{box-sizing:border-box}:root{--fs:10px;--ink:#333;--c-title:#000;--c-client:#1B2A6B;--c-co:#000}body{font:var(--fs) ${FONT};color:var(--ink);margin:0}
.page{min-height:264mm;display:flex;flex-direction:column}.isq .page{min-height:0}.ise .page{min-height:264mm}.ise .top{margin:0 0 6px}
.hd2{width:100%;border-collapse:collapse;margin-bottom:6px}.hd2 td{border:1px solid #555;padding:4px 8px;vertical-align:middle}.hd2 .lg{width:20%;text-align:center}.hd2 .co{line-height:1.45}.hd2 .co .fn{font-size:1.3em;font-weight:bold;color:var(--c-title)}.hd2 .mt{width:24%;line-height:1.7;white-space:nowrap}.dtitle{font-weight:bold;font-size:1.6em;letter-spacing:.5px;text-decoration:underline;margin-bottom:2px;color:var(--c-title)}.hlogo{width:120px;height:auto;max-height:60px;object-fit:contain}.hlogo.sq{width:auto;height:66px;max-height:66px}
.ise .to{line-height:1.45}.ise .signgap{height:44px}.isq .signgap{height:56px}
${PAY_CSS}.ise .logo{margin-top:0}.ise .logo.sq{margin-top:0}.ise .to{margin:0 0 8px}
.top{display:flex;justify-content:space-between;align-items:flex-start;margin:3mm 0 12px}.logo{width:140px;height:auto;object-fit:contain;margin-top:5mm}.logo.sq{width:auto;height:96px;margin-top:2mm}
.meta{text-align:right;line-height:1.7}.isq .meta h2{font-size:16px}.isq .meta b{min-width:30px}.meta b{display:inline-block;min-width:66px;text-align:left}.meta h2{font-size:21px;margin:0 0 5px;text-decoration:underline;color:var(--c-title)}
.to{line-height:1.6;margin:2mm 0 5mm;color:var(--c-client)}.to{font-size:10px}.to b.pn{font-size:14px;line-height:1.5}.intro{line-height:1.45;margin:0 0 10px}
.tail{margin-top:auto;break-inside:avoid}.summary{display:flex;gap:10px;align-items:stretch}.summary .words{flex:1;border:1px solid #777;border-top:0;padding:6px;line-height:1.5}
.charges{width:300px;border-collapse:collapse;flex:0 0 300px}.ise .charges{width:340px;flex-basis:340px}.charges td{border:1px solid #777;border-top:0;padding:4px 6px;vertical-align:middle}.charges .num{text-align:center;white-space:nowrap}.charges .grand td{font-weight:bold;font-size:10px;background:#f3f4f7}
.summary .words{display:flex;flex-direction:column}.esign{display:flex;justify-content:space-between;align-items:flex-end;gap:10px;padding:10px 6px 0}.ise .paybox{padding:4px 0 0;border:0;max-width:none}.receiver{white-space:nowrap}.ise .receiver{min-width:130px;border-top:1px solid #777;padding-top:2px;text-align:center;line-height:13px}.ise .qrow{display:flex;justify-content:space-between;align-items:flex-start;gap:5mm;margin:1mm 0 4mm}.ise .qrow>.to{flex:1;min-width:0;margin:0}
.forco{text-align:right;line-height:13px}.forco b{color:var(--c-co)}.forlogo{height:28px;width:auto;vertical-align:middle;margin-left:3px}.forlogo.sq{height:40px}.signgap{height:40px}
.address{text-align:center;border-top:1px solid #777;padding-top:5px;margin-top:8px;line-height:1.4}
.bottom{display:flex;flex-direction:column}.isq .frame>tfoot>tr>td{height:${QUOTE_FOOT_MM}mm}.isq .bottom{position:fixed;left:12.7mm;right:12.7mm;bottom:12.7mm;background:#fff}
.quoteFooterTerms{position:relative}.quoteFooterTerms .forco{position:absolute;right:0;top:0}.terms-heading{display:inline-block;padding-bottom:2px;border-bottom:1px solid #888;margin:0 0 5px;font-size:13px}.terms{font-size:10px;line-height:1.35}
.quoteSignatures{margin-top:6px;min-height:62px;display:flex;align-items:flex-end}.thankyou{text-align:center;margin:6px 0 7px;font-weight:600}
${divine ? DIVINE_QUOTE_CSS : ""}${simple ? `${SIMPLE_HEAD_CSS}${FOOT_CSS}.isq .bottom{bottom:${12.7 + FOOT_MM}mm}.isq .frame>tfoot>tr>td{height:${QUOTE_FOOT_MM + FOOT_MM}mm!important}` : ""}@media print{.tail,.bottom,.summary{break-inside:avoid}}</style></head><body class="${quote ? "isq" : "ise"}${divine ? " dvq" : ""}">${frameStart(
    divine
      ? divineHeaderHtml(co, d.workType, quote ? "Quotation" : "Estimate")
      : simple
      ? simpleHeader(brandLogo(d.workType, "lg"))
      : classicHead
  )}<div class="page">${
    divine
      ? `<div class="qrow"><div class="to">To,<br>${partyBlock(d, party, toExtra)}</div>${metaBlock([[`${quote ? "Quotation" : "Estimate"} No.:`, esc(d.no)], ["Date:", esc(fmtDate(d.date))]])}</div>`
      : simple
      ? `<div class="qrow"><div class="to">To,<br>${partyBlock(d, party, toExtra)}</div>${docHead(docName, [[`${quote ? "Quotation" : "Estimate"} No.:`, esc(d.no)], ["Date:", esc(fmtDate(d.date))]])}</div>`
      : `<div class="qrow"><div class="to">To,<br>${partyBlock(d, party, toExtra)}</div></div>`
  }${quote ? `<p class="intro">With reference to your requirement, we are pleased to submit our quotation for the proposed work at the above-mentioned site. This quotation includes supply and installation with all necessary materials as per the agreed terms.</p>` : ""}${itemsTable}${estimateBottom}</div>${FRAME_END}${quote ? `<div class="bottom"><div class="quoteFooterTerms">${quoteTerms(d.terms)}${sign}</div><div class="quoteSignatures"><div class="receiver">Receiver’s Signature: __________________________</div></div><div class="thankyou">Thank you for your business. We look forward to working with you.</div>${footer}</div>` : ""}${simple ? pageFooter(co) : ""}</body></html>`;
  // Quotation: its fixed footer is measured (pin) and reserved on every page; estimate: the footer is part of the page flow.
  printHtmlInFrame(html, {
    title,
    widthMm: 210,
    fit: { content: ".page", spacer: ".spacer", usableMm: quote ? 297 - 12.7 : 297 - 25.4, pin: quote ? ".isq .bottom" : undefined, repeat: ".items thead", header: ".phc", footer: FOOT_FIT, widthMm: 210, shrink: quote ? undefined : ".it.fit" },
  });
}

// ------------------------------------------------------------ Detail sheet
export function printDetailSheet(d: PrintDoc, saved: EstimateLine[]) {
  // Detail sheet: every saved line is its own row with its own exact size and quantity (nothing merged).
  const lines = saved;
  const fees = lines.length > 0 && lines.every((l) => l.lumpSum);
  const sizeCell = (l: EstimateLine) => `<span class="sz">${esc(sizeAsWritten(l))}</span>`;
  const rows = lines
    .map((l, i) => {
      return `<tr><td class="c">${i + 1}</td><td class="d">${describe(l)}</td><td class="num">${money(l.amount)}</td></tr>`;
    })
    .join("");
  const charges = chargesTable(d);
  const table = fees
    ? `<table class="it items"><colgroup><col style="width:6%"><col><col style="width:20%"></colgroup><thead><tr><th class="c">Sr.</th><th class="d">Description</th><th class="num">Amount (₹)</th></tr></thead><tbody>${rows}${fillerRow(3)}</tbody>${closeRow(3)}</table>`
    : measuredTable(lines, { head: "Size (inches)", cell: sizeCell, raw: (l) => sizeAsWritten(l) }, { omit: ["Rate (₹)", "Amount (₹)"], notes: false, specify: true, feet: true });
  // A measured Detail Sheet is for the work itself: no money totals, bank details or QR. Fee-only sheets keep them.
  const tail = fees
    ? `<div class="tail"><div class="summary"><div class="words"><b>In Words:</b><br>${esc(amountInWords(charges.total))}</div>${charges.html}</div></div>`
    : "";

  const title = docTitle(d.client, "D-" + d.no);
  // Divine layout is for the Tax Invoice only for now. To bring it back here, restore the next line and delete the one after it.
  // const divine = getPrintTheme().invoiceLayout === "divine";
  const divine = false;
  const html = `<html><head><title>${esc(title)}</title><style>@page{size:A4 portrait;margin:0}${divine ? divineHeaderCss() : ""}${FRAME_CSS}${PAGE_HEAD_CSS}${META_CSS}${ITEMS_CSS}*{box-sizing:border-box}:root{--fs:9px;--ink:#333;--c-title:#000;--c-client:#1B2A6B}body{font:var(--fs) ${FONT};color:var(--ink);margin:0}
.frame>thead>tr>td{height:8mm}.frame>thead>tr>td.ph{padding-top:8mm}.frame>tfoot>tr>td{height:11mm}.page{min-height:270mm;display:flex;flex-direction:column}
h2{font-size:18px;margin:0 0 2mm;color:var(--c-title);text-align:right}.cl{line-height:1.6;color:var(--c-client);margin:1mm 0 5mm}.cl{font-size:10px}.cl b.pn{font-size:14px;line-height:1.5}.head{display:flex;justify-content:space-between;align-items:flex-end;gap:10mm;padding-bottom:3mm;border-bottom:1px solid #999}.logo{width:150px;height:auto;object-fit:contain;display:block}.logo.sq{width:auto;height:80px}.qmeta{font-size:10px}
.sz{display:block;white-space:nowrap;margin:0 -3px;padding:2px 3px}.sz+.sz{border-top:1px solid #999}.sz i{font-style:normal;color:#666}
.tail{margin-top:auto;break-inside:avoid}.summary{display:flex;gap:10px}.summary .words{flex:1;border:1px solid #777;border-top:0;padding:6px;line-height:1.5}
.charges{width:320px;border-collapse:collapse;flex:0 0 320px}.charges td{border:1px solid #777;border-top:0;padding:4px 6px;vertical-align:middle}.charges .num{text-align:center;white-space:nowrap}.charges .grand td{font-weight:bold;font-size:10px;background:#f3f4f7}
.address{text-align:center;border-top:1px solid #aaa;padding-top:5px;margin-top:8px;line-height:1.4}${PAY_CSS}${SIMPLE_HEAD_CSS}${FOOT_CSS}${divine ? DIVINE_QUOTE_CSS : ""}</style></head><body class="${divine ? "ise dvq" : ""}">${frameStart(
    divine
      ? divineHeaderHtml(companyFor(d.workType), d.workType, "Detail Sheet")
      : simpleHeader(brandLogo(d.workType, "lg"))
  )}<div class="page">${
    divine
      ? `<div class="qrow"><div class="to">To,<br>${partyBlock(d, undefined, d.workType ? [`Work Type: ${esc(d.workType)}`] : [])}</div>${metaBlock([["No.:", esc(d.no)], ["Date:", esc(fmtDate(d.date))]])}</div>`
      : `<div class="qrow"><div class="cl">${partyBlock(d, undefined, d.workType ? [`Work Type: ${esc(d.workType)}`] : [])}</div>${fees ? payBlock(d.workType, charges.balance, "Detail Sheet " + d.no) : ""}${docHead("DETAIL SHEET", [["No.:", esc(d.no)], ["Date:", esc(fmtDate(d.date))]])}</div>`
  }${table}${tail}</div>${frameEnd(companyFor(d.workType))}</body></html>`;
  printHtmlInFrame(html, {
    title,
    widthMm: 210,
    fit: { content: ".page", spacer: ".spacer", usableMm: 297 - 8 - 12.7, repeat: ".items thead", header: ".phc", footer: FOOT_FIT, widthMm: 210, shrink: ".it.fit" },
  });
}

// ------------------------------------------------------------ GST tax invoice
/** Half the GST rate, for the CGST / SGST headings: 18 → "9", 5 → "2.5". */
const hsnHalf = (rate: number) => String(Math.round((Number(rate) || 0) * 50) / 100);
type DivineCtx = {
  d: PrintDoc;
  co: { shop: string; address: string; phone: string; email: string };
  fees: boolean;
  billTo: string;
  itemsHead: string;
  rowsHtml: string;
  filler: string;
  itemsTotal: string;
  hsnRows: string;
  taxable: number;
  half: number;
  tax: number;
  rate: number;
  total: number;
  roundOff: number;
  received: number;
  off: number;
  balance: number;
  qr: string;
};

/** Colour variables + header styles shared by every "Divine" document (Tax Invoice, Quotation). */
function divineHeaderCss() {
  const { accent, accent2 } = getPrintTheme();
  return `:root{--ac:${accent};--ac2:${accent2}}
.dvh{position:relative;height:36mm;margin-bottom:1mm}
.dvb{position:absolute;left:0;top:0;width:54%;height:100%;background:var(--ac2);border-radius:0 0 14mm 0}
.dvl{position:absolute;left:3.5mm;top:3mm;width:42mm;height:20mm;display:flex;align-items:center;justify-content:center}.dvl img{max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain;margin:0}
.dvg{position:absolute;left:3.5mm;bottom:3.5mm;color:#fff;font-size:9px;line-height:1.55;font-weight:bold}
.dvo{position:absolute;left:30%;right:0;top:0;height:21mm;background:var(--ac);border-radius:11mm 0 0 11mm;color:#fff;display:flex;align-items:center;gap:3.5mm;padding:0 5mm 0 9mm;font-size:8.5px;line-height:1.35;font-weight:bold}
.dvo .i{display:inline-block;width:10px;height:10px;vertical-align:-1.5px;margin-right:1px}.dvo .i svg{display:block;width:100%;height:100%}.dvo .sep{width:1px;align-self:stretch;margin:5mm 0;background:rgba(255,255,255,.65)}.dvo .ad{flex:1;min-width:0}
.dvt{position:absolute;right:0;bottom:2mm;font-size:23px;font-weight:300;letter-spacing:.3px;color:#111}`;
}

function divineHeaderHtml(
  co: { shop: string; address: string; phone: string; email: string },
  workType: unknown,
  title: string,
  o: { logoHtml?: string; gstin?: boolean; brand?: Brand } = {}
) {
  const gstin = o.gstin !== false;
  return `<div class="dvh"><div class="dvb"></div><div class="dvl">${o.logoHtml ?? brandLogo(workType, "lg", o.brand)}</div><div class="dvg">${gstin ? `<b>GSTIN:</b> ${GSTIN}<br>` : ""}<b>State:</b> 27-Maharashtra</div>
<div class="dvo"><span><span class="i"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg></span> ${esc(co.phone)}</span><span class="sep"></span><span><span class="i"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg></span> ${esc(co.email)}</span><span class="sep"></span><span class="ad"><span class="i"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg></span> ${esc(co.shop)}, ${esc(co.address)}</span></div>
<div class="dvt">${esc(title)}</div></div>`;
}

/**
 * "Divine" Tax Invoice: coloured header (logo panel + contact bar), accent table header, Pay To / words / terms
 * on the left and a boxed totals block on the right. Colours come from Settings → Print.
 */
function divineInvoiceHtml(c: DivineCtx) {
  const { d, co } = c;
  const tg = getPrintTheme().invoice;
  const row = (a: string, b: string, cls = "") => `<tr${cls ? ` class="${cls}"` : ""}><td>${a}</td><td>${b}</td></tr>`;
  const totals =
    row("Sub Total", money(d.subtotal)) +
    (Number(d.discount || 0) ? row("Discount", "− " + money(d.discount)) : "") +
    (Number(d.hamali || 0) ? row("Hamali", money(d.hamali)) : "") +
    (Number(d.transport || 0) ? row("Transport", money(d.transport)) : "") +
    (c.tax ? row("Taxable", money(c.taxable)) + row(`GST @ ${c.rate.toFixed(1)}%`, money(c.tax)) : "") +
    (c.roundOff ? row("Round off", money(c.roundOff)) : "") +
    row("Total", money(c.total), "grand") +
    (c.received ? row("Advance", money(c.received)) : "") +
    (c.off ? row("Discount on payment", "− " + money(c.off)) : "") +
    (c.balance ? row("Balance", money(c.balance), "bal") : "");
  const css = `@page{size:A4 portrait;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0}:root{--fs:10px}
body{font:var(--fs) ${FONT};color:#222;print-color-adjust:exact;-webkit-print-color-adjust:exact}
${FRAME_CSS}${PAGE_HEAD_CSS}
.page{display:flex;flex-direction:column;min-height:260mm;width:100%}.spacer{flex:1 1 auto;min-height:0}
${divineHeaderCss()}
${META_CSS}
.info{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:8mm;margin:1mm 0 5mm}.info h4{margin:0 0 1.5mm;font-size:12px;font-weight:400;color:var(--ac)}.info .bt{line-height:1.5;font-size:9.5px}.info .qmeta{font-size:9.5px}
.items{width:100%;border-collapse:collapse;table-layout:fixed;font-size:9.5px}
.items th{background:var(--ac);color:#fff;font-size:9px;padding:5px 3px;border:1px solid var(--ac);font-weight:bold}
.items td{border:1px solid #888;border-top:0;padding:4px 3px;text-align:center;vertical-align:middle;overflow-wrap:anywhere;line-height:1.3}.items tbody tr:first-child td{border-top:1px solid #888}
.items tbody td:last-child{font-weight:bold}.items .num{white-space:nowrap}
.items tbody td{border-bottom:0}.items tr.fill td{padding:0;border-top:0;border-bottom:0}.items tr.tot td{background:var(--ac);color:#fff;font-weight:bold;border-color:var(--ac)}
.items thead{display:table-header-group}.items tr{break-inside:avoid}.items tr.fill{break-inside:auto}
.low{display:grid;grid-template-columns:1fr 38%;column-gap:8mm;margin-top:5mm;break-inside:avoid;align-items:stretch}.low>div{display:flex;flex-direction:column}.low>div:last-child .sg,.low>div:first-child .rs{margin-top:auto}
.low h4{margin:0 0 1mm;font-size:12px;font-weight:400;color:var(--ac)}.low .blk{margin-bottom:3.5mm;line-height:1.5;font-size:9px}
.pay{display:flex;gap:3mm;align-items:flex-start}.pay .qrw{flex:none;text-align:center;font-size:8px;line-height:1.25}.pay img{display:block;width:22mm;height:22mm;object-fit:contain;margin:0 auto 1px}.pay div{line-height:1.5}
.tt{width:100%;border-collapse:collapse;table-layout:fixed}.tt td{border:1px solid #666;padding:3.5px 6px;font-size:9.5px}.tt td:last-child{text-align:right;white-space:nowrap;width:50%}
.tt tr.grand td{background:var(--ac);color:#fff;font-weight:bold;border-color:var(--ac)}.tt tr.bal td{font-weight:bold}
.tax{width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 4.5mm}.tax th,.tax td{border:1px solid #666;font-size:8.5px;text-align:center;padding:3px 4px;line-height:1.2;white-space:nowrap}.tax th{background:#f1f3f8}
.sg{margin-top:5mm;text-align:right;font-size:9px;break-inside:avoid}.sg b{font-size:10px}.sg .gap{height:9mm}.sg img{height:8mm;width:auto;vertical-align:middle;margin-left:3px}
.thx{margin-top:5mm;text-align:center;font-weight:bold;font-size:9px;border-top:2px solid var(--ac);padding-top:3px;color:var(--ac2)}
.rs{margin-top:4mm}.rs span{display:block;width:60%;border-top:1px solid #777;padding-top:2px;font-size:8.5px}`;
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(docTitle(d.client, d.no))}</title><style>${css}</style></head><body>${frameStart(divineHeaderHtml(co, d.workType, "Tax Invoice", { brand: "enterprises" }))}<div class="page">
<div class="info"><div><h4>Bill To:</h4><div class="bt">${c.billTo}</div></div>
${metaBlock([["No.:", esc(d.no)], ["Date:", esc(fmtDate(d.date))], ["Place of Supply:", "27-Maharashtra"]])}</div>
<table class="items"><thead>${c.itemsHead}</thead><tbody>${c.rowsHtml}${c.filler}${c.itemsTotal}</tbody>${closeRow(c.fees ? 4 : 8)}</table>
<div class="low"><div>
${tg.hsn ? `<table class="tax"><tr><th>HSN</th><th>Taxable (₹)</th><th>CGST @ ${hsnHalf(c.rate)}% (₹)</th><th>SGST @ ${hsnHalf(c.rate)}% (₹)</th><th>Total GST (₹)</th></tr>${c.hsnRows}<tr><th>Total</th><th>${money(c.taxable)}</th><th>${money(c.half)}</th><th>${money(c.tax - c.half)}</th><th>${money(c.tax)}</th></tr></table>` : ""}
${tg.bank || tg.qr ? `<div class="blk"><h4>Pay To:</h4><div class="pay">${tg.qr && c.qr ? `<div class="qrw"><img src="${c.qr}" alt="UPI payment QR"><div>Scan to pay${c.balance > 0 ? `<br><b>${money(c.balance)}</b>` : ""}</div></div>` : ""}${tg.bank ? `<div>Bank: Shri Rajarshi Shahu Co-op Bank Ltd., Beed Bypass Road,<br>Ch. Sambhajinagar<br>Account No.: 013002100000673<br>IFSC: CRUB0000014<br>Account Name: ASHWIN ENTERPRISES</div>` : ""}</div></div>` : ""}
${tg.words ? `<div class="blk"><h4>In Words</h4>${amountInWords(c.total)}</div>` : ""}
${tg.terms ? `<div class="blk"><h4>Terms And Conditions</h4>Please pay within 3 days of the bill date.</div>` : ""}
${tg.signature ? `<div class="rs"><span>Receiver’s Signature</span></div>` : ""}
</div><div><table class="tt">${totals}</table>${tg.signature ? `<div class="sg"><b>For</b>${brandLogo(d.workType, "sglogo", "enterprises")}<div class="gap"></div>Authorised Signatory</div>` : ""}</div></div>
${tg.thanks ? `<div class="thx">THANK YOU FOR DOING BUSINESS WITH US!</div>` : ""}
</div>${FRAME_END}</body></html>`;
  return html;
}

/**
 * "Simple" Tax Invoice, in the Detail Sheet style: plain letterhead with No. / Date / Place of Supply, Bill To and
 * Site, a grey-headed items table, then tax summary, payment details and totals. The company's address, phone,
 * e-mail and GSTIN sit in the footer of every page.
 */
function simpleInvoiceHtml(c: DivineCtx) {
  const { d } = c;
  const tg = getPrintTheme().invoice;
  const row = (a: string, b: string, cls = "") => `<tr${cls ? ` class="${cls}"` : ""}><td>${a}</td><td>${b}</td></tr>`;
  const totals =
    row("Sub Total", money(d.subtotal)) +
    (Number(d.discount || 0) ? row("Discount", "− " + money(d.discount)) : "") +
    (Number(d.hamali || 0) ? row("Hamali", money(d.hamali)) : "") +
    (Number(d.transport || 0) ? row("Transport", money(d.transport)) : "") +
    (c.tax ? row("Taxable", money(c.taxable)) + row(`GST @ ${c.rate.toFixed(1)}%`, money(c.tax)) : "") +
    (c.roundOff ? row("Round off", money(c.roundOff)) : "") +
    row("Total", money(c.total), "grand") +
    (c.received ? row("Advance", money(c.received)) : "") +
    (c.off ? row("Discount on payment", "− " + money(c.off)) : "") +
    (c.balance ? row("Balance", money(c.balance)) : "");
  const css = `@page{size:A4 portrait;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0}:root{--fs:10px}
body{font:var(--fs) ${FONT};color:#222;print-color-adjust:exact;-webkit-print-color-adjust:exact}
${FRAME_CSS}${PAGE_HEAD_CSS}${META_CSS}${SIMPLE_HEAD_CSS}${FOOT_CSS}${ITEMS_CSS}
.page{display:flex;flex-direction:column;min-height:240mm;width:100%}.spacer{flex:1 1 auto;min-height:0}
h4{margin:0 0 1.5mm;font-size:9px;font-weight:bold;text-transform:uppercase;letter-spacing:.5px;color:#222}
.info{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:10mm;align-items:start;margin:1mm 0 5mm}.info .bt{line-height:1.5}.info>div:first-child .bt>b:first-child{font-size:13px;color:#1B2A6B}
.low{display:grid;grid-template-columns:1fr 38%;column-gap:8mm;margin-top:5mm;break-inside:avoid;align-items:stretch}.low>div{display:flex;flex-direction:column}.low>div:last-child .sg,.low>div:first-child .rs{margin-top:auto}
.blk{margin-bottom:3.5mm;line-height:1.5;font-size:9px}
.pay{display:flex;gap:3mm;align-items:flex-start}.pay .qrw{flex:none;text-align:center;font-size:8px;line-height:1.25}.pay img{display:block;width:22mm;height:22mm;object-fit:contain;margin:0 auto 1px}.pay div{line-height:1.5}
.tt{width:100%;border-collapse:collapse;table-layout:fixed}.tt td{border:1px solid #777;padding:3.5px 6px;font-size:9.5px}.tt td:last-child{text-align:right;white-space:nowrap;width:50%}.tt tr.grand td{font-weight:bold;background:#f3f4f7}
.tax{width:100%;border-collapse:collapse;table-layout:fixed;margin:0 0 4.5mm}.tax th,.tax td{border:1px solid #777;font-size:8.5px;text-align:center;padding:3px 4px;line-height:1.2;white-space:nowrap}.tax th{background:#f3f4f7}
.sg{margin-top:5mm;text-align:right;font-size:9px;break-inside:avoid}.sg b{font-size:10px}.sg .gap{height:9mm}.sg img{height:8mm;width:auto;vertical-align:middle;margin-left:3px}
.thx{margin-top:5mm;text-align:center;font-weight:bold;font-size:9px}
.rs{margin-top:4mm;position:relative;top:5mm}.rs span{display:block;width:60%;border-top:1px solid #777;padding-top:2px;font-size:8.5px}.thx{margin-top:10mm}
.tax tr:last-child th{font-weight:normal}`;
  const header = simpleHeader(brandLogo(d.workType, "lg", "enterprises"));
  const head = docHead("TAX INVOICE", [
    ["No.:", esc(d.no)],
    ["Date:", esc(fmtDate(d.date))],
  ]);
  // The site is already a line of Bill To, so there is no separate Site Details column.
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(docTitle(d.client, d.no))}</title><style>${css}</style></head><body>${frameStart(header)}<div class="page">
<div class="info"><div><h4>Bill To</h4><div class="bt">${c.billTo}</div></div>${head}</div>
<table class="it items"><thead>${c.itemsHead}</thead><tbody>${c.rowsHtml}${c.filler}${c.itemsTotal}</tbody>${closeRow(c.fees ? 4 : 8)}</table>
<div class="low"><div>
${tg.hsn ? `<table class="tax"><tr><th>HSN</th><th>Taxable (₹)</th><th>CGST @ ${hsnHalf(c.rate)}% (₹)</th><th>SGST @ ${hsnHalf(c.rate)}% (₹)</th><th>Total GST (₹)</th></tr>${c.hsnRows}<tr><th>Total</th><th>${money(c.taxable)}</th><th>${money(c.half)}</th><th>${money(c.tax - c.half)}</th><th>${money(c.tax)}</th></tr></table>` : ""}
${tg.bank || tg.qr ? `<div class="blk"><h4>Pay To</h4><div class="pay">${tg.qr && c.qr ? `<div class="qrw"><img src="${c.qr}" alt="UPI payment QR"><div>Scan to pay${c.balance > 0 ? `<br>${money(c.balance)}` : ""}</div></div>` : ""}${tg.bank ? `<div>${BANK.enterprises}</div>` : ""}</div></div>` : ""}
${tg.words ? `<div class="blk"><h4>In Words</h4>${amountInWords(c.total)}</div>` : ""}
${tg.terms ? `<div class="blk"><h4>Terms &amp; Conditions</h4>Please pay within 3 days of the bill date.</div>` : ""}
${tg.signature ? `<div class="rs"><span>Receiver’s Signature</span></div>` : ""}
</div><div><table class="tt">${totals}</table>${tg.signature ? `<div class="sg"><b>For</b>${brandLogo(d.workType, "sglogo", "enterprises")}<div class="gap"></div>Authorised Signatory</div>` : ""}</div></div>
${tg.thanks ? `<div class="thx">THANK YOU FOR DOING BUSINESS WITH US!</div>` : ""}
</div>${frameEnd(COMPANY.enterprises)}</body></html>`;
}

export function buildTaxInvoice(d: PrintDoc, saved: EstimateLine[], party: PrintParty) {
  const tg = getPrintTheme().invoice;
  const lines = mergeForPrint(saved);
  const co = COMPANY.enterprises; // GST bills are always issued by Ashwin Enterprises
  const inr = (n: number) => Math.round(Number(n) || 0).toLocaleString("en-IN");
  const fees = isFeeBill(d.workType, lines);
  const cols = fees ? 4 : 8;
  const rowsHtml = lines
    .map((l, i) => {
      if (fees)
        return `<tr><td class="c">${i + 1}</td><td class="d">${describe(l)}</td><td class="c">${esc(hsnFor(l))}</td><td class="num">₹${inr(l.amount)}</td></tr>`;
      const size = sizeInFeet(l);
      return `<tr><td class="c">${i + 1}</td><td class="d">${describe(l)}</td><td class="c">${esc(hsnFor(l))}</td><td class="c">${esc(size)}</td><td class="c">${l.lumpSum ? "" : Number(l.qty) || ""}</td><td class="r">${esc(measureText(l))}</td><td class="num">₹${inr(l.rate)}</td><td class="num">₹${inr(l.amount)}</td></tr>`;
    })
    .join("");

  const taxable = Number(d.taxable ?? d.subtotal ?? 0);
  const rate = Number(d.gstRate || 18);
  const tax = Number(d.tax ?? (taxable * rate) / 100);
  const total = Number(d.total ?? Math.round(taxable + tax));
  const half = Math.round((tax / 2) * 100) / 100;
  const received = Math.min(Math.max(0, Number(d.received || 0)), total);
  const off = paidOff(d, total, received);
  const balance = Math.max(0, Math.round((total - received - off) * 100) / 100);
  const roundOff = Math.round((total - (taxable + tax)) * 100) / 100;
  const qr = invoiceQr(UPI.enterprises, balance, "Invoice " + d.no);
  // The billed quantities only add up when every line is billed in the same unit (all Sq.Ft., all Rft., …).
  const measured = lines.filter((l) => !l.lumpSum);
  const oneUnit = measured.length > 0 && measured.every((l) => unitKind(l.unit) === unitKind(measured[0].unit));
  const totalBilled = oneUnit
    ? measureText({ ...measured[0], sqft: Math.round(measured.reduce((s, l) => s + Number(l.sqft || 0), 0) * 100) / 100 })
    : "";
  const itemsHead = fees
    ? `<tr><th style="width:7%">Sr.<br>No.</th><th class="d">Description</th><th style="width:14%">HSN Code</th><th style="width:22%">Amount (₹)</th></tr>`
    : `<tr><th style="width:5%">Sr.<br>No.</th><th class="d" style="width:26%">Description</th><th style="width:8%">HSN Code</th><th style="width:11%">Size</th><th style="width:6%">Qty</th><th style="width:13%">Billed Qty</th><th style="width:14%">Rate (₹)</th><th style="width:17%">Amount (₹)</th></tr>`;
  const itemsTotal = fees
    ? `<tr class="tot"><td colspan="3"><b>Total</b></td><td class="num"><b>₹${inr(taxable)}</b></td></tr>`
    : `<tr class="tot"><td colspan="4"><b>Total</b></td><td class="c"><b>${Math.round(measured.reduce((s, l) => s + (Number(l.qty) || 0), 0) * 100) / 100}</b></td><td class="r"><b>${esc(totalBilled)}</b></td><td></td><td class="num"><b>₹${inr(lines.reduce((s, l) => s + Number(l.amount || 0), 0))}</b></td></tr>`;
  const filler = `<tr class="fill"><td class="spacer"></td>${"<td></td>".repeat(cols - 1)}</tr>`;
  const mobile = String(d.clientMobile || party.phone || "").trim();
  const address = String(d.clientAddress || party.address || "").trim();
  const billTo = [
    `<b>${esc(d.client)}</b>`,
    address ? addrLines(address) : "",
    mobile ? `Contact No.: ${esc(mobile)}` : "",
    d.siteName ? `Site: ${esc(d.siteName)}` : "",
    `GSTIN: <b>${esc(d.clientGstin || party.gstin || "Unregistered")}</b>`,
    "State: 27-Maharashtra",
  ]
    .filter(Boolean)
    .join("<br>");

  // Tax summary: one row per HSN. Discount / Transport / Hamali are spread over the codes in proportion to
  // their item amounts, and the last code takes any rounding so the rows add up to the invoice exactly.
  const byHsn = new Map<string, number>();
  for (const l of lines) byHsn.set(hsnFor(l), (byHsn.get(hsnFor(l)) ?? 0) + Number(l.amount || 0));
  if (!byHsn.size) byHsn.set("7610", 0);
  const itemsSum = [...byHsn.values()].reduce((a, b) => a + b, 0);
  const r2 = (n: number) => Math.round(n * 100) / 100;
  let leftTaxable = taxable, leftTax = r2(tax);
  const hsnRows = [...byHsn.entries()]
    .map(([code, amt], i, all) => {
      const last = i === all.length - 1;
      const share = itemsSum ? amt / itemsSum : 1 / all.length;
      const t = last ? r2(leftTaxable) : r2(taxable * share);
      const g = last ? r2(leftTax) : r2(tax * share);
      leftTaxable -= t;
      leftTax -= g;
      const cg = r2(g / 2);
      return `<tr><td>${esc(code)}</td><td>${money(t)}</td><td>${money(cg)}</td><td>${money(r2(g - cg))}</td><td>${money(g)}</td></tr>`;
    })
    .join("");

  if (getPrintTheme().invoiceLayout === "simple") {
    const html = simpleInvoiceHtml({
      d, co, fees, billTo, itemsHead, rowsHtml, filler, itemsTotal, hsnRows, taxable, half, tax, rate, total, roundOff, received, off, balance, qr,
    });
    return { html, title: docTitle(d.client, d.no), opts: { widthMm: 210, fit: PIN_PAGE } as PrintOptions };
  }

  if (getPrintTheme().invoiceLayout === "divine") {
    const html = divineInvoiceHtml({
      d, co, fees, billTo, itemsHead, rowsHtml, filler, itemsTotal, hsnRows, taxable, half, tax, rate, total, roundOff, received, off, balance, qr,
    });
    return { html, title: docTitle(d.client, d.no), opts: { widthMm: 210, fit: PIN_PAGE } as PrintOptions };
  }

  const html = `<!doctype html><html><head><title>${esc(docTitle(d.client, d.no))}</title><style>@page{size:A4 portrait;margin:0}.frame{width:100%;border-collapse:collapse;border:0}.frame>thead>tr>td,.frame>tfoot>tr>td{height:12.7mm;padding:0;border:0}.frame>tbody>tr>td{padding:0 12.7mm;border:0;vertical-align:top}${PAGE_HEAD_CSS}*{box-sizing:border-box}body{font:10px ${FONT};color:#222;margin:0}.page{display:flex;flex-direction:column;min-height:260mm}.spacer{flex:1 1 auto;min-height:0}.page{width:100%;margin:auto}.title{text-align:center;font-weight:bold;font-size:15px;border:1px solid #444;padding:4px;margin-bottom:5px}.head,.bill,.items,.taxbox,.terms{width:100%;border-collapse:collapse}.head td,.bill td,.items td,.items th,.taxbox td,.taxbox th,.terms td{border:1px solid #555;padding:4px;vertical-align:middle;text-align:center}.head td,.bill td{text-align:left}.head td.meta{text-align:center;vertical-align:middle}.metab{display:inline-block;text-align:left}.head td[style*="center"]{text-align:center}.terms td:first-child{text-align:left}.head .logo{width:135px;height:auto;max-height:75px;object-fit:contain}.head .logo.sq{width:auto;height:80px;max-height:80px}.company{line-height:1.5;padding:4px 12px}.company .caddr{width:80%;min-width:230px;margin-bottom:2px}.head td.co{padding:6px 8px}.meta{line-height:1.7}.bill{margin-top:0}.billtitle{font-weight:bold}.items{margin-top:5mm;table-layout:fixed}.items th{background:#f1f3f8;font-size:9px}.items .c{text-align:center}.items td{padding:3px 3px;overflow-wrap:anywhere}.items .r{text-align:center}.items{border:1px solid #555}.items tbody td{border-top:0;border-bottom:0}.items tr.fill td{padding:0;border-top:0;border-bottom:0}.items tbody tr.tot td{border-top:1px solid #555;border-bottom:1px solid #555}.items thead{display:table-header-group}.items tr{break-inside:avoid}.items tr.fill{break-inside:auto}.num{text-align:center;white-space:nowrap}.summary{margin-top:12px;display:grid;grid-template-columns:1fr 38%;column-gap:14px;align-items:start}.taxbox{margin-top:14px}.taxbox th{background:#f1f3f8}.taxbox td,.taxbox th{font-size:8.5px;text-align:center;vertical-align:middle;padding:3px 4px;line-height:1.2;white-space:nowrap}.taxbox{table-layout:fixed}.totals{width:100%;border-collapse:collapse;table-layout:fixed}.totals td:last-child{width:50%}.totals td{border:1px solid #555;padding:5px 6px}.totals td:last-child{text-align:right;white-space:nowrap}.grand{font-size:13px;font-weight:bold;border-top:2px solid #333!important}.words{font-size:9px;font-weight:bold}.terms{margin-top:3px}.terms td{line-height:1.2;padding:5px}.preterms{margin-top:auto;padding-top:5px}.preterms .words{margin:3px 0 5px;line-height:1.35}.signspace{height:25px;line-height:12px}.bottom{display:grid;grid-template-columns:1fr 1fr;page-break-inside:avoid;gap:8px;margin-top:5px}.bank,.sign{border:0;border-top:1px solid #777;padding:5px 2px;min-height:74px}.bank{line-height:1.5}.bankrow{display:flex;gap:6px;align-items:center}.bankrow div{font-size:8px;line-height:1.35}.qr{width:64px;height:64px;object-fit:contain}.sign{display:flex;flex-direction:column;justify-content:space-between;font-weight:normal;min-width:0}.auth{text-align:right;margin-top:0;font-weight:normal;font-size:9px}.thanks{text-align:center;font-weight:bold;border-top:1px solid #555;padding:5px;margin-top:0}@media print{body{print-color-adjust:exact;-webkit-print-color-adjust:exact}.page{break-inside:avoid}.bottom,.terms,.summary,.sign{break-inside:avoid}}</style></head><body>${frameStart(`<div class="title">TAX INVOICE</div><table class="head"><tr><td style="width:24%;text-align:center">${brandLogo(d.workType, "logo", "enterprises")}</td><td class="co" style="width:46%"><div class="company"><div class="caddr">${esc(co.shop)}, ${esc(co.address)}</div>Phone: ${esc(co.phone)}<br>Email: ${esc(co.email)}<br><b>GSTIN: ${GSTIN}</b></div></td><td class="meta"><div class="metab"><b>No.:</b> ${esc(d.no)}<br><b>Date:</b> ${esc(fmtDate(d.date))}<br><b>Place of Supply:</b> 27-Maharashtra</div></td></tr></table>`)}<div class="page"><table class="bill"><tr><td><div class="billtitle">Bill To:</div>${billTo}</td></tr></table><table class="items"><thead>${itemsHead}</thead><tbody>${rowsHtml}${filler}${itemsTotal}</tbody>${closeRow(cols)}</table><div class="summary">${tg.hsn ? `<table class="taxbox"><tr><th>HSN Code</th><th>Taxable (₹)</th><th>CGST @ ${hsnHalf(rate)}% (₹)</th><th>SGST @ ${hsnHalf(rate)}% (₹)</th><th>Total GST (₹)</th></tr>${hsnRows}<tr><th>Total</th><th>${money(taxable)}</th><th>${money(half)}</th><th>${money(tax - half)}</th><th>${money(tax)}</th></tr></table>` : "<div></div>"}<table class="totals"><tr><td>Sub Total</td><td>${money(d.subtotal)}</td></tr>${Number(d.discount || 0) ? `<tr><td>Discount</td><td>− ${money(d.discount)}</td></tr>` : ""}${Number(d.hamali || 0) ? `<tr><td>Hamali</td><td>${money(d.hamali)}</td></tr>` : ""}${Number(d.transport || 0) ? `<tr><td>Transport</td><td>${money(d.transport)}</td></tr>` : ""}${tax ? `<tr><td>Taxable</td><td>${money(taxable)}</td></tr><tr><td>GST @ ${rate.toFixed(1)}%</td><td>${money(tax)}</td></tr>` : ""}${roundOff ? `<tr><td>Round Off</td><td>${money(roundOff)}</td></tr>` : ""}<tr class="grand"><td>Total</td><td>${money(total)}</td></tr>${received ? `<tr><td>Advance Received</td><td>${money(received)}</td></tr>` : ""}${off ? `<tr><td>Discount on payment</td><td>− ${money(off)}</td></tr>` : ""}${balance ? `<tr><td><b>Balance</b></td><td><b>${money(balance)}</b></td></tr>` : ""}</table></div><div class="preterms">${tg.words ? `<div class="words"><b>In Words:</b><br>${amountInWords(total)}</div>` : ""}${tg.terms || tg.signature ? `<table class="terms"><tr>${tg.terms ? `<td style="width:58%"><b>Terms & Conditions:</b><br>Please pay within 3 days of the bill date.</td>` : ""}${tg.signature ? `<td style="width:42%;vertical-align:middle;text-align:center"><b>Receiver’s Signature:</b><br><br>____________________________</td>` : ""}</tr></table>` : ""}</div><div class="bottom">${tg.bank || tg.qr ? `<div class="bank"><b>Pay To:</b><div class="bankrow">${tg.qr && qr ? `<img class="qr" src="${qr}" alt="UPI payment QR">` : ""}<div>${tg.bank ? `Bank: Shri Rajarshi Shahu Co-op Bank Ltd., Beed Bypass Road,<br>Ch. Sambhajinagar<br>Account No.: 013002100000673<br>IFSC: CRUB0000014<br>Account Name: ASHWIN ENTERPRISES<br>` : ""}${tg.qr && qr ? `<b>Scan to pay${balance > 0 ? ` balance: ${money(balance)}` : ""}</b>` : ""}</div></div></div>` : "<div></div>"}${tg.signature ? `<div class="sign"><div style="text-align:right;margin-top:auto"><div style="font-weight:bold">For ASHWIN ENTERPRISES</div><div class="signspace">&nbsp;<br>&nbsp;</div><div class="auth">Authorised Signatory</div></div></div>` : "<div></div>"}</div>${tg.thanks ? `<div class="thanks">THANK YOU FOR DOING BUSINESS WITH US!</div>` : ""}</div>${FRAME_END}</body></html>`;
  return { html, title: docTitle(d.client, d.no), opts: { widthMm: 210, fit: PIN_PAGE } as PrintOptions };
}

export function printTaxInvoice(d: PrintDoc, lines: EstimateLine[], party: PrintParty) {
  const b = buildTaxInvoice(d, lines, party);
  printHtmlInFrame(b.html, { title: b.title, ...b.opts });
}


/** Bill of Supply overrides for the Divine look (header comes from divineHeaderHtml). */
const DIVINE_BOS_CSS = `.qrow{display:flex;justify-content:space-between;align-items:flex-start;gap:8mm;margin-bottom:3mm}.qrow .to{margin:0;flex:1}.qmeta{line-height:1.7;font-size:11px;min-width:48mm}.qmeta b{display:inline-block;min-width:22mm}.to .nm{color:var(--ac2)}
.items th{background:var(--ac);color:#fff;border-bottom:0;font-weight:bold;font-size:11px}
.tot tr:last-child td{background:var(--ac);color:#fff}.sign b{color:var(--ac2)}`;

// ------------------------------------------------------------ Bill of Supply (Non-GST, ARNAV GLASS SERVICES)
export function buildBillOfSupply(d: PrintDoc, saved: EstimateLine[], party?: PrintParty) {
  const lines = mergeForPrint(saved);
  const brand: Brand = d.brand === "ashwin" || d.brand === "arnav" ? d.brand : isFeeWork(d.workType) ? "ashwin" : "arnav";
  const co = brand === "ashwin" ? COMPANY.ashwin : COMPANY.arnav;
  const inr = (n: unknown) => "₹ " + Math.round(Number(n) || 0).toLocaleString("en-IN");
  const dmy = (x: unknown) => String(x ?? "").split("-").reverse().join("-");
  const sizeOf = (l: EstimateLine) => sizeInFeet(l);
  const fees = isFeeBill(d.workType, lines);
  const rows = lines
    .map((l, i) =>
      fees
        ? `<tr><td class="c">${i + 1}</td><td class="d sl">${describe(l)}</td><td class="r sl">${inr(l.amount)}</td></tr>`
        : `<tr><td class="c">${i + 1}</td><td class="d sl">${describe(l)}</td><td class="c sl">${esc(sizeOf(l))}</td><td class="c sl">${l.lumpSum ? "" : Number(l.qty) || ""}</td><td class="c sl">${esc(measureText(l))}</td><td class="r sl">${inr(l.rate)}</td><td class="r sl">${inr(l.amount)}</td></tr>`
    )
    .join("");
  const itemsTable = fees
    ? `<table class="items bos"><colgroup><col style="width:9%"><col><col style="width:24%"></colgroup>
<thead><tr><th>Sr. No.</th><th class="d sl">Description</th><th class="sl">Amount</th></tr></thead>
<tbody>${rows}<tr class="fill"><td class="spacer" style="height:${Math.max(0, 19 - lines.length) * 5.6}mm"></td><td class="sl"></td><td class="sl"></td></tr></tbody>${closeRow(3)}</table>`
    : `<table class="items bos"><colgroup><col style="width:7%"><col style="width:27%"><col style="width:12%"><col style="width:8%"><col style="width:15%"><col style="width:15%"><col style="width:16%"></colgroup>
<thead><tr><th>Sr. No.</th><th class="d sl">Description</th><th class="sl">Size</th><th class="sl">Qty</th><th class="sl">Billed Qty</th><th class="sl">Rate</th><th class="sl">Amount</th></tr></thead>
<tbody>${rows}<tr class="fill"><td class="spacer" style="height:${Math.max(0, 19 - lines.length) * 5.6}mm"></td><td class="sl"></td><td class="sl"></td><td class="sl"></td><td class="sl"></td><td class="sl"></td><td class="sl"></td></tr></tbody>${closeRow(7)}</table>`;
  const sub = Number(d.subtotal || 0);
  const disc = Number(d.discount || 0);
  const tr = Number(d.transport || 0);
  const ha = Number(d.hamali || 0);
  const total = Number(d.total ?? d.taxable ?? sub);
  const adv = Math.min(Math.max(0, Number(d.received || 0)), total);
  const off = paidOff(d, total, adv);
  const bal = Math.max(0, Math.round((total - adv - off) * 100) / 100);
  const trow = (a: string, b: string, bold?: boolean) => `<tr${bold ? ' class="b"' : ""}><td>${a}</td><td class="r">${b}</td></tr>`;
  const totals =
    trow("Sub Total", inr(sub)) +
    (disc ? trow("Discount", "− " + inr(disc)) : "") +
    (ha ? trow("Hamali", inr(ha)) : "") +
    (tr ? trow("Transport", inr(tr)) : "") +
    trow("Total", inr(total), true) +
    (adv ? trow("Advance", inr(adv)) : "") +
    (off ? trow("Discount on payment", "− " + inr(off)) : "") +
    (bal ? trow("Balance", inr(bal), true) : "");
  // Civil / Interior bills go out under ASHWIN (square logo, paid into Vikas Thokal's SBI account);
  // Glass & Aluminium bills stay ARNAV GLASS SERVICES with its HDFC account.
  const civil = brand === "ashwin";
  const logoImg = civil
    ? `<img class="sq" width="480" height="267" src="${civilLogoUrl()}">`
    : `<img width="491" height="164" src="${arnavLogoUrl()}">`;
  const account = civil
    ? "Account Name:- Vikas Karbhrai Thokal<br>Bank Name:- SBI, Satara Parisar Branch, Beed Bypass Road,<br>Chh. Sambhajinagar.<br>Account No.:- 30705278225<br>IFSC Code:- SBIN0021138"
    : "Account Name:- ARNAV GLASS SERVICES<br>Bank Name:- HDFC Bank Ltd., Beed Bypass Road,<br>Chh. Sambhajinagar.<br>Account No.:- 50200061793113<br>IFSC Code:- HDFC0009426";
  const qrUrl = invoiceQr(civil ? UPI.ashwin : UPI.arnav, bal, "Bill " + d.no);
  const mobile = String(d.clientMobile || party?.phone || "").trim();
  const address = String(d.clientAddress || party?.address || "").trim();

  // Divine layout is for the Tax Invoice only for now. To bring it back here, restore the next line and delete the one after it.
  // const divine = getPrintTheme().invoiceLayout === "divine";
  const divine = false;
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc((d.client ? d.client + " " : "") + d.no)}</title><style>
${divine ? divineHeaderCss() : ""}@page{size:A4 portrait;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0}:root{--fs:10px;--ink:#222}
body{font:var(--fs) ${FONT};color:var(--ink)}
.frame{width:100%;border-collapse:collapse;border:0}.frame>thead>tr>td,.frame>tfoot>tr>td{height:12.7mm;padding:0;border:0}.frame>tbody>tr>td{padding:0 12.7mm;border:0;vertical-align:top}${PAGE_HEAD_CSS}${META_CSS}${SIMPLE_HEAD_CSS}${FOOT_CSS}
.hd{width:100%;border-collapse:collapse;border-bottom:1.5px solid #222}.hd td{padding:0 0 4px;vertical-align:bottom}.addr{font-size:11px;line-height:1.5;padding-right:12px!important}.addr .caddr{width:62%;min-width:230px}.wd{border:1px solid #222;border-top:0;padding:5px 6px;font-size:11px;line-height:1.5;break-inside:avoid}.hd img{width:150px;height:auto;display:block;margin-left:auto}.hd img.sq{width:auto;height:84px}
.ttl{text-align:right;font-size:13px;letter-spacing:.6px;margin:4mm 0 0;font-weight:bold}
.qrow{display:flex;justify-content:space-between;align-items:flex-start;gap:10mm;margin:1mm 0 5mm}.qrow .to{margin:0;flex:1}.qrow .qmeta{font-size:11px}
.to{line-height:1.5;margin-top:4px}.to .nm{font-size:13px;font-weight:bold;margin-left:14px}.to .st{margin-left:14px}.to .st b{font-weight:normal;color:#555}
.meta{text-align:right;line-height:1.5;margin:8px 0 8px}
table.items{width:100%;border-collapse:separate;border-spacing:0;border:1px solid #222;border-top:0;table-layout:fixed}.items th{border-top:1px solid #222;border-bottom:1px solid #222;padding:4px 3px;font-weight:normal;font-size:12px}.items td{padding:2.5px 4px;border:0;vertical-align:middle;text-align:center;overflow-wrap:anywhere}.items tr{break-inside:avoid}.items tr.fill{break-inside:auto}
.items .sl{border-left:1px solid #222}.c{text-align:center}.r{text-align:center;white-space:nowrap}.items tr.fill td{padding:0}
.bot{width:100%;border-collapse:collapse;border:1px solid #222;border-top:0;break-inside:avoid}.bot>tbody>tr>td{vertical-align:top;padding:0}.bot>tbody>tr>td+td{border-left:1px solid #222}.acc{padding:3px 4px!important;line-height:1.5;font-size:11px}.aw{margin-bottom:6px}
.tot{width:100%;border-collapse:collapse;table-layout:fixed}.tot td:last-child{width:${fees ? 63 : 52}%}.tot td{border:1px solid #222;padding:2px 6px;font-size:11px;text-align:right;vertical-align:middle}.tot td{border-left:0;border-right:0}.tot td:first-child{text-align:left}.tot tr:first-child td{border-top:0}.tot tr.b td{font-weight:bold}.bot .totbox{position:relative}.totline{position:absolute;top:0;bottom:0;left:${fees ? 37 : 48}%;border-left:1px solid #222}
.sign{margin-top:16px;text-align:right;break-inside:avoid}.sign img{height:34px;width:auto;vertical-align:middle;margin-left:6px}.sign img.sq{height:44px}.sign .gap{height:46px}.sign b{font-size:11px}
${divine ? DIVINE_BOS_CSS : ""}</style></head><body>${(() => {
    const billNo = esc(civil ? d.no.replace(/^AGS\//i, "") : d.no);
    const toBlock = `<div class="to">To,<div class="nm">${esc(d.client)}</div>${mobile ? `<div class="st"><b>Mobile:</b> ${esc(mobile)}</div>` : ""}${address ? `<div class="st"><b>Address:</b> ${addrLines(address)}</div>` : ""}${d.siteName ? `<div class="st"><b>Site:</b> ${esc(d.siteName)}</div>` : ""}</div>`;
    const meta: [string, string][] = [["Bill No.:", billNo], ["Date:", esc(dmy(d.date))]];
    const header = divine
      ? divineHeaderHtml(co, d.workType, "Bill of Supply", { logoHtml: logoImg, gstin: false })
      : simpleHeader(logoImg);
    return `${frameStart(header)}<div class="page"><div class="qrow">${toBlock}${divine ? metaBlock(meta) : docHead("BILL OF SUPPLY", meta)}</div>`;
  })()}
${itemsTable}
<table class="bot"><tr><td class="acc" style="width:${fees ? 62 : 69}%"><div class="aw"><b>In Words:</b> ${esc(amountInWords(total))}</div><div style="display:flex;gap:8px;align-items:center">${qrUrl ? `<div style="flex:none;text-align:center;font-size:9px;line-height:1.25"><img src="${qrUrl}" alt="UPI payment QR" style="display:block;width:70px;height:70px;object-fit:contain;margin:0 auto 1px">Scan to pay${bal > 0 ? `<br><b>${inr(bal)}</b>` : ""}</div>` : ""}<div>${account}</div></div></td><td class="totbox"><div class="totline"></div><table class="tot">${totals}</table></td></tr></table>
<div class="sign"><b>For</b> ${logoImg}<div class="gap"></div><b>Authorised Signatory</b></div>
</div>${frameEnd(co)}</body></html>`;
  return { html, title: (d.client ? d.client + " " : "") + d.no, opts: { widthMm: 210, fit: PIN_PAGE } as PrintOptions };
}

export function printBillOfSupply(d: PrintDoc, lines: EstimateLine[], party?: PrintParty) {
  const b = buildBillOfSupply(d, lines, party);
  printHtmlInFrame(b.html, { title: b.title, ...b.opts });
}

/** GST invoices print as the ASHWIN ENTERPRISES Tax Invoice; Non-GST as the ARNAV GLASS SERVICES Bill of Supply. */
export function printInvoiceDocument(d: PrintDoc, lines: EstimateLine[], party: PrintParty) {
  if (d.type === "Non-GST") printBillOfSupply(d, lines, party);
  else printTaxInvoice(d, lines, party);
}

// ------------------------------------------------------------ Party ledger
export type LedgerPrintRow = { date: string; particulars: string; debit: number; credit: number; discount?: number; balance?: number };

/**
 * Running-balance ledger: Logo, party block, Date | Particulars | Work / Bill | Paid | Discount | Balance, closing
 * total. The Discount column is only there when a discount was given.
 * The client's "statement" is the same sheet with the headings a client expects (Billed / Paid).
 */
export function printLedger(party: PrintParty, rows: LedgerPrintRow[], kind: "ledger" | "statement" = "ledger") {
  const statement = kind === "statement";
  const name = `${party.name} ${statement ? "Statement" : "Ledger"}`;
  const now = new Date();
  const today = `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()}`;
  const hasDiscount = rows.some((r) => r.discount);
  const cols = hasDiscount ? 6 : 5;
  const w = hasDiscount ? "14%" : "16%";
  let run = 0, td = 0, tc = 0, tdis = 0;
  const body = rows.length
    ? rows
        .map((r) => {
          run += (r.debit || 0) - (r.credit || 0) - (r.discount || 0);
          tdis += r.discount || 0;
          td += r.debit || 0;
          tc += r.credit || 0;
          return `<tr><td>${esc(fmtDate(r.date))}</td><td class="d">${esc(r.particulars)}</td><td class="n">${r.debit ? money(r.debit) : ""}</td><td class="n">${r.credit ? money(r.credit) : ""}</td>${hasDiscount ? `<td class="n">${r.discount ? money(r.discount) : ""}</td>` : ""}<td class="n">${money(run)}</td></tr>`;
        })
        .join("")
    : `<tr><td colspan="${cols}" style="text-align:center;padding:14px">No transactions</td></tr>`;

  // Divine layout is for the Tax Invoice only for now. To bring it back here, restore the next line and delete the one after it.
  // const divine = getPrintTheme().invoiceLayout === "divine";
  const divine = false;
  const partyHtml = `<div class="pn">${esc(party.name)}</div>${party.phone ? `<div>Mobile: ${esc(party.phone)}</div>` : ""}${party.address ? `<div>Address: ${addrLines(party.address)}</div>` : ""}`;
  const header = divine
    ? `${divineHeaderHtml(COMPANY.enterprises, null, "Party Ledger")}<div class="qrow"><div class="party">${partyHtml}</div>${metaBlock([["Date:", today]])}</div>`
    : `<div class="qrow"><div class="party">${partyHtml}</div>${docHead(statement ? "STATEMENT OF ACCOUNT" : "PARTY LEDGER", [["Date:", today]])}</div>`;
  // Printed at the top of every page.
  const letterhead = divine
    ? ""
    : simpleHeader(`<img width="300" height="138" src="${logoUrl()}">`);
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(name)}</title><style>
${divine ? divineHeaderCss() : ""}@page{size:A4 portrait;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0}body{font-family:${FONT};font-size:12px;color:#111}
.frame{width:100%;border-collapse:collapse;border:0}.frame>thead>tr>td,.frame>tfoot>tr>td{height:12.7mm;padding:0;border:0}.frame>tbody>tr>td{padding:0 12.7mm;border:0;vertical-align:top}${PAGE_HEAD_CSS}${META_CSS}${SIMPLE_HEAD_CSS}${FOOT_CSS}.logo{width:150px;height:auto;display:block}.ttl{text-align:right}.ttl h1{margin:2mm 0 8px;font-size:20px;text-decoration:underline;letter-spacing:.3px}.ttl div{margin-top:3px;font-size:12px}
.party{margin-top:1mm;line-height:1.55}.party .pn{font-size:15px;font-weight:bold}
table.led{width:100%;border-collapse:collapse;margin-top:14px;font-size:11px}table.led th,table.led td{border:1px solid #555;padding:5px 6px;vertical-align:middle;text-align:center}table.led th{background:#eee}table.led .n,table.led th.n{text-align:center;white-space:nowrap}
table.led thead{display:table-header-group}table.led tr{break-inside:avoid;page-break-inside:avoid}table.led tr.tot td{font-weight:bold;background:#f5f5f5}
${divine ? `body{print-color-adjust:exact;-webkit-print-color-adjust:exact}.qrow{display:flex;justify-content:space-between;align-items:flex-start;gap:8mm}.qrow .party{margin-top:2mm}.party .pn{color:var(--ac2)}.qmeta{font-size:11px;line-height:1.7;white-space:nowrap}.qmeta b{display:inline-block;min-width:12mm}table.led th{background:var(--ac);color:#fff;border-color:var(--ac)}table.led tr.tot td{background:var(--ac);color:#fff;border-color:var(--ac)}table.led{margin-top:10px}` : ""}
</style></head><body>${frameStart(letterhead)}
${header}
<table class="led"><thead><tr><th style="width:12%">Date</th><th class="d">Particulars</th><th class="n" style="width:${w}">${statement ? "Billed" : "Work / Bill"}</th><th class="n" style="width:${w}">Paid</th>${hasDiscount ? `<th class="n" style="width:12%">Discount</th>` : ""}<th class="n" style="width:${w}">Balance</th></tr></thead><tbody>${body}<tr class="tot"><td colspan="2">${statement ? "Total / Balance Due" : "Total / Closing Balance"}</td><td class="n">${money(td)}</td><td class="n">${money(tc)}</td>${hasDiscount ? `<td class="n">${money(tdis)}</td>` : ""}<td class="n">${money(run)}</td></tr></tbody>${closeRow(cols)}</table>
${frameEnd(COMPANY.enterprises)}</body></html>`;
  printHtmlInFrame(html, { title: name, widthMm: 210 });
}

// ------------------------------------------------------------ Measurement Sheet (Measurement Book)

/**
 * Site measurements for one client: one table per site visit (Sr. No., Floor, Specify, product/type, the size in
 * inches as fractions, the size in feet, and the billed quantity in the selected estimate unit. No prices.
 */
export function printMeasurementSheet(party: PrintParty, sessions: Measurement[]) {
  const one = sessions.length === 1;
  const latest = sessions.reduce((d, m) => (m.measurement_date > d ? m.measurement_date : d), "");
  const pictures = sessions.some((m) => m.items.some((i) => designCell(i.design, i.length_inches, i.height_inches)));
  const span = pictures ? 9 : 8;
  const head = `<tr><th class="c">Sr.</th><th>Floor</th><th class="d">Specify</th><th>Product / Type</th>${pictures ? '<th class="c">Image</th>' : ""}<th class="c">Size (inches)</th><th class="c">Size (ft)</th><th class="c">Units</th><th class="c">Notes</th></tr>`;
  const cols = pictures
    ? `<colgroup><col style="width:5%"><col style="width:11%"><col style="width:12%"><col style="width:13%"><col style="width:13%"><col style="width:13%"><col style="width:10%"><col style="width:12%"><col></colgroup>`
    : `<colgroup><col style="width:5%"><col style="width:12%"><col style="width:13%"><col style="width:16%"><col style="width:17%"><col style="width:11%"><col style="width:14%"><col></colgroup>`;
  const section = (m: Measurement) => {
    const rows = m.items
      .map(
        (i) =>
          `<tr><td class="c">${serialText(i.serial_number)}</td><td>${esc(i.floor)}</td><td class="d">${esc(locationOf(i))}</td><td>${esc(i.product_type ?? "")}</td>${pictures ? `<td class="c">${designCell(i.design, i.length_inches, i.height_inches)}</td>` : ""}<td class="c">${esc(inchSizeOf(i.height_inches, i.length_inches))}</td><td class="c">${esc(feetSizeOf(i.height_inches, i.length_inches, feetDecimal))}</td><td class="c">${esc(formatUnitQuantity(unitQuantityOf(i.height_inches, i.length_inches, i.unit), i.unit))}</td><td class="d">${esc(i.notes ?? "")}</td></tr>`
      )
      .join("");
    const totals = new Map<string, number>();
    for (const i of m.items) totals.set(i.unit, (totals.get(i.unit) ?? 0) + unitQuantityOf(i.height_inches, i.length_inches, i.unit));
    const totalText = [...totals].map(([unit, quantity]) => formatUnitQuantity(quantity, unit)).map(esc).join("<br>");
    const title = one ? "" : `<h3 class="ms">${esc(m.site_name || "Site")} <span>· ${esc(fmtDate(m.measurement_date))}</span></h3>`;
    return `${title}<table class="it items">${cols}<thead>${head}</thead><tbody>${rows || `<tr><td colspan="${span}" class="c">No rows</td></tr>`}${one ? fillerRow(span) : ""}<tr class="tot"><td colspan="${span - 2}" class="r"><b>Total (${m.items.length} rows)</b></td><td class="c" style="white-space:nowrap"><b>${totalText}</b></td><td></td></tr></tbody>${closeRow(span)}</table>`;
  };
  const extra = one && sessions[0].site_name ? [`Site: ${esc(sessions[0].site_name)}`] : [];
  const partyHtml = [`<b class="pn">${esc(party.name)}</b>`, party.phone ? `Mobile: ${esc(party.phone)}` : "", party.address ? `Address: ${addrLines(party.address)}` : "", ...extra]
    .filter(Boolean)
    .join("<br>");
  const co = COMPANY.enterprises;
  const title = `${party.name} Measurements`;
  const html = `<html><head><title>${esc(title)}</title><style>@page{size:A4 portrait;margin:0}${FRAME_CSS}${PAGE_HEAD_CSS}${META_CSS}${ITEMS_CSS}*{box-sizing:border-box}:root{--fs:10px;--c-client:#1B2A6B}body{font:var(--fs) ${FONT};color:#222;margin:0}
.page{display:flex;flex-direction:column}.cl{line-height:1.6;color:var(--c-client);font-size:10px}.cl b.pn{font-size:14px;line-height:1.5}
.ms{font-size:12px;margin:5mm 0 2mm}.ms span{font-weight:normal;color:#444}${SIMPLE_HEAD_CSS}${FOOT_CSS}</style></head><body>${frameStart(
    simpleHeader(brandLogo("Glass & Aluminium", "lg"))
  )}<div class="page"><div class="qrow"><div class="cl">${partyHtml}</div>${docHead("MEASUREMENT SHEET", [["Date:", esc(fmtDate(latest))]])}</div>${sessions.map(section).join("")}</div>${frameEnd(co)}</body></html>`;
  printHtmlInFrame(html, {
    title,
    widthMm: 210,
    // One site: the table runs down the page like the other documents. Several sites: the tables just follow each other.
    fit: one ? { content: ".page", spacer: ".spacer", usableMm: 297 - 25.4, repeat: ".items thead", header: ".phc", footer: FOOT_FIT, widthMm: 210 } : undefined,
  });
}

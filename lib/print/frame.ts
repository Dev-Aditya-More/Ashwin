// Prints an HTML document through a hidden iframe so the preview opens on top of the
// current page (no new tab/popup). Closing the preview leaves the app exactly as it was.

export const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export const fmt = (n: unknown) =>
  Math.round(Number(n) || 0).toLocaleString("en-IN");

/** ₹12,345.00, and "− ₹0.20" for a negative amount (never "₹-0.20"). */
export const money = (n: unknown) => {
  const rounded = Math.round(Number(n) || 0);
  return rounded < 0 ? "− ₹" + Math.abs(rounded).toLocaleString("en-IN") : "₹" + rounded.toLocaleString("en-IN");
};

export const fmtDate = (d: unknown) => String(d ?? "").split("-").reverse().join("/");

export const logoUrl = () => `${window.location.origin}/ashwin-print-logo.png`;
export const civilLogoUrl = () => `${window.location.origin}/ashwin-civil-logo.png`;
export const arnavLogoUrl =() => `${window.location.origin}/arnav-logo.png`;

export type FitOptions = {
  /** The block whose height is measured (inside the 12.7 mm margin frame). */
  content: string;
  /** Empty element (div or table cell) stretched so the content ends exactly at the bottom of its last page. */
  spacer: string;
  /** Printable height of one page between the repeated top/bottom margins, in mm. */
  usableMm: number;
  /** Element repeated at the top of every continuation page (e.g. a table header); its height is reserved per extra page. */
  repeat?: string;
  /** Letterhead repeated at the top of EVERY page (inside the frame's <thead>); its height comes off each page. */
  header?: string;
  /** Company footer fixed to the bottom of every page: when `selector` is in the document, `mm` comes off each page. */
  footer?: { selector: string; mm: number };
  /**
   * Block fixed to the bottom of every page (the quotation's terms and signatures). Its real height is measured,
   * the frame's <tfoot> reserves exactly that much (plus a small gap), and `usableMm` is then taken as the page
   * height minus the top margin, so the items table runs down to just above the block.
   */
  pin?: string;
  /** Page width the document is laid out for; fitting is skipped if the frame is not actually that wide. */
  widthMm?: number;
  /** Table (e.g. ".it.fit") whose text is kept on one line per cell; its font is shrunk until it fits the page width. */
  shrink?: string;
};

/** Closer and closer spacing (rows, totals, letterhead) tried on a document that runs just over a page. */
const TIGHT_ROWS = [2.5, 1.5, 0.5];
export const TIGHT_LEVELS = TIGHT_ROWS.length;

/** Sets the spacing level: 0 is the normal look, TIGHT_LEVELS the closest. */
export function setTightness(d: Document, level: number) {
  d.getElementById("tight")?.remove();
  if (!level) return;
  const st = d.createElement("style");
  st.id = "tight";
  st.textContent =
    `.items tbody tr:not(.tot):not(.fill)>td{padding-top:${TIGHT_ROWS[level - 1]}px!important;padding-bottom:${TIGHT_ROWS[level - 1]}px!important}` +
    ".charges td,.tt td,.totals td,.tot td{padding-top:2px!important;padding-bottom:2px!important}" +
    ".frame .phc{padding-bottom:1mm!important}.sh{padding-bottom:2mm!important}.qrow,.info{margin-bottom:3mm!important}" +
    (level > 1 ? ".items tbody td{line-height:1.2!important}.ise .signgap{height:26px!important}.low{margin-top:3mm!important}.blk,.tax{margin-bottom:2mm!important}.thx{margin-top:7mm!important}" : "");
  d.head.appendChild(st);
}

/**
 * Uses closer spacing only when that saves a page: the loosest level that brings the page count down is kept,
 * otherwise the document stays as it was.
 */
export function tightenToSavePage(d: Document, countPages: () => number) {
  const normal = countPages();
  if (normal < 2) return;
  for (let level = 1; level <= TIGHT_LEVELS; level++) {
    setTightness(d, level);
    if (countPages() < normal) return;
  }
  setTightness(d, 0);
}

/** Shrink the table's font in small steps until it no longer overflows the width it sits in. */
export function shrinkToFit(d: Document, selector: string) {
  const t = d.querySelector(selector) as HTMLElement | null;
  const box = t?.parentElement;
  if (!t || !box) return;
  const avail = box.clientWidth - parseFloat(d.defaultView?.getComputedStyle(box).paddingLeft || "0") - parseFloat(d.defaultView?.getComputedStyle(box).paddingRight || "0");
  let size = parseFloat(d.defaultView?.getComputedStyle(t).fontSize || "9");
  while (t.scrollWidth > avail + 1 && size > 4.5) {
    size -= 0.25;
    t.style.fontSize = size + "px";
  }
}

/**
 * Lines the totals block (Subtotal … Balance) up under the items table's last two columns, as if the table
 * carried on below: the labels sit under Rate, the amounts under Amount, and every vertical line of the totals
 * continues a line of the table above. When a label or amount would not fit, the Rate / Amount column is widened
 * first. Works for every layout (estimate / detail sheet `.charges`, tax invoice `.tt` / `.totals`, bill of
 * supply `.bot`). Documents without a Rate column (fee-only bills) keep their default layout.
 */
export function alignTotals(d: Document) {
  const items = d.querySelector("table.items") as HTMLTableElement | null;
  const charges = d.querySelector("table.charges") as HTMLTableElement | null;
  const acc = d.querySelector("table.bot td.acc") as HTMLElement | null;
  const tt = d.querySelector("table.tt, table.totals") as HTMLTableElement | null;
  const totals = charges || (acc ? (d.querySelector("table.bot table.tot") as HTMLTableElement | null) : null) || tt;
  if (totals) {
    for (const row of Array.from(totals.rows)) {
      const amount = row.cells[row.cells.length - 1];
      if (amount) amount.style.textAlign = "center";
    }
  }
  if (!items) return;

  const ths = Array.from(items.querySelectorAll("thead th")) as HTMLElement[];
  const rate = ths.find((th) => /^rate/i.test((th.textContent || "").trim()));
  const amount = ths[ths.length - 1];
  if (!rate || !amount || rate === amount) return;
  if (!totals) return;

  // What the labels and the amounts need, measured at their natural width.
  const cells = Array.from(totals.rows).map((r) => Array.from(r.cells) as HTMLElement[]);
  for (const row of cells) for (const c of row) c.style.width = "auto";
  totals.style.tableLayout = "auto";
  const keep = { width: totals.style.width, flex: totals.style.flex };
  totals.style.width = "max-content";
  if (charges) totals.style.flex = "0 0 auto";
  let needLabel = 0, needValue = 0;
  for (const row of cells) {
    if (row.length < 2) continue;
    needLabel = Math.max(needLabel, Math.ceil(row[0].getBoundingClientRect().width));
    needValue = Math.max(needValue, Math.ceil(row[row.length - 1].getBoundingClientRect().width));
  }
  totals.style.width = keep.width;
  totals.style.flex = keep.flex;

  // Widen Rate / Amount when they are narrower than the totals need (column widths win over cell widths).
  const cols = Array.from(items.querySelectorAll(":scope > colgroup > col")) as HTMLElement[];
  const widen = (th: HTMLElement, need: number) => {
    if (th.getBoundingClientRect().width >= need) return;
    const col = cols.length === ths.length ? cols[ths.indexOf(th)] : null;
    if (col) col.style.width = need + "px";
    th.style.width = need + "px";
    th.style.minWidth = need + "px";
  };
  widen(rate, needLabel);
  widen(amount, needValue);
  if (items.classList.contains("fit")) shrinkToFit(d, "table.items.fit");

  const ir = items.getBoundingClientRect();
  const left = rate.getBoundingClientRect().left;
  const labelW = Math.round(amount.getBoundingClientRect().left - left);
  const w = Math.round(ir.right - left);
  const px = w + "px";
  if (charges) {
    charges.style.width = px;
    charges.style.flex = `0 0 ${px}`;
  } else if (acc) {
    acc.style.width = Math.max(0, Math.round(left - ir.left)) + "px";
  } else {
    // The grid that holds the totals (as a column, or inside a column): its right column becomes exactly w wide.
    let el: HTMLElement | null = totals;
    while (el && el.parentElement && d.defaultView?.getComputedStyle(el.parentElement).display !== "grid") el = el.parentElement;
    const grid = el?.parentElement;
    if (grid && grid !== d.body) grid.style.gridTemplateColumns = `minmax(0,1fr) ${px}`;
  }

  // Label column = the Rate column, amount column = the Amount column.
  totals.querySelector("colgroup")?.remove();
  const cg = d.createElement("colgroup");
  cg.innerHTML = `<col style="width:${labelW}px"><col>`;
  totals.insertBefore(cg, totals.firstChild);
  totals.style.tableLayout = "fixed";
}

/**
 * Some browsers (iOS Safari, a few mobile Chromes) slice a table row in half at a page break whatever the CSS says.
 * Walk the rows of the table that owns `repeat` (its header, repeated on every page) and, wherever a row would
 * straddle a page boundary, insert an empty row that pushes it onto the next page whole.
 */
export function keepRowsWhole(d: Document, content: HTMLElement, repeat: string, usable: number) {
  const head = d.querySelector(repeat) as HTMLElement | null;
  const table = head?.closest("table") as HTMLTableElement | null;
  const body = table?.tBodies[0];
  if (!head || !body) return;
  const rep = head.getBoundingClientRect().height;
  const cols = head.querySelectorAll("th").length || 1;
  const top0 = content.getBoundingClientRect().top;
  let boundary = usable - 4; // a few px of safety: print layout rounds row heights differently
  for (const row of Array.from(body.rows)) {
    if (row.classList.contains("fill") || row.classList.contains("tot")) continue;
    // Rows can move when a pad row is inserted, so measure each one live.
    let r = row.getBoundingClientRect();
    while (r.bottom - top0 > boundary) {
      const overflow = r.top - top0 >= boundary;
      const push = Math.max(0, boundary - (r.top - top0));
      if (!overflow && push > 0) {
        const pad = d.createElement("tr");
        pad.className = "fill";
        pad.innerHTML = ("<td style=\"height:" + push + "px\"></td>").repeat(cols);
        body.insertBefore(pad, row);
      }
      boundary += usable - rep;
      r = row.getBoundingClientRect();
      if (r.height > usable) break; // taller than a page: nothing to protect
    }
  }
}

/**
 * Pins the bottom section of a document to the bottom of its LAST page, however many
 * pages the document runs to: measure the content, work out how many pages it needs,
 * and stretch the spacer so the blocks after it land at the page foot.
 * Self-contained on purpose (no closures) so it can also be injected into a test page.
 */
export function fitPages(d: Document, o: FitOptions) {
  const content = d.querySelector(o.content) as HTMLElement | null;
  const spacer = d.querySelector(o.spacer) as HTMLElement | null;
  if (!content || !spacer) return;
  // Measure the content at its natural size (drop the CSS one-page minimum used as the fallback).
  content.style.minHeight = "0px";
  spacer.style.flex = "0 0 auto";
  spacer.style.height = "0px";
  let foot = o.footer && d.querySelector(o.footer.selector) ? (o.footer.mm * 96) / 25.4 : 0;
  let pin = o.pin ? (d.querySelector(o.pin) as HTMLElement | null) : null;
  if (pin) {
    // Reserve what the pinned block really takes (its bottom offset already includes any company footer).
    const bottom = parseFloat(d.defaultView?.getComputedStyle(pin).bottom || "0") || 0;
    const reserve = Math.ceil(pin.getBoundingClientRect().height + bottom + (2 * 96) / 25.4);
    d.querySelectorAll<HTMLElement>(".frame>tfoot>tr>td").forEach((td) => td.style.setProperty("height", reserve + "px", "important"));
    foot = reserve;
  }
  const usableNow = () => {
    const head = o.header ? (d.querySelector(o.header) as HTMLElement | null)?.getBoundingClientRect().height ?? 0 : 0;
    return (o.usableMm * 96) / 25.4 - head - foot;
  };
  let usable = usableNow();
  if (o.shrink) shrinkToFit(d, o.shrink);
  alignTotals(d);
  // The small allowance covers rows that jump to the next page instead of splitting.
  const rep = o.repeat ? (d.querySelector(o.repeat) as HTMLElement | null)?.getBoundingClientRect().height ?? 0 : 0;
  const count = () => {
    const natural = content.getBoundingClientRect().height;
    // Row heights are snapped differently when printing, so the error grows with the document: keep ~2.5% slack (an over-tall spacer would push the footer onto a page of empty column lines).
    const slack = 20 + natural * 0.025;
    let pages = Math.max(1, Math.ceil((natural + slack + 6) / usable));
    while (natural + (pages - 1) * rep + slack + 6 > pages * usable) pages++;
    return { natural, slack, pages };
  };
  tightenToSavePage(d, () => {
    usable = usableNow();
    return count().pages;
  });
  usable = usableNow();
  if (pin && count().pages > 1) {
    // Browsers do not repeat a footer this tall on every page, so the pinned block would print on top of the rows.
    // Over several pages it follows the last row instead, and only the margin and company footer are reserved.
    const margin = (12.7 * 96) / 25.4;
    foot = margin + (o.footer && d.querySelector(o.footer.selector) ? (o.footer.mm * 96) / 25.4 : 0);
    d.querySelectorAll<HTMLElement>(".frame>tfoot>tr>td").forEach((td) => td.style.setProperty("height", foot + "px", "important"));
    pin.style.cssText += ";position:static;margin-top:5mm;break-inside:avoid";
    content.appendChild(pin);
    pin = null;
    setTightness(d, 0);
    tightenToSavePage(d, () => {
      usable = usableNow();
      return count().pages;
    });
    usable = usableNow();
  }
  if (o.repeat) keepRowsWhole(d, content, o.repeat, usable);
  let { natural, slack, pages } = count();
  // No page may hold only the Total row / totals under an empty table: when every item row ends before the last
  // page, the last two items move on to it with the totals (a pad row before them fills the page they leave).
  if (o.repeat && pages > 1) {
    const table = (d.querySelector(o.repeat) as HTMLElement | null)?.closest("table") as HTMLTableElement | null;
    const items = Array.from(table?.tBodies[0]?.rows ?? []).filter((r) => !r.classList.contains("fill") && !r.classList.contains("tot"));
    const top0 = content.getBoundingClientRect().top;
    const lastStart = usable + (pages - 2) * (usable - rep);
    const last = items[items.length - 1];
    if (items.length > 1 && last && last.getBoundingClientRect().bottom - top0 <= lastStart) {
      const first = items[items.length - Math.min(2, items.length - 1)];
      const push = lastStart - (first.getBoundingClientRect().top - top0) + 2;
      if (push > 0) {
        const pad = d.createElement("tr");
        pad.className = "fill";
        pad.innerHTML = ("<td style=\"height:" + push + "px\"></td>").repeat(first.cells.length || 1);
        first.parentElement!.insertBefore(pad, first);
        ({ natural, slack, pages } = count());
      }
    }
  }
  // Over several pages the totals follow straight after the last rows: no long run of empty table on the last page.
  // Only the signatures (`.signpush` is the empty block above them) go down to the foot of the last page.
  if (pages > 1) {
    const push = d.querySelector(".signpush") as HTMLElement | null;
    const tail = push?.parentElement;
    if (!push || !tail) return;
    const lastStart = usable + (pages - 2) * (usable - rep);
    const box = tail.getBoundingClientRect();
    const top = box.top - content.getBoundingClientRect().top;
    // A bottom block that would be cut by the page break moves to the last page whole.
    const used = top < lastStart ? box.height : top - lastStart + rep + box.height;
    push.style.height = Math.max(0, usable - used - slack) + "px";
    return;
  }
  // Above a pinned block (the quotation's terms) the full allowance shows as an empty strip, so it is kept smaller there.
  const spare = pin ? 6 + natural * 0.01 : slack;
  spacer.style.height = Math.max(0, usable - natural - spare) + "px";
}

const ZWSP = "\u200B";

/**
 * Viewers recognise phone numbers / e-mail addresses in a PDF's text and make them tappable.
 * An invisible zero-width space inside long digit runs and after "@" stops that without
 * changing how anything looks on paper.
 */
function neutraliseLinks(d: Document) {
  const walker = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  for (const n of nodes) {
    const v = n.nodeValue ?? "";
    const next = v
      .replace(/\d{6,}/g, (m) => m.slice(0, 5) + ZWSP + m.slice(5))
      .replace(/@/g, "@" + ZWSP);
    if (next !== v) n.nodeValue = next;
  }
}

export type PrintOptions = { title?: string; widthMm?: number; fit?: FitOptions };

export type CapturedDocument = { html: string; opts: PrintOptions };
let capturing: ((doc: CapturedDocument) => void) | null = null;

/**
 * Runs a print function but, instead of opening the print preview, hands back the document it
 * would have printed - so the same templates also produce shareable PDFs.
 */
export function captureDocument(run: () => void): CapturedDocument | null {
  let doc: CapturedDocument | null = null;
  capturing = (d) => {
    doc = d;
  };
  try {
    run();
  } finally {
    capturing = null;
  }
  return doc;
}

/** A sentence rather than a short label: more than three words and too long to look right centred. */
function isSentence(cellHtml: string) {
  return cellHtml
    .split(/<br\s*\/?>|<div[^>]*>/i)
    .map((part) => part.replace(/<[^>]+>/g, "").replace(/&[#\w]+;/g, "x").trim())
    .some((t) => t.length > 24 && t.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length > 3);
}

const TEXT_CELL = /<td class="d( [^"]*)?">([\s\S]*?)<\/td>/g;

/**
 * Description cells (`td.d`) are centred. When any entry of a column holds a sentence, the whole column is marked
 * `long` and starts from the left, so one column never mixes the two. A row's nth `td.d` is the table's nth such column.
 */
function markLongCells(html: string) {
  // Innermost tables only: the page frame is a table around everything else.
  return html.replace(/<table(?:(?!<table)[\s\S])*?<\/table>/g, (table) => {
    const rows = table.split(/(?=<tr)/);
    const long = new Set<number>();
    for (const row of rows) [...row.matchAll(TEXT_CELL)].forEach((m, n) => isSentence(m[2]) && long.add(n));
    if (!long.size) return table;
    return rows
      .map((row) => {
        let n = 0;
        return row.replace(TEXT_CELL, (cell, more = "", text) =>
          long.has(n++) ? `<td class="d long${more}">${text}</td>` : cell
        );
      })
      .join("");
  });
}

/** Table outline and the dividers between columns: clearly visible. */
export const LINE_COLOR = "#868f9c";
/** Lines between rows of content: faint, so the text stands out and not the grid. */
const ROW_LINE = "#d9dde3";

/** Row shading of every printed table: soft navy headings, a very light band on every second row (paper prints it darker than the screen shows), a line under each row. */
const ROW_CSS =
  "body{print-color-adjust:exact;-webkit-print-color-adjust:exact}" +
  "tr.row>td{border-bottom:1px solid " + ROW_LINE + "!important}tr.row+tr.row>td{border-top-color:" + ROW_LINE + "!important}tr.row.alt>td{background:#f4f7fc!important}";
const HEAD_CSS = "table.items thead th,table.led thead th{background:#5a72a8!important;color:#fff!important;font-weight:bold!important}";
const LINED = ["items", "it", "led", "charges", "tt", "totals", "tax", "taxbox", "tot", "bot", "hd2", "head", "bill", "terms"].map((c) => `table.${c}`);
const SMALL = ["charges", "tt", "totals", "tax", "taxbox", "tot"].map((c) => `table.${c}`).join();
const LINE_CSS = `html :is(${LINED.join()}),html :is(${LINED.join()}) :is(td,th),html .summary .words{border-color:${LINE_COLOR}!important}` +
  // The small totals and tax tables: same outline and dividers, faint between their rows.
  `html :is(${SMALL}) tr:not(:last-child)>td{border-bottom-color:${ROW_LINE}!important}html :is(${SMALL}) tr:not(:first-child)>td{border-top-color:${ROW_LINE}!important}`;
/** The coloured "Divine" layout keeps its accent lines; only its item rows get the light ones. */
const DIVINE_LINE_CSS = `html :is(tr.row,tr.fill)>td{border-left-color:${LINE_COLOR}!important;border-right-color:${LINE_COLOR}!important}`;

/**
 * Marks the item rows of the documents' main tables (`items`, `led`), every second one `alt`. Only plain rows count:
 * the Total row, the filler and rows added later at a page break have a class of their own, so the bands never skip.
 */
function markRows(html: string) {
  return html.replace(/<table class="(?:[^"]* )?(?:items|led)(?: [^"]*)?">[\s\S]*?<\/table>/g, (table) =>
    table.replace(/<tbody>[\s\S]*?<\/tbody>/, (body) => {
      let n = 0;
      return body.replace(/<tr>/g, () => (n++ % 2 ? '<tr class="row alt">' : '<tr class="row">'));
    })
  );
}

/** Strip scripts and add the device-independence / no-auto-link head tags every document gets. */
export function prepareHtml(rawHtml: string, widthMm?: number): string {
  // Stop phones/PDF viewers turning phone numbers, e-mails and dates into tappable links.
  // The coloured "Divine" header brings its own colour for the table headings.
  const rowCss = ROW_CSS + (rawHtml.includes('class="dvh"') ? DIVINE_LINE_CSS : HEAD_CSS + LINE_CSS);
  return markRows(markLongCells(String(rawHtml)))
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(
      /<head>/i,
      '<head><meta name="format-detection" content="telephone=no,date=no,address=no,email=no">' +
        '<meta name="viewport" content="width=device-width, initial-scale=1">' +
        // Never let a logo, long word or wide table push past the page edge on any device.
        "<style>" + (widthMm ? `html,body{width:${widthMm}mm;min-width:${widthMm}mm}` : "") + "img{max-width:100%}table{max-width:100%}td.d,th.d{text-align:center!important}td.d.long{text-align:left!important;padding-left:8px!important}" + rowCss + "td,th{overflow-wrap:anywhere}" +
        "html{-webkit-text-size-adjust:100%;text-size-adjust:100%}</style>"
    );
}

/** Small full-screen "Preparing…" spinner shown while a document is laid out; returns a function that removes it. */
export function showBusy(message: string): () => void {
  if (typeof document === "undefined") return () => {};
  if (!document.getElementById("busyStyle")) {
    const st = document.createElement("style");
    st.id = "busyStyle";
    st.textContent = "@keyframes busyspin{to{transform:rotate(360deg)}}";
    document.head.appendChild(st);
  }
  document.getElementById("busyOverlay")?.remove();
  const o = document.createElement("div");
  o.id = "busyOverlay";
  o.setAttribute("role", "status");
  o.style.cssText =
    "position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.55);backdrop-filter:blur(1px)";
  o.innerHTML =
    '<div style="display:flex;align-items:center;gap:10px;background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:12px 18px;box-shadow:0 8px 30px rgba(0,0,0,.15);font:500 14px system-ui,sans-serif;color:#222">' +
    '<span style="width:18px;height:18px;border:2px solid #d1d5db;border-top-color:#1c3f94;border-radius:50%;animation:busyspin .7s linear infinite"></span>' +
    esc(message) + "</div>";
  document.body.appendChild(o);
  return () => o.remove();
}

/** iPhone or iPad (an iPad may call itself a Mac, but has a touch screen). */
const isIos = () =>
  typeof navigator !== "undefined" &&
  (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
const isMobile = () => isIos() || (typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent));

/** Prints a document: the print preview on a computer, finished pages to view and share on a phone or tablet. */
export function printHtmlInFrame(rawHtml: string, titleOrOpts?: string | PrintOptions) {
  const opts: PrintOptions = typeof titleOrOpts === "string" ? { title: titleOrOpts } : titleOrOpts ?? {};
  if (capturing) {
    // Someone asked for this document as a file (Share → PDF) instead of a print preview.
    capturing({ html: rawHtml, opts });
    return;
  }
  if (isMobile()) {
    // Finished A4 pages inside the app (see viewer.ts); the browser's own print only if they cannot be made.
    import("@/lib/print/viewer")
      .then((v) => v.viewDocument({ html: rawHtml, opts }))
      .catch(() => printInBrowser(rawHtml, opts));
    return;
  }
  printInBrowser(rawHtml, opts);
}

/** Opens the browser's print preview for a document through a hidden iframe. */
function printInBrowser(rawHtml: string, opts: PrintOptions) {
  const title = opts.title;
  // iPhone/iPad Safari ignores "@page { size: A4 landscape }" and prints portrait, which cuts a landscape layout
  // off at both edges. There, lay the same document out for a portrait page (the table text shrinks to fit).
  const ios = isIos();
  let source = rawHtml;
  if (ios && (opts.widthMm ?? 210) > 250) {
    source = source
      .replace(/size:\s*A4 landscape/g, "size:A4 portrait")
      .replace("</style></head>", ".frame>tbody>tr>td{padding-left:6mm!important;padding-right:6mm!important}</style></head>");
    opts = {
      ...opts,
      widthMm: 210,
      fit: opts.fit && { ...opts.fit, widthMm: 210, usableMm: opts.fit.usableMm + 87 },
    };
  }
  const html = prepareHtml(source, opts.widthMm);
  document.getElementById("printFrame")?.remove();
  const hideBusy = showBusy("Preparing document…");

  const f = document.createElement("iframe");
  f.id = "printFrame";
  f.setAttribute("aria-hidden", "true");
  f.style.cssText =
    `position:fixed;left:-12000px;top:0;width:${opts.widthMm ?? 210}mm;height:1123px;border:0;opacity:0;pointer-events:none`;
  document.body.appendChild(f);

  const prevTitle = document.title;
  let restored = false;
  const restore = () => {
    if (restored) return;
    restored = true;
    document.title = prevTitle;
    hideBusy();
    setTimeout(() => f.remove(), 300);
  };

  try {
    const win = f.contentWindow!;
    const d = win.document;
    d.open();
    d.write(html);
    d.close();
    neutraliseLinks(d);
    document.title = title || prevTitle;
    win.addEventListener("afterprint", restore);
    window.addEventListener("afterprint", restore, { once: true });

    let fired = false;
    const go = () => {
      if (fired) return;
      fired = true;
      try {
        if (opts.fit) fitPages(d, opts.fit);
        win.focus();
        hideBusy();
        win.print();
      } catch (e) {
        restore();
        alert("Print failed: " + (e as Error).message);
      }
      setTimeout(restore, 60000);
    };

    // Wait for the logo / UPI QR before opening the print preview.
    const pending = Array.from(d.images).filter((i) => !i.complete);
    if (!pending.length) setTimeout(go, 50);
    else {
      let n = pending.length;
      const one = () => {
        if (--n <= 0) setTimeout(go, 50);
      };
      pending.forEach((i) => {
        i.onload = one;
        i.onerror = one;
      });
      setTimeout(go, 1800);
    }
  } catch (e) {
    restore();
    alert("Print failed: " + (e as Error).message);
  }
}

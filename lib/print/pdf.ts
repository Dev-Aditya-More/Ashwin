// Turns any print template into a real PDF file in the browser (no server, no print dialog),
// so documents can be shared straight to WhatsApp / e-mail as a PDF attachment.

import { LINE_COLOR, alignTotals, captureDocument, prepareHtml, shrinkToFit, tightenToSavePage, type CapturedDocument } from "@/lib/print/frame";

const PX_PER_MM = 96 / 25.4;
const MARGIN_MM = 12.7; // same 0.5 inch margin the printed documents use

/** "Amol Chothre E-2026-27/002" → a safe file name ending in .pdf */
export function pdfName(title: string): string {
  return `${title.replace(/[\\/:*?"<>|]+/g, "_").replace(/\s+/g, " ").trim() || "document"}.pdf`;
}

async function waitForImages(d: Document) {
  const pending = Array.from(d.images).filter((i) => !i.complete);
  await Promise.race([
    Promise.all(pending.map((i) => new Promise((r) => { i.onload = r; i.onerror = r; }))),
    new Promise((r) => setTimeout(r, 4000)),
  ]);
}

/**
 * html2canvas draws both borders where two cells of a collapsed table meet. In the small bordered tables (ledger,
 * tax summary, totals, classic letterhead) each cell therefore keeps only its right and bottom line, plus the
 * outer top and left.
 */
function singleLines(d: Document) {
  d.querySelectorAll<HTMLTableElement>("table.led, table.tax, table.tt, table.totals, table.charges, table.tot, table.hd2").forEach((t) => {
    t.style.setProperty("border-collapse", "separate", "important");
    t.style.setProperty("border-spacing", "0", "important");
    Array.from(t.rows).forEach((row, y) =>
      Array.from(row.cells).forEach((cell, x) => {
        if (y > 0) cell.style.setProperty("border-top-width", "0", "important");
        if (x > 0) cell.style.setProperty("border-left-width", "0", "important");
      })
    );
  });
}

/** iPhones refuse a canvas above about 16.7 million pixels, so a long document is drawn a few pages at a time. */
const MAX_CANVAS_PX = 16_000_000;

/** A document as a PDF file, and the same pages as images (for showing it on a phone). */
export type RenderedDocument = { file: File; pages: Blob[] };

/** Render a captured document to A4 pages (portrait, or landscape for wide documents). */
export async function renderDocument({ html, opts }: CapturedDocument, fileName: string): Promise<RenderedDocument> {
  const [{ jsPDF }, html2canvas] = await Promise.all([
    import("jspdf"),
    import("html2canvas").then((m) => m.default),
  ]);

  const landscape = (opts.widthMm ?? 210) > 250;
  const pageW = landscape ? 297 : 210;
  const pageH = landscape ? 210 : 297;
  const pageWpx = Math.round(pageW * PX_PER_MM);
  const pageHpx = Math.round(pageH * PX_PER_MM);

  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = `position:fixed;left:-20000px;top:0;width:${pageWpx}px;height:${pageHpx}px;border:0;opacity:0;pointer-events:none`;
  document.body.appendChild(frame);
  // html2canvas finds each font's baseline with a tiny inline image placed in the app's own page. The app's CSS makes
  // images `display:block`, which gives a wrong baseline and draws all text too low in its box.
  const inlineProbe = document.createElement("style");
  inlineProbe.textContent = 'body>div>img[src^="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP"]{display:inline!important}';
  document.head.appendChild(inlineProbe);

  try {
    const d = frame.contentWindow!.document;
    d.open();
    d.write(prepareHtml(html, opts.widthMm));
    d.close();
    // html2canvas draws collapsed table borders twice; single 1px lines look the same as on paper.
    // The quotation's footer is "fixed to the page bottom" for printing; in a PDF it becomes a normal
    // block that the spacer below pushes to the foot of the last page.
    const fix = d.createElement("style");
    fix.textContent =
      // (The Bill of Supply grid, .items.bos, already draws single column lines and is left alone.)
      ".doc-table,.fee-table,.items:not(.bos){border-collapse:separate!important;border-spacing:0!important;border-top:1px solid #777;border-left:1px solid #777;border-right:0!important;border-bottom:0!important}" +
      ".doc-table th,.doc-table td,.fee-table th,.fee-table td,.items:not(.bos) th,.items:not(.bos) td{border-width:0 1px 1px 0!important}" +
      // The Total row keeps its top line, and a quotation's table (it has no Total row) its bottom line.
      ".items:not(.bos) tbody tr.tot td{border-top-width:1px!important}" +
      ".isq .items:not(.bos) tfoot.close td{border-width:1px 0 0 0!important}" +
      // The company footer is fixed to every printed page; here it is laid out once at the very end and copied onto
      // each PDF page below. The frame's <tfoot> then only needs the plain bottom margin.
      `.pfoot{position:static!important;margin:0 ${MARGIN_MM}mm!important}.frame>tfoot>tr>td{height:${MARGIN_MM}mm!important}` +
      `.isq .bottom{position:static!important;margin:5mm ${MARGIN_MM}mm 0!important;padding-bottom:${MARGIN_MM}mm!important}` +
      ".isq .frame>tfoot>tr>td{height:0!important}";
    d.head.appendChild(fix);
    singleLines(d);
    let spacer: HTMLElement | null = null;
    if (opts.fit) {
      const content = d.querySelector(opts.fit.content) as HTMLElement | null;
      if (content) content.style.minHeight = "0px";
      spacer = d.querySelector(opts.fit.spacer) as HTMLElement | null;
    } else {
      const footer = d.querySelector(".isq .bottom");
      if (footer) {
        spacer = d.createElement("div");
        footer.parentNode!.insertBefore(spacer, footer);
      }
    }
    /** Everything after this element (the totals and signatures) stays together on one page. */
    const keepAfter = spacer;
    if (spacer) {
      spacer.style.flex = "0 0 auto";
      spacer.style.height = "0px";
    }
    await waitForImages(d);
    if (opts.fit?.shrink) shrinkToFit(d, opts.fit.shrink);
    alignTotals(d);

    const marginCss = MARGIN_MM * PX_PER_MM;
    // The letterhead (the frame's <thead>) and the items table's column headings print at the top of every page;
    // later PDF pages get copies of them drawn above their content, the same as the print preview.
    const headEl = d.querySelector(".frame>thead>tr>td.ph") as HTMLElement | null;
    /** Every table that can run over a page: its headings are repeated and it is closed where a page ends. */
    const tables = Array.from(d.querySelectorAll<HTMLTableElement>("table.it, table.items, table.led")).filter((t) => t.tHead);
    const repeatEl = opts.fit?.repeat ? (d.querySelector(opts.fit.repeat) as HTMLElement | null) : null;
    const footEl = d.querySelector(".pfoot") as HTMLElement | null;
    const footGap = 3 * PX_PER_MM;
    // Safari leaves extra room under the quotation's table. Whatever the browser adds, the terms start 4 mm below it.
    const terms = d.querySelector<HTMLElement>(".isq .bottom");
    const closeGap = () => {
      const table = terms && d.querySelector("table.items");
      if (!terms || !table) return;
      const extra = terms.getBoundingClientRect().top - table.getBoundingClientRect().bottom - 4 * PX_PER_MM;
      if (Math.abs(extra) < 1) return;
      const now = parseFloat(d.defaultView?.getComputedStyle(terms).marginTop || "0") || 0;
      terms.style.setProperty("margin-top", `${now - extra}px`, "important");
    };
    const measure = () => {
      closeGap();
      const rows: Span[] = Array.from(d.querySelectorAll("tr"))
        .filter((tr) => !tr.querySelector("tr")) // real table rows, not the layout rows wrapping the page
        .map((tr) => {
          const r = tr.getBoundingClientRect();
          return { top: r.top, bottom: r.bottom };
        });
      // Not the body's own height: a document without a doctype stretches its body to the whole frame.
      const bodyH = Math.ceil(Math.max(...Array.from(d.body.children).map((el) => el.getBoundingClientRect().bottom)));
      const fr = footEl?.getBoundingClientRect();
      const foot = fr ? { top: fr.top, bottom: fr.bottom } : null;
      // Everything above the footer is paginated; the footer is drawn on every page.
      const total = foot ? Math.floor(foot.top) - 1 : bodyH; // stop short of the footer's top rule
      const keepFrom = keepAfter ? keepAfter.getBoundingClientRect().bottom : null;
      const head = headEl ? headEl.getBoundingClientRect().bottom : 0;
      // The headings band starts at the table's top edge so it keeps the table's top rule.
      const repeats = tables.map((t) => {
        const rr = t.tHead!.getBoundingClientRect();
        const tb = t.getBoundingClientRect();
        return { top: Math.min(rr.top, tb.top), bottom: rr.bottom, tableBottom: tb.bottom, left: tb.left, right: tb.right };
      });
      return { rows, total, bodyH, keepFrom, head, repeats, foot };
    };

    // 1) Work out where the pages break; 2) stretch the spacer so the bottom block fills the last page.
    let m = measure();
    /** The table a page starting at `y` carries on from the page before, if any. */
    const tableAt = (y: number) => m.repeats.find((r) => y > r.bottom - 1 && y < r.tableBottom - 1);
    /** Space taken at the top of a later page whose content starts at `y`: letterhead (or the plain margin) + column headings. */
    const topFor = (y: number) => {
      const r = tableAt(y);
      return (m.head || marginCss) + (r ? r.bottom - r.top : 0);
    };
    /** Room kept free above the bottom margin of every page for the company footer. */
    const footFor = () => (m.foot ? m.foot.bottom - m.foot.top + footGap : 0);
    const split = () => paginate(m.total, m.rows, pageHpx, marginCss, m.keepFrom, topFor, footFor());
    if (opts.fit)
      tightenToSavePage(d, () => {
        m = measure();
        return split().length;
      });
    m = measure();
    let slices = split();
    // Growing the spacer can move a page break, so settle it in a few passes.
    // The table runs down to the totals on the last page too, however many pages there are, but the filler
    // must never add a page (that would leave a page of empty column lines): if it does, it is cut back to the
    // tallest height that keeps the page count.
    // No page may hold only the Total row / totals under an empty table: when every item row ends before the
    // last page, a pad row moves the last two items on to it.
    const itemsTable = (repeatEl?.closest("table") ?? d.querySelector("table.led")) as HTMLTableElement | null;
    const itemRows = Array.from(itemsTable?.tBodies[0]?.rows ?? []).filter((r) => !r.classList.contains("fill") && !r.classList.contains("tot"));
    if (slices.length > 1 && itemRows.length > 1) {
      const lastStart = slices[slices.length - 1][0];
      // Where the page before really runs out of room (it may have been cut short to keep the bottom block whole).
      const [prevStart] = slices[slices.length - 2];
      const pageEnd = prevStart + pageHpx - (slices.length === 2 ? 0 : topFor(prevStart)) - marginCss - footFor();
      if (itemRows[itemRows.length - 1].getBoundingClientRect().bottom <= lastStart + 1) {
        const first = itemRows[itemRows.length - Math.min(2, itemRows.length - 1)];
        const push = Math.floor(pageEnd - first.getBoundingClientRect().top);
        if (push > 0) {
          const pad = d.createElement("tr");
          pad.className = "fill";
          pad.innerHTML = `<td style="height:${push}px"></td>`.repeat(first.cells.length || 1);
          first.parentElement!.insertBefore(pad, first);
          m = measure();
          slices = paginate(m.total, m.rows, pageHpx, marginCss, m.keepFrom, topFor, footFor());
        }
      }
    }
    const pagesBefore = slices.length;
    // Over several pages the totals follow straight after the last rows: no long run of empty table on the last page.
    // Only the signatures (`.signpush` is the empty block above them) go down to the foot of the last page.
    if (slices.length > 1 && opts.fit) spacer = d.querySelector<HTMLElement>(".signpush");
    const setSpacer = (h: number) => {
      spacer!.style.height = `${Math.max(0, Math.floor(h))}px`;
      m = measure();
      slices = paginate(m.total, m.rows, pageHpx, marginCss, m.keepFrom, topFor, footFor());
    };
    for (let pass = 0; spacer && pass < 5; pass++) {
      const last = slices[slices.length - 1];
      const room = pageHpx - (slices.length === 1 ? 0 : topFor(last[0])) - footFor();
      const gap = Math.floor(last[0] + room - m.total - 2);
      if (Math.abs(gap) < 1) break;
      setSpacer((parseFloat(spacer.style.height) || 0) + gap);
    }
    if (spacer && slices.length > pagesBefore) {
      let lo = 0;
      let hi = parseFloat(spacer.style.height) || 0;
      while (hi - lo > 2) {
        const mid = (lo + hi) / 2;
        setSpacer(mid);
        if (slices.length > pagesBefore) hi = mid;
        else lo = mid;
      }
      setSpacer(lo);
    }
    frame.style.height = `${Math.max(m.bodyH, pageHpx)}px`;
    await new Promise((r) => requestAnimationFrame(() => r(null)));

    const scale = 2;
    /** Draw the band [from, to] (CSS px) of the document. */
    const drawBand = async (from: number, to: number) => ({
      from,
      canvas: await html2canvas(d.body, {
        scale,
        useCORS: true,
        backgroundColor: "#ffffff",
        width: pageWpx,
        y: from,
        height: to - from,
        windowWidth: pageWpx,
        windowHeight: Math.max(m.bodyH, pageHpx),
        logging: false,
      }),
    });
    type Band = Awaited<ReturnType<typeof drawBand>>;
    /** Copy [from, to] of a band onto a page canvas, `atPx` from the top of the page. */
    const copy = (page: CanvasRenderingContext2D, band: Band, from: number, to: number, atPx: number) => {
      const sy = Math.round((from - band.from) * scale);
      const sh = Math.max(1, Math.min(band.canvas.height, Math.round((to - band.from) * scale)) - sy);
      page.drawImage(band.canvas, 0, sy, band.canvas.width, sh, 0, Math.round(atPx * scale), band.canvas.width, sh);
    };
    /** A piece needed on several pages (letterhead, column headings, footer), kept as a band of its own. */
    const piece = (band: Band, from: number, to: number): Band => {
      const own = document.createElement("canvas");
      own.width = band.canvas.width;
      own.height = Math.max(1, Math.round((to - from) * scale));
      const g = own.getContext("2d")!;
      g.fillStyle = "#fff";
      g.fillRect(0, 0, own.width, own.height);
      copy(g, band, from, to, 0);
      return { from, canvas: own };
    };

    const pdf = new jsPDF({ orientation: landscape ? "landscape" : "portrait", unit: "mm", format: "a4" });
    const pages: Blob[] = [];
    const tallest = MAX_CANVAS_PX / (pageWpx * scale * scale);
    const whole = m.bodyH <= tallest ? await drawBand(0, m.bodyH) : null;
    const footBand = m.foot ? (whole ?? (await drawBand(Math.floor(m.foot.top), m.bodyH))) : null;
    let band = whole;
    let bandEnd = whole ? m.bodyH : 0;
    let headBand: Band | null = null;
    const headings = new Map<number, Band>();

    for (let page = 0; page < slices.length; page++) {
      const [start, end] = slices[page];
      if (!band || end > bandEnd) {
        // As many whole pages as one canvas can hold.
        let last = page;
        while (last + 1 < slices.length && slices[last + 1][1] - start <= tallest) last++;
        bandEnd = Math.ceil(slices[last][1]);
        band = await drawBand(Math.floor(start), bandEnd);
      }
      if (page === 0 && m.head) headBand = piece(band, 0, m.head);
      const sheet = document.createElement("canvas");
      sheet.width = pageWpx * scale;
      sheet.height = pageHpx * scale;
      const g = sheet.getContext("2d")!;
      g.fillStyle = "#fff";
      g.fillRect(0, 0, sheet.width, sheet.height);

      let at = 0; // page 1 carries its own margin and letterhead
      if (page > 0) {
        at = marginCss;
        if (headBand) {
          copy(g, headBand, 0, m.head, 0); // top margin + letterhead
          at = m.head;
        }
        const r = tableAt(start);
        const heading = r && headings.get(r.top);
        if (r && heading) {
          copy(g, heading, r.top, r.bottom, at); // the table's column headings
          at += r.bottom - r.top;
        }
      }
      copy(g, band, start, end, at);
      for (const r of m.repeats) if (r.top >= start - 1 && r.bottom <= end) headings.set(r.top, piece(band, r.top, r.bottom));
      // The page ends inside a table: close it with a line, as the printed copy does.
      const open = m.repeats.find((r) => end > r.bottom + 1 && end < r.tableBottom - 1);
      if (open) {
        g.fillStyle = LINE_COLOR;
        g.fillRect(Math.round(open.left * scale), Math.round((at + end - start) * scale) - scale, Math.round((open.right - open.left) * scale), scale);
      }
      if (footBand && m.foot) copy(g, footBand, m.foot.top, m.foot.bottom, pageHpx - marginCss - (m.foot.bottom - m.foot.top)); // company footer

      const jpeg = await new Promise<Blob | null>((done) => sheet.toBlob(done, "image/jpeg", 0.92));
      if (!jpeg) throw new Error("Couldn't draw the document.");
      if (page > 0) pdf.addPage();
      pdf.addImage(new Uint8Array(await jpeg.arrayBuffer()), "JPEG", 0, 0, pageW, pageH);
      pages.push(jpeg);
      sheet.width = sheet.height = 0; // hand the memory back at once (phones have little)
    }

    return { file: new File([pdf.output("blob")], fileName, { type: "application/pdf" }), pages };
  } finally {
    inlineProbe.remove();
    frame.remove();
  }
}

type Span = { top: number; bottom: number };

/**
 * Splits a document `total` px tall into page slices [start, end]. Page 1 starts with the document's
 * own top margin; every later page gets `topFor(y)` added on top (the margin, or the repeated letterhead and
 * column headings), and every page keeps `foot` px free above its bottom margin for the company footer;
 * every page but the last also keeps the margin at the bottom. Cuts fall between table rows (or through a tall empty filler row), and everything
 * from `keepFrom` on (the bottom block) stays together on one page.
 */
function paginate(
  total: number,
  rows: Span[],
  pageH: number,
  margin: number,
  keepFrom: number | null,
  topFor: (y: number) => number = () => margin,
  foot = 0
) {
  const slices: [number, number][] = [];
  let y = 0;
  while (y < total - 1 && slices.length < 60) {
    const top = slices.length === 0 ? 0 : topFor(y);
    let end: number;
    if (y + pageH - top - foot >= total) {
      end = total; // everything left fits: last page
    } else {
      const room = pageH - top - margin - foot;
      end = y + room;
      if (keepFrom !== null && keepFrom > y + 1 && end > keepFrom) {
        end = keepFrom; // don't split the bottom block
      } else {
        const crossing = rows.find((r) => r.top < end && r.bottom > end);
        const tallFiller = crossing && crossing.bottom - crossing.top > 150;
        if (!tallFiller) {
          const brk = rows
            .map((r) => r.bottom)
            .filter((b) => b > y + room * 0.5 && b <= end)
            .sort((a, b) => a - b)
            .pop();
          if (brk) end = brk;
        }
      }
    }
    slices.push([y, end]);
    y = end;
  }
  return slices;
}

export type ShareOutcome = "shared" | "cancelled" | "downloaded" | "needs-tap";

/** Share a file via the device share sheet; fall back to downloading it. */
export async function shareFile(file: File, text?: string): Promise<ShareOutcome> {
  if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name.replace(/\.pdf$/, ""), text });
      return "shared";
    } catch (err) {
      const name = (err as Error)?.name;
      if (name === "AbortError") return "cancelled";
      // Some browsers only allow sharing straight after a tap; making the PDF took too long.
      if (name === "NotAllowedError") return "needs-tap";
    }
  }
  saveFile(file);
  return "downloaded";
}

/** Download a file. */
export function saveFile(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Build the PDF of whatever `print` would print. */
export async function makePdf(print: () => void, title: string): Promise<File> {
  const doc = captureDocument(print);
  if (!doc) throw new Error("Nothing to share.");
  return (await renderDocument(doc, pdfName(title))).file;
}

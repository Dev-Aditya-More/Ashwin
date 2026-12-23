// Turns any print template into a real PDF file in the browser (no server, no print dialog),
// so documents can be shared straight to WhatsApp / e-mail as a PDF attachment.

import { alignTotals, captureDocument, prepareHtml, shrinkToFit, type CapturedDocument } from "@/lib/print/frame";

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

/** Render a captured document to an A4 PDF (portrait, or landscape for wide documents). */
export async function documentToPdf({ html, opts }: CapturedDocument, fileName: string): Promise<File> {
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
      // The company footer is fixed to every printed page; here it is laid out once at the very end and copied onto
      // each PDF page below. The frame's <tfoot> then only needs the plain bottom margin.
      `.pfoot{position:static!important;margin:0 ${MARGIN_MM}mm!important}.frame>tfoot>tr>td{height:${MARGIN_MM}mm!important}` +
      `.isq .bottom{position:static!important;margin:0 ${MARGIN_MM}mm!important;padding-bottom:${MARGIN_MM}mm!important}` +
      ".isq .frame>tfoot>tr>td{height:0!important}";
    d.head.appendChild(fix);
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
    const repeatEl = opts.fit?.repeat ? (d.querySelector(opts.fit.repeat) as HTMLElement | null) : null;
    const footEl = d.querySelector(".pfoot") as HTMLElement | null;
    const footGap = 3 * PX_PER_MM;
    const measure = () => {
      const rows: Span[] = Array.from(d.querySelectorAll("tr"))
        .filter((tr) => !tr.querySelector("tr")) // real table rows, not the layout rows wrapping the page
        .map((tr) => {
          const r = tr.getBoundingClientRect();
          return { top: r.top, bottom: r.bottom };
        });
      const bodyH = Math.ceil(d.body.getBoundingClientRect().height);
      const fr = footEl?.getBoundingClientRect();
      const foot = fr ? { top: fr.top, bottom: fr.bottom } : null;
      // Everything above the footer is paginated; the footer is drawn on every page.
      const total = foot ? Math.floor(foot.top) - 1 : bodyH; // stop short of the footer's top rule
      const keepFrom = spacer ? spacer.getBoundingClientRect().bottom : null;
      const head = headEl ? headEl.getBoundingClientRect().bottom : 0;
      const rr = repeatEl?.getBoundingClientRect();
      const tb = repeatEl?.closest("table")?.getBoundingClientRect();
      // The headings band starts at the table's top edge so it keeps the table's top rule.
      const repeat = rr && tb ? { top: Math.min(rr.top, tb.top), bottom: rr.bottom, tableBottom: tb.bottom, left: tb.left, right: tb.right } : null;
      return { rows, total, bodyH, keepFrom, head, repeat, foot };
    };

    // 1) Work out where the pages break; 2) stretch the spacer so the bottom block fills the last page.
    let m = measure();
    /** Space taken at the top of a later page whose content starts at `y`: letterhead (or the plain margin) + column headings. */
    const topFor = (y: number) =>
      (m.head || marginCss) + (m.repeat && y > m.repeat.bottom - 1 && y < m.repeat.tableBottom - 1 ? m.repeat.bottom - m.repeat.top : 0);
    /** Room kept free above the bottom margin of every page for the company footer. */
    const footFor = () => (m.foot ? m.foot.bottom - m.foot.top + footGap : 0);
    let slices = paginate(m.total, m.rows, pageHpx, marginCss, m.keepFrom, topFor, footFor());
    // Growing the spacer can move a page break, so settle it in a few passes.
    // The table runs down to the totals on the last page too, however many pages there are, but the filler
    // must never add a page (that would leave a page of empty column lines): if it does, it is cut back to the
    // tallest height that keeps the page count.
    // No page may hold only the Total row / totals under an empty table: when every item row ends before the
    // last page, a pad row moves the last two items on to it.
    const itemsTable = repeatEl?.closest("table") as HTMLTableElement | null;
    const itemRows = Array.from(itemsTable?.tBodies[0]?.rows ?? []).filter((r) => !r.classList.contains("fill") && !r.classList.contains("tot"));
    if (slices.length > 1 && itemRows.length > 1) {
      const lastStart = slices[slices.length - 1][0];
      if (itemRows[itemRows.length - 1].getBoundingClientRect().bottom <= lastStart + 1) {
        const first = itemRows[itemRows.length - Math.min(2, itemRows.length - 1)];
        const push = Math.ceil(lastStart - first.getBoundingClientRect().top + 2);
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
    const canvas = await html2canvas(d.body, {
      scale,
      useCORS: true,
      backgroundColor: "#ffffff",
      width: pageWpx,
      height: m.bodyH,
      windowWidth: pageWpx,
      windowHeight: Math.max(m.bodyH, pageHpx),
      logging: false,
    });

    const pdf = new jsPDF({ orientation: landscape ? "landscape" : "portrait", unit: "mm", format: "a4" });
    /** Copy the band [from, to] (CSS px) of the rendered document onto the current PDF page, `atPx` from its top. */
    const draw = (from: number, to: number, atPx: number) => {
      const sy = Math.round(from * scale);
      const sh = Math.max(1, Math.min(canvas.height, Math.round(to * scale)) - sy);
      const slice = document.createElement("canvas");
      slice.width = canvas.width;
      slice.height = sh;
      slice.getContext("2d")!.drawImage(canvas, 0, sy, canvas.width, sh, 0, 0, canvas.width, sh);
      pdf.addImage(slice.toDataURL("image/jpeg", 0.92), "JPEG", 0, atPx / PX_PER_MM, pageW, sh / scale / PX_PER_MM);
    };
    const r = m.repeat;
    slices.forEach(([start, end], page) => {
      let at = 0; // page 1 carries its own margin and letterhead
      if (page > 0) {
        pdf.addPage();
        at = marginCss;
        if (m.head) {
          draw(0, m.head, 0); // top margin + letterhead
          at = m.head;
        }
        if (r && start > r.bottom - 1 && start < r.tableBottom - 1) {
          draw(r.top, r.bottom, at); // the items table's column headings
          at += r.bottom - r.top;
        }
      }
      draw(start, end, at);
      // The page ends inside the items table: close it with a line, as the printed copy does.
      if (r && end > r.bottom + 1 && end < r.tableBottom - 1) {
        const y = (at + end - start) / PX_PER_MM;
        pdf.setDrawColor(119, 119, 119);
        pdf.setLineWidth(0.26);
        pdf.line(r.left / PX_PER_MM, y, r.right / PX_PER_MM, y);
      }
      if (m.foot) draw(m.foot.top, m.foot.bottom, pageHpx - marginCss - (m.foot.bottom - m.foot.top)); // company footer
    });

    return new File([pdf.output("blob")], fileName, { type: "application/pdf" });
  } finally {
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
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return "downloaded";
}

/** Build the PDF of whatever `print` would print. */
export async function makePdf(print: () => void, title: string): Promise<File> {
  const doc = captureDocument(print);
  if (!doc) throw new Error("Nothing to share.");
  return documentToPdf(doc, pdfName(title));
}

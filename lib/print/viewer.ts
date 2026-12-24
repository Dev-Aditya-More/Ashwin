// Phones and tablets: shows a document as finished A4 pages inside the app. Mobile browsers (Safari above all)
// add the web address, time and page number to a printed web page and break its pages their own way; pages made
// by renderDocument look the same on every device, and the same PDF is what gets shared, saved or printed.

import { esc, prepareHtml, showBusy, type CapturedDocument } from "@/lib/print/frame";
import { pdfName, renderDocument, saveFile, shareFile } from "@/lib/print/pdf";

const isAndroid = () => /Android/i.test(navigator.userAgent);

let closeOpen: (() => void) | null = null;

/** Builds the pages and opens them. Throws when they cannot be made, so the caller can fall back to printing. */
export async function viewDocument(doc: CapturedDocument): Promise<void> {
  const title = doc.opts.title || "Document";
  const hideBusy = showBusy("Preparing document…");
  try {
    const { file, pages } = await renderDocument(doc, pdfName(title));
    openViewer(title, file, pages, (doc.opts.widthMm ?? 210) > 250);
  } finally {
    hideBusy();
  }
}

function openViewer(title: string, file: File, pages: Blob[], landscape: boolean) {
  closeOpen?.();
  const urls = pages.map((p) => URL.createObjectURL(p));
  const canShare = !!navigator.canShare?.({ files: [file] });
  const btn = "flex:none;height:40px;padding:0 14px;border-radius:10px;font:600 14px system-ui,sans-serif;cursor:pointer;";
  const plain = btn + "background:#fff;border:1px solid #d1d5db;color:#222";

  const o = document.createElement("div");
  o.id = "docViewer";
  o.setAttribute("role", "dialog");
  o.setAttribute("aria-modal", "true");
  o.setAttribute("aria-label", title);
  o.style.cssText = "position:fixed;inset:0;z-index:2147482000;display:flex;flex-direction:column;background:#e5e7eb;pointer-events:auto";
  o.innerHTML =
    `<div style="flex:none;display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top) + 8px) 12px 8px;background:#fff;border-bottom:1px solid #d1d5db">` +
    `<button type="button" data-a="close" aria-label="Close" style="${plain};padding:0 13px">✕</button>` +
    `<div style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:600 14px system-ui,sans-serif;color:#111">${esc(title)}</div></div>` +
    `<div style="flex:1;min-height:0;overflow:auto;-webkit-overflow-scrolling:touch;padding:12px">` +
    urls
      .map((u, i) => `<img src="${u}" alt="Page ${i + 1} of ${urls.length}" style="display:block;width:100%;max-width:900px;height:auto;aspect-ratio:${landscape ? "297/210" : "210/297"};margin:0 auto 12px;background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.2)">`)
      .join("") +
    `</div><div style="flex:none;display:flex;justify-content:center;gap:8px;padding:8px 12px calc(env(safe-area-inset-bottom) + 8px);background:#fff;border-top:1px solid #d1d5db">` +
    // On an iPhone or iPad the share sheet itself has Print and Save to Files.
    (isAndroid() || !canShare ? `<button type="button" data-a="print" style="${plain}">Print</button><button type="button" data-a="save" style="${plain}">Save PDF</button>` : "") +
    (canShare ? `<button type="button" data-a="share" style="${btn}background:#813C95;border:0;color:#fff">${isAndroid() ? "Share" : "Share / Print / Save"}</button>` : "") +
    `</div>`;
  document.body.appendChild(o);
  const scroll = document.documentElement.style.overflow;
  document.documentElement.style.overflow = "hidden";

  const close = () => {
    if (closeOpen !== close) return;
    closeOpen = null;
    window.removeEventListener("popstate", close);
    document.removeEventListener("keydown", onKey);
    document.documentElement.style.overflow = scroll;
    o.remove();
    urls.forEach((u) => URL.revokeObjectURL(u));
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") history.back();
  };
  closeOpen = close;
  // The phone's Back button closes the document instead of leaving the page behind it.
  history.pushState(history.state, "", location.href);
  window.addEventListener("popstate", close);
  document.addEventListener("keydown", onKey);

  o.addEventListener("click", (e) => {
    const a = (e.target as HTMLElement).closest<HTMLElement>("[data-a]")?.dataset.a;
    if (a === "close") history.back();
    if (a === "share") void shareFile(file);
    if (a === "save") saveFile(file);
    if (a === "print") printPages(urls, title, landscape);
  });
  (o.querySelector("[data-a=close]") as HTMLElement).focus();
}

/** Prints the finished pages, one per sheet with no page margin, so the browser has no room for its own header. */
function printPages(urls: string[], title: string, landscape: boolean) {
  document.getElementById("printFrame")?.remove();
  const f = document.createElement("iframe");
  f.id = "printFrame";
  f.setAttribute("aria-hidden", "true");
  f.style.cssText = "position:fixed;left:-12000px;top:0;width:210mm;height:1123px;border:0;opacity:0";
  document.body.appendChild(f);
  const [w, h] = landscape ? [297, 210] : [210, 297];
  const d = f.contentWindow!.document;
  d.open();
  d.write(
    prepareHtml(
      `<html><head><title>${esc(title)}</title><style>@page{size:A4 ${landscape ? "landscape" : "portrait"};margin:0}body{margin:0}img{display:block;width:${w}mm;height:${h - 0.5}mm;break-after:page}img:last-child{break-after:auto}</style></head><body>${urls.map((u) => `<img src="${u}">`).join("")}</body></html>`
    )
  );
  d.close();
  void Promise.all(Array.from(d.images).map((i) => i.decode().catch(() => {}))).then(() => {
    f.contentWindow!.focus();
    f.contentWindow!.print();
  });
}

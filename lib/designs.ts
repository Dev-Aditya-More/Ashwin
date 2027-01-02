// Pictures of windows and doors for the Measurement Book, the Estimate and the Detail Sheet. They are drawn here, in
// the shape of the measured size, so nothing has to be uploaded.

/** What fills one panel, left to right: glass, net, louvers, or a glass door / openable leaf with its hinge side. */
type Panel = "glass" | "net" | "louver" | "leafL" | "leafR" | "doorL" | "doorR";
type Design = { label: string; panels: Panel[]; /** Panels slide, so each has a handle. */ slides?: boolean };

export const DESIGNS: Record<string, Design> = {
  "2g": { label: "2 Glass", panels: ["glass", "glass"], slides: true },
  "3g": { label: "3 Glass", panels: ["glass", "glass", "glass"], slides: true },
  "4g": { label: "4 Glass", panels: ["glass", "glass", "glass", "glass"], slides: true },
  "1g1n": { label: "1 Glass + 1 Net", panels: ["glass", "net"], slides: true },
  "2g1n": { label: "2 Glass + 1 Net", panels: ["glass", "glass", "net"], slides: true },
  "3g1n": { label: "3 Glass + 1 Net", panels: ["glass", "glass", "glass", "net"], slides: true },
  "2g2n": { label: "2 Glass + 2 Net", panels: ["glass", "net", "net", "glass"], slides: true },
  fixed: { label: "Fixed Glass", panels: ["glass"] },
  open1: { label: "Openable, 1 Leaf", panels: ["leafL"] },
  open2: { label: "Openable, 2 Leaves", panels: ["leafL", "leafR"] },
  door1: { label: "Single Door", panels: ["doorL"] },
  door2: { label: "Double Door", panels: ["doorL", "doorR"] },
  partition: { label: "Partition", panels: ["glass", "glass", "glass"] },
  louver: { label: "Louvers", panels: ["louver"] },
  louvernet: { label: "Louvers + Net", panels: ["louver", "net"] },
  net: { label: "Net Only", panels: ["net"] },
};

/** The picture that usually goes with a product, filled in when the product is picked. "" when none fits. */
export function designForProduct(product: string): string {
  const p = product.toLowerCase();
  const track = p.match(/([234])\s*track/)?.[1];
  if (track) return p.includes("net") ? { "2": "1g1n", "3": "2g1n", "4": "3g1n" }[track]! : `${track}g`;
  if (p.includes("louver")) return p.includes("net") ? "louvernet" : "louver";
  if (p.includes("partition")) return "partition";
  if (p.includes("french")) return "door2";
  if (p.includes("door")) return "door1";
  if (p.includes("openable")) return "open2";
  if (p.includes("fixed") || p.includes("glazing")) return "fixed";
  if (/\bnet\b/.test(p)) return "net";
  return "";
}

const FRAME = "#8a8c33";
const EDGE = "#55571c";

/**
 * The drawing as an image address, with its size in pixels to fit a `maxW` by `maxH` box. Width and height follow the
 * measured opening; a very long or very tall one is drawn less extreme so its panels stay readable.
 * Null for no picture or an unknown one.
 */
export function designImage(key: string | null | undefined, widthIn: number, heightIn: number, maxW = 84, maxH = 64): { src: string; width: number; height: number } | null {
  const design = key && Object.hasOwn(DESIGNS, key) ? DESIGNS[key] : null;
  if (!design) return null;
  const ratio = Math.min(2.2, Math.max(0.5, widthIn > 0 && heightIn > 0 ? widthIn / heightIn : 1.3));
  const width = Math.round(Math.min(maxW, maxH * ratio));
  const height = Math.round(width / ratio);
  const W = 200, H = Math.round(200 / ratio), T = 9, B = 5;
  const pw = (W - 2 * T) / design.panels.length, ph = H - 2 * T;
  const line = (x1: number, y1: number, x2: number, y2: number, w = 1.5) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${EDGE}" stroke-width="${w}"/>`;
  const panel = (kind: Panel, i: number) => {
    const x = T + i * pw, y = T;
    const gx = x + B, gy = y + B, gw = pw - 2 * B, gh = ph - 2 * B;
    const mid = gy + gh / 2;
    let out = `<rect x="${x}" y="${y}" width="${pw}" height="${ph}" fill="${FRAME}" stroke="${EDGE}"/>`;
    out += `<rect x="${gx}" y="${gy}" width="${gw}" height="${gh}" fill="url(#${kind === "net" ? "n" : "g"})" stroke="${EDGE}"/>`;
    if (kind === "louver") for (let k = 1; k < 8; k++) out += line(gx, gy + (gh * k) / 8, gx + gw, gy + (gh * k) / 8, 3);
    const left = kind === "leafL" || kind === "doorL";
    // The lines meet on the hinge side, as on a shop drawing.
    if (kind === "leafL" || kind === "leafR") out += line(left ? gx + gw : gx, gy, left ? gx : gx + gw, mid) + line(left ? gx + gw : gx, gy + gh, left ? gx : gx + gw, mid);
    if (kind === "doorL" || kind === "doorR") out += `<rect x="${left ? gx + gw - 9 : gx + 4}" y="${mid - gh * 0.12}" width="5" height="${gh * 0.24}" rx="2" fill="#fff" stroke="${EDGE}"/>`;
    if (design.slides) out += `<rect x="${i === design.panels.length - 1 ? x + pw - 4.5 : x + 0.5}" y="${mid - 9}" width="4" height="18" rx="1.5" fill="#fff" stroke="${EDGE}"/>`;
    return out;
  };
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width * 4}" height="${height * 4}" viewBox="0 0 ${W} ${H}"><defs>` +
    `<linearGradient id="g" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#8fc4ec"/><stop offset=".55" stop-color="#b5def7"/><stop offset="1" stop-color="#86bbe6"/></linearGradient>` +
    `<pattern id="n" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#fafafa"/><path d="M0 0L6 6M6 0L0 6" stroke="#b4b4b4" stroke-width=".7"/></pattern></defs>` +
    `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="${FRAME}" stroke="${EDGE}" stroke-width="2"/>${design.panels.map(panel).join("")}</svg>`;
  return { src: `data:image/svg+xml,${encodeURIComponent(svg)}`, width, height };
}

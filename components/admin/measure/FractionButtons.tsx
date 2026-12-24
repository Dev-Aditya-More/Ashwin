"use client";

/** Fractions offered as one-tap buttons, handy on a phone keyboard. */
const FRACTIONS = ["1/8", "1/4", "3/8", "1/2", "5/8", "3/4", "7/8"];

/** Puts a fraction after the whole inches already typed: "45" or "45 1/4" + "3/8" → "45 3/8". */
export const withFraction = (v: string, f: string) => {
  const whole = String(v ?? "").trim().split(/[\s-]+/)[0].replace(/[^\d]/g, "");
  return whole ? `${whole} ${f}` : f;
};

/** The "Add to Height: 1/8 1/4 …" row under a register of sizes. The size field keeps the cursor. */
export function FractionButtons({ label, onPick }: { label: string; onPick: (fraction: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs text-[var(--text-muted)] mr-1">Add to {label}:</span>
      {FRACTIONS.map((f) => (
        <button
          key={f}
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onPick(f)}
          className="h-8 min-w-11 rounded-md border border-[var(--border)] bg-white px-2 text-sm font-medium hover:bg-[var(--bg-2)] active:bg-[var(--bg-2)]"
        >
          {f}
        </button>
      ))}
    </div>
  );
}

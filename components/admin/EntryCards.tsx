import Link from "next/link";
import { EntryDate } from "@/components/admin/EntryDate";

export type EntryCard = { id: string; title: string; href?: string; date: string; at?: string | null; what: string; note?: string; amount: string; tone?: string };

/** Entries as a simple list for phones, where a wide table would need sideways scrolling. */
export function EntryCards({ rows, empty }: { rows: EntryCard[]; empty: string }) {
  return (
    <ul className="divide-y divide-[var(--border)] md:hidden">
      {rows.map((r) => (
        <li key={r.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
          <div className="min-w-0">
            <p className="break-words font-medium">{r.href ? <Link href={r.href} className="hover:underline">{r.title}</Link> : r.title}</p>
            <p className="break-words text-xs text-[var(--text-muted)]">{[r.what, r.note].filter(Boolean).join(" · ")}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className={`font-semibold tabular-nums ${r.tone ?? ""}`}>{r.amount}</p>
            <div className="text-xs text-[var(--text-muted)]"><EntryDate date={r.date} at={r.at} /></div>
          </div>
        </li>
      ))}
      {rows.length === 0 && <li className="px-4 py-8 text-center text-sm text-[var(--text-muted)]">{empty}</li>}
    </ul>
  );
}

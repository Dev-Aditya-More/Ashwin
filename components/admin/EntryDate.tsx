import { formatDate, savedTime } from "@/lib/format";

/** An entry's date with the time it was saved (India time) in small text under it. */
export function EntryDate({ date, at }: { date: string; at?: string | null }) {
  const time = savedTime(date, at);
  return (
    <span className="whitespace-nowrap">
      {formatDate(date)}
      {time && <span className="block text-[11px] text-[var(--text-muted)]">{time}</span>}
    </span>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowDown, ArrowUp, ChevronDown, Filter, MoreVertical, Search, WrapText, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

/**
 * - list: tick the values to keep (party, issuer, payment mode…)
 * - text: "contains" box (bill no., particulars)
 * - date: from / to (values must be YYYY-MM-DD)
 * - range: min / max (amounts)
 */
export type FilterKind = "list" | "text" | "date" | "range" | "none";

export type Column<T> = {
  id: string;
  header: string;
  /** Plain value used for search, filtering and sorting. */
  value: (row: T) => string | number | null | undefined;
  /** What the cell shows (defaults to the value). */
  cell?: (row: T) => React.ReactNode;
  filter?: FilterKind;
  align?: "right" | "center";
  className?: string;
  /** Place on a phone card: the heading, the small line under it, or the right side. Other columns open with the arrow. */
  card?: "title" | "sub" | "end";
  /** On a phone card, list this detail even when it is empty (it can be added there). */
  showEmpty?: boolean;
};

export type RowAction = { label: string; icon?: LucideIcon; onSelect: () => void; destructive?: boolean; disabled?: boolean };

type FilterValue = { kind: "list"; values: string[] } | { kind: "text"; q: string } | { kind: "date" | "range"; from: string; to: string };

const str = (v: unknown) => (v == null ? "" : String(v));

function matches(v: unknown, f: FilterValue): boolean {
  if (f.kind === "list") return f.values.includes(str(v));
  if (f.kind === "text") return str(v).toLowerCase().includes(f.q.trim().toLowerCase());
  if (f.kind === "date") {
    const d = str(v).slice(0, 10);
    return (!f.from || d >= f.from) && (!f.to || d <= f.to);
  }
  const n = Number(v) || 0;
  return (f.from === "" || n >= Number(f.from)) && (f.to === "" || n <= Number(f.to));
}

const isActive = (f?: FilterValue) =>
  !!f && (f.kind === "list" ? true : f.kind === "text" ? f.q.trim() !== "" : f.from !== "" || f.to !== "");

/** The ⋮ button with a row's actions. */
export function RowMenu({ actions }: { actions: RowAction[] }) {
  if (!actions.length) return null;
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" title="More actions" aria-label="More actions">
          <MoreVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        {actions.map((a, i) => (
          <DropdownMenuItem
            key={i}
            disabled={a.disabled}
            variant={a.destructive ? "destructive" : "default"}
            onSelect={() => setTimeout(a.onSelect, 0)}
          >
            {a.icon && <a.icon className="size-4" />} {a.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ColumnFilter<T>({
  col,
  rows,
  value,
  onChange,
  labelled,
}: {
  /** Show the column's name on the button (phones, which have no column headers). */
  labelled?: boolean;
  col: Column<T>;
  rows: T[];
  value?: FilterValue;
  onChange: (f?: FilterValue) => void;
}) {
  const kind = col.filter ?? "list";
  const [find, setFind] = useState("");
  const options = useMemo(() => {
    if (kind !== "list") return [];
    const all = [...new Set(rows.map((r) => str(col.value(r))))].sort((a, b) => a.localeCompare(b));
    return all;
  }, [rows, col, kind]);
  if (kind === "none") return null;
  const active = isActive(value);
  const shown = options.filter((o) => o.toLowerCase().includes(find.toLowerCase())).slice(0, 60);
  const ticked = value?.kind === "list" ? value.values : options;

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          title={`Filter ${col.header}`}
          className={`inline-flex items-center justify-center hover:bg-[var(--bg-2)] ${labelled ? "h-9 gap-1.5 rounded-full border border-[var(--border)] px-3 text-xs" : "size-6 rounded"} ${active ? "text-[var(--brand)]" : "text-[var(--text-muted)]"}`}
        >
          <Filter className={`size-3.5 ${active ? "fill-current" : ""}`} />
          {labelled && col.header}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60 p-2" onKeyDown={(e) => e.stopPropagation()}>
        <DropdownMenuLabel className="px-1">Filter {col.header}</DropdownMenuLabel>
        {kind === "list" && (
          <>
            {options.length > 8 && (
              <Input className="h-8 mb-1" placeholder="Find…" value={find} onChange={(e) => setFind(e.target.value)} />
            )}
            <div className="max-h-64 overflow-y-auto">
              {shown.map((o) => (
                <DropdownMenuCheckboxItem
                  key={o}
                  checked={ticked.includes(o)}
                  onSelect={(e) => e.preventDefault()}
                  onCheckedChange={(c) => {
                    const next = c ? [...ticked, o] : ticked.filter((x) => x !== o);
                    onChange(next.length === options.length ? undefined : { kind: "list", values: next });
                  }}
                >
                  <span className="truncate">{o || "(blank)"}</span>
                </DropdownMenuCheckboxItem>
              ))}
            </div>
            <DropdownMenuSeparator />
            <div className="flex gap-1">
              <Button type="button" size="sm" variant="ghost" className="flex-1" onClick={() => onChange(undefined)}>
                Select all
              </Button>
              <Button type="button" size="sm" variant="ghost" className="flex-1" onClick={() => onChange({ kind: "list", values: [] })}>
                Clear all
              </Button>
            </div>
          </>
        )}
        {kind === "text" && (
          <Input
            className="h-8"
            autoFocus
            placeholder="Contains…"
            value={value?.kind === "text" ? value.q : ""}
            onChange={(e) => onChange(e.target.value ? { kind: "text", q: e.target.value } : undefined)}
          />
        )}
        {(kind === "date" || kind === "range") && (
          <div className="grid grid-cols-2 gap-1.5">
            {(["from", "to"] as const).map((k) => (
              <label key={k} className="space-y-0.5 text-xs text-[var(--text-muted)]">
                {k === "from" ? (kind === "date" ? "From" : "Min") : kind === "date" ? "To" : "Max"}
                <Input
                  className="h-8 px-1.5"
                  type={kind === "date" ? "date" : "number"}
                  value={value && value.kind === kind ? value[k] : ""}
                  onChange={(e) => {
                    const cur = value && value.kind === kind ? value : { kind, from: "", to: "" };
                    const next = { ...cur, [k]: e.target.value } as FilterValue;
                    onChange(isActive(next) ? next : undefined);
                  }}
                />
              </label>
            ))}
          </div>
        )}
        {kind !== "list" && active && (
          <Button type="button" size="sm" variant="ghost" className="mt-1 w-full" onClick={() => onChange(undefined)}>
            Clear filter
          </Button>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** One row on a phone: what matters most, and every other detail under the arrow. */
export function PhoneCard<T>({
  row,
  columns,
  end,
  actions,
  className = "",
  open,
  onToggle,
}: {
  row: T;
  columns: Column<T>[];
  end?: React.ReactNode;
  actions?: RowAction[];
  className?: string;
  open: boolean;
  onToggle: () => void;
}) {
  const show = (c: Column<T>) => (c.cell ? c.cell(row) : str(c.value(row)));
  const filled = (c: Column<T>) => c.showEmpty || !["", "0"].includes(str(c.value(row)));
  const at = (place: Column<T>["card"]) => columns.filter((c) => c.card === place);
  const details = columns.filter((c) => c.card !== "title" && c.card !== "sub" && (c.card !== "end" || end !== undefined) && filled(c));
  return (
    <li className={`text-sm ${className}`}>
      <div
        className="flex items-start gap-2 py-3 pl-4 pr-2"
        onClick={(e) => {
          // The whole card opens it, except its own links and buttons.
          if (details.length && e.currentTarget.contains(e.target as Node) && !(e.target as HTMLElement).closest("a,button,input,select,label")) onToggle();
        }}
      >
        <div className="min-w-0 flex-1">
          {at("title").map((c) => <div key={c.id} className="break-words font-medium">{show(c)}</div>)}
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-muted)]">
            {at("sub").filter(filled).map((c) => <div key={c.id} className="min-w-0 break-words">{show(c)}</div>)}
          </div>
        </div>
        <div className="shrink-0 text-right tabular-nums">{end ?? at("end").filter(filled).map((c) => <div key={c.id} className={c.className}>{show(c)}</div>)}</div>
        <div className="-my-1 flex shrink-0 items-center">
          {details.length > 0 && (
            <Button type="button" variant="ghost" size="icon-sm" aria-expanded={open} aria-label={open ? "Hide details" : "Show details"} onClick={onToggle}>
              <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} />
            </Button>
          )}
          {actions && <RowMenu actions={actions} />}
        </div>
      </div>
      {open && (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-dashed border-[var(--border)] bg-[var(--bg-2)]/50 px-4 py-3">
          {details.map((c) => (
            <div key={c.id} className="min-w-0">
              <dt className="text-[11px] text-[var(--text-muted)]">{c.header}</dt>
              <dd className="break-words text-[13px]">{show(c)}</dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  );
}

/**
 * One table for every list in the admin: a search box, a filter on each column header (funnel), click a
 * header to sort, and the row's actions tucked into a ⋮ menu instead of a row of buttons.
 */
export function DataTable<T>({
  title,
  rows,
  columns,
  rowKey,
  actions,
  rowClassName,
  toolbar,
  footer,
  cardEnd,
  totals,
  empty = "Nothing here yet.",
  searchPlaceholder = "Search…",
  initialSearch = "",
}: {
  title?: React.ReactNode;
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T, i: number) => string;
  actions?: (row: T) => RowAction[];
  rowClassName?: (row: T) => string;
  /** Extra buttons on the right of the toolbar (New, Print…). */
  toolbar?: React.ReactNode;
  /** A totals row for the rows currently shown. */
  footer?: (shown: T[]) => React.ReactNode;
  /** What the right side of a phone card shows, when one column is not enough. */
  cardEnd?: (row: T) => React.ReactNode;
  /** The totals under the phone cards. */
  totals?: (shown: T[]) => [string, React.ReactNode][];
  empty?: string;
  searchPlaceholder?: string;
  /** Pre-filled search (e.g. ?q= from the top search bar). */
  initialSearch?: string;
}) {
  const [q, setQ] = useState(initialSearch);
  const [filters, setFilters] = useState<Record<string, FilterValue | undefined>>({});
  const [sort, setSort] = useState<{ id: string; dir: 1 | -1 } | null>(null);
  // Long text stays on one line (cut off with "…", full text on hover) unless Wrap is on. One choice for every table.
  const [wrap, setWrap] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the saved choice once after mount (no SSR mismatch)
    setWrap(localStorage.getItem("table-wrap") === "1");
  }, []);
  function toggleWrap() {
    const next = !wrap;
    setWrap(next);
    localStorage.setItem("table-wrap", next ? "1" : "0");
  }

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let out = rows.filter(
      (r) =>
        (!needle || columns.some((c) => str(c.value(r)).toLowerCase().includes(needle))) &&
        columns.every((c) => !filters[c.id] || matches(c.value(r), filters[c.id]!))
    );
    if (sort) {
      const col = columns.find((c) => c.id === sort.id);
      if (col)
        out = [...out].sort((a, b) => {
          const x = col.value(a), y = col.value(b);
          const cmp = typeof x === "number" && typeof y === "number" ? x - y : str(x).localeCompare(str(y), undefined, { numeric: true });
          return cmp * sort.dir;
        });
    }
    return out;
  }, [rows, columns, q, filters, sort]);

  // Phones get a list of cards instead of a wide table, for tables that say what goes on a card.
  const cards = columns.some((c) => c.card === "title");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openRows, setOpenRows] = useState<string[]>([]);

  const activeCount = Object.values(filters).filter(isActive).length + (q.trim() ? 1 : 0);
  const span = columns.length + (actions ? 1 : 0);

  return (
    <div className="rounded-xl border border-[var(--border)] bg-white overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-b border-[var(--border)]">
        {title && <div className="font-semibold text-sm mr-auto">{title}</div>}
        <div className="relative w-full sm:w-56 order-last sm:order-0">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-[var(--text-muted)]" />
          <Input className="h-8 pl-8" placeholder={searchPlaceholder} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {activeCount > 0 && (
          <Button type="button" size="sm" variant="ghost" onClick={() => { setQ(""); setFilters({}); }}>
            <X className="size-3.5" /> Clear ({shown.length} of {rows.length})
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant={wrap ? "secondary" : "ghost"}
          aria-pressed={wrap}
          title={wrap ? "Show long text on one line" : "Wrap long text onto more lines"}
          onClick={toggleWrap}
          className={cards ? "hidden md:inline-flex" : ""}
        >
          <WrapText className="size-4" /> <span className="hidden sm:inline">Wrap</span>
        </Button>
        {cards && (
          <Button type="button" size="sm" variant={filtersOpen ? "secondary" : "ghost"} className="md:hidden" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((o) => !o)}>
            <Filter className="size-4" /> Filter
          </Button>
        )}
        {toolbar}
      </div>
      {cards && filtersOpen && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] px-4 py-3 md:hidden">
          <select
            aria-label="Sort by"
            className="h-9 rounded-full border border-[var(--border)] bg-white px-3 text-xs"
            value={sort ? `${sort.id}|${sort.dir}` : ""}
            onChange={(e) => {
              const [id, dir] = e.target.value.split("|");
              setSort(id ? { id, dir: dir === "1" ? 1 : -1 } : null);
            }}
          >
            <option value="">Sort by</option>
            {columns.filter((c) => c.header && c.filter !== "none").flatMap((c) => {
              const [up, down] = c.filter === "date" ? ["oldest first", "newest first"] : c.filter === "range" ? ["low to high", "high to low"] : ["A to Z", "Z to A"];
              return [<option key={`${c.id}1`} value={`${c.id}|1`}>{c.header}: {up}</option>, <option key={`${c.id}2`} value={`${c.id}|-1`}>{c.header}: {down}</option>];
            })}
          </select>
          {columns.filter((c) => c.header).map((c) => (
            <ColumnFilter key={c.id} labelled col={c} rows={rows} value={filters[c.id]} onChange={(f) => setFilters((all) => ({ ...all, [c.id]: f }))} />
          ))}
        </div>
      )}
      {cards && (
        <ul className="divide-y divide-[var(--border)] md:hidden">
          {shown.map((r, i) => {
            const key = rowKey(r, i);
            return (
              <PhoneCard
                key={key}
                row={r}
                columns={columns}
                end={cardEnd?.(r)}
                actions={actions?.(r)}
                className={rowClassName?.(r)}
                open={openRows.includes(key)}
                onToggle={() => setOpenRows((all) => (all.includes(key) ? all.filter((k) => k !== key) : [...all, key]))}
              />
            );
          })}
          {shown.length === 0 && <li className="px-4 py-8 text-center text-sm text-[var(--text-muted)]">{rows.length ? "No entries match these filters." : empty}</li>}
          {shown.length > 0 && totals && (
            <li className="space-y-1 bg-[var(--bg-2)] px-4 py-3 text-sm font-semibold">
              {totals(shown).map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3">
                  <span>{label}</span>
                  <span className="tabular-nums">{value}</span>
                </div>
              ))}
            </li>
          )}
        </ul>
      )}
      <div className={`${cards ? "hidden md:block" : ""} overflow-x-auto [&_tr>*:first-child]:pl-4 [&_tr>*:last-child]:pr-4 ${wrap ? "" : "[&_td]:whitespace-nowrap [&_td]:max-w-72 [&_td]:truncate"}`}>
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((c) => (
                <TableHead key={c.id} className={c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : ""}>
                  <span className={`inline-flex items-center gap-0.5 ${c.align === "right" ? "flex-row-reverse" : ""}`}>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]"
                      onClick={() => setSort((s) => (s?.id === c.id ? (s.dir === 1 ? { id: c.id, dir: -1 } : null) : { id: c.id, dir: 1 }))}
                    >
                      {c.header}
                      {sort?.id === c.id && (sort.dir === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                    </button>
                    <ColumnFilter col={c} rows={rows} value={filters[c.id]} onChange={(f) => setFilters((all) => ({ ...all, [c.id]: f }))} />
                  </span>
                </TableHead>
              ))}
              {actions && <TableHead className="w-10" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((r, i) => (
              <TableRow key={rowKey(r, i)} className={rowClassName?.(r)}>
                {columns.map((c) => (
                  <TableCell
                    key={c.id}
                    title={wrap ? undefined : str(c.value(r)) || undefined}
                    className={`${c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : ""} ${c.className ?? ""}`}
                  >
                    {c.cell ? c.cell(r) : str(c.value(r))}
                  </TableCell>
                ))}
                {actions && (
                  <TableCell className="text-right">
                    <RowMenu actions={actions(r)} />
                  </TableCell>
                )}
              </TableRow>
            ))}
            {shown.length === 0 && (
              <TableRow>
                <TableCell colSpan={span} className="text-center text-[var(--text-muted)] py-8">
                  {rows.length ? "No entries match these filters." : empty}
                </TableCell>
              </TableRow>
            )}
            {shown.length > 0 && footer?.(shown)}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

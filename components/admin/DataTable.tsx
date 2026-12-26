"use client";

import { useEffect, useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowDown, ArrowUp, Filter, MoreVertical, Search, WrapText, X } from "lucide-react";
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
}: {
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
          className={`inline-flex size-6 items-center justify-center rounded hover:bg-[var(--bg-2)] ${active ? "text-[var(--brand)]" : "text-[var(--text-muted)]"}`}
        >
          <Filter className={`size-3.5 ${active ? "fill-current" : ""}`} />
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
        >
          <WrapText className="size-4" /> <span className="hidden sm:inline">Wrap</span>
        </Button>
        {toolbar}
      </div>
      <div className={`overflow-x-auto [&_tr>*:first-child]:pl-4 [&_tr>*:last-child]:pr-4 ${wrap ? "" : "[&_td]:whitespace-nowrap [&_td]:max-w-72 [&_td]:truncate"}`}>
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

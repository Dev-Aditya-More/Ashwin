// Reading rows safely. A failed read must never look like "nothing there": that would show as ₹0.

type Result = { data: unknown; error: { code?: string; message?: string } | null };

/** The rows of a read; throws when it failed. */
export function must<R extends Result>(res: R): NonNullable<R["data"]> | null {
  if (res.error) throw new Error(res.error.message || "Could not load the data.");
  return (res.data ?? null) as NonNullable<R["data"]> | null;
}

/** One record by id, or null when there is none (or the id in the link is not valid). Throws on any other failure. */
export function one<R extends Result>(res: R): NonNullable<R["data"]> | null {
  return ["PGRST116", "22P02"].includes(res.error?.code ?? "") ? null : must(res);
}

/** Every row of a read, in pages: Supabase returns at most 1000 rows per request. The query must have a fixed order. */
export async function readAll<T>(page: (from: number, to: number) => PromiseLike<Result>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const rows = (must(await page(from, from + 999)) ?? []) as T[];
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}

type Deletable = { from: (table: string) => { delete: () => { eq: (c: string, v: string) => { select: (c: string) => PromiseLike<Result> } } } };
/** Deletes one row and makes sure it is really gone. */
export async function removeRow(supabase: unknown, table: string, id: string) {
  const rows = must(await (supabase as Deletable).from(table).delete().eq("id", id).select("id")) as unknown[] | null;
  if (!rows?.length) throw new Error("The entry could not be deleted.");
}

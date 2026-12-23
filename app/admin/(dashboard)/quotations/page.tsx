import { QuotationManager } from "@/components/admin/docs/QuotationManager";
import { getNextDocNo, getQuoteConversions, listDocClients, listQuotations } from "@/lib/actions/documents";

export default async function QuotationsPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const { edit } = await searchParams;
  const [clients, nextNo, { rows, setup }, converted] = await Promise.all([
    listDocClients(),
    getNextDocNo("quotation"),
    listQuotations(),
    getQuoteConversions(true),
  ]);
  // Opened from a client's page with ?edit=<id> (converted quotations included): start with it loaded.
  const editing = edit ? rows.find((q) => q.id === edit) ?? null : null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Quotation</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Quotation → Estimate → GST Invoice workflow. Quotations list Description, Unit and Rate only.
        </p>
      </div>
      <QuotationManager key={editing?.id ?? "new"} editing={editing} initialClients={clients} initialNo={nextNo} rows={rows.filter((q) => !converted[q.id])} setup={setup} converted={converted} />
    </div>
  );
}

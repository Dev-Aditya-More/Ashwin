import { MeasurementBook } from "@/components/admin/measure/MeasurementBook";
import { getItemCatalog, listDocClients } from "@/lib/actions/documents";
import { listMeasurements } from "@/lib/actions/measurements";

export default async function MeasurementsPage({
  searchParams,
}: {
  searchParams: Promise<{ m?: string }>;
}) {
  const { m } = await searchParams;
  const [clients, catalog, { rows, setup }] = await Promise.all([listDocClients(), getItemCatalog(), listMeasurements()]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Measurement Book</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Write down site measurements here. Choose a product from the dropdown or add a new product as needed.
        </p>
      </div>
      <MeasurementBook initialClients={clients} initialCatalog={catalog} rows={rows} setup={setup} openId={m ?? null} />
    </div>
  );
}

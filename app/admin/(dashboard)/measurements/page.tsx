import { MeasurementBook } from "@/components/admin/measure/MeasurementBook";
import { listDocClients } from "@/lib/actions/documents";
import { listMeasurements } from "@/lib/actions/measurements";

export default async function MeasurementsPage({
  searchParams,
}: {
  searchParams: Promise<{ m?: string }>;
}) {
  const { m } = await searchParams;
  const [clients, { rows, setup }] = await Promise.all([listDocClients(), listMeasurements()]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Measurement Book</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Glass &amp; Aluminium site measurements in inches: Floor, Specify, Height, Length and Notes. Import them into an
          Estimate later and choose the product there.
        </p>
      </div>
      <MeasurementBook initialClients={clients} rows={rows} setup={setup} openId={m ?? null} />
    </div>
  );
}

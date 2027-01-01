import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import Link from "next/link";
import { getProjectRow, getProjectMoney, deleteProject, listClientsForSelect } from "@/lib/actions/projects";
import { listExpenses } from "@/lib/actions/expenses";
import { listPartyOptions } from "@/lib/actions/month-view";
import { AddPastEntries } from "@/components/admin/AddPastEntries";
import { QuickAddTransaction } from "@/components/admin/QuickAddTransaction";
import { STATUS_LABEL } from "@/lib/project-status";
import { NO_MONEY } from "@/lib/project-money";
import { listTransactions } from "@/lib/actions/transactions";
import { EditProjectDialog } from "@/components/admin/dialogs/ProjectDialogs";
import { DeleteRowButton } from "@/components/admin/dialogs/DeleteRowButton";
import { EditClientButton } from "@/components/admin/docs/shared";
import { TrackVisit } from "@/components/admin/TrackVisit";
import { BackButton } from "@/components/admin/BackButton";
import { EntryCards } from "@/components/admin/EntryCards";
import { EntryDate } from "@/components/admin/EntryDate";
import { formatDate, formatMoney } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const project = await getProjectRow(id);
  if (!project) notFound();

  const [clients, transactions, expenses, allMoney, parties] = await Promise.all([
    listClientsForSelect(),
    listTransactions(200, id),
    listExpenses(200, id),
    getProjectMoney([id]),
    listPartyOptions(),
  ]);
  const money = allMoney[id] ?? NO_MONEY;
  const entries = [
    ...transactions.map((t) => ({
      id: t.id,
      date: t.date,
      at: t.createdAt,
      type: t.isRefund ? "Refund" : t.kind === "client_payment" ? "Payment received" : t.kind === "client_work" ? "Work billed" : t.kind === "labour_work" ? "Labour work" : "Vendor bill",
      name: t.name,
      href: `/admin/${t.category === "Client" ? "clients" : t.category === "Labour" ? "labour" : "vendors"}/${t.entityId}`,
      description: t.description,
      amount: t.amount,
      // For the project a payment brings money in; labour work and vendor bills are its costs.
      side: t.kind === "client_payment" ? (t.isRefund ? "out" : "in") : t.kind === "client_work" ? "none" : "out",
    })),
    ...expenses.map((e) => ({
      id: e.id, date: e.expense_date, at: e.created_at ?? "", type: "Expense", name: e.category,
      href: `/admin/expenses?month=${e.expense_date.slice(0, 7)}`, description: e.note ?? "", amount: e.amount, side: "out",
    })),
  ].sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at));

  const clientName = project.client_name;

  return (
    <div className="space-y-6">
      <TrackVisit id={id} name={project.name} category="Project" href={`/admin/projects/${id}`} />
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-w-0 basis-full items-center gap-2 sm:flex-1 sm:basis-0">
        <BackButton fallbackHref="/admin/projects" />
        <h1 className="text-xl font-semibold min-w-0 break-words sm:truncate">{project.name}</h1>
        </div>
        <EditProjectDialog project={project} clients={clients} />
        <DeleteRowButton
          what="project"
          note="Its entries stay in the client, labour and vendor ledgers."
          action={deleteProject.bind(null, id)}
          trigger={
            <Button variant="destructive" size="sm">
              <Trash2 className="size-4" />
            </Button>
          }
        />
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm text-[var(--text-muted)]">
        {clientName && project.client_id && (
          <span className="inline-flex items-center gap-1">
            Client: <Link href={`/admin/clients/${project.client_id}`} className="font-medium text-[var(--brand-2)] hover:underline">{clientName}</Link> <EditClientButton id={project.client_id} name={clientName} />
          </span>
        )}
        {project.address && <span>📍 {project.address}</span>}
        <Badge>{project.over ? STATUS_LABEL.completed : STATUS_LABEL[project.status]}</Badge>
        <span>Start: {formatDate(project.start)}</span>
        <span>Billed date: {project.billed ? formatDate(project.billed) : "Not billed yet"}</span>
        <span>Payment settled: {project.settled ? formatDate(project.settled) : "Not settled yet"}</span>
        {project.advance && <span>Last advance: {formatMoney(project.advance.amount)} on {formatDate(project.advance.date)}</span>}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2 sm:gap-3">
        <Tile label="Billed" value={money.billed} />
        <Tile label="Received" value={money.received} tone="text-emerald-600" note={money.discount > 0 ? `Discount ${formatMoney(money.discount)}` : undefined} />
        <Tile label={money.left < 0 ? "Advance From Client" : "Left To Receive"} value={Math.abs(money.left)} tone={money.left > 0 ? "text-amber-600" : "text-emerald-600"} />
        <Tile
          label="Spent"
          value={money.spent}
          tone="text-rose-600"
          note={`Labour ${formatMoney(money.labour)} · Vendors ${formatMoney(money.material)} · Other ${formatMoney(money.other)}`}
        />
        <Tile
          label={money.profit < 0 ? "Loss So Far" : "Profit So Far"}
          value={Math.abs(money.profit)}
          tone={money.profit < 0 ? "text-rose-600" : "text-emerald-600"}
          note={money.discount > 0 ? "Billed minus discount and spent" : "Billed minus spent"}
        />
      </div>

      {project.settled && money.left > 0 && (
        <p className="text-xs text-[var(--text-muted)]">
          {clientName} owes nothing in their ledger, but some of their payments are not in this project yet. Use Add Past Entries below to bring them in.
        </p>
      )}

      <QuickAddTransaction
        clients={project.client_id ? parties.clients.filter((c) => c.id === project.client_id) : parties.clients}
        labourers={parties.labourers}
        vendors={parties.vendors}
        projects={[]}
        project={{ id, name: project.name, client_id: project.client_id, status: project.status }}
      />

      <div className="rounded-xl border border-[var(--border)] bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
          <p className="font-semibold text-sm">Entries In This Project</p>
          <AddPastEntries projectId={id} projectName={project.name} />
        </div>
        <EntryCards
          empty="Nothing here yet. Add an entry above, or use Add Past Entries to bring in old ones."
          rows={entries.map((t) => ({
            id: t.id, title: t.name, href: t.href, date: t.date, at: t.at, what: t.type, note: t.description,
            amount: `${t.side === "in" ? "+ " : t.side === "out" ? "- " : ""}${formatMoney(t.amount)}`,
            tone: t.side === "in" ? "text-emerald-600" : t.side === "out" ? "text-rose-600" : "",
          }))}
        />
        <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.map((t) => (
              <TableRow key={t.id}>
                <TableCell className="text-[var(--text-muted)] whitespace-nowrap"><EntryDate date={t.date} at={t.at} /></TableCell>
                <TableCell>{t.type}</TableCell>
                <TableCell className="font-medium"><Link href={t.href} className="hover:underline">{t.name}</Link></TableCell>
                <TableCell className="text-[var(--text-muted)]">{t.description}</TableCell>
                <TableCell
                  className={
                    "text-right font-medium " +
                    (t.side === "in"
                      ? "text-emerald-600"
                      : t.side === "out"
                      ? "text-rose-600"
                      : "")
                  }
                >
                  {t.side === "in" ? "+ " : t.side === "out" ? "- " : ""}
                  {formatMoney(t.amount)}
                </TableCell>
              </TableRow>
            ))}
            {entries.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-[var(--text-muted)] py-10">
                  Nothing here yet. Add an entry above, or use Add Past Entries to bring in old ones.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        </div>
      </div>
    </div>
  );
}

function Tile({ label, value, tone = "text-[var(--text-primary)]", note }: { label: string; value: number; tone?: string; note?: string }) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-white p-4 min-w-0">
      <p className="text-xs text-[var(--text-muted)]">{label}</p>
      <p className={`mt-1 text-xl font-semibold tabular-nums ${tone}`}>{formatMoney(value)}</p>
      {note && <p className="mt-0.5 text-xs text-[var(--text-muted)]">{note}</p>}
    </div>
  );
}

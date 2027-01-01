"use client";

import { AddValue } from "@/components/admin/EditableCell";
import { useMemo, useState, useTransition } from "react";
import { Pencil, Plus, TriangleAlert, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createDocClient, deleteDocClient, getDocClient, updateDocClient } from "@/lib/actions/documents";
import { DeleteRowButton } from "@/components/admin/dialogs/DeleteRowButton";
import type { DocClient } from "@/lib/doc-types";

export const selectCls =
  "h-9 w-full rounded-md border border-[var(--border)] bg-background px-2 text-sm";

export function Field({
  label,
  children,
  className = "",
}: {
  label: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <Label>{label}</Label>
      {children}
    </div>
  );
}

export function SetupNotice() {
  return (
    <div className="flex gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
      <TriangleAlert className="size-4 shrink-0 mt-0.5" />
      <p>
        One-time database setup needed: open the Supabase SQL editor and run{" "}
        <code className="font-mono text-xs">supabase/migrations/0007_quotation_estimate_invoice.sql</code>, then
        refresh this page.
      </p>
    </div>
  );
}

/**
 * Phone layout for a saved document: who / what on top, then its buttons in an even two-column grid
 * (a table row squeezes them into a ragged pile). `corner` holds a small icon action such as Delete.
 */
export function DocCard({
  title,
  subtitle,
  amount,
  badge,
  corner,
  children,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  amount?: React.ReactNode;
  badge?: React.ReactNode;
  corner?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium text-sm break-words">{title}</p>
          {subtitle && <p className="text-xs text-[var(--text-muted)] mt-0.5 break-words">{subtitle}</p>}
          {badge && <div className="mt-1.5">{badge}</div>}
        </div>
        <div className="flex items-start gap-1 shrink-0">
          {amount && <p className="text-sm font-semibold whitespace-nowrap pt-0.5">{amount}</p>}
          {corner}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 [&>*]:w-full [&>*:last-child:nth-child(odd)]:col-span-2">{children}</div>
    </div>
  );
}

/** Wraps a list's cards: shown on phones only, the table takes over from `md` up. */
export function DocCardList({ empty, children }: { empty: string | false; children: React.ReactNode }) {
  return (
    <div className="md:hidden divide-y divide-[var(--border)]">
      {children}
      {empty && <p className="px-4 py-8 text-center text-sm text-[var(--text-muted)]">{empty}</p>}
    </div>
  );
}

export const WORK_TYPES =["Civil", "Interior", "Civil & Interior", "Glass & Aluminium"];

/**
 * The client list for a document screen: always the server's current list (so a client deleted from the records
 * drops out as soon as the page refreshes), plus any client just added here with "+ Add New Client".
 */
export function useDocClients(initial: DocClient[]) {
  const [added, setAdded] = useState<DocClient[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const clients = useMemo(() => {
    const known = new Set(initial.map((c) => c.id));
    return [...initial, ...added.filter((c) => !known.has(c.id))]
      .filter((c) => !removed.includes(c.id))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [initial, added, removed]);
  const addClient = (c: DocClient) => setAdded((cs) => [...cs, c]);
  const removeClient = (id: string) => setRemoved((ids) => [...ids, id]);
  return { clients, addClient, removeClient };
}

/** Client dropdown with the "+ Add New Client" shortcut (name, optional mobile, address, GSTIN). */
export function ClientPicker({
  clients,
  value,
  onChange,
  onCreated,
  onDeleted,
}: {
  clients: DocClient[];
  value: string;
  onChange: (id: string) => void;
  onCreated: (c: DocClient) => void;
  /** Shows a delete button for the selected client; called once it is deleted. */
  onDeleted?: (id: string) => void;
}) {
  const selected = clients.find((c) => c.id === value);
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* The name gets the room; on a narrow column the button drops to its own line instead of squeezing it. */}
      <div className="flex flex-wrap gap-2">
        <select className={`${selectCls} flex-1 min-w-[12rem] w-auto`} value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">Select Client</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        {selected ? (
          <EditDocClientButton client={selected} />
        ) : (
          <Button type="button" variant="outline" size="icon" className="shrink-0" disabled title="Select a client to edit" aria-label="Select a client to edit">
            <Pencil className="size-4" />
          </Button>
        )}
        {selected && onDeleted && (
          <DeleteRowButton
            what={`client "${selected.name}" - this also deletes all their quotations, estimates, invoices, work entries and payments`}
            action={async () => {
              await deleteDocClient(selected.id);
              onChange("");
              onDeleted(selected.id);
            }}
            trigger={
              <Button type="button" variant="outline" size="icon" className="shrink-0 text-destructive hover:text-destructive" title={`Delete client "${selected.name}"`}>
                <Trash2 className="size-4" />
              </Button>
            }
          />
        )}
        <Button type="button" variant="outline" className="shrink-0" onClick={() => setOpen(true)}>
          <Plus className="size-4" /> Add New Client
        </Button>
      </div>

      <DocClientDialog
        open={open}
        onOpenChange={setOpen}
        onSaved={(c) => {
          onCreated(c);
          onChange(c.id);
        }}
      />
    </>
  );
}

/** Pencil that edits a client's name, mobile, address and GSTIN without leaving the document. */
export function EditDocClientButton({ client }: { client: DocClient }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" size="icon" className="shrink-0" title={`Edit client "${client.name}"`} aria-label={`Edit client "${client.name}"`} onClick={() => setOpen(true)}>
        <Pencil className="size-4" />
      </Button>
      <DocClientDialog open={open} onOpenChange={setOpen} client={client} />
    </>
  );
}

/** Small pencil for any place that shows a client's name: loads the client's latest details, then opens the edit form. */
export function EditClientButton({ id, name, add }: { id: string; name: string; /** Show "+ Add" for this missing detail instead of the pencil. */ add?: string }) {
  const [client, setClient] = useState<DocClient | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, startLoading] = useTransition();
  function edit() {
    startLoading(async () => {
      try {
        const c = await getDocClient(id);
        if (!c) throw new Error("not found");
        setClient(c);
        setOpen(true);
      } catch {
        toast.error("Could not open the client. Please try again.");
      }
    });
  }
  return (
    <>
      {add ? (
        <AddValue what={`${add} for ${name}`} onClick={edit} />
      ) : (
      <Button type="button" variant="ghost" size="icon-sm" className="shrink-0 text-[var(--text-muted)] print:hidden" disabled={loading} title={`Edit client "${name}"`} aria-label={`Edit client "${name}"`} onClick={edit}>
        {loading ? <Loader2 className="size-3.5 animate-spin" /> : <Pencil className="size-3.5" />}
      </Button>
      )}
      {client && <DocClientDialog open={open} onOpenChange={setOpen} client={client} />}
    </>
  );
}

/** A client's name in a list, with the edit pencil beside it. */
export function ClientName({ id, name, children }: { id: string; name: string; children?: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1">
      <span className="min-w-0 truncate">{children ?? name}</span>
      {name && <EditClientButton id={id} name={name} />}
    </span>
  );
}

/** Add a client, or edit the one given. */
function DocClientDialog({
  open,
  onOpenChange,
  client,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client?: DocClient;
  onSaved?: (c: DocClient) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{client ? "Edit Client" : "Add New Client"}</DialogTitle>
        </DialogHeader>
        {/* Mounted only while open, so it always starts from the client's current details. */}
        <DocClientForm client={client} onSaved={onSaved} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function DocClientForm({ client, onSaved, onDone }: { client?: DocClient; onSaved?: (c: DocClient) => void; onDone: () => void }) {
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState({
    name: client?.name ?? "",
    phone: client?.phone ?? "",
    address: client?.address ?? "",
    gstin: client?.gstin ?? "",
  });
  const [error, setError] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      try {
        const res = client ? await updateDocClient(client.id, form) : await createDocClient(form);
        if (!res.ok) {
          setError(res.error);
          return;
        }
        onSaved?.(res.client);
        onDone();
        toast.success(client ? "Client updated" : "New client saved");
      } catch {
        setError("Could not save the client. Please try again.");
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Client name">
        <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
      </Field>
      <Field label="Mobile (optional)">
        <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
      </Field>
      <Field label="Billing address (optional)">
        <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
      </Field>
      <Field label="GSTIN (optional)">
        <Input
          value={form.gstin}
          maxLength={15}
          onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
        />
      </Field>
      {error && <p className="text-sm text-rose-600">{error}</p>}
      <DialogFooter>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : null} Save Client
        </Button>
      </DialogFooter>
    </form>
  );
}

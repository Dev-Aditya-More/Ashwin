"use client";

import { todayIST } from "@/lib/today";

import { Plus, Pencil, Tag } from "lucide-react";
import { FormDialog } from "@/components/admin/FormDialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { AmountWithBalance, BillLinkSelect, PaymentModeSelect, ProjectSelect } from "@/components/admin/dialogs/shared";
import type { BillOption } from "@/lib/pay-against";
import {
  createClientRecord,
  updateClientRecord,
  addClientWork,
  addClientDiscount,
  addClientPayment,
  updateClientWork,
  updateClientDiscount,
  updateClientPayment,
} from "@/lib/actions/clients";
import { endOfCurrentMonth } from "@/lib/date-limits";
import { formatMoney } from "@/lib/format";
import { soleProject } from "@/lib/project-status";
import { DISCOUNT_LIMIT } from "@/lib/payment-discount";
import type { Client, ClientWork, ClientPayment } from "@/lib/types";

type ProjectOption = { id: string; name: string; status?: string };

export function AddClientDialog() {
  return (
    <FormDialog
      trigger={
        <Button>
          <Plus className="size-4" /> Add Client
        </Button>
      }
      title="Add Client"
      action={createClientRecord}
      submitLabel="Add Client"
    >
      <div className="space-y-1.5">
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="phone">Phone</Label>
        <Input id="phone" name="phone" placeholder="10-digit mobile number" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="address">Address / Site</Label>
        <Input id="address" name="address" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="gstin">GSTIN</Label>
          <Input id="gstin" name="gstin" maxLength={15} placeholder="15-character GSTIN" className="uppercase" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="work_status">Status / Work</Label>
          <Input id="work_status" name="work_status" placeholder="e.g. Work in Progress" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="opening_balance">Opening Balance (₹)</Label>
        <Input id="opening_balance" name="opening_balance" type="number" step="0.01" placeholder="e.g. 15000" />
        <p className="text-xs text-[var(--text-muted)]">
          What they already owe you, if carrying over from before.
        </p>
      </div>
    </FormDialog>
  );
}

export function EditClientDialog({
  client,
  open,
  onOpenChange,
}: {
  client: Omit<Client, "created_at">;
  /** Open it from outside (e.g. a list's pencil) instead of its own Edit button. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      trigger={
        <Button variant="outline" size="sm">
          Edit
        </Button>
      }
      title="Edit Client"
      action={(fd) => updateClientRecord(client.id, fd)}
    >
      <div className="space-y-1.5">
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" defaultValue={client.name} required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="phone">Phone</Label>
        <Input id="phone" name="phone" defaultValue={client.phone ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="address">Address / Site</Label>
        <Input id="address" name="address" defaultValue={client.address ?? ""} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="gstin">GSTIN</Label>
          <Input id="gstin" name="gstin" maxLength={15} placeholder="15-character GSTIN" className="uppercase" defaultValue={client.gstin ?? ""} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="work_status">Status / Work</Label>
          <Input id="work_status" name="work_status" defaultValue={client.work_status ?? ""} placeholder="e.g. Work in Progress" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="notes">Notes</Label>
        <Textarea id="notes" name="notes" defaultValue={client.notes ?? ""} rows={3} />
      </div>
    </FormDialog>
  );
}

export function AddClientWorkDialog({
  clientId,
  projects,
}: {
  clientId: string;
  projects: ProjectOption[];
}) {
  return (
    <FormDialog
      trigger={
        <Button variant="outline" size="sm">
          <Plus className="size-4" /> Add Work
        </Button>
      }
      title="Add Work / Billed Amount"
      action={(fd) => addClientWork(clientId, fd)}
      submitLabel="Add Work"
    >
      <div className="space-y-1.5">
        <Label htmlFor="description">Description</Label>
        <Input id="description" name="description" placeholder="e.g. Window glass fitting" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="bill_no">Bill No.</Label>
        <Input id="bill_no" name="bill_no" placeholder="e.g. INV-2381" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="amount">Amount (₹)</Label>
          <Input id="amount" name="amount" type="number" min="0" step="0.01" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="work_date">Date</Label>
          <Input id="work_date" name="work_date" type="date" defaultValue={today()} max={endOfCurrentMonth()} />
        </div>
      </div>
      <ProjectSelect projects={projects} clientId={clientId} defaultValue={soleProject(projects)} />
    </FormDialog>
  );
}

export function EditClientWorkDialog({
  work,
  clientId,
  projects,
  open,
  onOpenChange,
}: {
  work: ClientWork;
  clientId: string;
  projects: ProjectOption[];
  /** Open it from outside (e.g. a row's ⋮ menu) instead of its own pencil button. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      trigger={
        <Button variant="ghost" size="icon-sm" title="Edit">
          <Pencil className="size-3.5" />
        </Button>
      }
      title="Edit Work / Billed Amount"
      action={(fd) => updateClientWork(work.id, clientId, fd)}
    >
      <div className="space-y-1.5">
        <Label htmlFor="description">Description</Label>
        <Input id="description" name="description" defaultValue={work.description} required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="bill_no">Bill No.</Label>
        <Input id="bill_no" name="bill_no" defaultValue={work.bill_no ?? ""} placeholder="e.g. INV-2381" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="amount">Amount (₹)</Label>
          <Input
            id="amount"
            name="amount"
            type="number"
            min="0"
            step="0.01"
            defaultValue={work.amount}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="work_date">Date</Label>
          <Input id="work_date" name="work_date" type="date" defaultValue={work.work_date} max={endOfCurrentMonth()} />
        </div>
      </div>
      <ProjectSelect projects={projects} clientId={clientId} defaultValue={work.project_id ?? ""} />
    </FormDialog>
  );
}

export function AddClientPaymentDialog({
  clientId,
  projects,
  balance = 0,
  bills = [],
}: {
  clientId: string;
  projects: ProjectOption[];
  /** Work billed minus payments so far, shown in a popup on the amount field. */
  balance?: number;
  /** The client's estimates and bills, to record the payment against one of them. */
  bills?: BillOption[];
}) {
  return (
    <FormDialog
      trigger={
        <Button size="sm">
          <Plus className="size-4" /> Payment Received
        </Button>
      }
      title="Record Payment Received"
      action={(fd) => addClientPayment(clientId, fd)}
      submitLabel="Add Payment"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <AmountWithBalance balance={balance} receiving />
        <div className="space-y-1.5">
          <Label htmlFor="payment_date">Date</Label>
          <Input id="payment_date" name="payment_date" type="date" defaultValue={today()} max={endOfCurrentMonth()} />
        </div>
      </div>
      <BillLinkSelect bills={bills} />
      <ProjectSelect projects={projects} clientId={clientId} defaultValue={soleProject(projects)} />
      <PaymentModeSelect />
      <div className="space-y-1.5">
        <Label htmlFor="note">Note</Label>
        <Input id="note" name="note" placeholder="e.g. Cheque no., UTR ref." />
      </div>
    </FormDialog>
  );
}

export function EditClientPaymentDialog({
  payment,
  clientId,
  projects,
  bills = [],
  open,
  onOpenChange,
}: {
  payment: ClientPayment;
  clientId: string;
  projects: ProjectOption[];
  bills?: BillOption[];
  /** Open it from outside (e.g. a row's ⋮ menu) instead of its own pencil button. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      trigger={
        <Button variant="ghost" size="icon-sm" title="Edit">
          <Pencil className="size-3.5" />
        </Button>
      }
      title="Edit Payment Received"
      action={(fd) => updateClientPayment(payment.id, clientId, fd)}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="amount">Amount (₹)</Label>
          <Input
            id="amount"
            name="amount"
            type="number"
            min="0"
            step="0.01"
            defaultValue={payment.amount}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="payment_date">Date</Label>
          <Input id="payment_date" name="payment_date" type="date" defaultValue={payment.payment_date} max={endOfCurrentMonth()} />
        </div>
      </div>
      {!payment.is_refund && (
        <div className="space-y-1.5">
          <Label htmlFor="discount">Discount (₹)</Label>
          <Input id="discount" name="discount" type="number" min="0" step="0.01" defaultValue={Number(payment.discount_amount) || 0} />
          <p className="text-xs text-[var(--text-muted)]">
            Type a discount here if it was missed. If you change only the amount and less than {formatMoney(DISCOUNT_LIMIT)} is left to receive, the rest is saved as discount by itself.
          </p>
        </div>
      )}
      <BillLinkSelect bills={bills} payment={payment} />
      <ProjectSelect projects={projects} clientId={clientId} defaultValue={payment.project_id ?? ""} />
      <PaymentModeSelect defaultValue={payment.payment_mode ?? ""} />
      <div className="space-y-1.5">
        <Label htmlFor="note">Note</Label>
        <Input id="note" name="note" defaultValue={payment.note ?? ""} placeholder="e.g. Cheque no., UTR ref." />
      </div>
    </FormDialog>
  );
}

/** The fields of a discount given on its own, without a payment. */
function DiscountFields({ clientId, projects, bills, payment, left }: { clientId: string; projects: ProjectOption[]; bills: BillOption[]; payment?: ClientPayment; left: number }) {
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="discount">Discount (₹)</Label>
          <Input id="discount" name="discount" type="number" min="0.01" step="0.01" required defaultValue={payment?.discount_amount} />
          <p className="text-xs text-[var(--text-muted)]">{left > 0 ? `Up to ${formatMoney(left)} can be given.` : "Nothing is left to receive."}</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="payment_date">Date</Label>
          <Input id="payment_date" name="payment_date" type="date" defaultValue={payment?.payment_date ?? today()} max={endOfCurrentMonth()} />
        </div>
      </div>
      <BillLinkSelect bills={bills} payment={payment} />
      <ProjectSelect projects={projects} clientId={clientId} defaultValue={payment ? payment.project_id ?? "" : soleProject(projects)} />
      <div className="space-y-1.5">
        <Label htmlFor="note">Note</Label>
        <Input id="note" name="note" defaultValue={payment?.note ?? ""} placeholder="Reason (optional)" />
      </div>
    </>
  );
}

export function AddClientDiscountDialog({ clientId, projects, balance, bills = [] }: { clientId: string; projects: ProjectOption[]; balance: number; bills?: BillOption[] }) {
  return (
    <FormDialog
      trigger={
        <Button size="sm" variant="outline">
          <Tag className="size-4" /> Discount
        </Button>
      }
      title="Give a Discount"
      description="It lowers what the client has to pay. It is not counted as money received."
      action={(fd) => addClientDiscount(clientId, fd)}
      submitLabel="Add Discount"
    >
      <DiscountFields clientId={clientId} projects={projects} bills={bills} left={balance} />
    </FormDialog>
  );
}

export function EditClientDiscountDialog({
  payment,
  clientId,
  projects,
  balance,
  bills = [],
  open,
  onOpenChange,
}: {
  payment: ClientPayment;
  clientId: string;
  projects: ProjectOption[];
  /** What the client owes now, this discount already taken off. */
  balance: number;
  bills?: BillOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange} title="Edit Discount" action={(fd) => updateClientDiscount(payment.id, clientId, fd)}>
      <DiscountFields clientId={clientId} projects={projects} bills={bills} payment={payment} left={balance + (Number(payment.discount_amount) || 0)} />
    </FormDialog>
  );
}

function today() {
  return todayIST();
}

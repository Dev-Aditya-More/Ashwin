"use client";

import { todayIST } from "@/lib/today";

import { Plus, Pencil } from "lucide-react";
import { FormDialog } from "@/components/admin/FormDialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { AmountWithBalance, PaymentModeSelect, ProjectSelect, EntryTypeSelect } from "@/components/admin/dialogs/shared";
import {
  createLabourerRecord,
  updateLabourerRecord,
  addLabourWork,
  addLabourPayment,
  updateLabourWork,
  updateLabourPayment,
} from "@/lib/actions/labour";
import { endOfCurrentMonth } from "@/lib/date-limits";
import type { Labourer, LabourPayment } from "@/lib/types";
import type { LabourWorkWithSite } from "@/lib/actions/labour";

type ProjectOption = { id: string; name: string };

export function AddLabourerDialog() {
  return (
    <FormDialog
      trigger={
        <Button>
          <Plus className="size-4" /> Add Labour
        </Button>
      }
      title="Add Labourer"
      action={createLabourerRecord}
      submitLabel="Add Labourer"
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
        <Label htmlFor="default_rate">Default Rate (₹)</Label>
        <Input id="default_rate" name="default_rate" type="number" min="0" step="0.01" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="opening_balance">Opening Balance (₹)</Label>
        <Input id="opening_balance" name="opening_balance" type="number" step="0.01" placeholder="e.g. 2000" />
        <p className="text-xs text-[var(--text-muted)]">
          What you already owe them, if carrying over from before.
        </p>
      </div>
    </FormDialog>
  );
}

export function EditLabourerDialog({
  labourer,
  open,
  onOpenChange,
}: {
  labourer: Omit<Labourer, "created_at">;
  /** Open it from outside (e.g. a list's pencil) instead of its own Edit button. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      trigger={<Button variant="outline" size="sm">Edit</Button>}
      title="Edit Labourer"
      action={(fd) => updateLabourerRecord(labourer.id, fd)}
    >
      <div className="space-y-1.5">
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" defaultValue={labourer.name} required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="phone">Phone</Label>
        <Input id="phone" name="phone" defaultValue={labourer.phone ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="default_rate">Default Rate (₹)</Label>
        <Input
          id="default_rate"
          name="default_rate"
          type="number"
          min="0"
          step="0.01"
          defaultValue={labourer.default_rate ?? ""}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="notes">Notes</Label>
        <Textarea id="notes" name="notes" defaultValue={labourer.notes ?? ""} rows={3} />
      </div>
    </FormDialog>
  );
}

export function AddLabourWorkDialog({
  labourerId,
  projects,
  defaultRate,
}: {
  labourerId: string;
  projects: ProjectOption[];
  defaultRate: number | null;
}) {
  return (
    <FormDialog
      trigger={
        <Button variant="outline" size="sm">
          <Plus className="size-4" /> Add Work
        </Button>
      }
      title="Add Work Entry"
      description="Amount = Quantity × Rate"
      action={(fd) => addLabourWork(labourerId, fd)}
      submitLabel="Add Work"
    >
      <div className="space-y-1.5">
        <Label htmlFor="description">Description</Label>
        <Input id="description" name="description" placeholder="e.g. Glass cutting, 2 days" required />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="site_location">Site / Location</Label>
          <Input id="site_location" name="site_location" placeholder="e.g. Satara" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="client_name">Client Name</Label>
          <Input id="client_name" name="client_name" placeholder="e.g. Dhakne sir" />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="quantity">Quantity</Label>
          <Input id="quantity" name="quantity" type="number" min="0" step="0.01" defaultValue="1" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="rate">Rate (₹)</Label>
          <Input
            id="rate"
            name="rate"
            type="number"
            min="0"
            step="0.01"
            defaultValue={defaultRate ?? ""}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="work_date">Date</Label>
          <Input id="work_date" name="work_date" type="date" defaultValue={today()} max={endOfCurrentMonth()} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="amount">Total Amount (₹)</Label>
        <Input id="amount" name="amount" type="number" min="0" step="0.01" placeholder="Leave blank to use Quantity × Rate" />
      </div>
      <ProjectSelect projects={projects} />
      <p className="text-xs text-[var(--text-muted)]">
        Or pick a Project/Site above instead - its site and client fill in automatically when left blank.
      </p>
    </FormDialog>
  );
}

export function EditLabourWorkDialog({
  work,
  labourerId,
  projects,
  open,
  onOpenChange,
}: {
  work: LabourWorkWithSite;
  labourerId: string;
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
      title="Edit Work Entry"
      description="Amount = Quantity × Rate"
      action={(fd) => updateLabourWork(work.id, labourerId, fd)}
    >
      <div className="space-y-1.5">
        <Label htmlFor="description">Description</Label>
        <Input id="description" name="description" defaultValue={work.description} required />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="site_location">Site / Location</Label>
          <Input id="site_location" name="site_location" defaultValue={work.site_location ?? ""} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="client_name">Client Name</Label>
          <Input id="client_name" name="client_name" defaultValue={work.client_name ?? ""} />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="quantity">Quantity</Label>
          <Input id="quantity" name="quantity" type="number" min="0" step="0.01" defaultValue={work.quantity} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="rate">Rate (₹)</Label>
          <Input id="rate" name="rate" type="number" min="0" step="0.01" defaultValue={work.rate} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="work_date">Date</Label>
          <Input id="work_date" name="work_date" type="date" defaultValue={work.work_date} max={endOfCurrentMonth()} />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="amount">Total Amount (₹)</Label>
        <Input
          id="amount"
          name="amount"
          type="number"
          min="0"
          step="0.01"
          defaultValue={work.amount}
          placeholder="Leave blank to use Quantity × Rate"
        />
      </div>
      <ProjectSelect projects={projects} defaultValue={work.project_id ?? ""} />
    </FormDialog>
  );
}

export function AddLabourPaymentDialog({ labourerId, balance = 0 }: { labourerId: string; balance?: number }) {
  return (
    <FormDialog
      trigger={
        <Button size="sm">
          <Plus className="size-4" /> Payment Made
        </Button>
      }
      title="Record Payment Made"
      action={(fd) => addLabourPayment(labourerId, fd)}
      submitLabel="Add Payment"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <AmountWithBalance balance={balance} />
        <div className="space-y-1.5">
          <Label htmlFor="payment_date">Date</Label>
          <Input id="payment_date" name="payment_date" type="date" defaultValue={today()} max={endOfCurrentMonth()} />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <EntryTypeSelect />
        <PaymentModeSelect />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="note">Note</Label>
        <Input id="note" name="note" placeholder="e.g. Weekly wages" />
      </div>
    </FormDialog>
  );
}

export function EditLabourPaymentDialog({
  payment,
  labourerId,
  open,
  onOpenChange,
}: {
  payment: LabourPayment;
  labourerId: string;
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
      title="Edit Payment Made"
      action={(fd) => updateLabourPayment(payment.id, labourerId, fd)}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="amount">Amount (₹)</Label>
          <Input id="amount" name="amount" type="number" min="0" step="0.01" defaultValue={payment.amount} required />
        </div>
        {!payment.is_refund && (
          <div className="space-y-1.5">
            <Label htmlFor="discount">Discount (₹)</Label>
            <Input id="discount" name="discount" type="number" min="0" step="0.01" defaultValue={Number(payment.discount_amount) || ""} placeholder="Optional" />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="payment_date">Date</Label>
          <Input id="payment_date" name="payment_date" type="date" defaultValue={payment.payment_date} max={endOfCurrentMonth()} />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <EntryTypeSelect defaultValue={payment.entry_type ?? "Payment"} />
        <PaymentModeSelect defaultValue={payment.payment_mode ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="note">Note</Label>
        <Input id="note" name="note" defaultValue={payment.note ?? ""} placeholder="e.g. Weekly wages" />
      </div>
    </FormDialog>
  );
}

function today() {
  return todayIST();
}

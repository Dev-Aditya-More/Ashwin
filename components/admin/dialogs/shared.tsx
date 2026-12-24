"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatMoney } from "@/lib/format";
import { againstValue, KEEP_LINK, type BillOption } from "@/lib/pay-against";

const MODES = ["Cash", "PhonePe", "GPay", "UPI", "NEFT", "RTGS", "Bank Transfer", "Cheque", "Other"];

export function PaymentModeSelect({ defaultValue = "" }: { defaultValue?: string }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor="payment_mode">Payment Mode</Label>
      <select
        id="payment_mode"
        name="payment_mode"
        defaultValue={defaultValue}
        className="w-full h-9 rounded-md border border-[var(--border)] bg-background px-3 text-sm"
      >
        <option value="">- Select -</option>
        {MODES.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
    </div>
  );
}

export function EntryTypeSelect({ defaultValue = "Payment" }: { defaultValue?: string }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor="entry_type">Entry Type</Label>
      <select
        id="entry_type"
        name="entry_type"
        defaultValue={defaultValue}
        className="w-full h-9 rounded-md border border-[var(--border)] bg-background px-3 text-sm"
      >
        <option value="Payment">Payment</option>
        <option value="Advance">Advance</option>
      </select>
    </div>
  );
}

export function ProjectSelect({
  projects,
  defaultValue = "",
}: {
  projects: { id: string; name: string }[];
  defaultValue?: string;
}) {
  if (projects.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <Label htmlFor="project_id">Project / Site</Label>
      <select
        id="project_id"
        name="project_id"
        defaultValue={defaultValue}
        className="w-full h-9 rounded-md border border-[var(--border)] bg-background px-3 text-sm"
      >
        <option value="">- None -</option>
        {projects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </div>
  );
}

/**
 * "Against" picker for a payment: the estimate or bill it is for, each with what is still due on it. Left on
 * "Not linked", the payment stays a general advance.
 */
export function BillLinkSelect({
  bills,
  payment,
  label = "Against Estimate / Bill",
}: {
  bills: BillOption[];
  /** The payment being edited, to start on what it is linked to. */
  payment?: Parameters<typeof againstValue>[0];
  label?: string;
}) {
  const start = payment ? againstValue(payment, bills) : "";
  if (bills.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <Label htmlFor="against">{label}</Label>
      <select
        id="against"
        name="against"
        defaultValue={start}
        className="w-full h-9 rounded-md border border-[var(--border)] bg-background px-3 text-sm"
      >
        <option value="">Not linked (general payment / advance)</option>
        {start === KEEP_LINK && <option value={KEEP_LINK}>Older bill (keep as it is)</option>}
        <BillOptions bills={bills} />
      </select>
    </div>
  );
}

export function BillOptions({ bills }: { bills: BillOption[] }) {
  return bills.map((b) => (
    <option key={b.id} value={b.id}>
      {b.label} · {b.due > 0 ? `Due ${formatMoney(b.due)}` : "Paid"}
    </option>
  ));
}

/**
 * Amount field for a payment dialog. While it is focused, a popup under it shows the party's outstanding
 * balance (with one tap to fill it in) and what will be left after the amount being typed.
 * `balance` is work/bills minus payments: positive = still due, negative = paid in advance.
 */
export function AmountWithBalance({ balance, receiving = false }: { balance: number; receiving?: boolean }) {
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const due = Math.round(balance * 100) / 100;
  const typed = Number(value) || 0;
  const after = Math.round((due - typed) * 100) / 100;
  const dueLabel = receiving ? "Balance to receive" : "Balance to pay";
  return (
    <div className="space-y-1.5 relative">
      <Label htmlFor="amount">Amount (₹)</Label>
      <Input
        id="amount"
        name="amount"
        type="number"
        min="0"
        step="0.01"
        required
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      />
      {open && (
        <div
          role="status"
          className="absolute left-0 right-0 top-full z-50 mt-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950 shadow-lg dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100"
        >
          {due > 0 ? (
            <div className="flex items-center justify-between gap-2">
              <span>
                {dueLabel}: <b className="tabular-nums">{formatMoney(due)}</b>
              </span>
              <button
                type="button"
                className="rounded border border-amber-400 px-1.5 py-0.5 font-medium hover:bg-amber-100 dark:hover:bg-amber-900"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setValue(String(due))}
              >
                Fill
              </button>
            </div>
          ) : (
            <div>
              {due < 0 ? (
                <>
                  Already {receiving ? "received in advance" : "paid in advance"}: <b className="tabular-nums">{formatMoney(-due)}</b>
                </>
              ) : (
                "No balance outstanding"
              )}
            </div>
          )}
          {typed > 0 && (
            <div className="mt-1 border-t border-amber-200 pt-1 dark:border-amber-800">
              After this: {after >= 0 ? (
                <b className="tabular-nums">{formatMoney(after)} left</b>
              ) : (
                <b className="tabular-nums">{formatMoney(-after)} extra (advance)</b>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

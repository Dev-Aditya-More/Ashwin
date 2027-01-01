"use client";

import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { quickAddProject } from "@/lib/actions/projects";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatMoney } from "@/lib/format";
import { againstValue, KEEP_LINK, type BillOption } from "@/lib/pay-against";
import { chosenDiscount } from "@/lib/payment-discount";

export const MODES = ["Cash", "PhonePe", "GPay", "UPI", "NEFT", "RTGS", "Bank Transfer", "Cheque", "Other"];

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

/** A form dropdown with "+ Add new" at the end: type a name, press Add, and the new entry is saved and selected. */
export function AddableSelect({
  name,
  options,
  defaultValue = "",
  none,
  what,
  onAdd,
  onValueChange,
}: {
  name: string;
  options: { id: string; name: string }[];
  defaultValue?: string;
  /** Text of the empty choice. */
  none: string;
  /** What is added: "project", "client" … */
  what: string;
  onAdd: (name: string) => Promise<{ id: string } | { error: string }>;
  /** Called with the chosen id, for a form that shows something about it. */
  onValueChange?: (id: string) => void;
}) {
  const [value, setValue] = useState(defaultValue);
  const [added, setAdded] = useState<{ id: string; name: string }[]>([]);
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const [pending, startTransition] = useTransition();
  const all = [...options, ...added.filter((a) => !options.some((o) => o.id === a.id))];

  function add() {
    const label = text.trim();
    if (!label || pending) return;
    startTransition(async () => {
      try {
        const res = await onAdd(label);
        if ("error" in res) {
          toast.error(res.error);
          return;
        }
        setAdded((a) => [...a, { id: res.id, name: label }]);
        setValue(res.id);
        onValueChange?.(res.id);
        setText("");
        setAdding(false);
        toast.success(`New ${what} added`);
      } catch {
        toast.error(`Could not add the ${what}. Please try again.`);
      }
    });
  }

  return (
    <div className="space-y-2">
      <select
        id={name}
        name={name}
        value={value}
        onChange={(e) => {
          if (e.target.value === "__new__") setAdding(true);
          else {
            setValue(e.target.value);
            onValueChange?.(e.target.value);
          }
        }}
        className="w-full h-9 rounded-md border border-[var(--border)] bg-background px-3 text-sm"
      >
        <option value="">{none}</option>
        {all.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
        <option value="__new__">+ Add new {what}…</option>
      </select>
      {adding && (
        <div className="flex gap-2">
          <Input
            autoFocus
            aria-label={`New ${what} name`}
            placeholder={`New ${what} name`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault(); // adds the entry instead of saving the whole form
              add();
            }}
          />
          <Button type="button" onClick={add} disabled={pending || !text.trim()}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : "Add"}
          </Button>
          <Button type="button" variant="ghost" disabled={pending} onClick={() => { setAdding(false); setText(""); }}>
            Cancel
          </Button>
        </div>
      )}
    </div>
  );
}

export function ProjectSelect({
  projects,
  defaultValue = "",
  clientId,
}: {
  projects: { id: string; name: string }[];
  defaultValue?: string;
  /** The client a project added here belongs to. */
  clientId?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor="project_id">Project / Site</Label>
      <AddableSelect name="project_id" options={projects} defaultValue={defaultValue} none="- None -" what="project" onAdd={(n) => quickAddProject(n, clientId)} />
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
 * Amount and Discount fields for a payment dialog. While the amount is focused, a popup under it shows the party's outstanding
 * balance (with one tap to fill it in) and what will be left after the amount being typed.
 * `balance` is work/bills minus payments: positive = still due, negative = paid in advance.
 */
export function AmountWithBalance({ balance, receiving = false }: { balance: number; receiving?: boolean }) {
  const [value, setValue] = useState("");
  const [typedDiscount, setTypedDiscount] = useState("");
  const [open, setOpen] = useState(false);
  const due = Math.round(balance * 100) / 100;
  const typed = Number(value) || 0;
  const discount = chosenDiscount(typedDiscount, due, typed, receiving);
  const after = Math.round((due - typed - discount) * 100) / 100;
  const dueLabel = receiving ? "Balance to receive" : "Balance to pay";
  return (
    <>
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
                <b className="tabular-nums">{after > 0 ? `${formatMoney(after)} left` : "account settled"}</b>
              ) : (
                <b className="tabular-nums">{formatMoney(-after)} extra (advance)</b>
              )}
            </div>
          )}
        </div>
      )}
    </div>
    <DiscountInput value={typedDiscount} onChange={setTypedDiscount} due={due} amount={typed} receiving={receiving} />
    </>
  );
}

/** Optional discount beside a payment's amount, saying what it will do. Left empty, the automatic rule applies. */
export function DiscountInput({ value, onChange, due, amount, receiving, className }: { value: string; onChange: (v: string) => void; due: number; amount: number; receiving: boolean; className?: string }) {
  const id = useId();
  const automatic = value.trim() === "" ? chosenDiscount("", due, amount, receiving) : 0;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>Discount (₹)</Label>
      <Input id={id} name="discount" type="number" inputMode="decimal" min="0" step="0.01" placeholder={automatic ? String(automatic) : "Optional"} className={className} value={value} onChange={(e) => onChange(e.target.value)} />
      {automatic > 0 && <p className="text-xs text-[var(--text-muted)]">The last {formatMoney(automatic)} will be saved as discount. Type 0 to keep it due.</p>}
    </div>
  );
}

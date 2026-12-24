"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { printLedger, type LedgerPrintRow, type PrintParty } from "@/lib/print/documents";

/** Opens the print preview for a clean party ledger (logo, party block, running balance, closing total). */
export function PrintLedgerButton({
  party,
  rows,
  statement = false,
}: {
  party: PrintParty;
  rows: LedgerPrintRow[];
  /** Print it as the client's Statement of Account. */
  statement?: boolean;
}) {
  return (
    <Button type="button" variant="outline" size="sm" onClick={() => printLedger(party, rows, statement ? "statement" : "ledger")}>
      <Printer className="size-4" /> {statement ? "Print / Share" : "Print Ledger"}
    </Button>
  );
}

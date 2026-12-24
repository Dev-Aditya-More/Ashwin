"use server";

import { createClient } from "@/lib/supabase/server";
import { getClient } from "@/lib/actions/clients";
import { getVendor } from "@/lib/actions/vendors";
import { clientSinceSettlement, vendorSinceSettlement } from "@/lib/ledger-rows";
import { clientBillOptions, vendorBillOptions, type BillOption } from "@/lib/pay-against";

/** The estimates / bills a payment of this party can be recorded against (dashboard Quick Add). */
export async function getPayAgainstOptions(party: "Client" | "Vendor", id: string): Promise<BillOption[]> {
  if (party === "Vendor") {
    const v = await getVendor(id);
    return v.linksReady ? vendorBillOptions(vendorSinceSettlement(v.bills, v.payments).work, v.payments) : [];
  }
  const supabase = await createClient();
  const [c, { data: estimates }, { data: invoices }] = await Promise.all([
    getClient(id),
    supabase.from("estimates").select("id, no, doc_date, total, client_work_id").eq("client_id", id),
    supabase.from("gst_invoices").select("no, doc_date, total, estimate_id, estimate_no").eq("client_id", id),
  ]);
  return clientBillOptions(clientSinceSettlement(c.work, c.payments).work, c.payments, estimates ?? [], invoices ?? [], c.linksReady);
}

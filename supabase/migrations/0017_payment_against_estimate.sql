-- Payments can be recorded against an estimate (also before its Detail Sheet or bill exists), and vendor
-- payments against one vendor bill.
--
-- client_payments.estimate_id: set for a payment against an estimate, and also for a payment against the bill
-- made from it (then client_work_id is set too), so one payment lowers both documents but is counted once.
--
-- Run once in the Supabase SQL editor (after 0015). Safe to re-run.
alter table client_payments add column if not exists estimate_id uuid references estimates(id) on delete set null;
create index if not exists idx_client_payments_estimate on client_payments(estimate_id);

alter table vendor_payments add column if not exists vendor_bill_id uuid references vendor_bills(id) on delete set null;
create index if not exists idx_vendor_payments_bill on vendor_payments(vendor_bill_id);

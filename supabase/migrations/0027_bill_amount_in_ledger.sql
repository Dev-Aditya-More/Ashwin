-- A client owes the full amount of their bill, GST included. New bills already save that amount in the ledger.
-- This corrects the OLD bills, where the ledger still has the Detail Sheet's amount without GST.
--
-- STEP 1. LOOK FIRST. Run only this query. It changes nothing. It lists every old bill that would change:
--   select c.name, i.no as bill, i.doc_date as bill_date, w.amount as in_ledger_now, i.total as bill_amount,
--          i.total - w.amount as change, b.balance as client_owes_now,
--          b.balance + sum(i.total - w.amount) over (partition by c.id) as client_will_owe, i.id
--   from gst_invoices i
--   join estimates e on e.id = i.estimate_id
--   join client_work w on w.id = e.client_work_id
--   join clients c on c.id = w.client_id
--   join client_balances b on b.client_id = c.id
--   where w.amount <> i.total and w.amount = e.total
--   order by c.name, i.doc_date;
-- A client who already settled without paying the GST will owe it again. To leave such a bill as it is, add its id
-- to the "create table" query below:  and i.id not in ('...')
-- Amounts someone changed by hand in the ledger are never touched.
--
-- STEP 2. Run this whole file once in the Supabase SQL editor. The old amounts stay in client_work_amount_backup.
begin;

create table client_work_amount_backup as
select w.id, w.client_id, w.amount as old_amount, i.total as new_amount, i.no as bill_no, now() as saved_at
from gst_invoices i
join estimates e on e.id = i.estimate_id
join client_work w on w.id = e.client_work_id
where w.amount <> i.total and w.amount = e.total;

-- No policies: the backup is only readable from the Supabase dashboard.
alter table client_work_amount_backup enable row level security;

update client_work w set amount = k.new_amount
from client_work_amount_backup k where k.id = w.id;

commit;

-- To undo:
--   update client_work w set amount = k.old_amount
--   from client_work_amount_backup k where k.id = w.id;

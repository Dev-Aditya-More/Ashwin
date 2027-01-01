-- 1. A discount a vendor or worker gives you can be saved with your payment to them. It lowers what you still
--    owe, and is not counted as money paid.
-- 2. A project can have its own start date. Without one, the day it was added is shown.
--    The end date (migration 0025) is added here too if that file was not run yet.
--
-- Run once in the Supabase SQL editor. Safe to re-run.

alter table vendor_payments add column if not exists discount_amount numeric(12,2) not null default 0;
alter table labour_payments add column if not exists discount_amount numeric(12,2) not null default 0;
alter table projects add column if not exists started_on date;
alter table projects add column if not exists ended_on date;

create or replace view labour_balances as
select
  l.id as labourer_id,
  l.name,
  coalesce(w.total_work, 0) as total_work,
  coalesce(p.total_paid, 0) as total_paid,
  coalesce(w.total_work, 0) - coalesce(p.total_paid, 0) - coalesce(p.total_discount, 0) as balance,
  coalesce(p.total_discount, 0) as total_discount
from labourers l
left join (
  select labourer_id, sum(amount) as total_work from labour_work group by labourer_id
) w on w.labourer_id = l.id
left join (
  select labourer_id,
    sum(case when is_refund then -amount else amount end) as total_paid,
    sum(case when is_refund then 0 else discount_amount end) as total_discount
  from labour_payments group by labourer_id
) p on p.labourer_id = l.id;

create or replace view vendor_balances as
select
  v.id as vendor_id,
  v.name,
  coalesce(b.total_billed, 0) as total_billed,
  coalesce(p.total_paid, 0) as total_paid,
  coalesce(b.total_billed, 0) - coalesce(p.total_paid, 0) - coalesce(p.total_discount, 0) as balance,
  coalesce(p.total_discount, 0) as total_discount
from vendors v
left join (
  select vendor_id, sum(amount) as total_billed from vendor_bills group by vendor_id
) b on b.vendor_id = v.id
left join (
  select vendor_id,
    sum(case when is_refund then -amount else amount end) as total_paid,
    sum(case when is_refund then 0 else discount_amount end) as total_discount
  from vendor_payments group by vendor_id
) p on p.vendor_id = v.id;

alter view labour_balances set (security_invoker = on);
alter view vendor_balances set (security_invoker = on);

notify pgrst, 'reload schema';

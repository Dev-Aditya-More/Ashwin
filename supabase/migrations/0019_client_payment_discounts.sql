-- Record short-payment write-offs without inflating the amount of cash received.
-- Run once in the Supabase SQL editor. Safe to re-run.
alter table client_payments
  add column if not exists discount_amount numeric(12,2) not null default 0;

create or replace view client_balances as
select
  c.id as client_id,
  c.name,
  coalesce(w.total_work, 0) as total_work,
  coalesce(p.total_paid, 0) as total_paid,
  coalesce(w.total_work, 0) - coalesce(p.total_paid, 0) - coalesce(p.total_discount, 0) as balance,
  coalesce(p.total_discount, 0) as total_discount
from clients c
left join (
  select client_id, sum(amount) as total_work from client_work group by client_id
) w on w.client_id = c.id
left join (
  select
    client_id,
    sum(case when is_refund then -amount else amount end) as total_paid,
    sum(case when is_refund then 0 else discount_amount end) as total_discount
  from client_payments
  group by client_id
) p on p.client_id = c.id;

alter view client_balances set (security_invoker = on);
